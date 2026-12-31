import { createContext, useContext } from 'react';
import type {
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  CartItem,
  CheckoutFormInput,
  MobileCoverProduct,
  OrderPaymentStatus,
  PressOnNailProduct,
  ProductOrder,
  ProductOrderStatus,
  Profile,
  StudioService,
} from '@/types';

export interface AdminDashboardStats {
  totalProducts: number;
  totalPressOnNails: number;
  totalMobileCovers: number;
  totalStock: number;
  totalCustomers: number;
  totalOrders: number;
  pendingOrders: number;
  acceptedOrders?: number;
  inProductionOrders?: number;
  readyForDeliveryOrders?: number;
  shippedOrders?: number;
  outForDeliveryOrders?: number;
  completedOrders?: number;
  cancelledOrders?: number;
  totalAppointments: number;
  pendingAppointments: number;
}

export interface AdminAnalyticsData {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalProducts: number;
  pressOnCount: number;
  mobileCoverCount: number;
  totalRevenue: number;
  monthlyOrders: Array<{
    month: string;
    orders: number;
    revenue: number;
  }>;
  bestSellingProducts: Array<{
    productId: string;
    productName: string;
    productCategory: string;
    unitsSold: number;
    revenue: number;
  }>;
}

export interface OrderDeliveryUpdateInput {
  estimatedDispatchDate?: string | null;
  expectedDeliveryDate?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  deliveryNotes?: string | null;
  notifyCustomer?: boolean;
}

export interface OrderMutationResult {
  ok: boolean;
  error?: string;
  notification?: {
    attempted?: boolean;
    sent?: boolean;
    reason?: string;
  };
}

export interface RazorpayCreateResponse {
  ok: boolean;
  keyId?: string;
  mode?: 'test' | 'live';
  razorpayOrderId?: string;
  amountPaise?: number;
  currency?: string;
  bill?: {
    awaitingPriceConfirmation?: boolean;
    subtotalAmount: number | null;
    discountAmount: number;
    additionalCharges: number;
    deliveryCharge: number;
    totalAmount: number | null;
  };
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  error?: string;
}

export interface AdminConfirmPriceInput {
  items: Array<{ itemId: string; unitPrice: number }>;
  discountAmount?: number;
  additionalCharges?: number;
  deliveryCharge?: number;
  adminNotes?: string;
}

export interface AdminCustomerRecord extends Profile {
  order_count?: number;
  total_spend?: number;
}

export interface StudioContextValue {
  pressOnNails: PressOnNailProduct[];
  mobileCovers: MobileCoverProduct[];
  studioServices: StudioService[];
  appointments: Appointment[];
  productOrders: ProductOrder[];
  customers: AdminCustomerRecord[];
  adminStats: AdminDashboardStats | null;
  adminAnalytics: AdminAnalyticsData | null;
  settings: BusinessSettings;
  isBackendLive: boolean;
  catalogLoading: boolean;
  savePressOnNail: (
    item: PressOnNailProduct
  ) => Promise<{ ok: boolean; error?: string }>;
  deletePressOnNail: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveMobileCover: (
    item: MobileCoverProduct
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteMobileCover: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveStudioService: (
    item: StudioService
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteStudioService: (id: string) => Promise<{ ok: boolean; error?: string }>;
  recordAppointment: (apt: Appointment) => void;
  submitAppointment: (
    apt: Appointment
  ) => Promise<{
    ok: boolean;
    appointment?: Appointment;
    error?: string;
    persisted?: boolean;
  }>;
  updateAppointmentStatus: (
    id: string,
    status: AppointmentStatus,
    adminNotes?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  submitProductOrder: (
    input: CheckoutFormInput,
    cartItems: CartItem[]
  ) => Promise<{ ok: boolean; order?: ProductOrder; error?: string }>;
  createRazorpayOrder: (payload: {
    input?: CheckoutFormInput;
    cartItems?: CartItem[];
    existingOrderId?: string;
    idempotencyKey?: string;
  }) => Promise<RazorpayCreateResponse>;
  verifyRazorpayPayment: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => Promise<{ ok: boolean; order?: ProductOrder; duplicate?: boolean; error?: string }>;
  reportRazorpayFailure: (payload: {
    razorpay_order_id?: string;
    reason?: string;
    cancelled?: boolean;
  }) => Promise<void>;
  selectOrderCodPayment: (
    orderId: string
  ) => Promise<{ ok: boolean; order?: ProductOrder; error?: string }>;
  updateProductOrderStatus: (
    orderId: string,
    status: ProductOrderStatus,
    adminNotes?: string,
    delivery?: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
  updateProductOrderDelivery: (
    orderId: string,
    delivery: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
  confirmAdminOrderPrice: (
    orderId: string,
    payload: AdminConfirmPriceInput
  ) => Promise<OrderMutationResult>;
  updateAdminOrderPayment: (
    orderId: string,
    paymentStatus: OrderPaymentStatus
  ) => Promise<{ ok: boolean; error?: string }>;
  updateCustomerAccountStatus: (
    customerId: string,
    isActive: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshAdminAnalytics: () => Promise<void>;
  updateSettings: (
    nextSettings: Partial<BusinessSettings>
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const StudioContext = createContext<StudioContextValue | null>(null);

export function useStudioData(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudioData must be used inside StudioProvider');
  }
  return ctx;
}
