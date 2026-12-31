-- ============================================================================
-- ABN – AVANI BEAUTY AND NAIL STUDIO
-- Migration 004: Keep products, mobile_cover_products & press_on_nails synced
-- ============================================================================
-- Ensures transactional stock decrements in public.create_product_order also
-- update mobile_cover_products and press_on_nails so public website displays
-- live accurate stock after orders.
-- ============================================================================

-- 1. Sync Mobile Cover catalog inserts/updates into unified products table
CREATE OR REPLACE FUNCTION public.sync_mobile_cover_to_products()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.products WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  INSERT INTO public.products (
    id, slug, category, name, description,
    unit_price, customisation_charge, stock_quantity, image_url, is_published, updated_at
  ) VALUES (
    NEW.id,
    NEW.slug,
    'Mobile Covers',
    NEW.name,
    NEW.additional_design,
    NEW.price,
    0,
    NEW.quantity,
    NEW.image_url,
    NEW.is_published,
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    unit_price = EXCLUDED.unit_price,
    stock_quantity = EXCLUDED.stock_quantity,
    image_url = EXCLUDED.image_url,
    is_published = EXCLUDED.is_published,
    updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_mobile_cover_to_products ON public.mobile_cover_products;
CREATE TRIGGER trg_sync_mobile_cover_to_products
  AFTER INSERT OR UPDATE OR DELETE ON public.mobile_cover_products
  FOR EACH ROW EXECUTE FUNCTION public.sync_mobile_cover_to_products();

-- 2. Sync Press-On Nails catalog inserts/updates into unified products table
CREATE OR REPLACE FUNCTION public.sync_press_on_to_products()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.products WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  INSERT INTO public.products (
    id, slug, category, name, description,
    unit_price, customisation_charge, stock_quantity, image_url, is_published, updated_at
  ) VALUES (
    NEW.id,
    NEW.slug,
    'Press-On Nails',
    NEW.name,
    NEW.description,
    NEW.price,
    NEW.customisation_charge,
    NEW.quantity,
    NEW.image_url,
    NEW.is_published,
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    unit_price = EXCLUDED.unit_price,
    customisation_charge = EXCLUDED.customisation_charge,
    stock_quantity = EXCLUDED.stock_quantity,
    image_url = EXCLUDED.image_url,
    is_published = EXCLUDED.is_published,
    updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_press_on_to_products ON public.press_on_nails;
CREATE TRIGGER trg_sync_press_on_to_products
  AFTER INSERT OR UPDATE OR DELETE ON public.press_on_nails
  FOR EACH ROW EXECUTE FUNCTION public.sync_press_on_to_products();

-- 3. Update create_product_order to sync decremented stock back cleanly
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

    -- Keep category-specific product tables synchronized
    IF v_prod.category = 'Mobile Covers' THEN
      UPDATE public.mobile_cover_products
      SET quantity = GREATEST(0, quantity - v_qty),
          updated_at = NOW()
      WHERE id = v_prod.id;
    ELSE
      UPDATE public.press_on_nails
      SET quantity = GREATEST(0, quantity - v_qty),
          availability = CASE WHEN GREATEST(0, quantity - v_qty) = 0 THEN 'out_of_stock' ELSE availability END,
          updated_at = NOW()
      WHERE id = v_prod.id;
    END IF;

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
