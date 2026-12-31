export * from './database';

export type CatalogItemKind = 'press_on' | 'cover' | 'service';

export interface NavItem {
  label: string;
  to: string;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  productSlug: string;
  productCategory: import('./database').ProductOrderCategory;
  productName: string;
  productImage: string;
  originalUnitPrice?: number | null;
  unitPrice: number | null;
  customisationCharge: number;
  quantity: number;
  availableStock: number;
  customisation: import('./database').ProductCustomisation;
  addedAt: string;
}

export interface CheckoutFormInput {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  delivery_address: string;
  city: string;
  pincode: string;
  order_notes: string;
  paymentMethod?: import('./database').OrderPaymentMethod;
  idempotencyKey?: string;
  honeypot?: string;
}

export interface BookingCreateInput {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_address: string;
  appointment_category: import('./database').AppointmentCategory;
  service_id: string | null;
  service_title_snapshot: string;
  design_title_snapshot: string | null;
  appointment_date: string;
  time_slot: string;
  message: string;
  honeypot?: string;
}

export interface BookingPublicStatus {
  booking_reference: string;
  appointment_category: import('./database').AppointmentCategory;
  service_title_snapshot: string;
  design_title_snapshot: string | null;
  appointment_date: string;
  time_slot: string;
  status: import('./database').AppointmentStatus;
  cancellation_requested: boolean;
  created_at: string;
}
