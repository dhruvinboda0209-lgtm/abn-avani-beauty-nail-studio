/**
 * Idempotent MongoDB Catalog & Studio Services Seeder for ABN Studio.
 * Inserts official product portfolio (Press-On Nails & Traditional Mobile Covers),
 * Salon Services (Rajkot, Tankara, Morbi), and default BusinessSettings without duplicates.
 *
 * Usage:
 *   npm run seed
 */
import '../config/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Appointment } from '../models/Appointment.js';
import { BusinessSettings } from '../models/BusinessSettings.js';
import { Product } from '../models/Product.js';
import { Service } from '../models/Service.js';

const SEED_PRODUCTS = [
  {
    slug: 'blush-rose-velvet-bow-press-on-nails',
    name: 'Blush Rose Velvet Bow & Pearl Press-On Set',
    category: 'Press-On Nails',
    subCategory: 'Bridal Press-On Nails',
    description:
      'Reusable blush-pink magnetic cat-eye press-on nail set handcrafted with sculpted metallic 3D ribbon bows, delicate micro-pearls, and fine textured tips.',
    price: null,
    customisationCharge: 0,
    priceLabel: 'Price on Enquiry',
    stock: 1,
    availability: 'made_to_order',
    availableColours: ['Pink', 'Nude', 'White', 'Custom Colour'],
    availableDesigns: ['Bridal', 'Pearl', 'Minimal', 'Custom Design'],
    availableShapes: ['Almond', 'Oval', 'Coffin/Ballerina', 'Square', 'Round', 'Stiletto'],
    imageUrl: '/images/nails/blush-pink-bow-cat-eye-nails.webp',
    galleryUrls: ['/images/nails/blush-pink-bow-cat-eye-nails.webp'],
    referenceSource: 'ABN Studio Reference Portfolio (PDF Page 1)',
    isFeatured: true,
    isPublished: true,
    displayOrder: 1,
  },
  {
    slug: 'champagne-gold-leaf-cat-eye-press-on-nails',
    name: 'Champagne Gold Leaf Cat-Eye Press-On Set',
    category: 'Press-On Nails',
    subCategory: 'Premium Press-On Nails',
    description:
      'Luminous champagne-gold velvet cat-eye press-on nails accented with hand-painted metallic botanical leaf foil and delicate 3D pearl clusters.',
    price: null,
    customisationCharge: 0,
    priceLabel: 'Price on Enquiry',
    stock: 1,
    availability: 'made_to_order',
    availableColours: ['Nude', 'Pink', 'Brown', 'Custom Colour'],
    availableDesigns: ['Floral', 'Pearl', 'Glitter', 'Bridal', 'Custom Design'],
    availableShapes: ['Almond', 'Oval', 'Coffin/Ballerina', 'Square', 'Round', 'Stiletto'],
    imageUrl: '/images/nails/champagne-gold-leaf-cat-eye-nails.webp',
    galleryUrls: [
      '/images/nails/champagne-gold-leaf-cat-eye-nails.webp',
      '/images/nails/champagne-gold-leaf-cat-eye-detail.webp',
    ],
    referenceSource: 'ABN Studio Reference Portfolio (PDF Pages 2–3)',
    isFeatured: true,
    isPublished: true,
    displayOrder: 2,
  },
  {
    slug: 'terracotta-swirl-gold-shimmer-press-on-nails',
    name: 'Terracotta Swirl & Gold Dust Press-On Set',
    category: 'Press-On Nails',
    subCategory: 'Cat-Eye Press-On Nails',
    description:
      'Warm terracotta and blush-nude press-on nail set detailed with crisp ivory swirls, micro rhinestones, and champagne gold glitter fade.',
    price: null,
    customisationCharge: 0,
    priceLabel: 'Price on Enquiry',
    stock: 1,
    availability: 'made_to_order',
    availableColours: ['Brown', 'Nude', 'Red', 'Pink', 'Custom Colour'],
    availableDesigns: ['French Tips', 'Glitter', 'Minimal', 'Custom Design'],
    availableShapes: ['Almond', 'Coffin/Ballerina', 'Oval', 'Square', 'Round', 'Stiletto'],
    imageUrl: '/images/nails/terracotta-swirl-glitter-nails.webp',
    galleryUrls: ['/images/nails/terracotta-swirl-glitter-nails.webp'],
    referenceSource: 'ABN Studio Reference Portfolio (PDF Page 4)',
    isFeatured: true,
    isPublished: true,
    displayOrder: 3,
  },
  {
    slug: 'french-pearl-almond-press-on-nails',
    name: 'Classic Ivory French & Micro-Pearl Almond Set',
    category: 'Press-On Nails',
    subCategory: 'Simple Press-On Nails',
    description:
      'Sheer milky blush almond press-on nails finished with crisp ivory French tips, micro-pearl arches, and fine champagne gold accents.',
    price: null,
    customisationCharge: 0,
    priceLabel: 'Price on Enquiry',
    stock: 1,
    availability: 'made_to_order',
    availableColours: ['Pink', 'Nude', 'White', 'Custom Colour'],
    availableDesigns: ['French Tips', 'Pearl', 'Bridal', 'Minimal', 'Custom Design'],
    availableShapes: ['Almond', 'Oval', 'Coffin/Ballerina', 'Square', 'Round', 'Stiletto'],
    imageUrl: '/images/nails/french-pearl-almond-press-on.jpg',
    galleryUrls: ['/images/nails/french-pearl-almond-press-on.jpg'],
    referenceSource: 'ABN Studio Press-On Lookbook',
    isFeatured: true,
    isPublished: true,
    displayOrder: 4,
  },
  {
    slug: 'mocha-velvet-cat-eye-coffin-press-on-nails',
    name: 'Mocha Velvet Cat-Eye & Gold Swirl Coffin Set',
    category: 'Press-On Nails',
    subCategory: 'Cat-Eye Press-On Nails',
    description:
      'Rich espresso-mocha magnetic cat-eye coffin press-on nails accented with delicate hand-drawn champagne gold chrome ribbons.',
    price: null,
    customisationCharge: 0,
    priceLabel: 'Price on Enquiry',
    stock: 1,
    availability: 'made_to_order',
    availableColours: ['Brown', 'Black', 'Nude', 'Custom Colour'],
    availableDesigns: ['Chrome', 'Glitter', 'Minimal', 'Custom Design'],
    availableShapes: ['Coffin/Ballerina', 'Almond', 'Stiletto', 'Square', 'Oval', 'Round'],
    imageUrl: '/images/nails/mocha-chrome-coffin-press-on.jpg',
    galleryUrls: ['/images/nails/mocha-chrome-coffin-press-on.jpg'],
    referenceSource: 'ABN Studio Press-On Lookbook',
    isFeatured: true,
    isPublished: true,
    displayOrder: 5,
  },
  {
    slug: 'oxidised-silver-radha-krishna-traditional-cover',
    name: 'Oxidised Silver Radha-Krishna Traditional Cover',
    category: 'Mobile Covers',
    subCategory: 'Traditional Mobile Covers',
    description: 'Handcrafted oxidised silver traditional designer mobile case.',
    price: null,
    customisationCharge: 0,
    stock: 1,
    availability: 'in_stock',
    mobileModel: 'Custom Phone Model (Enter Required Model)',
    additionalDesign: 'Oxidised Silver Radha-Krishna Traditional Design',
    imageUrl: '/images/covers/silver-radha-krishna-traditional-cover.webp',
    galleryUrls: ['/images/covers/silver-radha-krishna-traditional-cover.webp'],
    referenceSource: 'ABN Designer Cover Archive (PDF Page 5)',
    isFeatured: true,
    isPublished: true,
    displayOrder: 1,
  },
  {
    slug: 'personalized-name-silver-peacock-elephant-cover',
    name: 'Personalized Name Silver Peacock & Elephant Cover',
    category: 'Mobile Covers',
    subCategory: 'Traditional Mobile Covers',
    description: 'Personalized name oxidised silver peacock & elephant traditional cover.',
    price: null,
    customisationCharge: 0,
    stock: 1,
    availability: 'in_stock',
    mobileModel: 'Custom Phone Model (Enter Required Model)',
    additionalDesign: 'Custom Name Silver Peacock & Elephant Design',
    imageUrl: '/images/covers/silver-custom-name-peacock-cover.webp',
    galleryUrls: ['/images/covers/silver-custom-name-peacock-cover.webp'],
    referenceSource: 'ABN Designer Cover Archive (PDF Page 6)',
    isFeatured: true,
    isPublished: true,
    displayOrder: 2,
  },
  {
    slug: 'antique-gold-radha-krishna-lotus-ghungroo-cover',
    name: 'Antique Gold Radha-Krishna & Lotus Ghungroo Cover',
    category: 'Mobile Covers',
    subCategory: 'Traditional Mobile Covers',
    description: 'Antique gold lotus & ghungroo handcrafted traditional mobile case.',
    price: null,
    customisationCharge: 0,
    stock: 1,
    availability: 'in_stock',
    mobileModel: 'Custom Phone Model (Enter Required Model)',
    additionalDesign: 'Antique Gold Radha-Krishna & Ghungroo Design',
    imageUrl: '/images/covers/golden-radha-krishna-ghungroo-cover.webp',
    galleryUrls: ['/images/covers/golden-radha-krishna-ghungroo-cover.webp'],
    referenceSource: 'ABN Designer Cover Archive (PDF Page 7)',
    isFeatured: true,
    isPublished: true,
    displayOrder: 3,
  },
  {
    slug: 'royal-rose-silk-gold-mandala-ghungroo-cover',
    name: 'Royal Rose Silk & Gold Mandala Ghungroo Cover',
    category: 'Mobile Covers',
    subCategory: 'Traditional Mobile Covers',
    description: 'Dusty-rose raw silk & pearl-studded gold mandala ghungroo case.',
    price: null,
    customisationCharge: 0,
    stock: 1,
    availability: 'in_stock',
    mobileModel: 'Custom Phone Model (Enter Required Model)',
    additionalDesign: 'Rose Silk & Gold Filigree Mandala Ghungroo Design',
    imageUrl: '/images/covers/royal-gold-mandala-traditional-cover.jpg',
    galleryUrls: ['/images/covers/royal-gold-mandala-traditional-cover.jpg'],
    referenceSource: 'ABN Designer Cover Lookbook',
    isFeatured: true,
    isPublished: true,
    displayOrder: 4,
  },
];

