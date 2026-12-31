import { ArrowRight, Calendar, Clock, MessageCircle, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { SafeImage } from '@/components/ui/SafeImage';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import { resolveServiceCategoryImage } from '@/lib/media';
import { formatInrPrice } from '@/lib/validation';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type { BusinessSettings, StudioService } from '@/types';

interface ServiceCardProps {
  service: StudioService;
  settings?: BusinessSettings;
}

export function ServiceCard({
  service,
  settings = DEFAULT_BUSINESS_SETTINGS,
}: ServiceCardProps) {
  const detailPath = `/beauty-services/${service.slug}`;
  const bookPath = `/book-appointment?category=${encodeURIComponent(
    service.appointment_category
  )}&service=${encodeURIComponent(service.slug)}`;

  const categoryDefaultImg = resolveServiceCategoryImage(
    service.appointment_category
  );

  const priceText = formatInrPrice(
    service.price,
    service.price_label ?? 'Price on Consultation'
  );

  const whatsappUrl = buildWhatsAppUrl(
    {
      kind: 'service',
      serviceName: service.name,
      category: service.appointment_category,
    },
    settings
  );

  return (
    <article className="group abn-card-lift flex h-full flex-col overflow-hidden rounded-sm border border-brand-hairline bg-white shadow-soft">
      <Link
        to={detailPath}
        className="relative block aspect-[4/3] overflow-hidden border-b border-brand-hairline bg-ivory"
      >
        <SafeImage
          src={service.image_url || categoryDefaultImg}
          fallbackCategory="service"
          fallbackSrc={categoryDefaultImg}
          alt={`${service.name} — ${service.appointment_category}`}
          loading="lazy"
          decoding="async"
          className="abn-fade-in h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
        />
        <div className="pointer-events-none absolute left-3 top-3">
          <Badge tone="gold" className="bg-white/95 backdrop-blur-xs">
            {service.appointment_category}
          </Badge>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-mocha-light">
          <span>{service.sub_category || service.appointment_category}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-champagne" />
            {service.duration_minutes} mins
          </span>
        </div>

        <h3 className="mt-2.5 font-editorial text-xl font-semibold leading-snug text-mocha sm:mt-3 sm:text-2xl">
          <Link to={detailPath} className="transition-colors hover:text-mocha-light">
            {service.name}
          </Link>
        </h3>

        <p className="mt-2.5 flex-1 text-sm leading-relaxed text-mocha-light">
          {service.description}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-brand-hairline pt-4 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-mocha">
            <Sparkles className="h-3.5 w-3.5 text-champagne" />
            {priceText}
          </span>
          <Link
            to={detailPath}
            className="inline-flex items-center gap-1 font-semibold uppercase tracking-[0.12em] text-mocha-light transition-colors hover:text-mocha"
          >
            Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          <LinkButton to={bookPath} variant="primary" size="sm" className="w-full sm:flex-1">
            <Calendar className="h-3.5 w-3.5" />
            Book Now
          </LinkButton>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Enquire about ${service.name} on WhatsApp`}
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-sm border border-mocha/30 px-3.5 py-2 text-[13px] font-medium uppercase tracking-[0.08em] text-mocha transition-colors hover:border-mocha hover:bg-ivory sm:w-auto"
          >
            <MessageCircle className="h-3.5 w-3.5 text-dusty-rose" />
            WhatsApp
          </a>
        </div>
      </div>
    </article>
  );
}
