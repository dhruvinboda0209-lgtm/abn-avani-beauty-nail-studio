import express from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import {
  forgotPassword,
  getMe,
  loginAdmin,
  loginCustomer,
  logoutUser,
  registerCustomer,
  resetPassword,
  validateResetToken,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/errorMiddleware.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  },
});

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    message: 'Too many password recovery requests. Please wait 15 minutes before trying again.',
  },
});

const strongPasswordValidator = (field = 'password') =>
  body(field)
    .isString()
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters long.')
    .matches(/[A-Z]/)
    .withMessage('Password must include at least one uppercase letter.')
    .matches(/[a-z]/)
    .withMessage('Password must include at least one lowercase letter.')
    .matches(/\d/)
    .withMessage('Password must include at least one number.');

const normalizeEmailPreservingDots = (chain) =>
  chain.trim().isEmail().normalizeEmail({
    gmail_remove_dots: false,
    gmail_remove_subaddress: false,
    outlookdotcom_remove_subaddress: false,
    yahoo_remove_subaddress: false,
    icloud_remove_subaddress: false,
  });

router.post(
  '/register',
  authLimiter,
  [
    body('fullName')
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Please enter your full name (2–80 characters).')
      .matches(/^[A-Za-z][A-Za-z\s.'-]{1,79}$/)
      .withMessage('Full name may only contain letters and basic punctuation.'),
    body('phone')
      .trim()
      .custom((v) => {
        const digits = String(v).replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
      })
      .withMessage('Please enter a valid 10–15 digit mobile number.'),
    normalizeEmailPreservingDots(body('email')).withMessage(
      'Please enter a valid email address.'
    ),
    strongPasswordValidator('password'),
    body('confirmPassword')
      .optional()
      .custom((value, { req }) => value === req.body.password)
      .withMessage('Passwords do not match.'),
    body('acceptedTerms')
      .custom((val) => val === true || val === 'true')
      .withMessage('Please accept the Terms & Conditions and Privacy Policy.'),
  ],
  validateRequest,
  registerCustomer
);

router.post(
  '/login',
  authLimiter,
  [
    normalizeEmailPreservingDots(body('email')).withMessage(
      'Please enter a valid email address.'
    ),
    body('password').isString().notEmpty().withMessage('Please enter your password.'),
    body('rememberMe').optional().isBoolean(),
  ],
  validateRequest,
  loginCustomer
);

router.post(
  '/admin/login',
  authLimiter,
  [
    normalizeEmailPreservingDots(body('email')).withMessage(
      'Please enter a valid administrator email.'
    ),
    body('password').isString().notEmpty().withMessage('Please enter your administrator password.'),
  ],
  validateRequest,
  loginAdmin
);

router.post('/logout', logoutUser);

router.get('/me', requireAuth, getMe);

router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  [
    normalizeEmailPreservingDots(body('email')).withMessage(
      'Please enter a valid email address.'
    ),
  ],
  validateRequest,
  forgotPassword
);

router.get('/reset-password/validate', authLimiter, validateResetToken);

router.post(
  '/reset-password',
  authLimiter,
  [
    body('token').trim().isLength({ min: 16 }).withMessage('Valid reset token is required.'),
    strongPasswordValidator('password'),
    body('confirmPassword')
      .optional()
      .custom((value, { req }) => value === req.body.password)
      .withMessage('Passwords do not match.'),
  ],
  validateRequest,
  resetPassword
);

export default router;
