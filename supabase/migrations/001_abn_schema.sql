-- ============================================================================
-- ABN – AVANI BEAUTY AND NAIL STUDIO
-- Supabase Schema & RLS Migration (Prepared for Phase 5 Activation)
-- ============================================================================
-- NOTE: Do not run manually until Supabase project credentials are set in
-- .env.local and reviewed. Preserves strict RLS and zero public exposure of
-- customer PII.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. User Profiles (Admin / Staff Role Authorization)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'staff', 'customer')),
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function for strict admin/staff RLS checks
CREATE OR REPLACE FUNCTION public.is_admin_or_staff()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'staff')
  );
$$;

-- 2. Press-On Nails (Product Catalog — distinct from Nail Extensions Services)
CREATE TABLE IF NOT EXISTS public.press_on_nails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'Bridal Press-On Nails',
      'Cat-Eye Press-On Nails',
      'Shimmer & Glitter Press-On Nails',
      'Simple Press-On Nails',
      'Premium Press-On Nails',
      'Custom Press-On Designs'
    )
  ),
  description TEXT NOT NULL,
  price INTEGER CHECK (price IS NULL OR price >= 0),
  price_label TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  availability TEXT NOT NULL DEFAULT 'made_to_order' CHECK (
    availability IN ('in_stock', 'made_to_order', 'custom_order_only', 'out_of_stock')
  ),
  image_url TEXT NOT NULL,
  gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  reference_source TEXT,
  is_illustrative BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Studio Appointment Services (Hair Styling, Nail Extensions, Makeup, Other Services)
--    Configured with per-location availability across Rajkot, Tankara, Morbi.
CREATE TABLE IF NOT EXISTS public.studio_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  appointment_category TEXT NOT NULL CHECK (
    appointment_category IN ('Hair Styling', 'Nail Extensions', 'Makeup', 'Other Services')
  ),
  sub_category TEXT NOT NULL,
  description TEXT NOT NULL,
  price INTEGER CHECK (price IS NULL OR price >= 0),
  price_label TEXT,
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
  available_locations TEXT[] NOT NULL DEFAULT ARRAY['Rajkot', 'Tankara', 'Morbi']::TEXT[]
    CHECK (available_locations <@ ARRAY['Rajkot', 'Tankara', 'Morbi']::TEXT[]),
  image_url TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Simplified Traditional Mobile Cover Products (4 Core Fields)
CREATE TABLE IF NOT EXISTS public.mobile_cover_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  mobile_model TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  additional_design TEXT NOT NULL,
  price INTEGER CHECK (price IS NULL OR price >= 0),
  image_url TEXT NOT NULL,
  gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  reference_source TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Appointments (Mandatory Restricted Location: Rajkot | Tankara | Morbi)
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  location TEXT NOT NULL CHECK (location IN ('Rajkot', 'Tankara', 'Morbi')),
  appointment_category TEXT NOT NULL CHECK (
    appointment_category IN ('Hair Styling', 'Nail Extensions', 'Makeup', 'Other Services')
  ),
  service_id UUID REFERENCES public.studio_services(id) ON DELETE SET NULL,
  service_title_snapshot TEXT NOT NULL,
  design_title_snapshot TEXT,
  appointment_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'rejected', 'completed', 'cancelled')
  ),
  cancellation_requested BOOLEAN NOT NULL DEFAULT FALSE,
  cancellation_reason TEXT,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_unique_active_slot
  ON public.appointments (location, appointment_date, time_slot, customer_phone)
  WHERE status IN ('pending', 'confirmed');

-- 6. Enquiries & Business Settings
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  enquiry_type TEXT NOT NULL,
  related_item_name TEXT,
  mobile_model TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.business_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  brand_name TEXT NOT NULL DEFAULT 'ABN',
  full_brand_name TEXT NOT NULL DEFAULT 'AVANI BEAUTY AND NAIL STUDIO',
  tagline TEXT NOT NULL DEFAULT 'Beauty, Elegance & Creativity in Every Detail.',
  whatsapp_number TEXT NOT NULL DEFAULT '9974253029',
  whatsapp_country_code TEXT NOT NULL DEFAULT '91',
  phone_display TEXT NOT NULL DEFAULT '+91 9974253029',
  email TEXT,
  address TEXT,
  city TEXT,
  instagram_handle TEXT,
  instagram_url TEXT,
  working_days TEXT[] NOT NULL DEFAULT ARRAY[
    'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'
  ]::TEXT[],
  opening_time TEXT NOT NULL DEFAULT '10:00',
  closing_time TEXT NOT NULL DEFAULT '20:00',
  slot_duration_minutes INTEGER NOT NULL DEFAULT 60,
  blocked_dates TEXT[] NOT NULL DEFAULT '{}',
  blocked_slots JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.press_on_nails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobile_cover_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

-- Public Read: Published Catalog & Settings Only
CREATE POLICY "Public read published press-on nails"
  ON public.press_on_nails FOR SELECT
  USING (is_published = TRUE OR public.is_admin_or_staff());

CREATE POLICY "Admin manage press-on nails"
  ON public.press_on_nails FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

CREATE POLICY "Public read published studio services"
  ON public.studio_services FOR SELECT
  USING (is_published = TRUE OR public.is_admin_or_staff());

CREATE POLICY "Admin manage studio services"
  ON public.studio_services FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

CREATE POLICY "Public read published mobile covers"
  ON public.mobile_cover_products FOR SELECT
  USING (is_published = TRUE OR public.is_admin_or_staff());

CREATE POLICY "Admin manage mobile covers"
  ON public.mobile_cover_products FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

CREATE POLICY "Public read business settings"
  ON public.business_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Admin update business settings"
  ON public.business_settings FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

-- Appointments: Strict PII protection (Admin/Staff read/write; public inserts via RPC/validated policy)
CREATE POLICY "Admin manage appointments"
  ON public.appointments FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

CREATE POLICY "Public submit valid pending appointments"
  ON public.appointments FOR INSERT
  WITH CHECK (
    status = 'pending'
    AND location IN ('Rajkot', 'Tankara', 'Morbi')
    AND appointment_category IN ('Hair Styling', 'Nail Extensions', 'Makeup', 'Other Services')
  );

-- Enquiries: Public insert, Admin/Staff read/update
CREATE POLICY "Public submit enquiries"
  ON public.enquiries FOR INSERT
  WITH CHECK (status = 'new');

CREATE POLICY "Admin manage enquiries"
  ON public.enquiries FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

-- Profiles: Users read self; Admin reads all
CREATE POLICY "Users read own profile or admin"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin_or_staff());
