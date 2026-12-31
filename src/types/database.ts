export type UserRole = 'admin' | 'staff' | 'customer';

export type ServiceLocation = 'Rajkot' | 'Tankara' | 'Morbi';

export type AppointmentCategory =
  | 'Hair Styling'
  | 'Nail Extensions'
  | 'Makeup'
  | 'Other Services';

export type PressOnNailCategory =
  | 'Bridal Press-On Nails'
  | 'Cat-Eye Press-On Nails'
  | 'Shimmer & Glitter Press-On Nails'
  | 'Simple Press-On Nails'
  | 'Premium Press-On Nails'
  | 'Custom Press-On Designs';

export type NailCategory =
  | PressOnNailCategory
  | 'Gel Nail Extensions'
  | 'Acrylic Nail Extensions'
  | 'Bridal Nail Art'
  | 'Simple Nail Art'
  | 'Premium Nail Art'
  | 'Custom Nail Designs';

export type BeautyServiceCategory =
  | 'Bridal Makeup'
  | 'Party Makeup'
  | 'Engagement Makeup'
  | 'Basic Makeup'
  | 'Other Beauty Parlour Services'
  | 'Custom Beauty Services';

export type ProductAvailability =
  | 'in_stock'
  | 'made_to_order'
  | 'custom_order_only'
  | 'out_of_stock';

export type ProductOrderCategory = 'Mobile Covers' | 'Press-On Nails';

export type ProductOrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'In Production'
  | 'Ready for Delivery'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type NailColourOption =
  | 'Nude'
  | 'Pink'
  | 'Red'
  | 'White'
  | 'Black'
  | 'Brown'
  | 'Custom Colour';

export type NailDesignOption =
  | 'Floral'
  | 'French Tips'
  | 'Glitter'
  | 'Pearl'
  | 'Chrome'
  | 'Minimal'
  | 'Bridal'
  | 'Custom Design';

export type NailShapeOption =
  | 'Square'
  | 'Round'
  | 'Oval'
  | 'Almond'
  | 'Coffin/Ballerina'
  | 'Stiletto';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export type EnquiryType =
  | 'press_on_nails'
  | 'nail_extensions'
  | 'hair_styling'
  | 'mobile_cover'
  | 'custom_order'
  | 'makeup_service'
  | 'general';

export type EnquiryStatus = 'new' | 'contacted' | 'resolved';

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  phone: string | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerAddress {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  pincode: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudioService {
  id: string;
  slug: string;
  name: string;
  appointment_category: AppointmentCategory;
  sub_category: string;
  description: string;
  price: number | null;
  price_label: string | null;
  duration_minutes: number;
  available_locations: ServiceLocation[];
  image_url: string | null;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface PressOnNailProduct {
  id: string;
  sku?: string | null;
  slug: string;
  name: string;
  category: PressOnNailCategory;
  description: string;
  price: number | null;
  discount_price?: number | null;
  customisation_charge: number;
  price_label: string | null;
  quantity: number;
  availability: ProductAvailability;
  available_colours?: NailColourOption[];
  available_designs?: NailDesignOption[];
  available_shapes?: NailShapeOption[];
  image_url: string;
  gallery_urls: string[];
  cloudinary_images?: Array<{ url: string; publicId: string | null }>;
  reference_source: string | null;
  is_illustrative: boolean;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface MobileCoverProduct {
  id: string;
  sku?: string | null;
  slug: string;
  name: string;
  mobile_model: string;
  quantity: number;
  additional_design: string;
  price: number | null;
  discount_price?: number | null;
  image_url: string;
  gallery_urls: string[];
  cloudinary_images?: Array<{ url: string; publicId: string | null }>;
  reference_source: string | null;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface MobileCoverCustomisation {
  kind: 'cover';
  mobileModel: string;
  customisationRequirements: string;
}

export interface PressOnNailCustomisation {
  kind: 'press_on';
  colour: NailColourOption;
  customColour: string;
  designStyle: NailDesignOption;
  customDesignNote: string;
  shape: NailShapeOption;
  additionalRequirements: string;
}

export type ProductCustomisation =
  | MobileCoverCustomisation
  | PressOnNailCustomisation;

export interface ProductOrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_category: ProductOrderCategory;
  product_name: string;
  product_image: string;
  quantity: number;
  original_unit_price?: number | null;
  unit_price: number | null;
  line_total: number | null;
  customisation: ProductCustomisation;
}

export type OrderPaymentMethod = 'COD' | 'ONLINE' | 'Awaiting Quote';

export type OrderPaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Failed'
  | 'Refunded'
  | 'COD Pending'
  | 'COD Collected';

export interface OrderStatusHistoryItem {
  status: ProductOrderStatus;
  note: string;
  updated_at: string;
}

export interface ProductOrder {
  id: string;
  user_id?: string | null;
  order_reference: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  delivery_address: string;
  city: string;
  pincode: string;
  order_notes: string | null;
  payment_method: OrderPaymentMethod;
  payment_status: OrderPaymentStatus;
  payment_transaction_ref?: string | null;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  razorpay_signature_verified?: boolean;
  payment_verified_at?: string | null;
  payment_failure_reason?: string | null;
  items: ProductOrderItem[];
  subtotal_amount?: number | null;
  discount_amount?: number;
  additional_charges?: number;
  delivery_charge?: number;
  total_amount: number | null;
  awaiting_price_confirmation?: boolean;
  price_confirmed_at?: string | null;
  status: ProductOrderStatus;
  is_persisted_to_db: boolean;
  admin_notes: string | null;
  accepted_at?: string | null;
  estimated_dispatch_date?: string | null;
  expected_delivery_date?: string | null;
  courier_name?: string | null;
  tracking_number?: string | null;
  delivery_notes?: string | null;
  status_history?: OrderStatusHistoryItem[];
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  user_id?: string | null;
  booking_reference: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_address: string;
  location?: ServiceLocation | null;
  appointment_category: AppointmentCategory;
  service_id: string | null;
  service_title_snapshot: string;
  design_title_snapshot: string | null;
  appointment_date: string;
  time_slot: string;
  message: string | null;
  status: AppointmentStatus;
  cancellation_requested: boolean;
  cancellation_reason: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Enquiry {
  id: string;
  customer_name: string;
  customer_phone: string;
  enquiry_type: EnquiryType;
  related_item_name: string | null;
  mobile_model: string | null;
  message: string;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
}

export interface BusinessSettings {
  id: string;
  brand_name: string;
  full_brand_name: string;
  tagline: string;
  whatsapp_number: string;
  whatsapp_country_code: string;
  phone_display: string;
  email: string | null;
  address: string | null;
  city: string | null;
  instagram_handle: string | null;
  instagram_url: string | null;
  working_days: string[];
  opening_time: string;
  closing_time: string;
  slot_duration_minutes: number;
  blocked_dates: string[];
  blocked_slots: Record<string, string[]>;
  press_on_categories?: string[];
  mobile_cover_categories?: string[];
  delivery_charge_amount?: number;
  free_delivery_threshold?: number;
  updated_at: string;
}
