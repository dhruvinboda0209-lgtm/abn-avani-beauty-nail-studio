import express from 'express';
import { body } from 'express-validator';
import {
  addAddress,
  deleteAddress,
  getAddresses,
  getProfile,
  updateAddress,
  updatePassword,
  updateProfile,
} from '../controllers/userController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/errorMiddleware.js';

const router = express.Router();

router.use(requireAuth);

router.get('/profile', getProfile);

router.put(
  '/profile',
  [
    body('fullName')
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Please enter your full name (2–80 letters).')
      .matches(/^[A-Za-z][A-Za-z\s.'-]{1,79}$/)
      .withMessage('Name contains invalid characters.'),
    body('phone')
      .trim()
      .custom((v) => {
        const digits = String(v).replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
      })
      .withMessage('Please enter a valid 10–15 digit mobile number.'),
  ],
  validateRequest,
  updateProfile
);

router.put(
  '/password',
  [
    body('currentPassword')
      .isString()
      .notEmpty()
      .withMessage('Please enter your current password.'),
    body('newPassword')
      .isString()
      .isLength({ min: 8, max: 128 })
      .withMessage('Password must be at least 8 characters long.')
      .matches(/[A-Z]/)
      .withMessage('Password must include at least one uppercase letter.')
      .matches(/[a-z]/)
      .withMessage('Password must include at least one lowercase letter.')
      .matches(/\d/)
      .withMessage('Password must include at least one number.'),
  ],
  validateRequest,
  updatePassword
);

const addressValidators = [
  body('label').optional().trim().isLength({ max: 30 }),
  body('recipientName')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Recipient name is required.'),
  body('phone')
    .trim()
    .custom((v) => {
      const digits = String(v).replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    })
    .withMessage('Valid 10–15 digit mobile number is required.'),
  body('addressLine')
    .trim()
    .isLength({ min: 8, max: 300 })
    .withMessage('Please enter a complete street address.'),
  body('city').trim().isLength({ min: 2, max: 80 }).withMessage('City is required.'),
  body('pincode')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Please enter a valid 6-digit PIN code.'),
];

router.get('/addresses', getAddresses);
router.post('/addresses', addressValidators, validateRequest, addAddress);
router.put('/addresses/:id', addressValidators, validateRequest, updateAddress);
router.delete('/addresses/:id', deleteAddress);

export default router;
