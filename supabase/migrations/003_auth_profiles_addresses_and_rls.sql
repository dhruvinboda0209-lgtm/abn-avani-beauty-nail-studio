-- ============================================================================
-- ABN – AVANI BEAUTY AND NAIL STUDIO
-- Migration 003: Dual Authentication, Profiles Protection, Customer Addresses,
--                Authenticated Orders RLS & Supabase Storage Security
-- ============================================================================
-- IMPORTANT:
-- 1. Never store passwords in custom tables (Supabase Auth handles all passwords).
-- 2. Customers are strictly prevented from self-escalating profile.role to admin.
-- 3. Guests cannot submit direct website orders without authentication.
-- 4. Customers can only read/manage their own profile, addresses, and orders.
-- ============================================================================

-- 1. Extend profiles with email & non-privileged role guard
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT;

-- Automatically create a 'customer' profile on Supabase Auth signup.
-- Always hardcodes role = 'customer' regardless of any client signup metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'ABN Customer'),
    NEW.email,
    NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent customers from changing their own role via profile updates
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_admin_or_staff() THEN
    RAISE EXCEPTION 'Unauthorized: role cannot be modified.';
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- Allow users to update their own profile (non-role fields enforced by trigger + WITH CHECK)
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin_or_staff())
  WITH CHECK (id = auth.uid() OR public.is_admin_or_staff());

-- 2. Extend Press-On Nails with configurable customisation choices
ALTER TABLE public.press_on_nails
  ADD COLUMN IF NOT EXISTS available_colours TEXT[] NOT NULL DEFAULT ARRAY[
    'Nude','Pink','Red','White','Black','Brown','Custom Colour'
  ]::TEXT[],
  ADD COLUMN IF NOT EXISTS available_designs TEXT[] NOT NULL DEFAULT ARRAY[
    'Floral','French Tips','Glitter','Pearl','Chrome','Minimal','Bridal','Custom Design'
  ]::TEXT[],
  ADD COLUMN IF NOT EXISTS available_shapes TEXT[] NOT NULL DEFAULT ARRAY[
    'Square','Round','Oval','Almond','Coffin/Ballerina','Stiletto'
  ]::TEXT[];

-- Compatibility aliases/tables requested in schema architecture
CREATE OR REPLACE VIEW public.nail_designs AS
  SELECT * FROM public.press_on_nails;

CREATE OR REPLACE VIEW public.services AS
  SELECT * FROM public.studio_services;

-- 3. Customer Saved Delivery Addresses
CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  pincode TEXT NOT NULL CHECK (pincode ~ '^\d{6}$'),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_user_id
  ON public.customer_addresses (user_id);

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers manage own addresses" ON public.customer_addresses;
CREATE POLICY "Customers manage own addresses"
  ON public.customer_addresses FOR ALL
  USING (user_id = auth.uid() OR public.is_admin_or_staff())
  WITH CHECK (user_id = auth.uid() OR public.is_admin_or_staff());

-- 4. Tie Product Orders to Authenticated Customer Identity (user_id)
ALTER TABLE public.product_orders
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_product_orders_user_id
  ON public.product_orders (user_id);

CREATE INDEX IF NOT EXISTS idx_product_orders_status
  ON public.product_orders (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

-- Customers can strictly view ONLY their own orders and their own order items
DROP POLICY IF EXISTS "Customers read own product orders" ON public.product_orders;
CREATE POLICY "Customers read own product orders"
  ON public.product_orders FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin_or_staff());

DROP POLICY IF EXISTS "Customers read own order items" ON public.order_items;
CREATE POLICY "Customers read own order items"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.product_orders po
      WHERE po.id = order_items.order_id
        AND (po.user_id = auth.uid() OR public.is_admin_or_staff())
    )
  );

