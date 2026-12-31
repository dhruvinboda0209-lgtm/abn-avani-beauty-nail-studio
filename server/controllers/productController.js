import { BusinessSettings } from '../models/BusinessSettings.js';
import { Product } from '../models/Product.js';
import { Service } from '../models/Service.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getPublicProducts(req, res, next) {
  try {
    const filter = { isPublished: true };
    const { category, featured, search } = req.query;

    if (category === 'Press-On Nails' || category === 'Mobile Covers') {
      filter.category = category;
    }
    if (featured === 'true') {
      filter.isFeatured = true;
    }
    if (typeof search === 'string' && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { description: rx }, { additionalDesign: rx }];
    }

    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(String(req.query.limit || '50'), 10) || 50)
    );
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      Product.find(filter)
        .sort({ displayOrder: 1, createdAt: 1 })
        .skip(skip)
        .limit(limit),
      Product.countDocuments(filter),
    ]);

    return res.json({
      ok: true,
      products: docs.map((doc) => doc.toClientShape()),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicProductBySlug(req, res, next) {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const doc = await Product.findOne({ slug, isPublished: true });
    if (!doc) {
      return res.status(404).json({
        ok: false,
        message: 'Product not found.',
      });
    }
    return res.json({
      ok: true,
      product: doc.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicServices(_req, res, next) {
  try {
    const docs = await Service.find({ isPublished: true }).sort({
      displayOrder: 1,
      createdAt: 1,
    });
    return res.json({
      ok: true,
      services: docs.map((doc) => doc.toClientShape()),
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicSettings(_req, res, next) {
  try {
    let settings = await BusinessSettings.findOne({ key: 'default' });
    if (!settings) {
      settings = await BusinessSettings.create({ key: 'default' });
    }
    return res.json({
      ok: true,
      settings: settings.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}
