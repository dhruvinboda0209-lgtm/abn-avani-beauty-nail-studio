import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_CATEGORIES,
  DEFAULT_BUSINESS_SETTINGS,
  PRESS_ON_NAIL_CATEGORIES,
} from '@/lib/constants';
import {
  generateAvailableTimeSlots,
  getTodayIsoDate,
  isDateSelectableForStudio,
  validateBookingInput,
} from '@/services/bookingService';
import {
  getMobileCoverBySlug,
  getPressOnNailBySlug,
  getPublishedMobileCovers,
  getPublishedPressOnNails,
  getPublishedStudioServices,
  getStudioServiceBySlug,
} from '@/services/catalogService';

describe('ABN Catalog & Service Structure', () => {
  it('loads Press-On Nails, Traditional Mobile Covers, and Studio Services with complete photos', () => {
    const pressOns = getPublishedPressOnNails();
    const covers = getPublishedMobileCovers();
    const services = getPublishedStudioServices();

    expect(pressOns).toHaveLength(5);
    expect(covers).toHaveLength(4);
    expect(services.length).toBeGreaterThanOrEqual(10);

    for (const nail of pressOns) {
      expect(nail.image_url).toBeTruthy();
    }
    for (const coverItem of covers) {
      expect(coverItem.image_url).toBeTruthy();
    }
    for (const svc of services) {
      expect(svc.image_url).toBeTruthy();
    }

    expect(APPOINTMENT_CATEGORIES).toEqual([
      'Hair Styling',
      'Nail Extensions',
      'Makeup',
      'Other Services',
    ]);

    const goldLeaf = getPressOnNailBySlug('champagne-gold-leaf-cat-eye-press-on-nails');
    expect(goldLeaf?.gallery_urls).toHaveLength(2);

    const cover = getMobileCoverBySlug('oxidised-silver-radha-krishna-traditional-cover');
    expect(cover?.mobile_model).toBeTruthy();
    expect(cover?.quantity).toBeGreaterThanOrEqual(0);
    expect(cover?.additional_design).toBeTruthy();

    const bridalMakeup = getStudioServiceBySlug('bridal-makeup');
    expect(bridalMakeup).toBeUndefined();

    expect(PRESS_ON_NAIL_CATEGORIES).toEqual([
      'Bridal Press-On Nails',
      'Cat-Eye Press-On Nails',
      'Shimmer & Glitter Press-On Nails',
      'Simple Press-On Nails',
      'Premium Press-On Nails',
    ]);

    expect(
      services
        .filter((s) => s.appointment_category === 'Hair Styling')
        .map((s) => s.name)
    ).toEqual(['Curls', 'Hair Straightening', 'Bun & Braid']);

    expect(
      services
        .filter((s) => s.appointment_category === 'Nail Extensions')
        .map((s) => s.name)
    ).toEqual([
      'Bridal Nail Extensions',
      'Cat-Eye Nail Extensions',
      'Simple Nail Extensions',
      'Customised Nail Extensions',
    ]);

    expect(
      services
        .filter((s) => s.appointment_category === 'Makeup')
        .map((s) => s.name)
    ).toEqual([
      'Simple Makeup',
      'HD Makeup',
      'Concealer Makeup',
      'Party Makeup',
    ]);

    const hdMakeup = getStudioServiceBySlug('hd-makeup');
    expect(hdMakeup?.appointment_category).toBe('Makeup');
  });
});

describe('Appointment Booking Validation, Address & Slots', () => {
  it('generates hourly studio slots and respects blocked slots', () => {
    const today = getTodayIsoDate();
    const slots = generateAvailableTimeSlots(today, {
      ...DEFAULT_BUSINESS_SETTINGS,
      blocked_slots: { [today]: ['12:00 PM'] },
    });

    expect(slots.length).toBeGreaterThanOrEqual(8);
    expect(slots[0]?.label).toBe('10:00 AM');
    expect(slots.find((s) => s.value === '12:00 PM')?.isBlocked).toBe(true);
  });

  it('rejects past dates and blocked dates', () => {
    expect(isDateSelectableForStudio('2020-01-01').valid).toBe(false);
    expect(
      isDateSelectableForStudio(getTodayIsoDate(), {
        ...DEFAULT_BUSINESS_SETTINGS,
        blocked_dates: [getTodayIsoDate()],
      }).valid
    ).toBe(false);
  });

  it('enforces mandatory email, complete address, service category, and valid time slot without city restrictions', () => {
    const today = getTodayIsoDate();

    const invalidFields = validateBookingInput({
      customer_name: 'Avani Patel',
      customer_phone: '9974253029',
      customer_email: 'not-an-email',
      customer_address: 'Short',
      appointment_category: 'Hair Styling',
      service_id: null,
      service_title_snapshot: 'Hair Styling',
      design_title_snapshot: null,
      appointment_date: today,
      time_slot: '11:00 AM',
      message: '',
    });

    expect(invalidFields.customer_email).toMatch(/valid email/i);
    expect(invalidFields.customer_address).toMatch(/complete address/i);

    const validBooking = validateBookingInput({
      customer_name: 'Avani Patel',
      customer_phone: '9974253029',
      customer_email: 'avani@example.com',
      customer_address: '14 Heritage Avenue, University Road, Rajkot 360005',
      appointment_category: 'Nail Extensions',
      service_id: null,
      service_title_snapshot: 'Nail Extensions',
      design_title_snapshot: null,
      appointment_date: today,
      time_slot: '11:00 AM',
      message: 'French almond shape',
    });

    expect(validBooking).toEqual({});
  });

  it('prevents duplicate session bookings for the same phone, service, date, and slot', () => {
    const today = getTodayIsoDate();
    const validPayload = {
      customer_name: 'Avani Patel',
      customer_phone: '9974253029',
      customer_email: 'avani@example.com',
      customer_address: '14 Heritage Avenue, University Road, Rajkot 360005',
      appointment_category: 'Makeup' as const,
      service_id: null,
      service_title_snapshot: 'Makeup',
      design_title_snapshot: null,
      appointment_date: today,
      time_slot: '11:00 AM',
      message: 'Bridal booking',
    };

    const dedupe = new Set([`9974253029|Makeup|${today}|11:00 AM`]);
    const dupErr = validateBookingInput(
      validPayload,
      DEFAULT_BUSINESS_SETTINGS,
      dedupe
    );
    expect(dupErr.general).toMatch(/already prepared/i);
  });
});
