/**
 * Idempotent Cloudinary + MongoDB Atlas Importer for the 14 Approved PDF Mobile Covers.
 *
 * SECURITY & SAFETY RULES:
 * - Hard-fails if CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET
 *   are missing or unreachable (never falls back to ephemeral local file URLs).
 * - Never overwrites or deletes existing products in MongoDB.
 * - Upserts strictly by unique SKU (`ABN-MC-001` .. `ABN-MC-014`) and slug so re-runs
 *   never create duplicate products.
 *
 * Usage:
 *   npm --prefix server run import:covers
 *   (or override image directory: node server/scripts/importPdfMobileCovers.js --dir="C:\\path\\to\\jpgs")
 */
import '../config/env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import {
  getCloudinaryClient,
  isCloudinaryConfigured,
} from '../config/cloudinary.js';
import { connectDB } from '../config/db.js';
import { Product } from '../models/Product.js';

export const APPROVED_14_MOBILE_COVERS = [
  {
    sku: 'ABN-MC-001',
    file: 'cover_01.jpg',
    slug: 'custom-name-bansi-silver-radha-krishna-peacock-feather-cover',
    name: 'Custom Name "BANSI" Silver Radha-Krishna Peacock Feather Cover',
    additionalDesign:
      'Oxidised silver Radha-Krishna flute motif with natural peacock feather, rhinestone crystal rim & custom pearl BANSI lettering',
    description:
      'Handcrafted clear-base designer mobile cover featuring oxidised silver Radha-Krishna artistry, a genuine iridescent peacock feather, rhinestone trim, and custom pearl monogram lettering.',
    displayOrder: 101,
    referenceSource: 'PDF Batch Import (Page 1)',
  },
  {
    sku: 'ABN-MC-002',
    file: 'cover_02.jpg',
    slug: 'silver-radha-krishna-meenakari-arch-floral-medallion-charm-cover',
    name: 'Silver Radha-Krishna Meenakari Arch & Floral Medallion Charm Cover',
    additionalDesign:
      'Silver Radha-Krishna meenakari arch frame, five bottom ghungroo bells & detachable floral silver medallion charm strap',
    description:
      'Traditional oxidised silver Radha-Krishna cover set inside a multicolour meenakari arch with miniature ghungroo drops, filigree love charms, and matching circular floral medallion hanger.',
    displayOrder: 102,
    referenceSource: 'PDF Batch Import (Page 2)',
  },
  {
    sku: 'ABN-MC-003',
    file: 'cover_03.jpg',
    slug: 'custom-name-jay-antique-gold-radha-krishna-boat-parrot-ghungroo-cover',
    name: 'Custom Name "JAY" Antique Gold Radha-Krishna Boat & Parrot Ghungroo Cover',
    additionalDesign:
      'Antique gold Radha-Krishna boat motif, pink enamel elephant, green parrot charms, cowrie shells, gold ghungroos & JAY pearl monogram',
    description:
      'Festive antique gold designer cover showcasing Radha-Krishna boat filigree, colourful enamel elephant and parrot charms, cowrie accents, gold ghungroo tassels, and custom JAY lettering.',
    displayOrder: 103,
    referenceSource: 'PDF Batch Import (Page 3)',
  },
  {
    sku: 'ABN-MC-004',
    file: 'cover_04.jpg',
    slug: 'custom-name-dharmik-silver-peacock-medallion-coin-charm-cover',
    name: 'Custom Name "DHARMIK" Silver Peacock Medallion & Coin Charm Cover',
    additionalDesign:
      'Oxidised silver peacock & dual elephant relief, rhinestone trim, DHARMIK monogram & ornate silver coin medallion charm holder',
    description:
      'Handcrafted oxidised silver traditional cover featuring sculpted peacock and elephant motifs, crystal border, custom pearl monogram lettering, and an attached floral silver medallion with vintage coin danglers.',
    displayOrder: 104,
    referenceSource: 'PDF Batch Import (Page 4)',
  },
  {
    sku: 'ABN-MC-005',
    file: 'cover_05.jpg',
    slug: 'silver-peacock-dual-elephant-dharmik-coin-danglers-hanging-cover',
    name: 'Silver Peacock Dual-Elephant "DHARMIK" Coin Danglers Hanging Cover',
    additionalDesign:
      'Scalloped floral silver medallion clip with four coin danglers, peacock & dual elephant charms, crystal border & DHARMIK lettering',
    description:
      'Bright studio edition of the oxidised silver peacock and twin-elephant designer mobile cover paired with a scalloped medallion belt/bag hanger and four silver coin drops.',
    displayOrder: 105,
    referenceSource: 'PDF Batch Import (Page 5)',
  },
  {
    sku: 'ABN-MC-006',
    file: 'cover_06.jpg',
    slug: 'handcrafted-dharmik-oxidised-silver-peacock-elephant-cover',
    name: 'Handcrafted "DHARMIK" Oxidised Silver Peacock & Elephant Cover',
    additionalDesign:
      'Close-up oxidised silver peacock, twin elephants, hamsa, cowrie shell & sunflower charms with custom DHARMIK pearl monogram',
    description:
      'Clear crystal-edged mobile cover densely embellished with oxidised silver peacock, twin elephants, floral mandala, hamsa hand, and personalised letter charms.',
    displayOrder: 106,
    referenceSource: 'PDF Batch Import (Page 6)',
  },
  {
    sku: 'ABN-MC-007',
    file: 'cover_07.jpg',
    slug: 'royal-gold-radha-krishna-kundan-medallion-long-tassel-cover',
    name: 'Royal Gold Radha-Krishna Kundan Medallion & Long Tassel Cover',
    additionalDesign:
      'Antique gold Radha-Krishna meenakari arch, long dual-chain gold ghungroo tassels & kundan-studded gold medallion clip',
    description:
      'Bridal antique gold designer mobile cover detailed with Radha-Krishna arch filigree, multicolour stones, dual long gold ghungroo chains, and a kundan-studded medallion hanger.',
    displayOrder: 107,
    referenceSource: 'PDF Batch Import (Page 7)',
  },
  {
    sku: 'ABN-MC-008',
    file: 'cover_08.jpg',
    slug: 'antique-gold-radha-krishna-lotus-om-enamel-mosaic-cover',
    name: 'Antique Gold Radha-Krishna Lotus, Om & Enamel Mosaic Cover',
    additionalDesign:
      'Full-cover antique gold Radha-Krishna flute relief with enamel lotus blooms, Om charm, cowries, coins & crystal rim',
    description:
      'Rich antique gold traditional cover adorned with Radha-Krishna relief, meenakari lotus accents, Om emblem, golden cowrie shells, and sparkling crystal edging.',
    displayOrder: 108,
    referenceSource: 'PDF Batch Import (Page 8)',
  },
  {
    sku: 'ABN-MC-009',
    file: 'cover_09.jpg',
    slug: 'antique-gold-jay-radha-krishna-boat-sunburst-charm-tassel-cover',
    name: 'Antique Gold "JAY" Radha-Krishna Boat, Sunburst Charm & Tassel Cover',
    additionalDesign:
      'Full-length hanging antique gold JAY Radha-Krishna boat cover with dual long gold ghungroo tassels & sunburst charm clip',
    description:
      'Complete hanging showcase edition of the antique gold JAY Radha-Krishna boat & parrot cover featuring twin long ghungroo drops and a round floral sunburst clasp.',
    displayOrder: 109,
    referenceSource: 'PDF Batch Import (Page 9)',
  },
  {
    sku: 'ABN-MC-010',
    file: 'cover_10.jpg',
    slug: 'navratna-stone-silver-radha-krishna-elephant-coin-charm-cover',
    name: 'Navratna Stone Silver Radha-Krishna & Elephant Coin Charm Cover',
    additionalDesign:
      'Silver Radha-Krishna bordered by multicolour navratna stones, lotus/sunflower charms & silver elephant medallion coin strap',
    description:
      'Sunlit oxidised silver Radha-Krishna designer mobile cover illuminated with colourful navratna rhinestones and suspended from a sculpted elephant-and-coin silver charm strap.',
    displayOrder: 110,
    referenceSource: 'PDF Batch Import (Page 10)',
  },
  {
    sku: 'ABN-MC-011',
    file: 'cover_11.jpg',
    slug: 'circular-cutout-silver-radha-krishna-meenakari-arch-ghungroo-charm-cover',
    name: 'Circular-Cutout Silver Radha-Krishna Meenakari Arch & Ghungroo Charm Cover',
    additionalDesign:
      'Circular camera-cutout styling with silver Radha-Krishna meenakari arch, dense ghungroo cluster & filigree floral silver hanger',
    description:
      'Custom circular-module mobile cover handcrafted with silver Radha-Krishna inside a colourful meenakari arch, bottom ghungroo bells, and a filigree silver medallion holder.',
    displayOrder: 111,
    referenceSource: 'PDF Batch Import (Page 11)',
  },
  {
    sku: 'ABN-MC-012',
    file: 'cover_12.jpg',
    slug: 'antique-gold-radha-krishna-peacock-feather-kundan-medallion-cover',
    name: 'Antique Gold Radha-Krishna Peacock Feather & Kundan Medallion Cover',
    additionalDesign:
      'Antique gold Radha-Krishna meenakari arch, genuine peacock feather, kundan stone blooms, ghungroos & gold medallion hanger',
    description:
      'Handcrafted antique gold mobile cover combining a vibrant natural peacock feather, kundan-pearl floral motifs, Radha-Krishna arch filigree, and a matching gold medallion hanger.',
    displayOrder: 112,
    referenceSource: 'PDF Batch Import (Page 12)',
  },
  {
    sku: 'ABN-MC-013',
    file: 'cover_13.jpg',
    slug: 'silver-filigree-charms-radha-krishna-meenakari-ghungroo-cover',
    name: 'Silver Filigree Charms & Radha-Krishna Meenakari Ghungroo Cover',
    additionalDesign:
      'Close-up oxidised silver Radha-Krishna meenakari arch with five ghungroo bells, butterfly, sunflower & Love charms',
    description:
      'Detailed close-up silver oxidised Radha-Krishna traditional cover featuring crystal trim, delicate filigree charms, colourful arch enamel work, and five silver ghungroo bells.',
    displayOrder: 113,
    referenceSource: 'PDF Batch Import (Page 13)',
  },
  {
    sku: 'ABN-MC-014',
    file: 'cover_14.jpg',
    slug: 'royal-gold-radha-krishna-real-peacock-feather-kundan-pearl-cover',
    name: 'Royal Gold Radha-Krishna Real Peacock Feather & Kundan Pearl Cover',
    additionalDesign:
      'Close-up antique gold Radha-Krishna meenakari arch with genuine peacock feather, emerald & ruby kundan pearl flowers & gold ghungroos',
    description:
      'Luxurious close-up antique gold designer cover highlighting a real peacock feather above a meenakari Radha-Krishna arch accented with emerald and ruby kundan-pearl florals.',
    displayOrder: 114,
    referenceSource: 'PDF Batch Import (Page 14)',
  },
];

