import express from 'express';
import { body } from 'express-validator';
import {
  confirmAdminOrderPrice,
  createAdminProduct,
  deleteAdminProduct,
  deleteAdminService,
  deleteProductImage,
  getAdminAnalytics,
  getAdminDashboardStats,
  getAllAdminAppointments,
  getAllAdminCustomers,
  getAllAdminOrders,
  getAllAdminProducts,
  getAllAdminServices,
  saveAdminService,
  updateAdminAppointmentStatus,
  updateAdminCustomerStatus,
  updateAdminOrderDelivery,
  updateAdminOrderPayment,
  updateAdminOrderStatus,
  updateAdminProduct,
  updateAdminSettings,
  uploadProductImage,
} from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/adminMiddleware.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/errorMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import { ORDER_STATUS_LIST, PAYMENT_STATUS_LIST } from '../models/Order.js';

const router = express.Router();

// Every admin route enforces valid JWT cookie + backend-verified admin/staff role
router.use(requireAuth, requireAdmin);

router.get('/dashboard', getAdminDashboardStats);
router.get('/analytics', getAdminAnalytics);

// Image Upload / Delete (Cloudinary)
router.post('/upload', uploadSingleImage, uploadProductImage);
router.delete('/upload', deleteProductImage);

// Products Management (Press-On Nails & Mobile Covers)
router.get('/products', getAllAdminProducts);
router.post(
  '/products',
  [
    body('name')
      .trim()
      .isLength({ min: 3, max: 140 })
      .withMessage('Product name must be at least 3 characters.'),
    body('quantity')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Stock quantity must be 0 or greater.'),
    body('price')
      .optional({ values: 'null' })
      .isFloat({ min: 0 })
      .withMessage('Price must be 0 or greater.'),
    body('discount_price')
      .optional({ values: 'null' })
      .isFloat({ min: 0 })
      .withMessage('Discount price must be 0 or greater.'),
    body('image_url').trim().notEmpty().withMessage('Product image URL is required.'),
  ],
  validateRequest,
  createAdminProduct
);
router.put(
  '/products/:id',
  [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 3, max: 140 })
      .withMessage('Product name must be at least 3 characters.'),
    body('quantity')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Stock quantity must be 0 or greater.'),
    body('price')
      .optional({ values: 'null' })
      .isFloat({ min: 0 })
      .withMessage('Price must be 0 or greater.'),
    body('discount_price')
      .optional({ values: 'null' })
      .isFloat({ min: 0 })
      .withMessage('Discount price must be 0 or greater.'),
  ],
  validateRequest,
  updateAdminProduct
);
router.delete('/products/:id', deleteAdminProduct);

// Orders & Delivery Management
router.get('/orders', getAllAdminOrders);
router.patch(
  '/orders/:id/status',
  [
    body('status')
      .isIn([...ORDER_STATUS_LIST, 'Ready', 'Completed'])
      .withMessage('Invalid order status.'),
  ],
  validateRequest,
  updateAdminOrderStatus
);
router.patch(
  '/orders/:id/delivery',
  [
    body('courierName').optional({ values: 'null' }).trim().isLength({ max: 100 }),
    body('trackingNumber').optional({ values: 'null' }).trim().isLength({ max: 100 }),
    body('deliveryNotes').optional({ values: 'null' }).trim().isLength({ max: 500 }),
  ],
  validateRequest,
  updateAdminOrderDelivery
);
router.patch(
  '/orders/:id/confirm-price',
  [
    body('items').isArray({ min: 1 }).withMessage('Item prices are required.'),
    body('items.*.itemId').trim().notEmpty(),
    body('items.*.unitPrice')
      .isFloat({ min: 0 })
      .withMessage('Unit prices must be 0 or greater.'),
  ],
  validateRequest,
  confirmAdminOrderPrice
);
router.patch(
  '/orders/:id/payment',
  [
    body('paymentStatus')
      .isIn(PAYMENT_STATUS_LIST)
      .withMessage('Invalid payment status.'),
  ],
  validateRequest,
  updateAdminOrderPayment
);

// Appointments Management
router.get('/appointments', getAllAdminAppointments);
router.patch(
  '/appointments/:id/status',
  [
    body('status')
      .isIn(['pending', 'confirmed', 'rejected', 'completed', 'cancelled'])
      .withMessage('Invalid appointment status.'),
  ],
  validateRequest,
  updateAdminAppointmentStatus
);

// Studio Services Management
router.get('/services', getAllAdminServices);
router.post(
  '/services',
  [
    body('name').trim().isLength({ min: 3, max: 140 }),
    body('appointment_category').isIn([
      'Hair Styling',
      'Nail Extensions',
      'Makeup',
      'Other Services',
    ]),
  ],
  validateRequest,
  saveAdminService
);
router.put('/services/:id', saveAdminService);
router.delete('/services/:id', deleteAdminService);

// Studio Categories, Availability & Settings
router.put('/settings', updateAdminSettings);

// Customer Directory & Status Toggle
router.get('/customers', getAllAdminCustomers);
router.patch(
  '/customers/:id/status',
  [body('isActive').isBoolean().withMessage('isActive boolean is required.')],
  validateRequest,
  updateAdminCustomerStatus
);

export default router;
