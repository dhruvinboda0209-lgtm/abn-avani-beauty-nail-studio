import mongoose from 'mongoose';

const paymentSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    existingOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: null,
    },
    amountPaise: { type: Number, required: true, min: 100 },
    currency: { type: String, default: 'INR' },
    customerSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    verifiedItems: { type: [mongoose.Schema.Types.Mixed], default: [] },
    billSummary: { type: mongoose.Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'cancelled'],
      default: 'created',
      index: true,
    },
    razorpayPaymentId: { type: String, default: null },
    failureReason: { type: String, default: null },
    createdOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
  },
  { timestamps: true }
);

paymentSessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

export const PaymentSession = mongoose.model(
  'PaymentSession',
  paymentSessionSchema
);
