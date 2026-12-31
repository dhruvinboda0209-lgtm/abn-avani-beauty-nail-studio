import mongoose from 'mongoose';

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true, default: null },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 40,
      default: undefined,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    category: {
      type: String,
      required: true,
      enum: ['Press-On Nails', 'Mobile Covers'],
      index: true,
    },
    subCategory: { type: String, trim: true, default: 'Custom Press-On Designs' },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    price: { type: Number, min: 0, default: null },
    discountPrice: { type: Number, min: 0, default: null },
    customisationCharge: { type: Number, min: 0, default: 0 },
    priceLabel: { type: String, trim: true, default: null },
    stock: { type: Number, required: true, min: 0, default: 0 },
    availability: {
      type: String,
      enum: ['in_stock', 'made_to_order', 'custom_order_only', 'out_of_stock'],
      default: 'in_stock',
    },
    mobileModel: { type: String, trim: true, maxlength: 100, default: 'Any Custom Model' },
    additionalDesign: { type: String, trim: true, maxlength: 200, default: '' },
    availableColours: { type: [String], default: [] },
    availableDesigns: { type: [String], default: [] },
    availableShapes: { type: [String], default: [] },
    imageUrl: { type: String, required: true, trim: true },
    galleryUrls: { type: [String], default: [] },
    cloudinaryImages: { type: [productImageSchema], default: [] },
    referenceSource: { type: String, trim: true, default: null },
    isFeatured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, isPublished: 1, displayOrder: 1 });
productSchema.index({ sku: 1 }, { unique: true, sparse: true });
productSchema.index({ name: 'text', description: 'text', additionalDesign: 'text', sku: 'text' });

productSchema.methods.toClientShape = function () {
  const effectivePrice =
    this.price !== null &&
    this.discountPrice !== null &&
    this.discountPrice !== undefined &&
    this.discountPrice < this.price
      ? this.discountPrice
      : this.price;

  const base = {
    id: this._id.toString(),
    sku: this.sku ?? null,
    slug: this.slug,
    name: this.name,
    price: this.price,
    discount_price: this.discountPrice ?? null,
    quantity: this.stock,
    image_url: this.imageUrl,
    gallery_urls: this.galleryUrls?.length ? this.galleryUrls : [this.imageUrl],
    cloudinary_images: Array.isArray(this.cloudinaryImages)
      ? this.cloudinaryImages.map((img) => ({
          url: img.url,
          publicId: img.publicId ?? null,
        }))
      : [],
    reference_source: this.referenceSource,
    is_featured: this.isFeatured,
    is_published: this.isPublished,
    display_order: this.displayOrder,
    created_at: this.createdAt?.toISOString() ?? new Date().toISOString(),
    updated_at: this.updatedAt?.toISOString() ?? new Date().toISOString(),
  };

  if (this.category === 'Mobile Covers') {
    return {
      ...base,
      category_kind: 'Mobile Covers',
      mobile_model: this.mobileModel || 'Any Custom Model',
      additional_design: this.additionalDesign || '',
    };
  }

  return {
    ...base,
    category_kind: 'Press-On Nails',
    category: this.subCategory || 'Custom Press-On Designs',
    description: this.description || '',
    customisation_charge: this.customisationCharge ?? 0,
    price_label:
      effectivePrice !== null
        ? `₹${effectivePrice}`
        : this.priceLabel || 'Price on Enquiry',
    availability: this.stock === 0 ? 'out_of_stock' : this.availability,
    available_colours: this.availableColours,
    available_designs: this.availableDesigns,
    available_shapes: this.availableShapes,
    is_illustrative: false,
  };
};

export const Product = mongoose.model('Product', productSchema);
