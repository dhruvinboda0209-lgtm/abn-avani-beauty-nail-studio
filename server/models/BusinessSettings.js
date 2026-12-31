import mongoose from 'mongoose';

const businessSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    brandName: { type: String, default: 'ABN' },
    fullBrandName: { type: String, default: 'AVANI BEAUTY AND NAIL STUDIO' },
    tagline: {
      type: String,
      default: 'Beauty, Elegance & Creativity in Every Detail.',
    },
    whatsappNumber: { type: String, default: '9974253029' },
    whatsappCountryCode: { type: String, default: '91' },
    phoneDisplay: { type: String, default: '+91 9974253029' },
    email: { type: String, default: null },
    address: { type: String, default: null },
    city: { type: String, default: 'Tankara • Rajkot • Morbi' },
    instagramHandle: { type: String, default: null },
    instagramUrl: { type: String, default: null },
    workingDays: {
      type: [String],
      default: [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday',
      ],
    },
    openingTime: { type: String, default: '10:00' },
    closingTime: { type: String, default: '20:00' },
    slotDurationMinutes: { type: Number, default: 60 },
    blockedDates: { type: [String], default: [] },
    blockedSlots: { type: mongoose.Schema.Types.Mixed, default: {} },
    pressOnCategories: {
      type: [String],
      default: [
        'Bridal Press-On Nails',
        'Cat-Eye Press-On Nails',
        'Shimmer & Glitter Press-On Nails',
        'Simple Press-On Nails',
        'Premium Press-On Nails',
        'Custom Press-On Designs',
      ],
    },
    mobileCoverCategories: {
      type: [String],
      default: ['Traditional Mobile Covers'],
    },
    deliveryChargeAmount: { type: Number, default: 50, min: 0 },
    freeDeliveryThreshold: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

businessSettingsSchema.methods.toClientShape = function () {
  return {
    id: this._id.toString(),
    brand_name: this.brandName,
    full_brand_name: this.fullBrandName,
    tagline: this.tagline,
    whatsapp_number: this.whatsappNumber,
    whatsapp_country_code: this.whatsappCountryCode,
    phone_display: this.phoneDisplay,
    email: this.email,
    address: this.address,
    city: this.city,
    instagram_handle: this.instagramHandle,
    instagram_url: this.instagramUrl,
    working_days: this.workingDays,
    opening_time: this.openingTime,
    closing_time: this.closingTime,
    slot_duration_minutes: this.slotDurationMinutes,
    blocked_dates: this.blockedDates ?? [],
    blocked_slots: this.blockedSlots ?? {},
    press_on_categories: this.pressOnCategories?.length
      ? this.pressOnCategories
      : [
          'Bridal Press-On Nails',
          'Cat-Eye Press-On Nails',
          'Shimmer & Glitter Press-On Nails',
          'Simple Press-On Nails',
          'Premium Press-On Nails',
          'Custom Press-On Designs',
        ],
    mobile_cover_categories: this.mobileCoverCategories?.length
      ? this.mobileCoverCategories
      : ['Traditional Mobile Covers'],
    delivery_charge_amount: Number(this.deliveryChargeAmount ?? 50),
    free_delivery_threshold: Number(this.freeDeliveryThreshold ?? 0),
    updated_at: this.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
};

export const BusinessSettings = mongoose.model(
  'BusinessSettings',
  businessSettingsSchema
);
