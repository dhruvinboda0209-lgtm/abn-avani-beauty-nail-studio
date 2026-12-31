import mongoose from 'mongoose';
import {
  getCloudinaryClient,
  isCloudinaryConfigured,
} from '../config/cloudinary.js';
import { hasValidImageSignature } from '../middleware/uploadMiddleware.js';
import { Appointment } from '../models/Appointment.js';
import { BusinessSettings } from '../models/BusinessSettings.js';
import {
  ORDER_STATUS_LIST,
  Order,
  PAYMENT_STATUS_LIST,
  normalizeOrderStatus,
  normalizePaymentMethod,
} from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import {
  isSmtpConfigured,
  sendOrderPriceConfirmedEmail,
  sendOrderStatusNotificationEmail,
} from '../utils/email.js';
import { computeOrderBillTotals } from '../utils/orderBilling.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function slugify(input) {
  return (
    String(input || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `item-${Date.now()}`
  );
}

const NOTIFY_ORDER_STATUSES = new Set([
  'Accepted',
  'Cancelled',
  'In Production',
  'Ready for Delivery',
  'Shipped',
  'Out for Delivery',
  'Delivered',
]);

async function maybeSendOrderNotification(order, statusLabel) {
  if (!order.customerEmail || !NOTIFY_ORDER_STATUSES.has(statusLabel)) {
    return {
      attempted: false,
      sent: false,
      reason: !order.customerEmail
        ? 'No email address saved on this order.'
        : 'Notification skipped for this stage.',
    };
  }

  if (!isSmtpConfigured()) {
    return {
      attempted: false,
      sent: false,
      reason:
        'Order saved, but customer email notification was not sent because SMTP mail settings are not configured on the server.',
    };
  }

  try {
    await sendOrderStatusNotificationEmail({
      toEmail: order.customerEmail,
      customerName: order.customerName,
      orderReference: order.orderReference,
      status: statusLabel,
      expectedDeliveryDate: order.expectedDeliveryDate,
      estimatedDispatchDate: order.estimatedDispatchDate,
      courierName: order.courierName,
      trackingNumber: order.trackingNumber,
      deliveryNotes: order.deliveryNotes,
    });
    return { attempted: true, sent: true };
  } catch (err) {
    console.error('[Email] Order notification failed:', err?.message || 'SMTP error');
    return {
      attempted: true,
      sent: false,
      reason: 'Order saved, but email notification failed to deliver.',
    };
  }
}

/* ============================================================================
 * 1. DASHBOARD OVERVIEW STATISTICS & ANALYTICS
 * ========================================================================== */
