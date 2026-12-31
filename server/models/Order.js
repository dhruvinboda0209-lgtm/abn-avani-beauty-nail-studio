import mongoose from 'mongoose';

export const ORDER_STATUS_LIST = [
  'Pending',
  'Accepted',
  'In Production',
  'Ready for Delivery',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export const PAYMENT_METHOD_LIST = ['COD', 'ONLINE', 'Awaiting Quote'];

export const PAYMENT_STATUS_LIST = [
  'Pending',
  'Paid',
  'Failed',
  'Refunded',
  'COD Pending',
  'COD Collected',
];

export function normalizePaymentMethod(raw = '') {
  const clean = String(raw || '').trim();
  if (clean === 'Cash on Delivery / Studio Manual Confirmation') return 'COD';
  if (PAYMENT_METHOD_LIST.includes(clean)) return clean;
  return 'COD';
}

export function normalizeOrderStatus(rawStatus = '') {
  const s = String(rawStatus || '').trim();
  if (s === 'Ready') return 'Ready for Delivery';
  if (s === 'Completed') return 'Delivered';
  return s;
}

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true, trim: true },
    note: { type: String, trim: true, maxlength: 300, default: '' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productCategory: {
      type: String,
      required: true,
      enum: ['Mobile Covers', 'Press-On Nails'],
    },
    productName: { type: String, required: true, trim: true },
    productImage: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    originalUnitPrice: { type: Number, min: 0, default: null },
    unitPrice: { type: Number, min: 0, default: null },
    lineTotal: { type: Number, min: 0, default: null },
    customisation: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderReference: { type: String, required: true, unique: true, trim: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    customerPhone: { type: String, required: true, trim: true, maxlength: 15 },
    customerEmail: { type: String, trim: true, lowercase: true, default: null },
    deliveryAddress: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    orderNotes: { type: String, trim: true, maxlength: 400, default: null },
    paymentMethod: {
      type: String,
      enum: [...PAYMENT_METHOD_LIST, 'Cash on Delivery / Studio Manual Confirmation'],
      default: 'COD',
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUS_LIST,
      default: 'Pending',
      index: true,
    },
    paymentTransactionRef: { type: String, trim: true, default: null },
    razorpayOrderId: { type: String, trim: true, default: null, index: true },
    razorpayPaymentId: { type: String, trim: true, default: null },
    razorpaySignatureVerified: { type: Boolean, default: false },
    paymentVerifiedAt: { type: Date, default: null },
    paymentFailureReason: { type: String, trim: true, maxlength: 400, default: null },
    idempotencyKey: { type: String, trim: true, default: null },
    items: {
      type: [orderItemSchema],
      validate: (v) => Array.isArray(v) && v.length > 0,
    },
    subtotalAmount: { type: Number, min: 0, default: null },
    discountAmount: { type: Number, min: 0, default: 0 },
    additionalCharges: { type: Number, min: 0, default: 0 },
    deliveryCharge: { type: Number, min: 0, default: 0 },
    totalAmount: { type: Number, min: 0, default: null },
    awaitingPriceConfirmation: { type: Boolean, default: false },
    priceConfirmedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: [...ORDER_STATUS_LIST, 'Ready', 'Completed'],
      default: 'Pending',
      index: true,
    },
    adminNotes: { type: String, trim: true, maxlength: 500, default: null },
    acceptedAt: { type: Date, default: null },
    estimatedDispatchDate: { type: String, trim: true, default: null },
    expectedDeliveryDate: { type: String, trim: true, default: null },
    courierName: { type: String, trim: true, maxlength: 100, default: null },
    trackingNumber: { type: String, trim: true, maxlength: 100, default: null },
    deliveryNotes: { type: String, trim: true, maxlength: 500, default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: { razorpayPaymentId: { $type: 'string', $gt: '' } },
  }
);
orderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string', $gt: '' } },
  }
);

orderSchema.methods.toClientShape = function () {
  const orderId = this._id.toString();
  const normalizedMethod = normalizePaymentMethod(this.paymentMethod);
  const resolvedPaymentStatus =
    this.paymentStatus ||
    (normalizedMethod === 'COD' && this.totalAmount !== null
      ? 'COD Pending'
      : 'Pending');

  return {
    id: orderId,
    user_id: this.userId?.toString() ?? null,
    order_reference: this.orderReference,
    customer_name: this.customerName,
    customer_phone: this.customerPhone,
    customer_email: this.customerEmail ?? null,
    delivery_address: this.deliveryAddress,
    city: this.city,
    pincode: this.pincode,
    order_notes: this.orderNotes,
    payment_method: normalizedMethod,
    payment_status: resolvedPaymentStatus,
    payment_transaction_ref:
      this.paymentTransactionRef ?? this.razorpayPaymentId ?? null,
    razorpay_order_id: this.razorpayOrderId ?? null,
    razorpay_payment_id: this.razorpayPaymentId ?? null,
    razorpay_signature_verified: Boolean(this.razorpaySignatureVerified),
    payment_verified_at: this.paymentVerifiedAt
      ? this.paymentVerifiedAt.toISOString()
      : null,
    payment_failure_reason: this.paymentFailureReason ?? null,
    items: (this.items || []).map((item) => ({
      id: item._id.toString(),
      order_id: orderId,
      product_id: item.productId.toString(),
      product_category: item.productCategory,
      product_name: item.productName,
      product_image: item.productImage,
      quantity: item.quantity,
      original_unit_price: item.originalUnitPrice ?? item.unitPrice,
      unit_price: item.unitPrice,
      line_total: item.lineTotal,
      customisation: item.customisation,
    })),
    subtotal_amount: this.subtotalAmount ?? this.totalAmount ?? null,
    discount_amount: Number(this.discountAmount ?? 0),
    additional_charges: Number(this.additionalCharges ?? 0),
    delivery_charge: Number(this.deliveryCharge ?? 0),
    total_amount: this.totalAmount,
    awaiting_price_confirmation: Boolean(
      this.awaitingPriceConfirmation || this.totalAmount === null
    ),
    price_confirmed_at: this.priceConfirmedAt
      ? this.priceConfirmedAt.toISOString()
      : null,
    status: normalizeOrderStatus(this.status),
    is_persisted_to_db: true,
    admin_notes: this.adminNotes,
    accepted_at: this.acceptedAt ? this.acceptedAt.toISOString() : null,
    estimated_dispatch_date: this.estimatedDispatchDate ?? null,
    expected_delivery_date: this.expectedDeliveryDate ?? null,
    courier_name: this.courierName ?? null,
    tracking_number: this.trackingNumber ?? null,
    delivery_notes: this.deliveryNotes ?? null,
    status_history: Array.isArray(this.statusHistory)
      ? this.statusHistory.map((h) => ({
          status: normalizeOrderStatus(h.status),
          note: h.note ?? '',
          updated_at: h.updatedAt ? h.updatedAt.toISOString() : new Date().toISOString(),
        }))
      : [],
    created_at: this.createdAt?.toISOString() ?? new Date().toISOString(),
    updated_at: this.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
};

export const Order = mongoose.model('Order', orderSchema);