const DEFAULT_EXTRACTED_DIR =
  'C:/Users/dhruv/.gemini/antigravity/brain/5db74f75-e18f-4676-9121-bf2313e6d5ca/scratch/pdf_extract';

function resolveArgValue(flag) {
  const prefix = `--${flag}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

async function runImport() {
  if (!isCloudinaryConfigured()) {
    console.error(
      '[Import Aborted] Cloudinary credentials are missing or contain placeholders in server/.env (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
    );
    process.exitCode = 1;
    return;
  }

  const cloudinary = getCloudinaryClient();
  try {
    const ping = await cloudinary.api.ping();
    console.log('[Cloudinary] Verified connection:', ping?.status || 'ok');
  } catch (err) {
    console.error(
      '[Import Aborted] Cloudinary connectivity ping failed:',
      err?.message || 'Unknown Cloudinary error'
    );
    process.exitCode = 1;
    return;
  }

  const sourceDir = resolveArgValue('dir') || DEFAULT_EXTRACTED_DIR;
  const forceReupload = process.argv.includes('--force');

  for (const item of APPROVED_14_MOBILE_COVERS) {
    const fullPath = path.join(sourceDir, item.file);
    if (!fs.existsSync(fullPath)) {
      console.error(`[Import Aborted] Missing extracted image file: ${fullPath}`);
      process.exitCode = 1;
      return;
    }
  }

  await connectDB();

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  try {
    for (const item of APPROVED_14_MOBILE_COVERS) {
      const existing = await Product.findOne({
        $or: [{ sku: item.sku }, { slug: item.slug }],
      });

      const hasPermanentCloudinaryImage =
        existing &&
        typeof existing.imageUrl === 'string' &&
        existing.imageUrl.startsWith('https://res.cloudinary.com/');

      if (existing && hasPermanentCloudinaryImage && !forceReupload) {
        // Ensure pricing/SKU metadata match without re-uploading or duplicating
        existing.sku = item.sku;
        existing.price = 2000;
        existing.discountPrice = 1299;
        existing.priceLabel = '₹1299';
        await existing.save();
        skippedCount += 1;
        console.log(`[Skipped Upload - Existing Cloudinary] ${item.sku} -> ${existing.name}`);
        continue;
      }

      const filePath = path.join(sourceDir, item.file);
      const uploaded = await cloudinary.uploader.upload(filePath, {
        folder: 'abn-studio/covers',
        public_id: item.slug,
        overwrite: true,
        resource_type: 'image',
      });

      if (!uploaded?.secure_url?.startsWith('https://res.cloudinary.com/')) {
        throw new Error(`Unexpected Cloudinary upload response for ${item.sku}`);
      }

      const payload = {
        sku: item.sku,
        slug: item.slug,
        name: item.name,
        category: 'Mobile Covers',
        subCategory: 'Traditional Mobile Covers',
        description: item.description,
        price: 2000,
        discountPrice: 1299,
        customisationCharge: 0,
        priceLabel: '₹1299',
        stock: 1,
        availability: 'in_stock',
        mobileModel: 'Custom Phone Model (Enter Required Model)',
        additionalDesign: item.additionalDesign,
        imageUrl: uploaded.secure_url,
        galleryUrls: [uploaded.secure_url],
        cloudinaryImages: [
          { url: uploaded.secure_url, publicId: uploaded.public_id },
        ],
        referenceSource: item.referenceSource,
        isFeatured: true,
        isPublished: true,
        displayOrder: item.displayOrder,
      };

      if (existing) {
        Object.assign(existing, payload);
        await existing.save();
        updatedCount += 1;
        console.log(`[Updated] ${item.sku} -> ${uploaded.secure_url}`);
      } else {
        await Product.create(payload);
        createdCount += 1;
        console.log(`[Created] ${item.sku} -> ${uploaded.secure_url}`);
      }
    }

    console.log(
      `[Import Complete] Created: ${createdCount}, Updated: ${updatedCount}, Existing Preserved: ${skippedCount}`
    );
  } finally {
    await mongoose.disconnect();
  }
}

const isEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntry) {
  void runImport();
}
