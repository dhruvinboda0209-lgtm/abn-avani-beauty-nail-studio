import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SelectField, TextInput, TextareaField } from '@/components/ui/FormFields';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { RevealSection } from '@/components/ui/RevealSection';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { SERVICE_LOCATIONS } from '@/lib/constants';
import {
  isValidPersonName,
  isValidPhoneNumber,
  sanitizePlainText,
} from '@/lib/validation';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type { EnquiryType } from '@/types';

interface EnquiryFormErrors {
  customer_name?: string;
  customer_phone?: string;
  message?: string;
}

interface EnquiryReceipt {
  customer_name: string;
  customer_phone: string;
  enquiry_type: EnquiryType;
  mobile_model: string;
  message: string;
}

const ENQUIRY_TYPE_LABELS: Record<EnquiryType, string> = {
  press_on_nails: 'Press-On Nails (Ready / Custom Set)',
  nail_extensions: 'Nail Extensions Appointment',
  hair_styling: 'Hair Styling Appointment',
  makeup_service: 'Makeup Appointment',
  mobile_cover: 'Traditional Designer Mobile Cover',
  custom_order: 'Custom Order Request',
  general: 'General Studio Enquiry',
};

export function ContactPage() {
  useDocumentTitle('Contact Us');
  const { settings, isBackendLive } = useStudioData();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [enquiryType, setEnquiryType] = useState<EnquiryType>('general');
  const [mobileModel, setMobileModel] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<EnquiryFormErrors>({});
  const [receipt, setReceipt] = useState<EnquiryReceipt | null>(null);

  const generalWhatsappUrl = buildWhatsAppUrl({ kind: 'general' }, settings);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (honeypot.trim().length > 0) return;

    const nextErrors: EnquiryFormErrors = {};
    if (!isValidPersonName(customerName)) {
      nextErrors.customer_name = 'Please enter your name (2–80 letters).';
    }
    if (!isValidPhoneNumber(customerPhone)) {
      nextErrors.customer_phone = 'Please enter a valid 10–15 digit phone number.';
    }
    const cleanMessage = sanitizePlainText(message, 500);
    if (cleanMessage.length < 5) {
      nextErrors.message = 'Please enter a brief enquiry message (at least 5 characters).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setReceipt({
      customer_name: sanitizePlainText(customerName, 80),
      customer_phone: sanitizePlainText(customerPhone, 20),
      enquiry_type: enquiryType,
      mobile_model: sanitizePlainText(mobileModel, 60),
      message: cleanMessage,
    });
  }

  function handleReset() {
    setCustomerName('');
    setCustomerPhone('');
    setEnquiryType('general');
    setMobileModel('');
    setMessage('');
    setErrors({});
    setReceipt(null);
  }

  const receiptWhatsappUrl = receipt
    ? buildWhatsAppUrl(
        {
          kind: 'general',
          note: [
            `Enquiry Type: ${ENQUIRY_TYPE_LABELS[receipt.enquiry_type]}`,
            `Name: ${receipt.customer_name}`,
            `Phone: ${receipt.customer_phone}`,
            receipt.mobile_model ? `Mobile Model: ${receipt.mobile_model}` : null,
            `Message: ${receipt.message}`,
          ]
            .filter(Boolean)
            .join('\n'),
        },
        settings
      )
    : generalWhatsappUrl;

  return (
    <>
      <section className="border-b border-brand-hairline bg-white py-9 sm:py-14">
        <Container className="abn-fade-up">
          <SectionHeader
            as="h1"
            align="left"
            eyebrow="Rajkot • Tankara • Morbi"
            title="Contact ABN Studio"
            subtitle="Have questions about Press-On Nails, Traditional Mobile Covers, or Hair Styling, Nail Extensions & Makeup appointments? Reach us on WhatsApp or prepare an enquiry below."
          />
        </Container>
      </section>

      <section className="py-9 sm:py-14">
        <Container>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="abn-fade-up space-y-6 lg:col-span-5">
              <div className="abn-card-lift rounded-sm border border-gold-hairline bg-white p-5 shadow-soft sm:p-8">
                <Badge tone="gold">Direct Studio Channels</Badge>
                <h2 className="mt-3 font-editorial text-[24px] font-semibold text-mocha sm:mt-4 sm:text-3xl">
                  {settings.brand_name} &ndash; {settings.full_brand_name}
                </h2>

                <ul className="mt-6 space-y-5 text-sm text-mocha-light">
                  <li className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                        Phone &amp; WhatsApp
                      </p>
                      <a
                        href={`tel:${settings.whatsapp_country_code}${settings.whatsapp_number}`}
                        className="mt-0.5 inline-block font-medium text-mocha hover:text-champagne"
                      >
                        {settings.phone_display}
                      </a>
                    </div>
                  </li>

                  <li className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                        Studio Hours
                      </p>
                      <p className="mt-0.5">
                        {settings.opening_time} &ndash; {settings.closing_time} &bull;{' '}
                        {settings.working_days.length === 7
                          ? 'Open Monday to Sunday'
                          : settings.working_days.join(', ')}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                        Service Locations
                      </p>
                      <p className="mt-0.5">
                        {SERVICE_LOCATIONS.join(' • ')} (Appointments) &bull; Pan-India Cover &amp; Press-On Orders
                      </p>
                    </div>
                  </li>
                </ul>

                <div className="mt-8 border-t border-brand-hairline pt-6">
                  <a
                    href={generalWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-mocha px-5 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-white shadow-soft transition-[background-color,box-shadow,transform] duration-250 hover:-translate-y-0.5 hover:bg-mocha-dark hover:shadow-card active:scale-[0.985]"
                  >
                    <MessageCircle className="h-4 w-4 text-champagne" />
                    Chat Instantly on WhatsApp
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              {receipt ? (
                <div className="abn-scale-soft rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-10">
                  <span className="abn-pop-subtle inline-flex h-12 w-12 items-center justify-center rounded-full bg-champagne-soft text-mocha">
                    <CheckCircle2 className="h-6 w-6 text-champagne" />
                  </span>
                  <h2 className="mt-4 font-editorial text-[24px] font-semibold text-mocha sm:text-3xl">
                    Enquiry Ready to Send
                  </h2>
                  <p className="mt-2 text-sm text-mocha-light">
                    Your enquiry has been validated. Tap below to deliver this message directly
                    to ABN on WhatsApp.
                  </p>

                  <dl className="mt-6 grid grid-cols-1 gap-4 rounded-sm border border-brand-hairline bg-ivory p-5 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                        Name
                      </dt>
                      <dd className="mt-0.5 font-medium text-mocha">{receipt.customer_name}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                        Mobile Number
                      </dt>
                      <dd className="mt-0.5 font-medium text-mocha">{receipt.customer_phone}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                        Enquiry Category
                      </dt>
                      <dd className="mt-0.5 font-medium text-mocha">
                        {ENQUIRY_TYPE_LABELS[receipt.enquiry_type]}
                      </dd>
                    </div>
                    {receipt.mobile_model && (
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                          Mobile Model
                        </dt>
                        <dd className="mt-0.5 font-medium text-mocha">{receipt.mobile_model}</dd>
                      </div>
                    )}
                    <div className="sm:col-span-2">
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                        Message
                      </dt>
                      <dd className="mt-0.5 text-mocha-light">{receipt.message}</dd>
                    </div>
                  </dl>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <a
                      href={receiptWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-mocha px-6 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-mocha-dark"
                    >
                      <MessageCircle className="h-4 w-4 text-champagne" />
                      Send Enquiry via WhatsApp
                    </a>
                    <Button variant="outline" size="md" onClick={handleReset}>
                      New Enquiry
                    </Button>
                  </div>
                </div>
              ) : (
                <RevealSection>
                  <form
                    onSubmit={handleSubmit}
                    noValidate
                    className="space-y-5 rounded-sm border border-brand-hairline bg-white p-5 shadow-soft sm:p-8"
                  >
                  {!isBackendLive && (
                    <div className="flex items-start gap-2.5 rounded-sm border border-gold-hairline bg-ivory-warm p-3.5 text-xs text-mocha">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                      <span>
                        Session preview mode: Validated enquiries can be dispatched directly to
                        our studio WhatsApp.
                      </span>
                    </div>
                  )}

                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="contact-website">Leave blank</label>
                    <input
                      id="contact-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TextInput
                      id="contact-name"
                      label="Your Name"
                      required
                      placeholder="e.g. Avani Shah"
                      value={customerName}
                      error={errors.customer_name}
                      onChange={(event) => setCustomerName(event.target.value)}
                    />

                    <TextInput
                      id="contact-phone"
                      label="Mobile / WhatsApp Number"
                      type="tel"
                      required
                      placeholder="e.g. 9974253029"
                      value={customerPhone}
                      error={errors.customer_phone}
                      onChange={(event) => setCustomerPhone(event.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <SelectField
                      id="contact-type"
                      label="Enquiry Type"
                      value={enquiryType}
                      onChange={(event) => setEnquiryType(event.target.value as EnquiryType)}
                    >
                      {(Object.keys(ENQUIRY_TYPE_LABELS) as EnquiryType[]).map((key) => (
                        <option key={key} value={key}>
                          {ENQUIRY_TYPE_LABELS[key]}
                        </option>
                      ))}
                    </SelectField>

                    {(enquiryType === 'mobile_cover' || enquiryType === 'custom_order') && (
                      <TextInput
                        id="contact-mobile-model"
                        label="Phone Model (Optional)"
                        placeholder="e.g. iPhone 15 Pro, Samsung S24"
                        value={mobileModel}
                        onChange={(event) => setMobileModel(event.target.value)}
                      />
                    )}
                  </div>

                  <TextareaField
                    id="contact-message"
                    label="How can we help?"
                    required
                    placeholder="Tell us about your press-on nail set, mobile cover model, or Rajkot / Tankara / Morbi appointment..."
                    value={message}
                    error={errors.message}
                    onChange={(event) => setMessage(event.target.value)}
                  />

                  <Button type="submit" variant="primary" size="lg" className="w-full sm:w-auto">
                    <Send className="h-4 w-4" />
                    Prepare Studio Enquiry
                  </Button>
                  </form>
                </RevealSection>
              )}
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