-- 5. Require Authentication inside create_product_order RPC & bind user_id = auth.uid()
CREATE OR REPLACE FUNCTION public.create_product_order(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_delivery_address TEXT,
  p_city TEXT,
  p_pincode TEXT,
  p_order_notes TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_order_id UUID := gen_random_uuid();
  v_order_ref TEXT;
  v_item JSONB;
  v_prod RECORD;
  v_qty INTEGER;
  v_line_total INTEGER;
  v_grand_total INTEGER := 0;
  v_all_priced BOOLEAN := TRUE;
BEGIN
  -- Enforce authenticated customer requirement on backend
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order.';
  END IF;

  IF LENGTH(TRIM(COALESCE(p_customer_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Valid customer name is required.';
  END IF;
  IF LENGTH(REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '\D', '', 'g')) < 10 THEN
    RAISE EXCEPTION 'Valid phone number is required.';
  END IF;
  IF LENGTH(TRIM(COALESCE(p_delivery_address, ''))) < 8 THEN
    RAISE EXCEPTION 'Valid delivery address is required.';
  END IF;
  IF TRIM(COALESCE(p_pincode, '')) !~ '^\d{6}$' THEN
    RAISE EXCEPTION 'Valid 6-digit pincode is required.';
  END IF;
  IF p_items IS NULL OR JSONB_ARRAY_LENGTH(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item.';
  END IF;

  v_order_ref := 'ABN-ORD-' || TO_CHAR(NOW(), 'YYMMDD') || '-' || UPPER(SUBSTRING(REPLACE(v_order_id::TEXT, '-', '') FROM 1 FOR 5));

  INSERT INTO public.product_orders (
    id, user_id, order_reference, customer_name, customer_phone,
    delivery_address, city, pincode, order_notes, status
  ) VALUES (
    v_order_id,
    v_uid,
    v_order_ref,
    TRIM(p_customer_name),
    REGEXP_REPLACE(p_customer_phone, '\D', '', 'g'),
    TRIM(p_delivery_address),
    TRIM(p_city),
    TRIM(p_pincode),
    NULLIF(TRIM(COALESCE(p_order_notes, '')), ''),
    'Pending'
  );

  FOR v_item IN SELECT * FROM JSONB_ARRAY_ELEMENTS(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Quantity must be positive.';
    END IF;

    SELECT * INTO v_prod
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID AND is_published = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found or unavailable.';
    END IF;
    IF v_prod.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for %.', v_prod.name;
    END IF;

    IF v_prod.unit_price IS NULL THEN
      v_line_total := NULL;
      v_all_priced := FALSE;
    ELSE
      v_line_total := (v_prod.unit_price + v_prod.customisation_charge) * v_qty;
      v_grand_total := v_grand_total + v_line_total;
    END IF;

    UPDATE public.products
    SET stock_quantity = stock_quantity - v_qty,
        updated_at = NOW()
    WHERE id = v_prod.id;

    INSERT INTO public.order_items (
      order_id, product_id, product_category, product_name_snapshot,
      quantity, unit_price_snapshot, line_total_snapshot, customisation
    ) VALUES (
      v_order_id,
      v_prod.id,
      v_prod.category,
      v_prod.name,
      v_qty,
      v_prod.unit_price,
      v_line_total,
      COALESCE(v_item->'customisation', '{}'::JSONB)
    );
  END LOOP;

  UPDATE public.product_orders
  SET total_amount = CASE WHEN v_all_priced THEN v_grand_total ELSE NULL END,
      updated_at = NOW()
  WHERE id = v_order_id;

  RETURN JSONB_BUILD_OBJECT(
    'order_id', v_order_id,
    'order_reference', v_order_ref,
    'total_amount', CASE WHEN v_all_priced THEN v_grand_total ELSE NULL END,
    'status', 'Pending'
  );
END;
$$;

-- 6. Secure Supabase Storage Bucket & Policies for Product Images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public view product images" ON storage.objects;
CREATE POLICY "Public view product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admin upload product images" ON storage.objects;
CREATE POLICY "Admin upload product images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin_or_staff());

DROP POLICY IF EXISTS "Admin update product images" ON storage.objects;
CREATE POLICY "Admin update product images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'product-images' AND public.is_admin_or_staff())
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin_or_staff());

DROP POLICY IF EXISTS "Admin delete product images" ON storage.objects;
CREATE POLICY "Admin delete product images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'product-images' AND public.is_admin_or_staff());
