import type {
  AppointmentCategory,
  BeautyServiceCategory,
  BusinessSettings,
  NailColourOption,
  NailDesignOption,
  NailShapeOption,
  NavItem,
  PressOnNailCategory,
  OrderPaymentStatus,
  ProductOrderStatus,
  ServiceLocation,
} from '@/types';

export const BRAND = {
  shortName: 'ABN',
  fullName: 'AVANI BEAUTY AND NAIL STUDIO',
  headline: 'Beauty, Elegance & Creativity in Every Detail.',
  colors: {
    mochaBrown: '#6B4F45',
    dustyRose: '#C58D91',
    champagneGold: '#C6A56B',
    softIvory: '#F8F3ED',
    white: '#FFFFFF',
  },
} as const;

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Press-On Nails', to: '/press-on-nails' },
  { label: 'Mobile Covers', to: '/mobile-covers' },
  { label: 'Studio Services', to: '/beauty-services' },
  { label: 'Book Appointment', to: '/book-appointment' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export const SERVICE_LOCATIONS: readonly ServiceLocation[] = [
  'Rajkot',
  'Tankara',
  'Morbi',
] as const;

export const APPOINTMENT_CATEGORIES: readonly AppointmentCategory[] = [
  'Hair Styling',
  'Nail Extensions',
  'Makeup',
  'Other Services',
] as const;

export const PRESS_ON_NAIL_CATEGORIES: readonly PressOnNailCategory[] = [
  'Bridal Press-On Nails',
  'Cat-Eye Press-On Nails',
  'Shimmer & Glitter Press-On Nails',
  'Simple Press-On Nails',
  'Premium Press-On Nails',
  'Custom Press-On Designs',
] as const;

export const NAIL_COLOUR_OPTIONS: readonly NailColourOption[] = [
  'Nude',
  'Pink',
  'Red',
  'White',
  'Black',
  'Brown',
  'Custom Colour',
] as const;

export const NAIL_DESIGN_OPTIONS: readonly NailDesignOption[] = [
  'Floral',
  'French Tips',
  'Glitter',
  'Pearl',
  'Chrome',
  'Minimal',
  'Bridal',
  'Custom Design',
] as const;

export const NAIL_SHAPE_OPTIONS: readonly NailShapeOption[] = [
  'Square',
  'Round',
  'Oval',
  'Almond',
  'Coffin/Ballerina',
  'Stiletto',
] as const;

export const PRODUCT_ORDER_STATUSES: readonly ProductOrderStatus[] = [
  'Pending',
  'Accepted',
  'In Production',
  'Ready for Delivery',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
] as const;

export const ORDER_PAYMENT_STATUSES: readonly OrderPaymentStatus[] = [
  'Pending',
  'Paid',
  'Failed',
  'Refunded',
  'COD Pending',
  'COD Collected',
] as const;

export const ORDER_TIMELINE_STAGES: ReadonlyArray<{
  status: Exclude<ProductOrderStatus, 'Cancelled'>;
  label: string;
}> = [
  { status: 'Pending', label: 'Order Placed' },
  { status: 'Accepted', label: 'Order Accepted' },
  { status: 'In Production', label: 'In Production' },
  { status: 'Ready for Delivery', label: 'Ready for Delivery' },
  { status: 'Shipped', label: 'Shipped' },
  { status: 'Out for Delivery', label: 'Out for Delivery' },
  { status: 'Delivered', label: 'Delivered' },
] as const;

export const BEAUTY_SERVICE_CATEGORIES: readonly BeautyServiceCategory[] = [
  'Bridal Makeup',
  'Party Makeup',
  'Engagement Makeup',
  'Basic Makeup',
  'Other Beauty Parlour Services',
  'Custom Beauty Services',
] as const;

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  id: 'default',
  brand_name: 'ABN',
  full_brand_name: 'AVANI BEAUTY AND NAIL STUDIO',
  tagline: 'Beauty, Elegance & Creativity in Every Detail.',
  // Initial configurable number from the owner's reference materials; editable in Admin Settings
  whatsapp_number: '9974253029',
  whatsapp_country_code: '91',
  phone_display: '+91 9974253029',
  email: null,
  address: null,
  city: 'Tankara • Rajkot • Morbi',
  instagram_handle: null,
  instagram_url: null,
  working_days: [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ],
  opening_time: '10:00',
  closing_time: '20:00',
  slot_duration_minutes: 60,
  blocked_dates: [],
  blocked_slots: {},
  press_on_categories: [...PRESS_ON_NAIL_CATEGORIES],
  mobile_cover_categories: ['Traditional Mobile Covers'],
  delivery_charge_amount: 50,
  free_delivery_threshold: 0,
  updated_at: new Date(0).toISOString(),
};
