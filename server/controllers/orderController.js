import mongoose from 'mongoose';
import { BusinessSettings } from '../models/BusinessSettings.js';
import { Order, normalizePaymentMethod } from '../models/Order.js';
import { PaymentSession } from '../models/PaymentSession.js';
import { Product } from '../models/Product.js';
import { generateOrderReference } from '../utils/generateOrderReference.js';
import {
  computeItemBillLine,
  computeOrderBillTotals,
} from '../utils/orderBilling.js';
import {
  createRazorpayGatewayOrder,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
} from '../utils/razorpay.js';

function sanitizeText(val = '', max = 400) {
  return String(val).trim().slice(0, max);
}

async function loadStudioBillingSettings() {
  const settings = await BusinessSettings.findOne({ key: 'default' }).lean();
  return settings || { deliveryChargeAmount: 50, freeDeliveryThreshold: 0 };
}

async function verifyProductsAndStock(rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return {
      ok: false,
      status: 400,
      message: 'Your order must include at least one item.',
    };
  }

  for (const item of rawItems) {
    if (!mongoose.Types.ObjectId.isValid(String(item.productId || ''))) {
      return {
        ok: false,
        status: 400,
        message: 'One or more ordered products have an invalid product ID.',
      };
    }
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
      return {
        ok: false,
        status: 400,
        message: 'Item quantities must be positive integers.',
      };
    }
  }

  const requestedTotals = new Map();
  for (const item of rawItems) {
    const pid = String(item.productId);
    requestedTotals.set(pid, (requestedTotals.get(pid) || 0) + Number(item.quantity));
  }

  const uniqueIds = Array.from(requestedTotals.keys());
  const dbProducts = await Product.find({
    _id: { $in: uniqueIds },
    isPublished: true,
  });
  const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  for (const [pid, totalQty] of requestedTotals.entries()) {
    const product = productMap.get(pid);
    if (!product) {
      return {
        ok: false,
        status: 404,
        message: 'One of the selected products is no longer available.',
      };
    }
    if (product.stock < totalQty) {
      return {
        ok: false,
        status: 409,
        message: `Insufficient stock for ${product.name}. Only ${product.stock} remaining.`,
      };
    }
  }

  const verifiedItems = [];
  for (const rawItem of rawItems) {
    const pid = String(rawItem.productId);
    const qty = Number(rawItem.quantity);
    const product = productMap.get(pid);
    const customisation = rawItem.customisation || {};

    if (product.category === 'Mobile Covers') {
      const model = sanitizeText(customisation.mobileModel || '', 80);
      if (model.length < 2) {
        return {
          ok: false,
          status: 400,
          message: `Mobile model is required for ${product.name}.`,
        };
      }
    }

    verifiedItems.push(
      computeItemBillLine({ product, quantity: qty, customisation })
    );
  }

  return {
    ok: true,
    requestedTotals,
    productMap,
    verifiedItems,
  };
}

async function decrementStockAtomically(requestedTotals, productMap) {
  const decremented = [];
  const sortedProductIds = Array.from(requestedTotals.keys()).sort();

  try {
    for (const pid of sortedProductIds) {
      const decQty = requestedTotals.get(pid);
      const updated = await Product.findOneAndUpdate(
        {
          _id: pid,
          isPublished: true,
          stock: { $gte: decQty },
        },
        { $inc: { stock: -decQty } },
        { new: true }
      );

      if (!updated) {
        for (const prev of decremented) {
          await Product.updateOne(
            { _id: prev.productId },
            { $inc: { stock: prev.quantity } }
          ).catch(() => undefined);
        }
        const prod = productMap.get(pid);
        return {
          ok: false,
          status: 409,
          message: `Stock changed for ${prod?.name || 'selected item'}. Please review your cart and try again.`,
        };
      }

      decremented.push({ productId: pid, quantity: decQty });

      if (updated.stock === 0 && updated.category === 'Press-On Nails') {
        await Product.updateOne(
          { _id: updated._id, stock: 0 },
          { $set: { availability: 'out_of_stock' } }
        );
      }
    }
    return { ok: true, decremented };
  } catch (err) {
    for (const prev of decremented) {
      await Product.updateOne(
        { _id: prev.productId },
        { $inc: { stock: prev.quantity } }
      ).catch(() => undefined);
    }
    throw err;
  }
}