const DEPRECATED_SERVICE_SLUGS = [
  'bridal-hair-styling-draping',
  'party-occasion-hair-styling',
  'hair-wash-blowdry-care',
  'gel-nail-extensions-appointment',
  'acrylic-nail-extensions-appointment',
  'bridal-nail-extensions-art-appointment',
  'bridal-makeup',
  'engagement-makeup',
  'basic-makeup',
];

const SEED_SERVICES = [
  {
    slug: 'curls',
    name: 'Curls',
    appointmentCategory: 'Hair Styling',
    subCategory: 'Curls',
    description:
      'Beautiful curls and soft waves styled for everyday looks, parties and special occasions.',
    durationMinutes: 60,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: true,
    isPublished: true,
    displayOrder: 1,
  },
  {
    slug: 'hair-straightening',
    name: 'Hair Straightening',
    appointmentCategory: 'Hair Styling',
    subCategory: 'Hair Straightening',
    description:
      'Smooth, sleek and professionally styled straight hair for a polished look.',
    durationMinutes: 60,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 2,
  },
  {
    slug: 'bun-and-braid',
    name: 'Bun & Braid',
    appointmentCategory: 'Hair Styling',
    subCategory: 'Bun & Braid',
    description:
      'Elegant hair buns and creative braid hairstyles for bridal functions, parties and special occasions.',
    durationMinutes: 75,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 3,
  },
  {
    slug: 'bridal-nail-extensions',
    name: 'Bridal Nail Extensions',
    appointmentCategory: 'Nail Extensions',
    subCategory: 'Bridal Nail Extensions',
    description:
      'Elegant bridal nail extensions with premium finishes and beautiful wedding-inspired nail styling.',
    durationMinutes: 120,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: true,
    isPublished: true,
    displayOrder: 4,
  },
  {
    slug: 'cat-eye-nail-extensions',
    name: 'Cat-Eye Nail Extensions',
    appointmentCategory: 'Nail Extensions',
    subCategory: 'Cat-Eye Nail Extensions',
    description:
      'Stylish magnetic cat-eye nail extensions with a beautiful reflective finish.',
    durationMinutes: 90,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 5,
  },
  {
    slug: 'simple-nail-extensions',
    name: 'Simple Nail Extensions',
    appointmentCategory: 'Nail Extensions',
    subCategory: 'Simple Nail Extensions',
    description:
      'Minimal, clean and elegant nail extensions for everyday beauty.',
    durationMinutes: 75,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 6,
  },
  {
    slug: 'customised-nail-extensions',
    name: 'Customised Nail Extensions',
    appointmentCategory: 'Nail Extensions',
    subCategory: 'Customised Nail Extensions',
    description:
      'Personalised nail extensions with your preferred colours, shapes, patterns and designs.',
    durationMinutes: 105,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 7,
  },
  {
    slug: 'simple-makeup',
    name: 'Simple Makeup',
    appointmentCategory: 'Makeup',
    subCategory: 'Simple Makeup',
    description:
      'Natural and elegant makeup with a clean, fresh finish for everyday occasions.',
    durationMinutes: 60,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 8,
  },
  {
    slug: 'hd-makeup',
    name: 'HD Makeup',
    appointmentCategory: 'Makeup',
    subCategory: 'HD Makeup',
    description:
      'Professional high-definition makeup designed for a smooth, flawless and camera-ready finish.',
    durationMinutes: 120,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: true,
    isPublished: true,
    displayOrder: 9,
  },
  {
    slug: 'concealer-makeup',
    name: 'Concealer Makeup',
    appointmentCategory: 'Makeup',
    subCategory: 'Concealer Makeup',
    description:
      'Professional complexion-focused makeup with carefully blended concealer for an even-looking finish.',
    durationMinutes: 75,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 10,
  },
  {
    slug: 'party-makeup',
    name: 'Party Makeup',
    appointmentCategory: 'Makeup',
    subCategory: 'Party Makeup',
    description:
      'Glamorous party makeup with beautiful eye definition and a polished finish for special occasions.',
    durationMinutes: 90,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 11,
  },
  {
    slug: 'beauty-parlour-skin-grooming',
    name: 'Beauty Parlour Care & Grooming',
    appointmentCategory: 'Other Services',
    subCategory: 'Beauty Parlour Services',
    description:
      'Facial glow care, eyebrow shaping, waxing, and pre-event skin preparation.',
    durationMinutes: 60,
    availableLocations: ['Tankara', 'Morbi'],
    isFeatured: false,
    isPublished: true,
    displayOrder: 12,
  },
  {
    slug: 'custom-bridal-beauty-package',
    name: 'Custom Bridal & Event Package',
    appointmentCategory: 'Other Services',
    subCategory: 'Custom Services',
    description:
      'Tailored multi-service package combining nail extensions, hair styling, and makeup for your scheduled functions.',
    durationMinutes: 150,
    availableLocations: ['Rajkot', 'Tankara', 'Morbi'],
    isFeatured: false,
    is_published: true,
    isPublished: true,
    displayOrder: 13,
  },
];

