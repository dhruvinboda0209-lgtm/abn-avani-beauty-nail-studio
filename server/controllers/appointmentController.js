import mongoose from 'mongoose';
import { Appointment } from '../models/Appointment.js';
import { BusinessSettings } from '../models/BusinessSettings.js';
import { Service } from '../models/Service.js';
import { generateBookingReference } from '../utils/generateOrderReference.js';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const VALID_CATEGORIES = [
  'Hair Styling',
  'Nail Extensions',
  'Makeup',
  'Other Services',
];

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function getStudioSettingsDoc() {
  let doc = await BusinessSettings.findOne({ key: 'default' });
  if (!doc) {
    doc = await BusinessSettings.create({ key: 'default' });
  }
  return doc;
}

function checkDateOpen(dateIso, settings) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    return { valid: false, reason: 'Invalid appointment date format.' };
  }
  if (dateIso < getTodayIso()) {
    return { valid: false, reason: 'Appointment date cannot be in the past.' };
  }
  if ((settings.blockedDates || []).includes(dateIso)) {
    return { valid: false, reason: 'Selected date is closed for bookings.' };
  }
  const dayName = WEEKDAYS[new Date(`${dateIso}T00:00:00`).getDay()];
  if (
    dayName &&
    Array.isArray(settings.workingDays) &&
    settings.workingDays.length > 0 &&
    !settings.workingDays.includes(dayName)
  ) {
    return { valid: false, reason: `Studio is closed on ${dayName}.` };
  }
  return { valid: true };
}

export async function getAppointmentAvailability(req, res, next) {
  try {
    const date = String(req.query.date || '').trim();
    const category = String(req.query.category || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        ok: false,
        message: 'Valid date query parameter (YYYY-MM-DD) is required.',
      });
    }

    const settings = await getStudioSettingsDoc();
    const dateStatus = checkDateOpen(date, settings);

    const adminBlockedSlots = Array.isArray(settings.blockedSlots?.[date])
      ? settings.blockedSlots[date]
      : [];

    const query = {
      appointmentDate: date,
      status: { $in: ['pending', 'confirmed'] },
    };
    if (VALID_CATEGORIES.includes(category)) {
      query.appointmentCategory = category;
    }

    const existing = await Appointment.find(query).select('timeSlot -_id').lean();
    const bookedSlots = existing.map((a) => a.timeSlot);

    const unavailableSlots = Array.from(
      new Set([...adminBlockedSlots, ...bookedSlots])
    );

    return res.json({
      ok: true,
      date,
      category: VALID_CATEGORIES.includes(category) ? category : null,
      isDateOpen: dateStatus.valid,
      closedReason: dateStatus.reason || null,
      unavailableSlots,
    });
  } catch (err) {
    next(err);
  }
}

export async function createAppointment(req, res, next) {
  try {
    const customerName = String(req.body.customerName || '').trim();
    const customerPhone = String(req.body.customerPhone || '')
      .replace(/\D/g, '')
      .slice(0, 15);
    const customerEmail = String(req.body.customerEmail || '')
      .trim()
      .toLowerCase();
    const customerAddress = String(req.body.customerAddress || '')
      .trim()
      .slice(0, 300);
    const appointmentCategory = String(req.body.appointmentCategory || '').trim();
    const rawServiceId = req.body.serviceId ? String(req.body.serviceId).trim() : null;
    const serviceTitleSnapshot =
      String(req.body.serviceTitleSnapshot || '').trim() || appointmentCategory;
    const designTitleSnapshot = req.body.designTitleSnapshot
      ? String(req.body.designTitleSnapshot).trim()
      : null;
    const appointmentDate = String(req.body.appointmentDate || '').trim();
    const timeSlot = String(req.body.timeSlot || '').trim();
    const message = String(req.body.message || '').trim().slice(0, 500);

    const settings = await getStudioSettingsDoc();
    const dateCheck = checkDateOpen(appointmentDate, settings);
    if (!dateCheck.valid) {
      return res.status(400).json({ ok: false, message: dateCheck.reason });
    }

    const blockedSlots = Array.isArray(settings.blockedSlots?.[appointmentDate])
      ? settings.blockedSlots[appointmentDate]
      : [];
    if (blockedSlots.includes(timeSlot)) {
      return res.status(409).json({
        ok: false,
        message: 'This studio time slot is currently unavailable.',
      });
    }

    let resolvedServiceId = null;
    let resolvedServiceTitle = serviceTitleSnapshot;

    if (rawServiceId && mongoose.Types.ObjectId.isValid(rawServiceId)) {
      const svc = await Service.findOne({ _id: rawServiceId, isPublished: true });
      if (svc) {
        resolvedServiceId = svc._id;
        resolvedServiceTitle = svc.name;
      }
    }

    // Check active conflict for the same service, date & time slot
    const conflict = await Appointment.findOne({
      appointmentCategory,
      appointmentDate,
      timeSlot,
      status: { $in: ['pending', 'confirmed'] },
    }).lean();

    if (conflict) {
      return res.status(409).json({
        ok: false,
        message: `The ${timeSlot} slot for ${appointmentCategory} on ${appointmentDate} is already booked. Please choose another available time.`,
      });
    }

    const created = await Appointment.create({
      bookingReference: generateBookingReference(appointmentDate),
      userId: req.user?._id ?? null,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      location: null,
      appointmentCategory,
      serviceId: resolvedServiceId,
      serviceTitleSnapshot: resolvedServiceTitle,
      designTitleSnapshot,
      appointmentDate,
      timeSlot,
      message,
      status: 'pending',
    });

    return res.status(201).json({
      ok: true,
      appointment: created.toClientShape(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        ok: false,
        message:
          'That service, date, and time slot was just booked. Please pick another available slot.',
      });
    }
    next(err);
  }
}

export async function getMyAppointments(req, res, next) {
  try {
    const docs = await Appointment.find({ userId: req.user._id }).sort({
      appointmentDate: -1,
      createdAt: -1,
    });
    return res.json({
      ok: true,
      appointments: docs.map((d) => d.toClientShape()),
    });
  } catch (err) {
    next(err);
  }
}
