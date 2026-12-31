import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    appointmentCategory: {
      type: String,
      required: true,
      enum: ['Hair Styling', 'Nail Extensions', 'Makeup', 'Other Services'],
      index: true,
    },
    subCategory: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    price: { type: Number, min: 0, default: null },
    priceLabel: { type: String, trim: true, default: null },
    durationMinutes: { type: Number, min: 15, default: 60 },
    availableLocations: {
      type: [String],
      enum: ['Rajkot', 'Tankara', 'Morbi'],
      default: ['Rajkot', 'Tankara', 'Morbi'],
    },
    imageUrl: { type: String, trim: true, default: null },
    isFeatured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

serviceSchema.methods.toClientShape = function () {
  return {
    id: this._id.toString(),
    slug: this.slug,
    name: this.name,
    appointment_category: this.appointmentCategory,
    sub_category: this.subCategory,
    description: this.description,
    price: this.price,
    price_label: this.priceLabel,
    duration_minutes: this.durationMinutes,
    available_locations: this.availableLocations,
    image_url: this.imageUrl,
    is_featured: this.isFeatured,
    is_published: this.isPublished,
    display_order: this.displayOrder,
    created_at: this.createdAt?.toISOString() ?? new Date().toISOString(),
    updated_at: this.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
};

export const Service = mongoose.model('Service', serviceSchema);