function resolveServiceSeedImage(category) {
  if (category === 'Hair Styling') return '/images/services/hair-styling.jpg';
  if (category === 'Nail Extensions') return '/images/services/nail-extensions.jpg';
  return '/images/services/makeup-artistry.jpg';
}

async function runSeed() {
  try {
    await connectDB();
    await Appointment.syncIndexes();

    const updatedPressOnCategories = [
      'Bridal Press-On Nails',
      'Cat-Eye Press-On Nails',
      'Shimmer & Glitter Press-On Nails',
      'Simple Press-On Nails',
      'Premium Press-On Nails',
    ];

    await BusinessSettings.updateOne(
      { key: 'default' },
      {
        $setOnInsert: { key: 'default' },
        $set: { pressOnCategories: updatedPressOnCategories },
      },
      { upsert: true }
    );

    let insertedProducts = 0;
    for (const prod of SEED_PRODUCTS) {
      const res = await Product.updateOne(
        { slug: prod.slug },
        { $setOnInsert: prod },
        { upsert: true }
      );
      if (res.upsertedCount > 0) insertedProducts += 1;
    }

    // Reassign french-pearl-almond product away from removed Custom Press-On Designs category
    await Product.updateOne(
      { slug: 'french-pearl-almond-press-on-nails', subCategory: 'Custom Press-On Designs' },
      { $set: { subCategory: 'Simple Press-On Nails' } }
    );

    // Remove deprecated old service listings without modifying historical Appointment documents
    const deleteRes = await Service.deleteMany({
      slug: { $in: DEPRECATED_SERVICE_SLUGS },
    });

    let insertedServices = 0;
    let updatedServices = 0;
    for (const svc of SEED_SERVICES) {
      const seedImageUrl = svc.imageUrl || resolveServiceSeedImage(svc.appointmentCategory);
      const { is_published: _unused, ...cleanSvc } = svc;
      void _unused;
      const res = await Service.updateOne(
        { slug: svc.slug },
        {
          $set: {
            name: cleanSvc.name,
            appointmentCategory: cleanSvc.appointmentCategory,
            subCategory: cleanSvc.subCategory,
            description: cleanSvc.description,
            durationMinutes: cleanSvc.durationMinutes,
            availableLocations: cleanSvc.availableLocations,
            isFeatured: cleanSvc.isFeatured,
            isPublished: cleanSvc.isPublished,
            displayOrder: cleanSvc.displayOrder,
            imageUrl: seedImageUrl,
          },
        },
        { upsert: true }
      );
      if (res.upsertedCount > 0) {
        insertedServices += 1;
      } else if (res.modifiedCount > 0) {
        updatedServices += 1;
      }
    }

    console.log(
      `[Seed] Complete. New products: ${insertedProducts}, removed old services: ${deleteRes.deletedCount || 0}, upserted services: ${insertedServices}, updated services: ${updatedServices} (appointments, customers & orders preserved).`
    );
  } catch (err) {
    console.error('[Seed Error]', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void runSeed();
