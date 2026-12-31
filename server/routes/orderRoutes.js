import express from 'express';
import { body } from 'express-validator';
import {
  createOrder,
  createRazorpayCheckoutSession,
  getMyOrders,
  getOrderById,
  recordRazorpayFailureOrCancel,
  selectCodForConfirmedOrder,
  verifyRazorpayPayment,
} from '../controllers/orderController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/errorMiddleware.js';

const router = express.Router();

router.use(requireAuth);

const shippingValidators = [
  body('customerName')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Please enter customer full name.'),
  body('customerPhone')
    .trim()
    .custom((v) => {
      const digits = String(v).replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    })
    .withMessage('Please enter a valid 10–15 digit mobile number.'),
  body('customerEmail')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .normalizeEmail({
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      outlookdotcom_remove_subaddress: false,
      yahoo_remove_subaddress: false,
      icloud_remove_subaddress: false,
    })
    .withMessage('Please enter a valid email address.'),
  body('deliveryAddress')
    .trim()
    .isLength({ min: 8, max: 300 })
    .withMessage('Please enter your complete delivery address.'),
  body('city').trim().isLength({ min: 2, max: 80 }).withMessage('City is required.'),
  body('pincode')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Please enter a valid 6-digit PIN code.'),
  body('items').isArray({ min: 1 }).withMessage('Order must include at least one item.'),
];

router.post('/', shippingValidators, validateRequest, createOrder);

router.post(
  '/razorpay/create',
  [
    body('existingOrderId').optional({ values: 'null' }).isString(),
    body('items').optional().isArray({ min: 1 }),
  ],
  (req, res, next) => {
    if (req.body.existingOrderId) {
      return next();
    }
    let idx = 0;
    const runNext = (err) => {
      if (err) return next(err);
      const middleware = shippingValidators[idx++];
      if (!middleware) return next();
      return middleware(req, res, runNext);
    };
    return runNext();
  },
  validateRequest,
  createRazorpayCheckoutSession
);

router.post(
  '/razorpay/verify',
  [
    body('razorpay_order_id').trim().notEmpty(),
    body('razorpay_payment_id').trim().notEmpty(),
    body('razorpay_signature').trim().notEmpty(),
  ],
  validateRequest,
  verifyRazorpayPayment
);

router.post(
  '/razorpay/failure',
  [body('razorpay_order_id').optional().isString()],
  validateRequest,
  recordRazorpayFailureOrCancel
);

router.post('/:id/select-cod', selectCodForConfirmedOrder);

router.get('/my', getMyOrders);
router.get('/:id', getOrderById);

export default router;