async function rollbackStock(decremented = []) {
  for (const prev of decremented) {
    await Product.updateOne(
      { _id: prev.productId },
      { $inc: { stock: prev.quantity } }
    ).catch(() => undefined);
  }
}

export async function createOrder(req, res, next) {
  let decremented = [];

  try {
    const customerName = sanitizeText(req.body.customerName, 80);
    const customerPhone = String(req.body.customerPhone || '')
      .replace(/\D/g, '')
      .slice(0, 15);
    const customerEmail = req.body.customerEmail
      ? String(req.body.customerEmail).trim().toLowerCase()
      : req.user.email;
    const deliveryAddress = sanitizeText(req.body.deliveryAddress, 300);
    const city = sanitizeText(req.body.city, 80);
    const pincode = String(req.body.pincode || '').trim();
    const orderNotes = sanitizeText(req.body.orderNotes || '', 400) || null;
    const idempotencyKey = sanitizeText(req.body.idempotencyKey || '', 80) || null;
    const requestedMethod = normalizePaymentMethod(req.body.paymentMethod || 'COD');
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    if (idempotencyKey) {
      const existingDup = await Order.findOne({
        userId: req.user._id,
        idempotencyKey,
      });
      if (existingDup) {
        return res.status(200).json({
          ok: true,
          duplicate: true,
          order: existingDup.toClientShape(),
        });
      }
    }

    const stockCheck = await verifyProductsAndStock(rawItems);
    if (!stockCheck.ok) {
      return res.status(stockCheck.status).json({
        ok: false,
        message: stockCheck.message,
      });
    }

    const billingSettings = await loadStudioBillingSettings();
    const bill = computeOrderBillTotals({
      items: stockCheck.verifiedItems,
      settings: billingSettings,
    });

    if (bill.awaitingPriceConfirmation && requestedMethod === 'ONLINE') {
      return res.status(400).json({
        ok: false,
        message:
          'Online payment cannot be processed while items are awaiting admin price confirmation.',
      });
    }

    if (!bill.awaitingPriceConfirmation && requestedMethod === 'ONLINE') {
      return res.status(400).json({
        ok: false,
        message:
          'Online payments require verified Razorpay authorization. Please complete payment through Razorpay Checkout.',
      });
    }

    const decResult = await decrementStockAtomically(
      stockCheck.requestedTotals,
      stockCheck.productMap
    );
    if (!decResult.ok) {
      return res.status(decResult.status).json({
        ok: false,
        message: decResult.message,
      });
    }
    decremented = decResult.decremented;

    const paymentMethod = bill.awaitingPriceConfirmation
      ? 'Awaiting Quote'
      : 'COD';
    const paymentStatus = bill.awaitingPriceConfirmation
      ? 'Pending'
      : 'COD Pending';

    const cleanItems = stockCheck.verifiedItems.map((entry) => {
      const { _meta: _ignored, ...rest } = entry;
      void _ignored;
      return rest;
    });

    const order = await Order.create({
      orderReference: generateOrderReference(),
      userId: req.user._id,
      customerName,
      customerPhone,
      customerEmail,
      deliveryAddress,
      city,
      pincode,
      orderNotes,
      paymentMethod,
      paymentStatus,
      idempotencyKey,
      items: cleanItems,
      subtotalAmount: bill.subtotalAmount,
      discountAmount: bill.discountAmount,
      additionalCharges: bill.additionalCharges,
      deliveryCharge: bill.deliveryCharge,
      totalAmount: bill.totalAmount,
      awaitingPriceConfirmation: bill.awaitingPriceConfirmation,
      status: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          note: bill.awaitingPriceConfirmation
            ? 'Consultation quote request placed. Awaiting admin price confirmation.'
            : 'Order placed with Cash on Delivery (COD Pending).',
          updatedAt: new Date(),
        },
      ],
    });

    return res.status(201).json({
      ok: true,
      order: order.toClientShape(),
    });
  } catch (err) {
    await rollbackStock(decremented);
    next(err);
  }
}

