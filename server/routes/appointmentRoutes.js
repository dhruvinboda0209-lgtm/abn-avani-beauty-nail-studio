import express from 'express';
import { body } from 'express-validator';
import {
  createAppointment,
  getAppointmentAvailability,
  getMyAppointments,
} from '../controllers/appointmentController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/errorMiddleware.js';

const router = express.Router();

router.get('/availability', getAppointmentAvailability);

router.get('/my', requireAuth, getMyAppointments);

router.post(
  '/',
  optionalAuth,
  [
    body('customerName')
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Please enter your full name.'),
    body('customerPhone')
      .trim()
      .custom((v) => {
        const digits = String(v).replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
      })
      .withMessage('Please enter a valid 10–15 digit mobile number.'),
    body('customerEmail')
      .trim()
      .isEmail()
      .normalizeEmail()
      .withMessage('Please enter a valid email address.'),
    body('customerAddress')
      .trim()
      .isLength({ min: 8, max: 300 })
      .withMessage('Please enter your complete address, area, city, and PIN code.'),
    body('appointmentCategory')
      .isIn(['Hair Styling', 'Nail Extensions', 'Makeup', 'Other Services'])
      .withMessage('Please select a valid appointment service.'),
    body('serviceTitleSnapshot')
      .optional({ values: 'falsy' })
      .trim()
      .isLength({ max: 140 }),
    body('appointmentDate')
      .trim()
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('Please select a valid appointment date (YYYY-MM-DD).'),
    body('timeSlot').trim().notEmpty().withMessage('Please choose a preferred time slot.'),
  ],
  validateRequest,
  createAppointment
);

export default router;
