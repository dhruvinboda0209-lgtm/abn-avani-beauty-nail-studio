-- ============================================================================
-- ABN – AVANI BEAUTY AND NAIL STUDIO
-- Migration 002: Product Customisation, Unified Products, Orders & Order Items
-- ============================================================================
-- Prepared for Phase 5 Supabase activation. Extends 001_abn_schema.sql safely
-- without removing existing records or weakening RLS policies.
-- ============================================================================

-- 1. Extend existing product tables compatibly
ALTER TABLE public.mobile_cover_products
  ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT 'Traditional Designer Mobile Cover';

ALTER TABLE public.press_on_nails
  ADD COLUMN IF NOT EXISTS customisation_charge INTEGER NOT NULL DEFAULT 0
  CHECK (customisation_charge >= 0);

-- 2. Unified products table for transactional order verification
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('Mobile Covers', 'Press-On Nails')),
  name TEXT NOT NULL,
  description TEXT,
  unit_price INTEGER CHECK (unit_price IS NULL OR unit_price >= 0),
  customisation_charge INTEGER NOT NULL DEFAULT 0 CHECK (customisation_charge >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  image_url TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Website Product Orders
CREATE TABLE IF NOT EXISTS public.product_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_reference TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  city TEXT NOT NULL,
  pincode TEXT NOT NULL CHECK (pincode ~ '^\d{6}$'),
  order_notes TEXT,
  total_amount INTEGER CHECK (total_amount IS NULL OR total_amount >= 0),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Accepted', 'In Production', 'Ready', 'Completed', 'Cancelled')
  ),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Order Items (Stores server-verified unit prices and structured customisation JSON)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.product_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_category TEXT NOT NULL CHECK (product_category IN ('Mobile Covers', 'Press-On Nails')),
  product_name_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_snapshot INTEGER CHECK (unit_price_snapshot IS NULL OR unit_price_snapshot >= 0),
  line_total_snapshot INTEGER CHECK (line_total_snapshot IS NULL OR line_total_snapshot >= 0),
  customisation JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Row Level Security (Strict Privacy & Admin Control)
-- ============================================================================
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Public read only published products; admin/staff manage all
CREATE POLICY "Public read published products"
  ON public.products FOR SELECT
  USING (is_published = TRUE OR public.is_admin_or_staff());

CREATE POLICY "Admin manage products"
  ON public.products FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

-- Orders & Order Items: NEVER readable by public/anon or other customers
CREATE POLICY "Admin manage product orders"
  ON public.product_orders FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

CREATE POLICY "Admin manage order items"
  ON public.order_items FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

-- ============================================================================
-- Atomic Order Placement RPC (Zero Client Price Trust, Stock Locking)
-- ============================================================================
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
  v_order_id UUID := gen_random_uuid();
  v_order_ref TEXT;
  v_item JSONB;
  v_prod RECORD;
  v_qty INTEGER;
  v_line_total INTEGER;
  v_grand_total INTEGER := 0;
  v_all_priced BOOLEAN := TRUE;
BEGIN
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
    id, order_reference, customer_name, customer_phone,
    delivery_address, city, pincode, order_notes, status
  ) VALUES (
    v_order_id,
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

    -- Lock product row to prevent concurrent overselling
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

    -- Always compute pricing from authoritative database prices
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