export async function createRazorpayCheckoutSession(req, res, next) {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        ok: false,
        message:
          'Online payment via Razorpay is not configured yet on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET). Please choose Cash on Delivery or contact the studio.',
      });
    }

    const existingOrderId = req.body.existingOrderId
      ? String(req.body.existingOrderId).trim()
      : null;
    const idempotencyKey = sanitizeText(req.body.idempotencyKey || '', 80) || null;

    if (idempotencyKey) {
      const paidOrder = await Order.findOne({
        userId: req.user._id,
        idempotencyKey,
        paymentStatus: 'Paid',
      });
      if (paidOrder) {
        return res.status(409).json({
          ok: false,
          message: 'Payment for this order has already been completed.',
          order: paidOrder.toClientShape(),
        });
      }
    }

    // Mode A: Existing quote-confirmed order being paid from Customer Dashboard
    if (existingOrderId) {
      if (!mongoose.Types.ObjectId.isValid(existingOrderId)) {
        return res.status(400).json({ ok: false, message: 'Invalid order ID.' });
      }
      const order = await Order.findById(existingOrderId);
      if (!order) {
        return res.status(404).json({ ok: false, message: 'Order not found.' });
      }
      if (!order.userId.equals(req.user._id)) {
        return res.status(403).json({
          ok: false,
          message: 'You can only pay for your own orders.',
        });
      }
      if (order.status === 'Cancelled') {
        return res.status(400).json({
          ok: false,
          message: 'Cancelled orders cannot be paid.',
        });
      }
      if (order.paymentStatus === 'Paid' || order.paymentStatus === 'COD Collected') {
        return res.status(409).json({
          ok: false,
          message: 'This order has already been paid.',
        });
      }
      if (order.awaitingPriceConfirmation || order.totalAmount === null || order.totalAmount <= 0) {
        return res.status(400).json({
          ok: false,
          message:
            'Final bill amount is awaiting studio confirmation before online payment can proceed.',
        });
      }

      const amountPaise = Math.round(Number(order.totalAmount) * 100);
      const gwOrder = await createRazorpayGatewayOrder({
        amountPaise,
        currency: 'INR',
        receipt: order.orderReference,
        notes: {
          abnOrderId: order._id.toString(),
          orderReference: order.orderReference,
        },
      });

      const billSummary = {
        subtotalAmount: order.subtotalAmount ?? order.totalAmount,
        discountAmount: order.discountAmount ?? 0,
        additionalCharges: order.additionalCharges ?? 0,
        deliveryCharge: order.deliveryCharge ?? 0,
        totalAmount: order.totalAmount,
      };

      await PaymentSession.create({
        userId: req.user._id,
        existingOrderId: order._id,
        razorpayOrderId: gwOrder.id,
        idempotencyKey,
        amountPaise,
        currency: gwOrder.currency,
        billSummary,
        status: 'created',
      });

      order.razorpayOrderId = gwOrder.id;
      await order.save();

      return res.json({
        ok: true,
        keyId: gwOrder.keyId,
        mode: gwOrder.mode,
        razorpayOrderId: gwOrder.id,
        amountPaise,
        currency: gwOrder.currency,
        bill: billSummary,
        prefill: {
          name: order.customerName,
          email: order.customerEmail || req.user.email,
          contact: order.customerPhone,
        },
      });
    }

    // Mode B: Fresh checkout order (do NOT create Order or deduct stock until verified!)
    const customerName = sanitizeText(req.body.customerName, 80);
    const customerPhone = String(req.body.customerPhone || '')
      .replace(/\D/g, '')
      .slice(0, 15);
    const customerEmail = req.body.customerEmail
      ? String(req.body.customerEmail).trim().toLowerCase()
      : req.user.email;
    const deliveryAddress = sanitizeText(req.body.deliveryAddress, 300);
    const city = sanitizeText(req.body.city, 80);
    const pincode = String(req.body.pincode || '').trim();
    const orderNotes = sanitizeText(req.body.orderNotes || '', 400) || null;
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    const stockCheck = await verifyProductsAndStock(rawItems);
    if (!stockCheck.ok) {
      return res.status(stockCheck.status).json({
        ok: false,
        message: stockCheck.message,
      });
    }

    const billingSettings = await loadStudioBillingSettings();
    const bill = computeOrderBillTotals({
      items: stockCheck.verifiedItems,
      settings: billingSettings,
    });

    if (bill.awaitingPriceConfirmation || bill.totalAmount === null) {
      return res.status(400).json({
        ok: false,
        message:
          'Online payment is unavailable while any item requires "Price on Consultation". Submit the order for price confirmation first.',
      });
    }

    if (bill.totalAmount <= 0) {
      return res.status(400).json({
        ok: false,
        message: 'Payable amount must be greater than ₹0 for online checkout.',
      });
    }

    const amountPaise = Math.round(bill.totalAmount * 100);
    const receiptRef = generateOrderReference();
    const gwOrder = await createRazorpayGatewayOrder({
      amountPaise,
      currency: 'INR',
      receipt: receiptRef,
      notes: {
        userId: req.user._id.toString(),
        receiptRef,
      },
    });

    const cleanItems = stockCheck.verifiedItems.map((entry) => {
      const { _meta: _ignored, ...rest } = entry;
      void _ignored;
      return {
        ...rest,
        productId: rest.productId.toString(),
      };
    });

    await PaymentSession.create({
      userId: req.user._id,
      existingOrderId: null,
      razorpayOrderId: gwOrder.id,
      idempotencyKey,
      amountPaise,
      currency: gwOrder.currency,
      customerSnapshot: {
        customerName,
        customerPhone,
        customerEmail,
        deliveryAddress,
        city,
        pincode,
        orderNotes,
      },
      verifiedItems: cleanItems,
      billSummary: bill,
      status: 'created',
    });

    return res.json({
      ok: true,
      keyId: gwOrder.keyId,
      mode: gwOrder.mode,
      razorpayOrderId: gwOrder.id,
      amountPaise,
      currency: gwOrder.currency,
      bill,
      prefill: {
        name: customerName,
        email: customerEmail,
        contact: customerPhone,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyRazorpayPayment(req, res, next) {
  let decremented = [];

  try {
    const razorpayOrderId = sanitizeText(req.body.razorpay_order_id || '', 100);
    const razorpayPaymentId = sanitizeText(req.body.razorpay_payment_id || '', 100);
    const razorpaySignature = sanitizeText(req.body.razorpay_signature || '', 200);

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        ok: false,
        message: 'Incomplete Razorpay payment verification payload.',
      });
    }

    // Duplicate payment guard by unique razorpayPaymentId
    const existingByPayment = await Order.findOne({ razorpayPaymentId });
    if (existingByPayment) {
      if (!existingByPayment.userId.equals(req.user._id)) {
        return res.status(409).json({
          ok: false,
          message: 'Payment reference is already linked to another order.',
        });
      }
      return res.json({
        ok: true,
        duplicate: true,
        order: existingByPayment.toClientShape(),
      });
    }

    const session = await PaymentSession.findOne({
      razorpayOrderId,
      userId: req.user._id,
    });
    if (!session) {
      return res.status(404).json({
        ok: false,
        message: 'Payment session not found or unauthorized.',
      });
    }

    if (session.status === 'paid' && session.createdOrderId) {
      const doneOrder = await Order.findById(session.createdOrderId);
      if (doneOrder) {
        return res.json({
          ok: true,
          duplicate: true,
          order: doneOrder.toClientShape(),
        });
      }
    }

    const signatureOk = verifyRazorpayPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!signatureOk) {
      session.status = 'failed';
      session.failureReason = 'Invalid Razorpay signature verification.';
      await session.save();

      if (session.existingOrderId) {
        await Order.updateOne(
          {
            _id: session.existingOrderId,
            userId: req.user._id,
            paymentStatus: { $ne: 'Paid' },
          },
          {
            $set: {
              paymentMethod: 'ONLINE',
              paymentStatus: 'Failed',
              paymentFailureReason: 'Razorpay payment signature verification failed.',
            },
          }
        );
      }

      return res.status(400).json({
        ok: false,
        message:
          'Payment signature verification failed. Your order was not marked as paid.',
      });
    }

    // Mode A: Updating an existing quote-confirmed order
    if (session.existingOrderId) {
      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: session.existingOrderId,
          userId: req.user._id,
          paymentStatus: { $ne: 'Paid' },
        },
        {
          $set: {
            paymentMethod: 'ONLINE',
            paymentStatus: 'Paid',
            paymentTransactionRef: razorpayPaymentId,
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignatureVerified: true,
            paymentVerifiedAt: new Date(),
            paymentFailureReason: null,
          },
          $push: {
            statusHistory: {
              status: 'Pending',
              note: `Online payment verified (${razorpayPaymentId}).`,
              updatedAt: new Date(),
            },
          },
        },
        { new: true }
      );

      if (!updatedOrder) {
        return res.status(409).json({
          ok: false,
          message: 'This order is already paid or unavailable.',
        });
      }

      session.status = 'paid';
      session.razorpayPaymentId = razorpayPaymentId;
      session.createdOrderId = updatedOrder._id;
      await session.save();

      return res.json({
        ok: true,
        order: updatedOrder.toClientShape(),
      });
    }

    // Mode B: Fresh online checkout — re-verify stock & create verified Order in MongoDB
    const rawItemsForStock = (session.verifiedItems || []).map((it) => ({
      productId: it.productId,
      quantity: it.quantity,
      customisation: it.customisation,
    }));

    const stockCheck = await verifyProductsAndStock(rawItemsForStock);
    if (!stockCheck.ok) {
      return res.status(stockCheck.status).json({
        ok: false,
        message: `Payment succeeded (${razorpayPaymentId}), but ${stockCheck.message} Contact ABN Studio with this reference.`,
      });
    }

    const decResult = await decrementStockAtomically(
      stockCheck.requestedTotals,
      stockCheck.productMap
    );
    if (!decResult.ok) {
      return res.status(decResult.status).json({
        ok: false,
        message: `Payment reference ${razorpayPaymentId}: ${decResult.message}`,
      });
    }
    decremented = decResult.decremented;

    const cleanItems = (session.verifiedItems || []).map((it) => ({
      ...it,
      productId: new mongoose.Types.ObjectId(String(it.productId)),
    }));
    const snap = session.customerSnapshot || {};
    const bill = session.billSummary || {};

    const order = await Order.create({
      orderReference: generateOrderReference(),
      userId: req.user._id,
      customerName: snap.customerName,
      customerPhone: snap.customerPhone,
      customerEmail: snap.customerEmail,
      deliveryAddress: snap.deliveryAddress,
      city: snap.city,
      pincode: snap.pincode,
      orderNotes: snap.orderNotes || null,
      paymentMethod: 'ONLINE',
      paymentStatus: 'Paid',
      paymentTransactionRef: razorpayPaymentId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignatureVerified: true,
      paymentVerifiedAt: new Date(),
      idempotencyKey: session.idempotencyKey || null,
      items: cleanItems,
      subtotalAmount: bill.subtotalAmount ?? bill.totalAmount,
      discountAmount: Number(bill.discountAmount ?? 0),
      additionalCharges: Number(bill.additionalCharges ?? 0),
      deliveryCharge: Number(bill.deliveryCharge ?? 0),
      totalAmount: bill.totalAmount,
      awaitingPriceConfirmation: false,
      status: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          note: `Order placed and online payment verified (${razorpayPaymentId}).`,
          updatedAt: new Date(),
        },
      ],
    });

    session.status = 'paid';
    session.razorpayPaymentId = razorpayPaymentId;
    session.createdOrderId = order._id;
    await session.save();

    return res.status(201).json({
      ok: true,
      order: order.toClientShape(),
    });
  } catch (err) {
    await rollbackStock(decremented);
    next(err);
  }
}

