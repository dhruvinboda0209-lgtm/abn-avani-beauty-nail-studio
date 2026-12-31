import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput, TextareaField } from '@/components/ui/FormFields';
import { SafeImage } from '@/components/ui/SafeImage';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useAuth } from '@/context/authStore';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { api } from '@/lib/api';
import {
  normalizePhoneDigits,
  sanitizePlainText,
} from '@/lib/validation';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import {
  createBookingPreviewReceipt,
  generateAvailableTimeSlots,
  getMaxBookingIsoDate,
  getTodayIsoDate,
  isDateSelectableForStudio,
  previewReceiptToAppointmentRecord,
  validateBookingInput,
  type BookingPreviewReceipt,
  type BookingValidationErrors,
} from '@/services/bookingService';
import {
  getPublishedStudioServices,
  getStudioServiceBySlug,
} from '@/services/catalogService';

type BookableServiceCardCategory =
  | 'Hair Styling'
  | 'Nail Extensions'
  | 'Makeup';

interface ServiceCardOption {
  category: BookableServiceCardCategory;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  fallbackDuration: string;
}

const APPOINTMENT_SERVICE_CARDS: ServiceCardOption[] = [
  {
    category: 'Hair Styling',
    title: 'Hair Styling',
    subtitle: 'Curls, Hair Straightening & Bun & Braid',
    description:
      'Beautiful curls and soft waves, smooth sleek hair straightening, or elegant hair buns and creative braids.',
    image: '/images/services/hair-styling.jpg',
    fallbackDuration: '60–75 mins',
  },
  {
    category: 'Nail Extensions',
    title: 'Nail Extensions',
    subtitle: 'Bridal, Cat-Eye, Simple & Customised',
    description:
      'Bridal, reflective Cat-Eye, minimal Simple, or Customised Nail Extensions shaped and styled to your preferences.',
    image: '/images/services/nail-extensions.jpg',
    fallbackDuration: '75–120 mins',
  },
  {
    category: 'Makeup',
    title: 'Makeup',
    subtitle: 'Simple, HD, Concealer & Party Makeup',
    description:
      'Natural everyday Simple Makeup, camera-ready HD Makeup, blended Concealer Makeup, or glamorous Party Makeup.',
    image: '/images/services/makeup-artistry.jpg',
    fallbackDuration: '60–120 mins',
  },
];

