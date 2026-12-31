import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 30, default: 'Home' },
    recipientName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 15 },
    addressLine: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 15,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['customer', 'staff', 'admin'],
      default: 'customer',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    termsAccepted: { type: Boolean, default: false },
    termsAcceptedAt: { type: Date, default: null },
    addresses: { type: [addressSchema], default: [] },
    resetPasswordTokenHash: { type: String, default: null, select: false },
    resetPasswordExpiresAt: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

userSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: 'string', $gt: '' } },
  }
);

userSchema.methods.toSafeProfile = function () {
  return {
    id: this._id.toString(),
    full_name: this.fullName,
    email: this.email,
    phone: this.phone,
    role: this.role,
    is_active: this.isActive !== false,
    created_at: this.createdAt?.toISOString() ?? new Date().toISOString(),
    updated_at: this.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
};

userSchema.methods.toSafeAddresses = function () {
  const uid = this._id.toString();
  return (this.addresses || []).map((addr) => ({
    id: addr._id.toString(),
    user_id: uid,
    label: addr.label,
    recipient_name: addr.recipientName,
    phone: addr.phone,
    address_line: addr.addressLine,
    city: addr.city,
    pincode: addr.pincode,
    is_default: addr.isDefault,
    created_at: addr.createdAt?.toISOString() ?? new Date().toISOString(),
    updated_at: addr.updatedAt?.toISOString() ?? new Date().toISOString(),
  }));
};

export const User = mongoose.model('User', userSchema);