export async function recordRazorpayFailureOrCancel(req, res, next) {
  try {
    const razorpayOrderId = sanitizeText(req.body.razorpay_order_id || '', 100);
    const reason = sanitizeText(
      req.body.reason || 'Payment was not completed.',
      350
    );
    const cancelled = Boolean(req.body.cancelled);

    if (!razorpayOrderId) {
      return res.json({ ok: true, recorded: false });
    }

    const session = await PaymentSession.findOne({
      razorpayOrderId,
      userId: req.user._id,
    });
    if (session && session.status !== 'paid') {
      session.status = cancelled ? 'cancelled' : 'failed';
      session.failureReason = reason;
      await session.save();

      if (session.existingOrderId) {
        const nextPayStatus = cancelled ? 'Pending' : 'Failed';
        await Order.updateOne(
          {
            _id: session.existingOrderId,
            userId: req.user._id,
            paymentStatus: { $nin: ['Paid', 'COD Collected'] },
          },
          {
            $set: {
              paymentMethod: 'ONLINE',
              paymentStatus: nextPayStatus,
              paymentFailureReason: reason,
            },
          }
        );
      }
    }

    return res.json({
      ok: true,
      recorded: true,
      status: cancelled ? 'cancelled' : 'failed',
    });
  } catch (err) {
    next(err);
  }
}