export function BookAppointmentPage() {
  useDocumentTitle('Book Appointment');

  const [searchParams] = useSearchParams();
  const { user, profile } = useAuth();
  const { studioServices, settings, isBackendLive, submitAppointment } =
    useStudioData();

  const publishedServices = useMemo(
    () => getPublishedStudioServices(studioServices),
    [studioServices]
  );

  const paramCategory = searchParams.get('category') ?? '';
  const paramServiceSlug = searchParams.get('service') ?? '';

  const preselectedService = paramServiceSlug
    ? getStudioServiceBySlug(paramServiceSlug, publishedServices)
    : undefined;

  const initialCategory: BookableServiceCardCategory = (() => {
    const candidate =
      preselectedService?.appointment_category ?? paramCategory;
    if (
      candidate === 'Hair Styling' ||
      candidate === 'Nail Extensions' ||
      candidate === 'Makeup'
    ) {
      return candidate;
    }
    return 'Hair Styling';
  })();

  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const maxDateIso = useMemo(() => getMaxBookingIsoDate(90), []);

  const [selectedCategory, setSelectedCategory] =
    useState<BookableServiceCardCategory>(initialCategory);
  const [selectedServiceSlug, setSelectedServiceSlug] = useState<string>(
    () => preselectedService?.slug ?? ''
  );
  const [customerName, setCustomerName] = useState(
    () => profile?.full_name ?? ''
  );
  const [customerPhone, setCustomerPhone] = useState(() => profile?.phone ?? '');
  const [customerEmail, setCustomerEmail] = useState(
    () => user?.email ?? profile?.email ?? ''
  );
  const [customerAddress, setCustomerAddress] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(todayIso);
  const [timeSlot, setTimeSlot] = useState('');
  const [remoteUnavailableSlots, setRemoteUnavailableSlots] = useState<
    string[]
  >([]);
  const [remoteDateClosedReason, setRemoteDateClosedReason] = useState<
    string | null
  >(null);
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<BookingValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [sessionSubmittedKeys, setSessionSubmittedKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [receipt, setReceipt] = useState<BookingPreviewReceipt | null>(null);

  const selectedCard = useMemo(
    () =>
      APPOINTMENT_SERVICE_CARDS.find(
        (card) => card.category === selectedCategory
      ) ?? APPOINTMENT_SERVICE_CARDS[0]!,
    [selectedCategory]
  );

  const categoryServices = useMemo(
    () =>
      publishedServices.filter(
        (svc) => svc.appointment_category === selectedCategory
      ),
    [publishedServices, selectedCategory]
  );

  const matchedDbService = useMemo(() => {
    const chosen = categoryServices.find(
      (svc) => svc.slug === selectedServiceSlug
    );
    if (chosen) return chosen;
    return categoryServices[0];
  }, [categoryServices, selectedServiceSlug]);

  const dateAvailability = useMemo(
    () => isDateSelectableForStudio(appointmentDate, settings),
    [appointmentDate, settings]
  );

  const availableSlots = useMemo(
    () => generateAvailableTimeSlots(appointmentDate, settings),
    [appointmentDate, settings]
  );

  useEffect(() => {
    if (!isBackendLive || !appointmentDate || !selectedCategory) {
      return;
    }

    let active = true;
    async function loadSlotAvailability() {
      try {
        const { data } = await api.get<{
          ok: boolean;
          isDateOpen?: boolean;
          closedReason?: string | null;
          unavailableSlots?: string[];
        }>('/appointments/availability', {
          params: { date: appointmentDate, category: selectedCategory },
        });
        if (!active) return;
        setRemoteDateClosedReason(
          data.isDateOpen === false ? data.closedReason ?? 'Studio closed.' : null
        );
        const blocked = Array.isArray(data.unavailableSlots)
          ? data.unavailableSlots
          : [];
        setRemoteUnavailableSlots(blocked);
        setTimeSlot((curr) => (blocked.includes(curr) ? '' : curr));
      } catch {
        // Preserve local studio open-hours fallback if check briefly fails
      }
    }

    void loadSlotAvailability();
    return () => {
      active = false;
    };
  }, [appointmentDate, isBackendLive, selectedCategory]);

  const bookableSlots = useMemo(() => {
    const blockedSet = new Set(remoteUnavailableSlots);
    return availableSlots.filter(
      (slot) => !slot.isBlocked && !blockedSet.has(slot.value)
    );
  }, [availableSlots, remoteUnavailableSlots]);

  function handleSelectServiceCard(category: BookableServiceCardCategory) {
    setSelectedCategory(category);
    const firstForCat = publishedServices.find(
      (svc) => svc.appointment_category === category
    );
    setSelectedServiceSlug(firstForCat?.slug ?? '');
    setTimeSlot('');
    if (errors.appointment_category) {
      setErrors((prev) => ({ ...prev, appointment_category: undefined }));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const serviceSnapshot = matchedDbService?.name ?? selectedCard.title;

    const payload = {
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail,
      customer_address: customerAddress,
      appointment_category: selectedCategory,
      service_id: matchedDbService?.id ?? null,
      service_title_snapshot: serviceSnapshot,
      design_title_snapshot: null,
      appointment_date: appointmentDate,
      time_slot: timeSlot,
      message: notes,
      honeypot,
    };

    const validationErrors = validateBookingInput(
      payload,
      settings,
      sessionSubmittedKeys
    );

    if (remoteUnavailableSlots.includes(timeSlot)) {
      validationErrors.time_slot =
        'This time slot was just booked. Please select another available slot.';
    }

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const basePreview = createBookingPreviewReceipt(payload);
    const preview: BookingPreviewReceipt = isBackendLive
      ? {
          ...basePreview,
          booking_reference: basePreview.booking_reference.replace(
            'ABN-PREVIEW-',
            'ABN-APT-'
          ),
        }
      : basePreview;

    setSubmitting(true);
    const res = await submitAppointment(previewReceiptToAppointmentRecord(preview));
    setSubmitting(false);

    if (!res.ok) {
      setErrors({ general: res.error ?? 'Could not submit booking.' });
      return;
    }

    const finalReceipt: BookingPreviewReceipt = res.appointment
      ? {
          ...preview,
          booking_reference: res.appointment.booking_reference,
          created_at: res.appointment.created_at,
        }
      : preview;

    const dedupeKey = `${normalizePhoneDigits(customerPhone)}|${selectedCategory}|${appointmentDate}|${timeSlot}`;
    setSessionSubmittedKeys((prev) => new Set(prev).add(dedupeKey));
    setReceipt(finalReceipt);
  }

  function handleBookAnother() {
    setCustomerName(profile?.full_name ?? '');
    setCustomerPhone(profile?.phone ?? '');
    setCustomerEmail(user?.email ?? profile?.email ?? '');
    setCustomerAddress('');
    setAppointmentDate(todayIso);
    setTimeSlot('');
    setNotes('');
    setErrors({});
    setReceipt(null);
  }

  const receiptWhatsappUrl = receipt
    ? buildWhatsAppUrl(
        {
          kind: 'general',
          note: [
            `Appointment Request (${receipt.booking_reference})`,
            `Service: ${receipt.service_title_snapshot} (${receipt.appointment_category})`,
            `Name: ${receipt.customer_name}`,
            `Mobile: ${receipt.customer_phone}`,
            `Email: ${receipt.customer_email}`,
            `Address: ${receipt.customer_address}`,
            `Date: ${receipt.appointment_date}`,
            `Time Slot: ${receipt.time_slot}`,
            receipt.message ? `Additional Notes: ${receipt.message}` : null,
            'Please confirm my appointment slot.',
          ]
            .filter(Boolean)
            .join('\n'),
        },
        settings
      )
    : buildWhatsAppUrl({ kind: 'general' }, settings);

  return (
    <>
      <section className="border-b border-brand-hairline bg-white py-9 sm:py-14">
        <Container>
          <SectionHeader
            as="h1"
            align="left"
            eyebrow="Hair Styling • Nail Extensions • Makeup"
            title="Book an Appointment"
            subtitle="Choose your preferred beauty service card, enter your complete address and contact details, and pick an open date and time slot."
          />
        </Container>
      </section>

      <section className="py-8 sm:py-14">
        <Container>
          {receipt ? (
            <div className="abn-scale-soft mx-auto max-w-2xl rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="abn-pop-subtle inline-flex h-12 w-12 items-center justify-center rounded-full bg-champagne-soft text-mocha ring-2 ring-champagne/30">
                  <CheckCircle2 className="h-6 w-6 text-champagne" />
                </span>
                <Badge tone="gold">
                  {isBackendLive
                    ? 'Saved in MongoDB'
                    : 'Frontend Preview • Session Only'}
                </Badge>
              </div>

              <h2 className="mt-5 font-editorial text-3xl font-semibold text-mocha sm:text-4xl">
                Appointment Request Received
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-mocha-light">
                Thank you,{' '}
                <strong className="text-mocha">{receipt.customer_name}</strong>.
                {isBackendLive
                  ? ' Your appointment details and address have been recorded cleanly for ABN review.'
                  : ' Backend / MongoDB is currently disconnected, so this summary is stored for your current session only. You can also send your summary on WhatsApp below.'}
              </p>

              <dl className="mt-6 grid grid-cols-1 gap-4 rounded-sm border border-brand-hairline bg-ivory p-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                    Reference
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-mocha">
                    {receipt.booking_reference}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                    Selected Service
                  </dt>
                  <dd className="mt-0.5 font-semibold text-mocha">
                    {receipt.service_title_snapshot}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                    Email Address
                  </dt>
                  <dd className="mt-0.5 font-medium text-mocha">
                    {receipt.customer_email}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                    Mobile Number
                  </dt>
                  <dd className="mt-0.5 font-medium text-mocha">
                    {receipt.customer_phone}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                    Preferred Date
                  </dt>
                  <dd className="mt-0.5 font-medium text-mocha">
                    {receipt.appointment_date}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                    Preferred Time
                  </dt>
                  <dd className="mt-0.5 font-medium text-mocha">
                    {receipt.time_slot}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                    Complete Address
                  </dt>
                  <dd className="mt-0.5 text-mocha">{receipt.customer_address}</dd>
                </div>
                {receipt.message && (
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                      Additional Notes
                    </dt>
                    <dd className="mt-0.5 text-mocha-light">{receipt.message}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a
                  href={receiptWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-sm bg-mocha px-6 py-3 text-xs font-medium uppercase tracking-[0.12em] text-white shadow-soft transition-colors hover:bg-mocha-dark"
                >
                  <MessageCircle className="h-4 w-4 text-champagne" />
                  Confirm via WhatsApp Now
                </a>
                <Button variant="outline" size="lg" onClick={handleBookAnother}>
                  Book Another Slot
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
              <form
                onSubmit={handleSubmit}
                noValidate
                className="abn-fade-up space-y-6 rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:space-y-8 sm:p-8 lg:col-span-8"
              >
                {!isBackendLive && (
                  <div className="flex items-start gap-2.5 rounded-sm border border-gold-hairline bg-ivory-warm p-4 text-xs leading-relaxed text-mocha">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                    <span>
                      <strong>Session Preview Mode:</strong> Start the Express +
                      MongoDB backend (<code>npm run server:dev</code>) to enable
                      live slot conflict checks and permanent booking storage.
                    </span>
                  </div>
                )}

                {errors.general && (
                  <div
                    role="alert"
                    className="abn-alert-enter flex items-start gap-2.5 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-4 text-xs font-medium text-mocha"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-mocha" />
                    <span>{errors.general}</span>
                  </div>
                )}

                {/* Honeypot */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="booking-website">Leave empty</label>
                  <input
                    id="booking-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                {/* 1. Service Selection Cards */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
                      1. Select Service <span className="text-dusty-rose">*</span>
                    </h2>
                    <span className="text-xs text-mocha-light">
                      One service per appointment
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Appointment service selection"
                    className="grid grid-cols-1 gap-4 md:grid-cols-3"
                  >
                    {APPOINTMENT_SERVICE_CARDS.map((card) => {
                      const isSelected = selectedCategory === card.category;
                      return (
                        <button
                          key={card.category}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => handleSelectServiceCard(card.category)}
                          className={`group flex flex-col overflow-hidden rounded-sm border text-left transition-[border-color,background-color,box-shadow,transform] duration-250 ease-out active:scale-[0.99] cursor-pointer ${
                            isSelected
                              ? 'border-mocha bg-ivory shadow-card ring-2 ring-champagne/70 -translate-y-0.5'
                              : 'border-brand-hairline bg-white hover:-translate-y-0.5 hover:border-mocha/50 hover:shadow-soft'
                          }`}
                        >
                          <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-brand-hairline bg-ivory-warm md:aspect-[4/3]">
                            <SafeImage
                              src={card.image}
                              fallbackCategory="service"
                              alt={`${card.title} at ABN Studio`}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                            <div className="absolute right-2.5 top-2.5">
                              {isSelected ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-mocha px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white shadow-soft">
                                  <Check className="h-3 w-3 text-champagne" />
                                  Selected
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-mocha/20 bg-white/90 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] text-mocha-light">
                                  Select
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-1 flex-col p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-champagne">
                              {card.subtitle}
                            </p>
                            <h3 className="mt-1 font-editorial text-xl font-semibold text-mocha">
                              {card.title}
                            </h3>
                            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-mocha-light">
                              {card.description}
                            </p>
                            <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-mocha">
                              <Clock className="h-3.5 w-3.5 text-champagne" />
                              Typical session: {card.fallbackDuration}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {errors.appointment_category && (
                    <p role="alert" className="text-xs font-medium text-dusty-rose">
                      {errors.appointment_category}
                    </p>
                  )}

                  {categoryServices.length > 0 && (
                    <div className="space-y-2.5 rounded-sm border border-brand-hairline bg-ivory/70 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                        Choose Specific {selectedCategory} Option
                      </p>
                      <div
                        role="radiogroup"
                        aria-label={`Specific ${selectedCategory} option`}
                        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                      >
                        {categoryServices.map((svc) => {
                          const isChosen = matchedDbService?.slug === svc.slug;
                          return (
                            <button
                              key={svc.slug}
                              type="button"
                              role="radio"
                              aria-checked={isChosen}
                              onClick={() => setSelectedServiceSlug(svc.slug)}
                              className={`flex flex-col items-start rounded-sm border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                                isChosen
                                  ? 'border-mocha bg-white text-mocha shadow-soft ring-1 ring-champagne'
                                  : 'border-mocha/20 bg-white/75 text-mocha-light hover:border-mocha hover:text-mocha'
                              }`}
                            >
                              <span className="text-xs font-semibold text-mocha">
                                {svc.name}
                              </span>
                              <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-mocha-light">
                                {svc.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Customer Details & Complete Address */}
                <div className="space-y-5 border-t border-brand-hairline pt-6 sm:pt-7">
                  <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
                    2. Customer Details &amp; Complete Address
                  </h2>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TextInput
                      id="booking-name"
                      label="Full Name"
                      required
                      placeholder="e.g. Avani Patel"
                      value={customerName}
                      error={errors.customer_name}
                      onChange={(event) => setCustomerName(event.target.value)}
                    />
                    <TextInput
                      id="booking-phone"
                      label="Mobile Number"
                      type="tel"
                      required
                      placeholder="e.g. 9974253029"
                      hint="10–15 digits for appointment updates"
                      value={customerPhone}
                      error={errors.customer_phone}
                      onChange={(event) => setCustomerPhone(event.target.value)}
                    />
                  </div>

                  <TextInput
                    id="booking-email"
                    label="Email Address"
                    type="email"
                    required
                    placeholder="e.g. customer@example.com"
                    value={customerEmail}
                    error={errors.customer_email}
                    onChange={(event) => setCustomerEmail(event.target.value)}
                  />

                  <TextareaField
                    id="booking-address"
                    label="Complete Address"
                    required
                    rows={3}
                    maxLength={300}
                    placeholder="Enter your complete address, area, city and PIN code"
                    value={customerAddress}
                    error={errors.customer_address}
                    onChange={(event) => setCustomerAddress(event.target.value)}
                  />
                </div>

                {/* 3. Appointment Date & Preferred Time */}
                <div className="space-y-4 border-t border-brand-hairline pt-6 sm:pt-7">
                  <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
                    3. Appointment Date &amp; Preferred Time
                  </h2>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TextInput
                      id="booking-date"
                      label="Appointment Date"
                      type="date"
                      required
                      min={todayIso}
                      max={maxDateIso}
                      value={appointmentDate}
                      error={
                        errors.appointment_date ??
                        (!dateAvailability.valid
                          ? dateAvailability.reason
                          : undefined)
                      }
                      onChange={(event) => {
                        setAppointmentDate(event.target.value);
                        setTimeSlot('');
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                      Preferred Time <span className="text-dusty-rose">*</span>
                    </p>

                    {!dateAvailability.valid || remoteDateClosedReason ? (
                      <p className="rounded-sm border border-brand-hairline bg-ivory p-3 text-xs text-mocha-light">
                        {remoteDateClosedReason ||
                          'Please choose an open date to view available appointment times.'}
                      </p>
                    ) : bookableSlots.length === 0 ? (
                      <p className="rounded-sm border border-brand-hairline bg-ivory p-3 text-xs text-mocha-light">
                        All appointment time slots for this date and service are
                        currently booked. Please pick another date.
                      </p>
                    ) : (
                      <div
                        role="radiogroup"
                        aria-label="Preferred appointment time slots"
                        className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5"
                      >
                        {bookableSlots.map((slot) => {
                          const isSelected = timeSlot === slot.value;
                          return (
                            <button
                              key={slot.value}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => setTimeSlot(slot.value)}
                              className={`min-h-11 rounded-sm border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-mocha bg-mocha text-white shadow-soft'
                                  : 'border-mocha/20 bg-ivory/60 text-mocha hover:border-mocha hover:bg-ivory'
                              }`}
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {errors.time_slot && (
                      <p role="alert" className="text-xs font-medium text-dusty-rose">
                        {errors.time_slot}
                      </p>
                    )}
                  </div>
                </div>

                {/* 4. Additional Notes */}
                <div className="space-y-4 border-t border-brand-hairline pt-7">
                  <TextareaField
                    id="booking-notes"
                    label="Additional Notes (Optional)"
                    placeholder="Share outfit shade, hair styling preferences, or nail shape inspirations..."
                    maxLength={500}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  className="w-full sm:w-auto"
                >
                  <Calendar className="h-4 w-4" />
                  {submitting
                    ? 'Submitting Request...'
                    : 'Submit Appointment Request'}
                </Button>
              </form>

              {/* Summary Sidebar */}
              <aside className="space-y-6 lg:col-span-4">
                <div className="sticky top-24 rounded-sm border border-gold-hairline bg-white p-6 shadow-card">
                  <Badge tone="gold">
                    <Sparkles className="h-3 w-3 text-champagne" />
                    Appointment Summary
                  </Badge>

                  <div className="mt-4 aspect-[4/3] overflow-hidden rounded-sm border border-brand-hairline bg-ivory">
                    <SafeImage
                      src={selectedCard.image}
                      fallbackCategory="service"
                      alt={selectedCard.title}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <dl className="mt-5 space-y-3.5 text-sm">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                        Selected Service
                      </dt>
                      <dd className="mt-0.5 font-editorial text-2xl font-semibold text-mocha">
                        {matchedDbService?.name ?? selectedCard.title}
                      </dd>
                      <dd className="mt-0.5 text-xs text-mocha-light">
                        {selectedCard.title} &bull;{' '}
                        {matchedDbService?.description ?? selectedCard.subtitle}
                      </dd>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t border-brand-hairline pt-3">
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                          Date
                        </dt>
                        <dd className="mt-0.5 font-medium text-mocha">
                          {appointmentDate || 'Not selected'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                          Time Slot
                        </dt>
                        <dd className="mt-0.5 font-medium text-mocha">
                          {timeSlot || 'Choose slot'}
                        </dd>
                      </div>
                    </div>

                    {customerEmail.trim() && (
                      <div className="flex items-start gap-2 border-t border-brand-hairline pt-3 text-xs text-mocha-light">
                        <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-champagne" />
                        <span className="break-all">{customerEmail.trim()}</span>
                      </div>
                    )}

                    {customerAddress.trim() && (
                      <div className="flex items-start gap-2 border-t border-brand-hairline pt-3 text-xs text-mocha-light">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-champagne" />
                        <span>{sanitizePlainText(customerAddress, 180)}</span>
                      </div>
                    )}
                  </dl>

                  {notes && (
                    <div className="mt-4 rounded-sm bg-ivory p-3 text-xs text-mocha-light">
                      <span className="font-semibold text-mocha">Note:</span>{' '}
                      {sanitizePlainText(notes, 180)}
                    </div>
                  )}
                </div>
              </aside>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
