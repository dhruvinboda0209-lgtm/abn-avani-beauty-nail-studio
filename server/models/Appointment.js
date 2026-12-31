import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema(
  {
    bookingReference: { type: String, required: true, unique: true, trim: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    customerPhone: { type: String, required: true, trim: true, maxlength: 15 },
    customerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    customerAddress: {
      type: String,
      required: true,
      trim: true,
      minlength: 8,
      maxlength: 300,
    },
    // Optional legacy field preserved for existing records without restricting new bookings
    location: {
      type: String,
      enum: ['Rajkot', 'Tankara', 'Morbi', null],
      default: null,
    },
    appointmentCategory: {
      type: String,
      required: true,
      enum: ['Hair Styling', 'Nail Extensions', 'Makeup', 'Other Services'],
      index: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    serviceTitleSnapshot: { type: String, required: true, trim: true, maxlength: 140 },
    designTitleSnapshot: { type: String, trim: true, maxlength: 140, default: null },
    appointmentDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    timeSlot: { type: String, required: true, trim: true, maxlength: 30 },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'rejected', 'completed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    adminNotes: { type: String, trim: true, maxlength: 500, default: null },
  },
  { timestamps: true }
);

// Prevent conflicting concurrent bookings for the same service, date & time slot
appointmentSchema.index(
  { appointmentCategory: 1, appointmentDate: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } },
  }
);

appointmentSchema.methods.toClientShape = function () {
  return {
    id: this._id.toString(),
    user_id: this.userId?.toString() ?? null,
    booking_reference: this.bookingReference,
    customer_name: this.customerName,
    customer_phone: this.customerPhone,
    customer_email: this.customerEmail ?? '',
    customer_address: this.customerAddress ?? '',
    location: this.location ?? null,
    appointment_category: this.appointmentCategory,
    service_id: this.serviceId ? this.serviceId.toString() : null,
    service_title_snapshot: this.serviceTitleSnapshot,
    design_title_snapshot: this.designTitleSnapshot,
    appointment_date: this.appointmentDate,
    time_slot: this.timeSlot,
    message: this.message || null,
    status: this.status,
    cancellation_requested: false,
    cancellation_reason: null,
    admin_notes: this.adminNotes,
    created_at: this.createdAt?.toISOString() ?? new Date().toISOString(),
    updated_at: this.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
};

export const Appointment = mongoose.model('Appointment', appointmentSchema);