export async function getAdminDashboardStats(_req, res, next) {
  try {
    const [
      totalProducts,
      totalPressOnNails,
      totalMobileCovers,
      stockAgg,
      totalCustomers,
      totalOrders,
      pendingOrders,
      acceptedOrders,
      inProductionOrders,
      readyForDeliveryOrders,
      shippedOrders,
      outForDeliveryOrders,
      completedOrders,
      cancelledOrders,
      totalAppointments,
      pendingAppointments,
      recentOrders,
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ category: 'Press-On Nails' }),
      Product.countDocuments({ category: 'Mobile Covers' }),
      Product.aggregate([{ $group: { _id: null, totalStock: { $sum: '$stock' } } }]),
      User.countDocuments({ role: 'customer' }),
      Order.countDocuments(),
      Order.countDocuments({ status: 'Pending' }),
      Order.countDocuments({ status: 'Accepted' }),
      Order.countDocuments({ status: 'In Production' }),
      Order.countDocuments({ status: { $in: ['Ready for Delivery', 'Ready'] } }),
      Order.countDocuments({ status: 'Shipped' }),
      Order.countDocuments({ status: 'Out for Delivery' }),
      Order.countDocuments({ status: { $in: ['Delivered', 'Completed'] } }),
      Order.countDocuments({ status: 'Cancelled' }),
      Appointment.countDocuments(),
      Appointment.countDocuments({ status: 'pending' }),
      Order.find().sort({ createdAt: -1 }).limit(6),
    ]);

    return res.json({
      ok: true,
      stats: {
        totalProducts,
        totalPressOnNails,
        totalMobileCovers,
        totalStock: stockAgg[0]?.totalStock ?? 0,
        totalCustomers,
        totalOrders,
        pendingOrders,
        acceptedOrders,
        inProductionOrders,
        readyForDeliveryOrders,
        shippedOrders,
        outForDeliveryOrders,
        completedOrders,
        cancelledOrders,
        totalAppointments,
        pendingAppointments,
      },
      recentOrders: recentOrders.map((o) => o.toClientShape()),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminAnalytics(_req, res, next) {
  try {
    const [
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalProducts,
      pressOnCount,
      mobileCoverCount,
      revenueAgg,
      monthlyAgg,
      bestSellersAgg,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ status: 'Pending' }),
      Order.countDocuments({ status: { $in: ['Delivered', 'Completed'] } }),
      Order.countDocuments({ status: 'Cancelled' }),
      Product.countDocuments(),
      Product.countDocuments({ category: 'Press-On Nails' }),
      Product.countDocuments({ category: 'Mobile Covers' }),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: null, revenue: { $sum: { $ifNull: ['$totalAmount', 0] } } } },
      ]),
      Order.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            orders: { $sum: 1 },
            revenue: {
              $sum: {
                $cond: [
                  { $ne: ['$status', 'Cancelled'] },
                  { $ifNull: ['$totalAmount', 0] },
                  0,
                ],
              },
            },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 12 },
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            productName: { $first: '$items.productName' },
            productCategory: { $first: '$items.productCategory' },
            unitsSold: { $sum: '$items.quantity' },
            revenue: { $sum: { $ifNull: ['$items.lineTotal', 0] } },
          },
        },
        { $sort: { unitsSold: -1, revenue: -1 } },
        { $limit: 8 },
      ]),
    ]);

    return res.json({
      ok: true,
      analytics: {
        totalOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalProducts,
        pressOnCount,
        mobileCoverCount,
        totalRevenue: revenueAgg[0]?.revenue ?? 0,
        monthlyOrders: monthlyAgg.map((m) => ({
          month: m._id,
          orders: m.orders,
          revenue: m.revenue,
        })),
        bestSellingProducts: bestSellersAgg.map((item) => ({
          productId: item._id?.toString() ?? '',
          productName: item.productName,
          productCategory: item.productCategory,
          unitsSold: item.unitsSold,
          revenue: item.revenue,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

/* ============================================================================
 * 2. CLOUDINARY IMAGE UPLOAD / DELETE
 * ========================================================================== */
export async function uploadProductImage(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        message: 'Please attach an image file (JPG, PNG, or WebP).',
      });
    }

    if (!hasValidImageSignature(req.file.buffer)) {
      return res.status(400).json({
        ok: false,
        message:
          'Invalid image file content. Upload a genuine JPG, PNG, or WebP photograph.',
      });
    }

    const cloudinary = getCloudinaryClient();
    if (!cloudinary || !isCloudinaryConfigured()) {
      return res.status(503).json({
        ok: false,
        message:
          'Cloudinary image storage is not configured on the server yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env.',
      });
    }

    const folderInput =
      req.body?.folder === 'press-on' ? 'press-on' : 'covers';

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `abn-studio/${folderInput}`,
          resource_type: 'image',
        },
        (error, uploaded) => {
          if (error || !uploaded) {
            return reject(error || new Error('Cloudinary upload failed.'));
          }
          resolve(uploaded);
        }
      );
      stream.end(req.file.buffer);
    });

    return res.status(201).json({
      ok: true,
      url: result.secure_url,
      publicId: result.public_id,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteProductImage(req, res, next) {
  try {
    const publicId = String(req.body?.publicId || '').trim();
    if (!publicId) {
      return res.json({ ok: true });
    }

    const cloudinary = getCloudinaryClient();
    if (cloudinary && isCloudinaryConfigured()) {
      await cloudinary.uploader.destroy(publicId);
    }

    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

/* ============================================================================
 * 3. PRODUCT MANAGEMENT (PRESS-ON NAILS & MOBILE COVERS)
 * ========================================================================== */
function sanitizeImageList(rawList, fallbackSingle) {
  const list = Array.isArray(rawList) && rawList.length > 0
    ? rawList.map((u) => String(u || '').trim()).filter(Boolean)
    : fallbackSingle
      ? [String(fallbackSingle).trim()]
      : [];

  if (list.some((url) => /^data:/i.test(url))) {
    const err = new Error(
      'Base64 image blobs cannot be stored in MongoDB. Upload product images through Cloudinary instead.'
    );
    err.statusCode = 400;
    throw err;
  }

  return list;
}

function buildCloudinaryMeta(urls, existingMeta = []) {
  const map = new Map((existingMeta || []).map((m) => [m.url, m.publicId]));
  return urls
    .map((url) => {
      if (map.has(url)) return { url, publicId: map.get(url) };
      const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)\.[a-z0-9]+$/i);
      return match?.[1] ? { url, publicId: match[1] } : null;
    })
    .filter(Boolean);
}

export async function getAllAdminProducts(req, res, next) {
  try {
    const filter = {};
    if (
      req.query.category === 'Press-On Nails' ||
      req.query.category === 'Mobile Covers'
    ) {
      filter.category = req.query.category;
    }

    const docs = await Product.find(filter).sort({
      displayOrder: 1,
      createdAt: -1,
    });

    return res.json({
      ok: true,
      products: docs.map((d) => d.toClientShape()),
    });
  } catch (err) {
    next(err);
  }
}

export async function createAdminProduct(req, res, next) {
  try {
    const payload = req.body;
    const stock = Math.max(
      0,
      Number.parseInt(String(payload.quantity ?? payload.stock ?? 0), 10) || 0
    );
    const parsedPrice =
      payload.price === null || payload.price === undefined || payload.price === ''
        ? null
        : Math.max(0, Math.round(Number(payload.price)));
    const rawDiscount =
      payload.discount_price ?? payload.discountPrice;
    const parsedDiscount =
      rawDiscount === null || rawDiscount === undefined || rawDiscount === ''
        ? null
        : Math.max(0, Math.round(Number(rawDiscount)));

    if (
      parsedDiscount !== null &&
      (parsedPrice === null || parsedDiscount >= parsedPrice)
    ) {
      return res.status(400).json({
        ok: false,
        message: 'Discount price must be lower than the regular price.',
      });
    }

    const gallery = sanitizeImageList(payload.gallery_urls, payload.image_url);
    if (gallery.length === 0) {
      return res.status(400).json({
        ok: false,
        message: 'At least one product image URL is required.',
      });
    }

    let candidateSlug = payload.slug
      ? slugify(payload.slug)
      : slugify(payload.name);
    const existingSlug = await Product.findOne({ slug: candidateSlug }).lean();
    if (existingSlug) {
      candidateSlug = `${candidateSlug}-${Date.now().toString(36)}`;
    }

    const cleanSku =
      typeof payload.sku === 'string' && payload.sku.trim()
        ? payload.sku.trim().toUpperCase().slice(0, 40)
        : undefined;
    if (cleanSku) {
      const existingSku = await Product.findOne({ sku: cleanSku }).lean();
      if (existingSku) {
        return res.status(409).json({
          ok: false,
          message: `A product with SKU "${cleanSku}" already exists.`,
        });
      }
    }

    const effectivePrice =
      parsedPrice !== null && parsedDiscount !== null && parsedDiscount < parsedPrice
        ? parsedDiscount
        : parsedPrice;

    const created = await Product.create({
      ...(cleanSku ? { sku: cleanSku } : {}),
      slug: candidateSlug,
      name: String(payload.name || '').trim(),
      category:
        payload.category_kind === 'Mobile Covers' ||
        payload.category === 'Mobile Covers'
          ? 'Mobile Covers'
          : 'Press-On Nails',
      subCategory:
        payload.subCategory || payload.category || 'Custom Press-On Designs',
      description: String(payload.description || '').trim(),
      price: parsedPrice,
      discountPrice: parsedDiscount,
      customisationCharge: Math.max(
        0,
        Number(payload.customisation_charge ?? payload.customisationCharge ?? 0) || 0
      ),
      priceLabel:
        effectivePrice !== null ? `₹${effectivePrice}` : 'Price on Enquiry',
      stock,
      availability:
        stock === 0 ? 'out_of_stock' : payload.availability || 'in_stock',
      mobileModel: payload.mobile_model || 'Any Custom Model',
      additionalDesign: payload.additional_design || '',
      availableColours: Array.isArray(payload.available_colours)
        ? payload.available_colours
        : [],
      availableDesigns: Array.isArray(payload.available_designs)
        ? payload.available_designs
        : [],
      availableShapes: Array.isArray(payload.available_shapes)
        ? payload.available_shapes
        : [],
      imageUrl: payload.image_url || gallery[0],
      galleryUrls: gallery,
      cloudinaryImages: buildCloudinaryMeta(gallery),
      referenceSource: payload.reference_source || 'Admin Added',
      isFeatured:
        payload.is_featured !== undefined ? Boolean(payload.is_featured) : true,
      isPublished:
        payload.is_published !== undefined
          ? Boolean(payload.is_published)
          : true,
      displayOrder: Number(payload.display_order ?? 0) || 0,
    });

    return res.status(201).json({
      ok: true,
      product: created.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminProduct(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid product ID.' });
    }

    const existing = await Product.findById(id);
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Product not found.' });
    }

    const payload = req.body;
    const stock =
      payload.quantity !== undefined || payload.stock !== undefined
        ? Math.max(
            0,
            Number.parseInt(String(payload.quantity ?? payload.stock), 10) || 0
          )
        : existing.stock;

    const nextPrice =
      payload.price === undefined
        ? existing.price
        : payload.price === null || payload.price === ''
          ? null
          : Math.max(0, Math.round(Number(payload.price)));

    const rawDiscount =
      payload.discount_price !== undefined
        ? payload.discount_price
        : payload.discountPrice;
    const nextDiscount =
      rawDiscount === undefined
        ? existing.discountPrice ?? null
        : rawDiscount === null || rawDiscount === ''
          ? null
          : Math.max(0, Math.round(Number(rawDiscount)));

    if (
      nextDiscount !== null &&
      (nextPrice === null || nextDiscount >= nextPrice)
    ) {
      return res.status(400).json({
        ok: false,
        message: 'Discount price must be lower than the regular price.',
      });
    }

    const gallery =
      payload.gallery_urls !== undefined || payload.image_url !== undefined
        ? sanitizeImageList(payload.gallery_urls, payload.image_url)
        : existing.galleryUrls;
    if (gallery.length === 0) {
      return res.status(400).json({
        ok: false,
        message: 'At least one product image URL is required.',
      });
    }

    const removedCloudinaryIds = (existing.cloudinaryImages || [])
      .filter((img) => img.publicId && !gallery.includes(img.url))
      .map((img) => img.publicId);

    existing.name =
      payload.name !== undefined ? String(payload.name).trim() : existing.name;
    if (payload.sku !== undefined) {
      const nextSku =
        typeof payload.sku === 'string' && payload.sku.trim()
          ? payload.sku.trim().toUpperCase().slice(0, 40)
          : undefined;
      if (nextSku && nextSku !== existing.sku) {
        const duplicateSku = await Product.findOne({
          sku: nextSku,
          _id: { $ne: existing._id },
        }).lean();
        if (duplicateSku) {
          return res.status(409).json({
            ok: false,
            message: `Another product already uses SKU "${nextSku}".`,
          });
        }
      }
      existing.sku = nextSku;
    }
    if (existing.category === 'Press-On Nails' && payload.category) {
      existing.subCategory = payload.category;
    }
    if (payload.description !== undefined) {
      existing.description = String(payload.description).trim();
    }
    const effectivePrice =
      nextPrice !== null && nextDiscount !== null && nextDiscount < nextPrice
        ? nextDiscount
        : nextPrice;

    existing.price = nextPrice;
    existing.discountPrice = nextDiscount;
    existing.priceLabel =
      effectivePrice !== null ? `₹${effectivePrice}` : 'Price on Enquiry';
    if (payload.customisation_charge !== undefined) {
      existing.customisationCharge = Math.max(
        0,
        Number(payload.customisation_charge) || 0
      );
    }
    existing.stock = stock;
    existing.availability =
      stock === 0
        ? 'out_of_stock'
        : payload.availability ||
          (existing.availability === 'out_of_stock'
            ? 'in_stock'
            : existing.availability);
    if (payload.mobile_model !== undefined) {
      existing.mobileModel = String(payload.mobile_model).trim();
    }
    if (payload.additional_design !== undefined) {
      existing.additionalDesign = String(payload.additional_design).trim();
    }
    if (Array.isArray(payload.available_colours)) {
      existing.availableColours = payload.available_colours;
    }
    if (Array.isArray(payload.available_designs)) {
      existing.availableDesigns = payload.available_designs;
    }
    if (Array.isArray(payload.available_shapes)) {
      existing.availableShapes = payload.available_shapes;
    }
    existing.imageUrl = payload.image_url || gallery[0] || existing.imageUrl;
    existing.galleryUrls = gallery;
    existing.cloudinaryImages = buildCloudinaryMeta(
      gallery,
      existing.cloudinaryImages
    );
    if (payload.is_featured !== undefined) {
      existing.isFeatured = Boolean(payload.is_featured);
    }
    if (payload.is_published !== undefined) {
      existing.isPublished = Boolean(payload.is_published);
    }

    await existing.save();

    const cloudinary = getCloudinaryClient();
    if (cloudinary && isCloudinaryConfigured() && removedCloudinaryIds.length > 0) {
      for (const pid of removedCloudinaryIds) {
        await cloudinary.uploader.destroy(pid).catch(() => undefined);
      }
    }

    return res.json({
      ok: true,
      product: existing.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminProduct(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid product ID.' });
    }

    const deleted = await Product.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ ok: false, message: 'Product not found.' });
    }

    const cloudinary = getCloudinaryClient();
    if (cloudinary && isCloudinaryConfigured() && Array.isArray(deleted.cloudinaryImages)) {
      for (const img of deleted.cloudinaryImages) {
        if (img.publicId) {
          await cloudinary.uploader.destroy(img.publicId).catch(() => undefined);
        }
      }
    }

    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

/* ============================================================================
 * 4. ORDER & DELIVERY MANAGEMENT
 * ========================================================================== */
const ALLOWED_ORDER_STATUS_SET = new Set(ORDER_STATUS_LIST);

export async function getAllAdminOrders(req, res, next) {
  try {
    const filter = {};
    const { category, status, search } = req.query;

    if (category === 'Mobile Covers' || category === 'Press-On Nails') {
      filter['items.productCategory'] = category;
    }
    const cleanStatus = status ? normalizeOrderStatus(String(status)) : '';
    if (cleanStatus && ALLOWED_ORDER_STATUS_SET.has(cleanStatus)) {
      if (cleanStatus === 'Ready for Delivery') {
        filter.status = { $in: ['Ready for Delivery', 'Ready'] };
      } else if (cleanStatus === 'Delivered') {
        filter.status = { $in: ['Delivered', 'Completed'] };
      } else {
        filter.status = cleanStatus;
      }
    }
    if (typeof search === 'string' && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { orderReference: rx },
        { customerName: rx },
        { customerEmail: rx },
        { customerPhone: rx },
        { city: rx },
        { trackingNumber: rx },
        { 'items.productName': rx },
      ];
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    return res.json({
      ok: true,
      orders: orders.map((o) => o.toClientShape()),
    });
  } catch (err) {
    next(err);
  }
}

function applyDeliveryFieldsToOrder(order, body = {}) {
  if (body.estimatedDispatchDate !== undefined || body.estimated_dispatch_date !== undefined) {
    const v = String(body.estimatedDispatchDate ?? body.estimated_dispatch_date ?? '').trim();
    order.estimatedDispatchDate = v || null;
  }
  if (body.expectedDeliveryDate !== undefined || body.expected_delivery_date !== undefined) {
    const v = String(body.expectedDeliveryDate ?? body.expected_delivery_date ?? '').trim();
    order.expectedDeliveryDate = v || null;
  }
  if (body.courierName !== undefined || body.courier_name !== undefined) {
    const v = String(body.courierName ?? body.courier_name ?? '').trim().slice(0, 100);
    order.courierName = v || null;
  }
  if (body.trackingNumber !== undefined || body.tracking_number !== undefined) {
    const v = String(body.trackingNumber ?? body.tracking_number ?? '').trim().slice(0, 100);
    order.trackingNumber = v || null;
  }
  if (body.deliveryNotes !== undefined || body.delivery_notes !== undefined) {
    const v = String(body.deliveryNotes ?? body.delivery_notes ?? '').trim().slice(0, 500);
    order.deliveryNotes = v || null;
  }
}

export async function updateAdminOrderStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ ok: false, message: 'Order not found.' });
    }

    const nextStatus = normalizeOrderStatus(String(req.body.status || ''));
    if (!ALLOWED_ORDER_STATUS_SET.has(nextStatus)) {
      return res.status(400).json({ ok: false, message: 'Invalid order status.' });
    }

    const previousStatus = normalizeOrderStatus(order.status);

    if (previousStatus === 'Cancelled' && nextStatus !== 'Cancelled') {
      return res.status(400).json({
        ok: false,
        message: 'Cancelled orders cannot be reopened directly.',
      });
    }

    if (
      previousStatus === 'Delivered' &&
      nextStatus !== 'Delivered'
    ) {
      return res.status(400).json({
        ok: false,
        message: 'Delivered orders cannot be moved back to an earlier stage.',
      });
    }

    order.status = nextStatus;
    if (nextStatus === 'Accepted' && !order.acceptedAt) {
      order.acceptedAt = new Date();
    }
    if (req.body.adminNotes !== undefined) {
      order.adminNotes = req.body.adminNotes ? String(req.body.adminNotes).trim() : null;
    }

    applyDeliveryFieldsToOrder(order, req.body);

    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: nextStatus,
      note:
        order.deliveryNotes ||
        order.adminNotes ||
        `Order updated to ${nextStatus}`,
      updatedAt: new Date(),
    });

    await order.save();

    if (previousStatus !== 'Cancelled' && nextStatus === 'Cancelled') {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } }
        ).catch(() => undefined);
      }
    }

    const notification = await maybeSendOrderNotification(order, nextStatus);

    return res.json({
      ok: true,
      order: order.toClientShape(),
      notification,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminOrderDelivery(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ ok: false, message: 'Order not found.' });
    }

    applyDeliveryFieldsToOrder(order, req.body);
    await order.save();

    const currentStatus = normalizeOrderStatus(order.status);
    const notification =
      req.body.notifyCustomer === true
        ? await maybeSendOrderNotification(order, currentStatus)
        : { attempted: false, sent: false };

    return res.json({
      ok: true,
      order: order.toClientShape(),
      notification,
    });
  } catch (err) {
    next(err);
  }
}

