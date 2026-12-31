import { Link } from 'react-router-dom';
import { MapPin, MessageCircle, Phone } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Container } from '@/components/ui/Container';
import { InstagramIcon } from '@/components/ui/SocialIcons';
import { BRAND, DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type { BusinessSettings } from '@/types';

interface FooterProps {
  settings?: BusinessSettings;
}

export function Footer({ settings = DEFAULT_BUSINESS_SETTINGS }: FooterProps) {
  const whatsappUrl = buildWhatsAppUrl({ kind: 'general' }, settings);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-gold-hairline bg-mocha text-ivory">
      <Container className="py-10 sm:py-14">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Brand Column */}
          <div className="space-y-4">
            <BrandLogo size="md" showWordmark wordmarkTone="light" />
            <p className="font-editorial text-lg italic text-champagne-soft">
              {settings.tagline || BRAND.headline}
            </p>
            <p className="text-xs leading-relaxed text-ivory/80">
              Handcrafted press-on nails, traditional designer mobile covers, and
              studio beauty appointments across Rajkot, Tankara, and Morbi.
            </p>
          </div>

          {/* Studio Collections */}
          <div>
            <h3 className="font-editorial text-lg font-semibold text-white">
              Studio Offerings
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-ivory/85">
              <li>
                <Link to="/press-on-nails" className="transition-colors hover:text-champagne">
                  Press-On Nails
                </Link>
              </li>
              <li>
                <Link to="/mobile-covers" className="transition-colors hover:text-champagne">
                  Traditional Mobile Covers
                </Link>
              </li>
              <li>
                <Link to="/beauty-services" className="transition-colors hover:text-champagne">
                  Studio &amp; Beauty Services
                </Link>
              </li>
              <li>
                <Link to="/book-appointment" className="transition-colors hover:text-champagne">
                  Book an Appointment
                </Link>
              </li>
            </ul>
          </div>

          {/* Studio & Legal */}
          <div>
            <h3 className="font-editorial text-lg font-semibold text-white">
              Studio Info
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-ivory/85">
              <li>
                <Link to="/about" className="transition-colors hover:text-champagne">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-champagne">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="transition-colors hover:text-champagne">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms-and-conditions" className="transition-colors hover:text-champagne">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition-colors hover:text-champagne">
                  Login
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Social */}
          <div>
            <h3 className="font-editorial text-lg font-semibold text-white">
              Connect With ABN
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-ivory/85">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                <a
                  href={`tel:${settings.whatsapp_country_code}${settings.whatsapp_number}`}
                  className="transition-colors hover:text-champagne"
                >
                  {settings.phone_display}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-champagne"
                >
                  WhatsApp Enquiry
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                <span>{settings.address || 'Rajkot • Tankara • Morbi'}</span>
              </li>
              {settings.instagram_url && (
                <li className="flex items-start gap-2.5">
                  <InstagramIcon className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                  <a
                    href={settings.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-champagne"
                  >
                    {settings.instagram_handle || 'Follow on Instagram'}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-6 text-center text-xs text-ivory/70 sm:mt-12 sm:flex-row sm:text-left">
          <p>
            &copy; {currentYear} {settings.brand_name} &ndash; {settings.full_brand_name}. All rights reserved.
          </p>
          <p className="text-[11px] tracking-[0.12em] uppercase text-champagne-soft/80">
            Press-On Nails &bull; Designer Covers &bull; Hair, Nail Extensions &amp; Makeup
          </p>
        </div>
      </Container>
    </footer>
  );
}
