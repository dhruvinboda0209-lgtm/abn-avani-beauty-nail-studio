import { Calendar, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SelectField, TextInput, TextareaField } from '@/components/ui/FormFields';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { BRAND, DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

const BRAND_SWATCHES = [
  { name: 'Mocha Brown', hex: '#6B4F45', role: 'Primary Text, CTAs & Structure', text: 'text-white', bg: 'bg-mocha' },
  { name: 'Dusty Rose', hex: '#C58D91', role: 'Feminine Accents & Secondary Highlights', text: 'text-white', bg: 'bg-dusty-rose' },
  { name: 'Champagne Gold', hex: '#C6A56B', role: 'Luxury Dividers, Eyebrows & Borders', text: 'text-white', bg: 'bg-champagne' },
  { name: 'Soft Ivory', hex: '#F8F3ED', role: 'Editorial Canvas Background', text: 'text-mocha', bg: 'bg-ivory border border-mocha/15' },
  { name: 'Pure White', hex: '#FFFFFF', role: 'Cards, Product Frames & Forms', text: 'text-mocha', bg: 'bg-white border border-mocha/15' },
] as const;

export function DesignSystemPreviewPage() {
  useDocumentTitle();
  const whatsappUrl = buildWhatsAppUrl({ kind: 'general' }, DEFAULT_BUSINESS_SETTINGS);

  return (
    <>
      {/* Editorial Hero Featuring Official ABN Brand Logo */}
      <section className="border-b border-brand-hairline bg-white py-16 sm:py-24">
        <Container>
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <Badge tone="gold">
                <Sparkles className="h-3.5 w-3.5 text-champagne" />
                {BRAND.fullName}
              </Badge>

              <h1 className="font-editorial text-4xl font-semibold leading-tight text-mocha sm:text-5xl lg:text-6xl">
                {BRAND.headline}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-mocha-light sm:text-lg">
                A bespoke sanctuary crafted for artistic nail extensions, handcrafted
                traditional designer mobile covers, and timeless bridal &amp; beauty artistry.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <LinkButton to="/book-appointment" variant="primary" size="lg">
                  <Calendar className="h-4 w-4" />
                  Book Appointment
                </LinkButton>
                <LinkButton to="/press-on-nails" variant="outline" size="lg">
                  Explore Press-On Nails
                </LinkButton>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center gap-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] text-mocha transition-colors hover:text-champagne"
                >
                  <MessageCircle className="h-4 w-4 text-dusty-rose" />
                  WhatsApp Studio
                </a>
              </div>
            </div>

            {/* Official Brand Emblem Presentation */}
            <div className="flex justify-center lg:col-span-5">
              <div className="flex flex-col items-center rounded-sm border border-gold-hairline bg-ivory p-8 sm:p-10 shadow-card">
                <BrandLogo size="xl" priority />
                <p className="mt-5 text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-mocha-light">
                  Official Brand Emblem &bull; Unaltered Original
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Brand Design System Palette */}
      <section className="py-16 sm:py-20">
        <Container>
          <SectionHeader
            eyebrow="Phase 2 Complete"
            title="Brand Identity & Design System"
            subtitle="Every surface, button, typography pairing, and card strictly adheres to the ABN luxury editorial palette."
          />

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {BRAND_SWATCHES.map((swatch) => (
              <div
                key={swatch.hex}
                className="overflow-hidden rounded-sm border border-brand-hairline bg-white shadow-soft"
              >
                <div className={`h-24 w-full ${swatch.bg}`} />
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-editorial text-lg font-semibold text-mocha">
                      {swatch.name}
                    </h3>
                    <code className="text-xs font-medium text-mocha-light">
                      {swatch.hex}
                    </code>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-mocha-light">
                    {swatch.role}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Interactive Component Tokens Preview */}
          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="rounded-sm border border-brand-hairline bg-white p-6 sm:p-8 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne">
                Typography &amp; Controls
              </p>
              <h3 className="mt-2 font-editorial text-3xl font-semibold text-mocha">
                Editorial Display &amp; Refined Buttons
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-mocha-light">
                Cormorant Garamond headlines paired with Plus Jakarta Sans ensure warm
                editorial poise and crisp legibility across desktop and mobile screens.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="primary">Primary Action</Button>
                <Button variant="secondary">Dusty Rose</Button>
                <Button variant="gold">Champagne Gold</Button>
                <Button variant="outline">Outline</Button>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                <Badge tone="gold">Actual ABN Work</Badge>
                <Badge tone="rose">Bridal Nail Art</Badge>
                <Badge tone="mocha">Made to Order</Badge>
                <Badge tone="neutral">Illustrative Reference</Badge>
              </div>
            </div>

            <div className="rounded-sm border border-brand-hairline bg-white p-6 sm:p-8 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne">
                Accessible Form System
              </p>
              <h3 className="mt-2 font-editorial text-3xl font-semibold text-mocha">
                Ready for Booking &amp; Enquiries
              </h3>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextInput
                  id="preview-name"
                  label="Customer Name"
                  placeholder="Avani Patel"
                  readOnly
                />
                <SelectField id="preview-category" label="Category" defaultValue="nails">
                  <option value="nails">Nail Extensions &amp; Art</option>
                  <option value="covers">Traditional Mobile Covers</option>
                  <option value="beauty">Beauty &amp; Makeup Services</option>
                </SelectField>
                <div className="sm:col-span-2">
                  <TextareaField
                    id="preview-notes"
                    label="Design / Customisation Notes"
                    placeholder="Share preferred finish, mobile model, or occasion date..."
                    readOnly
                  />
                </div>
              </div>
              <p className="mt-4 inline-flex items-center gap-2 text-xs text-mocha-light">
                <ShieldCheck className="h-4 w-4 text-champagne" />
                Strict validation, accessible labels, and server-verified availability ready for Phases 3–7.
              </p>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