export async function confirmAdminOrderPrice(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ ok: false, message: 'Order not found.' });
    }
    if (normalizeOrderStatus(order.status) === 'Cancelled') {
      return res.status(400).json({
        ok: false,
        message: 'Cannot confirm price on a cancelled order.',
      });
    }

    const itemUpdates = Array.isArray(req.body.items) ? req.body.items : [];
    const priceByItemId = new Map(
      itemUpdates.map((entry) => [
        String(entry.itemId || ''),
        Number(entry.unitPrice),
      ])
    );

    const updatedItems = order.items.map((item) => {
      const iid = item._id.toString();
      const confirmedPrice = priceByItemId.has(iid)
        ? priceByItemId.get(iid)
        : item.unitPrice !== null && item.unitPrice !== undefined
          ? Number(item.unitPrice)
          : NaN;

      if (!Number.isFinite(confirmedPrice) || confirmedPrice < 0) {
        return null;
      }

      item.originalUnitPrice = confirmedPrice;
      item.unitPrice = confirmedPrice;
      item.lineTotal = confirmedPrice * Number(item.quantity);
      return item;
    });

    if (updatedItems.some((item) => item === null)) {
      return res.status(400).json({
        ok: false,
        message: 'Every consultation item must have a valid price of ₹0 or greater.',
      });
    }

    const settings =
      (await BusinessSettings.findOne({ key: 'default' }).lean()) || {};

    const overrideDiscount =
      req.body.discountAmount !== undefined && req.body.discountAmount !== null
        ? Number(req.body.discountAmount)
        : 0;
    const overrideAdditional =
      req.body.additionalCharges !== undefined && req.body.additionalCharges !== null
        ? Number(req.body.additionalCharges)
        : 0;
    const overrideDelivery =
      req.body.deliveryCharge !== undefined && req.body.deliveryCharge !== null
        ? Number(req.body.deliveryCharge)
        : null;

    if (
      overrideDiscount < 0 ||
      overrideAdditional < 0 ||
      (overrideDelivery !== null && overrideDelivery < 0)
    ) {
      return res.status(400).json({
        ok: false,
        message: 'Discount, additional charges, and delivery fee cannot be negative.',
      });
    }

    const bill = computeOrderBillTotals({
      items: order.items,
      settings,
      overrideDiscount,
      overrideAdditionalCharges: overrideAdditional,
      overrideDeliveryCharge: overrideDelivery,
    });

    order.subtotalAmount = bill.subtotalAmount;
    order.discountAmount = bill.discountAmount;
    order.additionalCharges = bill.additionalCharges;
    order.deliveryCharge = bill.deliveryCharge;
    order.totalAmount = bill.totalAmount;
    order.awaitingPriceConfirmation = false;
    order.priceConfirmedAt = new Date();
    if (req.body.adminNotes !== undefined) {
      order.adminNotes = req.body.adminNotes
        ? String(req.body.adminNotes).trim()
        : null;
    }

    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: normalizeOrderStatus(order.status),
      note: `Studio confirmed final order bill: ₹${bill.totalAmount}`,
      updatedAt: new Date(),
    });

    await order.save();

    let notification = { attempted: false, sent: false };
    if (order.customerEmail) {
      if (!isSmtpConfigured()) {
        notification = {
          attempted: true,
          sent: false,
          reason:
            'Price confirmed in MongoDB, but email notification skipped because SMTP is not configured.',
        };
      } else {
        try {
          await sendOrderPriceConfirmedEmail({
            toEmail: order.customerEmail,
            customerName: order.customerName,
            orderReference: order.orderReference,
            subtotalAmount: order.subtotalAmount,
            discountAmount: order.discountAmount,
            additionalCharges: order.additionalCharges,
            deliveryCharge: order.deliveryCharge,
            totalAmount: order.totalAmount,
          });
          notification = { attempted: true, sent: true };
        } catch {
          notification = {
            attempted: true,
            sent: false,
            reason: 'Price confirmed in MongoDB, but quote email failed to deliver.',
          };
        }
      }
    }

    return res.json({
      ok: true,
      order: order.toClientShape(),
      notification,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminOrderPayment(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ ok: false, message: 'Order not found.' });
    }

    const nextPaymentStatus = String(req.body.paymentStatus || '').trim();
    if (!PAYMENT_STATUS_LIST.includes(nextPaymentStatus)) {
      return res.status(400).json({ ok: false, message: 'Invalid payment status.' });
    }

    if (order.awaitingPriceConfirmation || order.totalAmount === null) {
      return res.status(400).json({
        ok: false,
        message:
          'Confirm the consultation price before updating order payment collection.',
      });
    }

    const method = normalizePaymentMethod(order.paymentMethod);

    // Strictly forbid manually marking an online order as Paid without verified Razorpay signature evidence
    if (
      method === 'ONLINE' &&
      nextPaymentStatus === 'Paid' &&
      !order.razorpaySignatureVerified
    ) {
      return res.status(403).json({
        ok: false,
        message:
          'Online payments cannot be manually marked as Paid without verified Razorpay payment evidence.',
      });
    }

    if (
      method === 'ONLINE' &&
      !['Paid', 'Refunded', 'Failed'].includes(nextPaymentStatus)
    ) {
      return res.status(400).json({
        ok: false,
        message:
          'Online orders may only transition cleanly based on verified payment or Refunded status.',
      });
    }

    if (
      method === 'COD' &&
      !['COD Pending', 'COD Collected', 'Pending'].includes(nextPaymentStatus)
    ) {
      return res.status(400).json({
        ok: false,
        message: 'COD orders support COD Pending or COD Collected statuses.',
      });
    }

    order.paymentStatus = nextPaymentStatus;
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: normalizeOrderStatus(order.status),
      note: `Payment status updated to ${nextPaymentStatus}`,
      updatedAt: new Date(),
    });
    await order.save();

    return res.json({
      ok: true,
      order: order.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}

/* ============================================================================
 * 5. APPOINTMENTS, SERVICES & STUDIO AVAILABILITY MANAGEMENT
 * ========================================================================== */
export async function getAllAdminAppointments(req, res, next) {
  try {
    const filter = {};
    if (['Rajkot', 'Tankara', 'Morbi'].includes(String(req.query.location))) {
      filter.location = String(req.query.location);
    }
    if (
      ['Hair Styling', 'Nail Extensions', 'Makeup', 'Other Services'].includes(
        String(req.query.category)
      )
    ) {
      filter.appointmentCategory = String(req.query.category);
    }
    if (
      ['pending', 'confirmed', 'rejected', 'completed', 'cancelled'].includes(
        String(req.query.status)
      )
    ) {
      filter.status = String(req.query.status);
    }
    if (req.query.search && String(req.query.search).trim()) {
      const q = escapeRegex(String(req.query.search).trim());
      const regex = new RegExp(q, 'i');
      filter.$or = [
        { customerName: regex },
        { customerPhone: regex },
        { customerEmail: regex },
        { customerAddress: regex },
        { bookingReference: regex },
        { serviceTitleSnapshot: regex },
      ];
    }

    const docs = await Appointment.find(filter).sort({
      appointmentDate: 1,
      createdAt: -1,
    });

    return res.json({
      ok: true,
      appointments: docs.map((a) => a.toClientShape()),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminAppointmentStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid appointment ID.' });
    }

    const doc = await Appointment.findById(id);
    if (!doc) {
      return res.status(404).json({ ok: false, message: 'Appointment not found.' });
    }

    doc.status = String(req.body.status || doc.status);
    if (req.body.adminNotes !== undefined) {
      doc.adminNotes = req.body.adminNotes ? String(req.body.adminNotes).trim() : null;
    }
    await doc.save();

    return res.json({
      ok: true,
      appointment: doc.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAllAdminServices(_req, res, next) {
  try {
    const docs = await Service.find().sort({ displayOrder: 1, createdAt: 1 });
    return res.json({
      ok: true,
      services: docs.map((s) => s.toClientShape()),
    });
  } catch (err) {
    next(err);
  }
}

export async function saveAdminService(req, res, next) {
  try {
    const payload = req.body;
    const isUpdate = req.params.id && mongoose.Types.ObjectId.isValid(req.params.id);

    const parsedPrice =
      payload.price === null || payload.price === undefined || payload.price === ''
        ? null
        : Math.max(0, Math.round(Number(payload.price)));

    if (isUpdate) {
      const updated = await Service.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            name: String(payload.name || '').trim(),
            appointmentCategory: payload.appointment_category,
            subCategory: String(
              payload.sub_category || payload.appointment_category || ''
            ).trim(),
            description: String(payload.description || '').trim(),
            price: parsedPrice,
            priceLabel: parsedPrice !== null ? `₹${parsedPrice}` : null,
            durationMinutes: Math.max(15, Number(payload.duration_minutes) || 60),
            availableLocations: Array.isArray(payload.available_locations)
              ? payload.available_locations
              : ['Rajkot', 'Tankara', 'Morbi'],
            isFeatured: Boolean(payload.is_featured),
            isPublished:
              payload.is_published !== undefined ? Boolean(payload.is_published) : true,
          },
        },
        { new: true, runValidators: true }
      );
      if (!updated) {
        return res.status(404).json({ ok: false, message: 'Service not found.' });
      }
      return res.json({ ok: true, service: updated.toClientShape() });
    }

    let candidateSlug = payload.slug ? slugify(payload.slug) : slugify(payload.name);
    if (await Service.findOne({ slug: candidateSlug }).lean()) {
      candidateSlug = `${candidateSlug}-${Date.now().toString(36)}`;
    }

    const created = await Service.create({
      slug: candidateSlug,
      name: String(payload.name || '').trim(),
      appointmentCategory: payload.appointment_category,
      subCategory: String(
        payload.sub_category || payload.appointment_category || ''
      ).trim(),
      description: String(payload.description || '').trim(),
      price: parsedPrice,
      priceLabel: parsedPrice !== null ? `₹${parsedPrice}` : null,
      durationMinutes: Math.max(15, Number(payload.duration_minutes) || 60),
      availableLocations: Array.isArray(payload.available_locations)
        ? payload.available_locations
        : ['Rajkot', 'Tankara', 'Morbi'],
      isFeatured: Boolean(payload.is_featured),
      isPublished: true,
      displayOrder: Number(payload.display_order || 0),
    });

    return res.status(201).json({ ok: true, service: created.toClientShape() });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminService(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid service ID.' });
    }
    const deleted = await Service.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ ok: false, message: 'Service not found.' });
    }
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminSettings(req, res, next) {
  try {
    const payload = req.body;
    const updated = await BusinessSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          ...(payload.whatsapp_number !== undefined && {
            whatsappNumber: String(payload.whatsapp_number).trim(),
          }),
          ...(payload.phone_display !== undefined && {
            phoneDisplay: String(payload.phone_display).trim(),
          }),
          ...(payload.opening_time !== undefined && {
            openingTime: String(payload.opening_time).trim(),
          }),
          ...(payload.closing_time !== undefined && {
            closingTime: String(payload.closing_time).trim(),
          }),
          ...(Array.isArray(payload.working_days) && {
            workingDays: payload.working_days,
          }),
          ...(Array.isArray(payload.blocked_dates) && {
            blockedDates: payload.blocked_dates,
          }),
          ...(payload.blocked_slots !== undefined && {
            blockedSlots: payload.blocked_slots,
          }),
          ...(Array.isArray(payload.press_on_categories) && {
            pressOnCategories: payload.press_on_categories
              .map((c) => String(c || '').trim())
              .filter(Boolean),
          }),
          ...(Array.isArray(payload.mobile_cover_categories) && {
            mobileCoverCategories: payload.mobile_cover_categories
              .map((c) => String(c || '').trim())
              .filter(Boolean),
          }),
          ...(payload.delivery_charge_amount !== undefined &&
            Number(payload.delivery_charge_amount) >= 0 && {
              deliveryChargeAmount: Number(payload.delivery_charge_amount),
            }),
          ...(payload.free_delivery_threshold !== undefined &&
            Number(payload.free_delivery_threshold) >= 0 && {
              freeDeliveryThreshold: Number(payload.free_delivery_threshold),
            }),
        },
      },
      { upsert: true, new: true }
    );

    return res.json({
      ok: true,
      settings: updated.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}

/* ============================================================================
 * 6. CUSTOMER MANAGEMENT (ADMIN ONLY — NO PASSWORDS / NO RESET TOKENS)
 * ========================================================================== */
export async function getAllAdminCustomers(req, res, next) {
  try {
    const filter = {};
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }];
    }

    const [users, orderAgg] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }),
      Order.aggregate([
        {
          $group: {
            _id: '$userId',
            orderCount: { $sum: 1 },
            totalSpend: {
              $sum: {
                $cond: [
                  { $ne: ['$status', 'Cancelled'] },
                  { $ifNull: ['$totalAmount', 0] },
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const orderStatsByUser = new Map(
      orderAgg.map((entry) => [
        entry._id?.toString(),
        { orderCount: entry.orderCount, totalSpend: entry.totalSpend },
      ])
    );

    return res.json({
      ok: true,
      customers: users.map((u) => {
        const stats = orderStatsByUser.get(u._id.toString()) || {
          orderCount: 0,
          totalSpend: 0,
        };
        return {
          ...u.toSafeProfile(),
          order_count: stats.orderCount,
          total_spend: stats.totalSpend,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminCustomerStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid customer ID.' });
    }

    if (String(req.user._id) === id) {
      return res.status(400).json({
        ok: false,
        message: 'You cannot deactivate your own active session account.',
      });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ ok: false, message: 'Customer not found.' });
    }
    if (target.role !== 'customer') {
      return res.status(403).json({
        ok: false,
        message: 'Only customer accounts can be toggled here.',
      });
    }

    target.isActive = Boolean(req.body.isActive);
    await target.save();

    return res.json({
      ok: true,
      customer: target.toSafeProfile(),
    });
  } catch (err) {
    next(err);
  }
}