export async function selectCodForConfirmedOrder(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ ok: false, message: 'Order not found.' });
    }
    if (!order.userId.equals(req.user._id)) {
      return res.status(403).json({
        ok: false,
        message: 'You can only update your own orders.',
      });
    }
    if (order.status === 'Cancelled') {
      return res.status(400).json({
        ok: false,
        message: 'Cancelled orders cannot be updated.',
      });
    }
    if (order.paymentStatus === 'Paid' || order.paymentStatus === 'COD Collected') {
      return res.status(409).json({
        ok: false,
        message: 'This order is already paid.',
      });
    }
    if (order.awaitingPriceConfirmation || order.totalAmount === null) {
      return res.status(400).json({
        ok: false,
        message: 'Order pricing is awaiting admin confirmation first.',
      });
    }

    order.paymentMethod = 'COD';
    order.paymentStatus = 'COD Pending';
    order.paymentFailureReason = null;
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: order.status,
      note: 'Customer selected Cash on Delivery (COD Pending).',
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

export async function getMyOrders(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20)
    );
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments({ userId: req.user._id }),
    ]);

    return res.json({
      ok: true,
      orders: orders.map((o) => o.toClientShape()),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getOrderById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid order ID.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ ok: false, message: 'Order not found.' });
    }

    const isOwner = order.userId.equals(req.user._id);
    const isAdmin = req.user.role === 'admin' || req.user.role === 'staff';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        ok: false,
        message: 'Access denied. You can only view your own orders.',
      });
    }

    return res.json({
      ok: true,
      order: order.toClientShape(),
    });
  } catch (err) {
    next(err);
  }
}
