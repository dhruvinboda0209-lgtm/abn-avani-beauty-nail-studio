import {
  APPOINTMENT_CATEGORIES,
  DEFAULT_BUSINESS_SETTINGS,
  SERVICE_LOCATIONS,
} from '@/lib/constants';
import {
  isValidEmail,
  isValidPersonName,
  isValidPhoneNumber,
  normalizePhoneDigits,
  sanitizePlainText,
} from '@/lib/validation';
import type {
  Appointment,
  BookingCreateInput,
  BusinessSettings,
  ServiceLocation,
} from '@/types';

export interface TimeSlotOption {
  value: string;
  label: string;
  isBlocked: boolean;
}

export interface BookingValidationErrors {
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  customer_address?: string;
  appointment_category?: string;
  appointment_date?: string;
  time_slot?: string;
  general?: string;
}

export interface BookingPreviewReceipt {
  booking_reference: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_address: string;
  appointment_category: BookingCreateInput['appointment_category'];
  service_title_snapshot: string;
  design_title_snapshot: string | null;
  appointment_date: string;
  time_slot: string;
  message: string;
  created_at: string;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

function parseTimeToMinutes(hhmm: string): number {
  const [hoursStr, minutesStr] = hhmm.split(':');
  const hours = Number.parseInt(hoursStr ?? '10', 10);
  const minutes = Number.parseInt(minutesStr ?? '0', 10);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return 600;
  return hours * 60 + minutes;
}

export function formatMinutesToLabel(totalMinutes: number): string {
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const paddedMin = String(mins).padStart(2, '0');
  return `${hour12}:${paddedMin} ${period}`;
}

export function generateAvailableTimeSlots(
  dateIso: string,
  settings: BusinessSettings = DEFAULT_BUSINESS_SETTINGS
): TimeSlotOption[] {
  const startMinutes = parseTimeToMinutes(settings.opening_time || '10:00');
  const endMinutes = parseTimeToMinutes(settings.closing_time || '20:00');
  const step = Math.max(30, settings.slot_duration_minutes || 60);
  const blockedForDate = new Set(settings.blocked_slots?.[dateIso] ?? []);

  const slots: TimeSlotOption[] = [];
  for (let current = startMinutes; current < endMinutes; current += step) {
    const label = formatMinutesToLabel(current);
    slots.push({
      value: label,
      label,
      isBlocked: blockedForDate.has(label),
    });
  }
  return slots;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMaxBookingIsoDate(daysAhead = 90): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidServiceLocation(value: string): value is ServiceLocation {
  return (SERVICE_LOCATIONS as readonly string[]).includes(value);
}

export function isDateSelectableForStudio(
  dateIso: string,
  settings: BusinessSettings = DEFAULT_BUSINESS_SETTINGS
): { valid: boolean; reason?: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    return { valid: false, reason: 'Please choose a valid appointment date.' };
  }

  const today = getTodayIsoDate();
  if (dateIso < today) {
    return { valid: false, reason: 'Appointment date cannot be in the past.' };
  }

  if (settings.blocked_dates.includes(dateIso)) {
    return { valid: false, reason: 'This date is closed for studio appointments.' };
  }

  const parsed = new Date(`${dateIso}T00:00:00`);
  const dayName = WEEKDAY_NAMES[parsed.getDay()];
  if (
    dayName &&
    settings.working_days.length > 0 &&
    !settings.working_days.includes(dayName)
  ) {
    return { valid: false, reason: `Studio is closed on ${dayName}.` };
  }

  return { valid: true };
}

export function validateBookingInput(
  input: BookingCreateInput,
  settings: BusinessSettings = DEFAULT_BUSINESS_SETTINGS,
  sessionSubmittedKeys: Set<string> = new Set()
): BookingValidationErrors {
  const errors: BookingValidationErrors = {};

  if (input.honeypot && input.honeypot.trim().length > 0) {
    errors.general = 'Invalid submission detected.';
    return errors;
  }

  if (!isValidPersonName(input.customer_name)) {
    errors.customer_name = 'Please enter your full name (2–80 letters).';
  }

  if (!isValidPhoneNumber(input.customer_phone)) {
    errors.customer_phone = 'Please enter a valid 10–15 digit mobile/WhatsApp number.';
  }

  if (!isValidEmail(input.customer_email)) {
    errors.customer_email = 'Please enter a valid email address.';
  }

  if (sanitizePlainText(input.customer_address, 300).length < 8) {
    errors.customer_address =
      'Please enter your complete address, area, city, and PIN code.';
  }

  if (!(APPOINTMENT_CATEGORIES as readonly string[]).includes(input.appointment_category)) {
    errors.appointment_category = 'Please choose Hair Styling, Nail Extensions, or Makeup.';
  }

  const dateCheck = isDateSelectableForStudio(input.appointment_date, settings);
  if (!dateCheck.valid) {
    errors.appointment_date = dateCheck.reason;
  }

  const slots = generateAvailableTimeSlots(input.appointment_date, settings);
  const matchingSlot = slots.find((slot) => slot.value === input.time_slot);
  if (!input.time_slot || !matchingSlot || matchingSlot.isBlocked) {
    errors.time_slot = 'Please choose an available appointment time slot.';
  }

  const normalizedPhone = normalizePhoneDigits(input.customer_phone);
  const dedupeKey = `${normalizedPhone}|${input.appointment_category}|${input.appointment_date}|${input.time_slot}`;
  if (
    !errors.customer_phone &&
    !errors.appointment_category &&
    !errors.appointment_date &&
    !errors.time_slot
  ) {
    if (sessionSubmittedKeys.has(dedupeKey)) {
      errors.general =
        'A booking request for this service, date, and time slot was already prepared in this session.';
    }
  }

  return errors;
}

export function createBookingPreviewReceipt(
  input: BookingCreateInput
): BookingPreviewReceipt {
  const randomCode = Math.random().toString(36).slice(2, 6).toUpperCase();
  const dateCompact = input.appointment_date.replaceAll('-', '').slice(2);

  return {
    booking_reference: `ABN-PREVIEW-${dateCompact}-${randomCode}`,
    customer_name: sanitizePlainText(input.customer_name, 80),
    customer_phone: normalizePhoneDigits(input.customer_phone),
    customer_email: input.customer_email.trim().toLowerCase(),
    customer_address: sanitizePlainText(input.customer_address, 300),
    appointment_category: input.appointment_category,
    service_title_snapshot:
      sanitizePlainText(input.service_title_snapshot, 120) ||
      input.appointment_category,
    design_title_snapshot: input.design_title_snapshot
      ? sanitizePlainText(input.design_title_snapshot, 120)
      : null,
    appointment_date: input.appointment_date,
    time_slot: input.time_slot,
    message: sanitizePlainText(input.message, 500),
    created_at: new Date().toISOString(),
  };
}

export function previewReceiptToAppointmentRecord(
  receipt: BookingPreviewReceipt
): Appointment {
  return {
    id: `apt-${Date.now()}`,
    booking_reference: receipt.booking_reference,
    customer_name: receipt.customer_name,
    customer_phone: receipt.customer_phone,
    customer_email: receipt.customer_email,
    customer_address: receipt.customer_address,
    location: null,
    appointment_category: receipt.appointment_category,
    service_id: null,
    service_title_snapshot: receipt.service_title_snapshot,
    design_title_snapshot: receipt.design_title_snapshot,
    appointment_date: receipt.appointment_date,
    time_slot: receipt.time_slot,
    message: receipt.message || null,
    status: 'pending',
    cancellation_requested: false,
    cancellation_reason: null,
    admin_notes: null,
    created_at: receipt.created_at,
    updated_at: receipt.created_at,
  };
}
