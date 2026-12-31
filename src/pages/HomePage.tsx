import {
  ArrowRight,
  Calendar,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Palette,
  Quote,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { MobileCoverCard } from '@/components/catalog/MobileCoverCard';
import { ProductCard } from '@/components/catalog/ProductCard';
import { ServiceCard } from '@/components/catalog/ServiceCard';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { RevealSection } from '@/components/ui/RevealSection';
import { SafeImage } from '@/components/ui/SafeImage';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { InstagramIcon } from '@/components/ui/SocialIcons';
import { useStudioData } from '@/context/studioStore';
import { STUDIO_TESTIMONIALS } from '@/data/catalogData';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { BRAND, SERVICE_LOCATIONS } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import {
  getFeaturedMobileCovers,
  getFeaturedPressOnNails,
  getFeaturedStudioServices,
} from '@/services/catalogService';

const BUSINESS_VERTICALS = [
  {
    title: 'Press-On Nails',
    eyebrow: 'Product Collection 01',
    description:
      'Reusable handcrafted press-on nail sets featuring magnetic cat-eye gels, 3D bows, botanical gold leaf, and bridal pearls.',
    to: '/press-on-nails',
    cta: 'Explore Press-On Nails',
    icon: Palette,
  },
  {
    title: 'Traditional Mobile Covers',
    eyebrow: 'Product Collection 02',
    description:
      'Handcrafted oxidised silver & antique gold designer cases with clear pricing, available quantity, and instant WhatsApp enquiry.',
    to: '/mobile-covers',
    cta: 'Browse Mobile Covers',
    icon: Smartphone,
  },
  {
    title: 'Studio Services & Appointments',
    eyebrow: 'Salon Appointments 03',
    description:
      'Book personalised Hair Styling, Nail Extensions, Makeup, and studio beauty care tailored to your ceremony or occasion.',
    to: '/book-appointment',
    cta: 'Book Appointment',
    icon: Sparkles,
  },
] as const;

const HERO_PREVIEW_TILES = [
  {
    label: 'Press-On Nails',
    image: '/images/nails/french-pearl-almond-press-on.jpg',
    fallbackCategory: 'nail' as const,
    to: '/press-on-nails',
  },
  {
    label: 'Nail Extensions',
    image: '/images/services/nail-extensions.jpg',
    fallbackCategory: 'service' as const,
    to: '/beauty-services',
  },
  {
    label: 'Mobile Covers',
    image: '/images/covers/royal-gold-mandala-traditional-cover.jpg',
    fallbackCategory: 'cover' as const,
    to: '/mobile-covers',
  },
] as const;

export function HomePage() {
  useDocumentTitle();

  const { pressOnNails, mobileCovers, studioServices, settings } = useStudioData();

  const featuredPressOns = getFeaturedPressOnNails(pressOnNails);
  const featuredCovers = getFeaturedMobileCovers(mobileCovers);
  const featuredServices = getFeaturedStudioServices(studioServices);

  const generalWhatsappUrl = buildWhatsAppUrl({ kind: 'general' }, settings);
  const instagramConnectUrl = settings.instagram_url
    ? settings.instagram_url
    : buildWhatsAppUrl(
        {
          kind: 'general',
          note: 'Hello, please share your official Instagram studio handle and latest reels/portfolio updates.',
        },
        settings
      );

  return (
    <>
      {/* 1. Mobile-First Hero Section */}
      <section className="relative overflow-hidden border-b border-brand-hairline bg-white py-8 sm:py-14 lg:py-20">
        <div
          aria-hidden="true"
          className="abn-ambient-glow pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-champagne-soft/45 blur-3xl sm:h-96 sm:w-96"
        />
        <div
          aria-hidden="true"
          className="abn-ambient-glow pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-dusty-rose-soft/35 blur-3xl"
        />
        <Container className="relative">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-4 sm:space-y-5 lg:col-span-7">
              <div className="abn-hero-badge">
                <Badge tone="gold">
                  <Sparkles className="h-3.5 w-3.5 text-champagne" />
                  {BRAND.fullName}
                </Badge>
              </div>

              <h1 className="abn-hero-title font-editorial text-[32px] font-semibold leading-[1.15] text-mocha sm:text-5xl lg:text-6xl">
                {BRAND.headline}
              </h1>

              <p className="abn-hero-subtitle max-w-xl text-sm leading-relaxed text-mocha-light sm:text-base">
                Shop handcrafted Press-On Nails and Traditional Designer Mobile Covers,
                or book Hair Styling, Nail Extensions, and Makeup appointments with
                ease.
              </p>

              <div className="abn-hero-cta flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <LinkButton
                  to="/book-appointment"
                  variant="primary"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  <Calendar className="h-4 w-4" />
                  Book Appointment
                </LinkButton>
                <LinkButton
                  to="/press-on-nails"
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  Explore Products
                  <ArrowRight className="h-4 w-4" />
                </LinkButton>
                <a
                  href={generalWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 px-3 text-[13px] font-semibold uppercase tracking-[0.1em] text-mocha transition-colors hover:text-champagne sm:justify-start"
                >
                  <MessageCircle className="h-4 w-4 text-dusty-rose" />
                  WhatsApp Studio
                </a>
              </div>
            </div>

            {/* Official ABN Crest & Studio Visual Showcase */}
            <div className="abn-hero-showcase lg:col-span-5">
              <div className="mx-auto flex w-full max-w-md flex-col items-center rounded-sm border border-gold-hairline bg-ivory p-5 text-center shadow-card sm:p-8">
                <BrandLogo size="xl" priority />
                <p className="mt-4 font-editorial text-lg font-semibold tracking-wide text-mocha sm:text-xl">
                  {settings.brand_name} &ndash; {settings.full_brand_name}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-champagne sm:text-[11px]">
                  Press-On Nails &bull; Mobile Covers &bull; Studio Beauty
                </p>

                <div className="mt-5 grid w-full grid-cols-3 gap-2.5 border-t border-brand-hairline pt-4">
                  {HERO_PREVIEW_TILES.map((tile) => (
                    <Link
                      key={tile.label}
                      to={tile.to}
                      className="group overflow-hidden rounded-sm border border-brand-hairline bg-white shadow-soft"
                    >
                      <div className="aspect-square overflow-hidden bg-ivory-warm">
                        <SafeImage
                          src={tile.image}
                          fallbackCategory={tile.fallbackCategory}
                          alt={tile.label}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <p className="truncate px-1.5 py-1.5 text-[10px] font-semibold tracking-[0.04em] text-mocha">
                        {tile.label}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Brand Introduction */}
      <section className="border-b border-brand-hairline bg-ivory py-10 sm:py-14">
        <Container>
          <RevealSection>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne">
                The ABN Philosophy
              </p>
              <h2 className="mt-1.5 font-editorial text-[24px] font-semibold leading-[1.2] text-mocha sm:text-3xl lg:text-4xl">
                Craftsmanship, Artistry &amp; Hygienic Studio Care
              </h2>
            </div>
            <div className="space-y-4 lg:col-span-7">
              <p className="text-sm leading-relaxed text-mocha-light sm:text-base">
                At <strong className="font-semibold text-mocha">ABN – Avani Beauty and Nail Studio</strong>,
                every product and beauty session is crafted with patience and poise — uniting
                reusable Press-On Nails and traditional designer mobile covers with in-studio
                Hair Styling, Nail Extensions, and Makeup appointments.
              </p>
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                <div className="flex items-center gap-2.5 text-xs font-medium text-mocha">
                  <MapPin className="h-4 w-4 shrink-0 text-champagne" />
                  {SERVICE_LOCATIONS.join(' • ')}
                </div>
                <div className="flex items-center gap-2.5 text-xs font-medium text-mocha">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-champagne" />
                  Sterilized Tools &amp; Hygiene
                </div>
                <div className="flex items-center gap-2.5 text-xs font-medium text-mocha">
                  <HeartHandshake className="h-4 w-4 shrink-0 text-champagne" />
                  Authentic ABN Creations
                </div>
              </div>
            </div>
            </div>
          </RevealSection>
        </Container>
      </section>

      {/* 3. Three Main Business Categories */}
      <section className="py-10 sm:py-16">
        <Container>
          <RevealSection>
            <SectionHeader
              eyebrow="Our Three Pillars"
              title="Curated Studio Offerings"
              subtitle="Shop ready & custom Press-On Nails, traditional designer Mobile Covers, or book studio appointments for Hair Styling, Nail Extensions, and Makeup."
            />
          </RevealSection>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 md:grid-cols-3 md:gap-6">
            {BUSINESS_VERTICALS.map((vertical, idx) => {
              const Icon = vertical.icon;
              return (
                <RevealSection key={vertical.to} delayMs={idx * 70}>
                  <article className="abn-card-lift flex h-full flex-col rounded-sm border border-brand-hairline bg-white p-5 shadow-soft sm:p-7">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ivory text-champagne ring-1 ring-champagne/35 sm:h-11 sm:w-11">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne">
                      {vertical.eyebrow}
                    </p>
                    <h3 className="mt-1 font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
                      {vertical.title}
                    </h3>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-mocha-light">
                      {vertical.description}
                    </p>
                    <div className="mt-5 border-t border-brand-hairline pt-3.5">
                      <Link
                        to={vertical.to}
                        className="group/lnk inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-mocha transition-colors hover:text-champagne"
                      >
                        {vertical.cta}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/lnk:translate-x-0.5" />
                      </Link>
                    </div>
                  </article>
                </RevealSection>
              );
            })}
          </div>
        </Container>
      </section>

      {/* 4. Featured Press-On Nails */}
      <section className="border-y border-brand-hairline bg-white py-10 sm:py-16">
        <Container>
          <RevealSection>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end sm:gap-6">
              <SectionHeader
                align="left"
                eyebrow="Actual ABN Creations"
                title="Featured Press-On Nails"
                subtitle="Reusable, handcrafted press-on nail sets featuring velvet cat-eye shimmer, sculpted 3D bows, gold botanical leaves, and pearl accents."
              />
              <LinkButton
                to="/press-on-nails"
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
              >
                View All Press-On Nails
                <ArrowRight className="h-3.5 w-3.5" />
              </LinkButton>
            </div>
          </RevealSection>

          <div className="mt-7 grid grid-cols-1 gap-5 sm:mt-9 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
            {featuredPressOns.map((design, idx) => (
              <RevealSection key={design.id} delayMs={idx * 65}>
                <ProductCard item={design} />
              </RevealSection>
            ))}
          </div>
        </Container>
      </section>

      {/* 5. Featured Traditional Mobile Covers */}
      <section className="py-10 sm:py-16">
        <Container>
          <RevealSection>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end sm:gap-6">
              <SectionHeader
                align="left"
                eyebrow="Handcrafted Designer Cases"
                title="Traditional Designer Mobile Covers"
                subtitle="Clean overview of each handcrafted cover with unit price, stock count, custom mobile model entry, and direct ordering."
              />
              <LinkButton
                to="/mobile-covers"
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
              >
                Explore All Covers
                <ArrowRight className="h-3.5 w-3.5" />
              </LinkButton>
            </div>
          </RevealSection>

          <div className="mt-7 grid grid-cols-1 gap-5 sm:mt-9 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
            {featuredCovers.map((cover, idx) => (
              <RevealSection key={cover.id} delayMs={idx * 65}>
                <MobileCoverCard cover={cover} />
              </RevealSection>
            ))}
          </div>
        </Container>
      </section>

      {/* 6. Appointment Services */}
      <section className="border-y border-brand-hairline bg-white py-10 sm:py-16">
        <Container>
          <RevealSection>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end sm:gap-6">
              <SectionHeader
                align="left"
                eyebrow="Hair • Nails • Makeup"
                title="Hair Styling, Nail Extensions & Makeup"
                subtitle="Choose your preferred beauty service card and schedule your appointment in minutes."
              />
              <LinkButton
                to="/beauty-services"
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
              >
                All Studio Services
                <ArrowRight className="h-3.5 w-3.5" />
              </LinkButton>
            </div>
          </RevealSection>

          <div className="mt-7 grid grid-cols-1 gap-5 sm:mt-9 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
            {featuredServices.map((service, idx) => (
              <RevealSection key={service.id} delayMs={idx * 65}>
                <ServiceCard service={service} settings={settings} />
              </RevealSection>
            ))}
          </div>
        </Container>
      </section>

      {/* 7. Customer Testimonials */}
      <section className="py-10 sm:py-16">
        <Container>
          <RevealSection>
            <SectionHeader
              eyebrow="Client Stories"
              title="Trusted by Brides & Cover Collectors"
              subtitle="Words of appreciation from guests who visited our studio or commissioned personalized mobile covers."
            />
          </RevealSection>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 md:grid-cols-3 md:gap-6">
            {STUDIO_TESTIMONIALS.map((item, idx) => (
              <RevealSection key={item.id} delayMs={idx * 70}>
                <blockquote className="abn-card-lift flex h-full flex-col rounded-sm border border-gold-hairline bg-white p-5 shadow-soft sm:p-7">
                  <Quote className="h-5 w-5 text-champagne sm:h-6 sm:w-6" aria-hidden="true" />
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-mocha-light">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                  <footer className="mt-4 border-t border-brand-hairline pt-3.5">
                    <p className="font-editorial text-lg font-semibold text-mocha">
                      {item.clientName}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-champagne">
                      {item.serviceLabel}
                    </p>
                  </footer>
                </blockquote>
              </RevealSection>
            ))}
          </div>
        </Container>
      </section>

      {/* 8. Instagram & WhatsApp CTA */}
      <section className="border-t border-brand-hairline bg-ivory-warm py-10 sm:py-16">
        <Container>
          <RevealSection>
            <div className="grid grid-cols-1 items-center gap-6 rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-10 lg:grid-cols-12 lg:gap-8">
            <div className="space-y-3 lg:col-span-7">
              <Badge tone="rose">Direct Studio Connect</Badge>
              <h2 className="font-editorial text-[24px] font-semibold leading-[1.2] text-mocha sm:text-3xl lg:text-4xl">
                Connect on WhatsApp &amp; Follow Our Studio Journey
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-mocha-light sm:text-base">
                Book Hair Styling, Nail Extensions, or Makeup appointments online
                &mdash; or message ABN on WhatsApp for custom Press-On Nails and
                Traditional Mobile Covers.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:flex-col">
              <LinkButton to="/book-appointment" variant="primary" size="lg" className="w-full">
                <Calendar className="h-4 w-4" />
                Book Appointment Online
              </LinkButton>

              <a
                href={generalWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm border border-mocha bg-dusty-rose px-5 py-3 text-[13px] sm:text-sm font-medium uppercase tracking-[0.11em] text-white transition-colors hover:bg-mocha"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp ({settings.phone_display})
              </a>

              <a
                href={instagramConnectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm border border-mocha/30 bg-transparent px-5 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-mocha transition-colors hover:border-mocha hover:bg-ivory"
              >
                <InstagramIcon className="h-4 w-4 text-champagne" />
                {settings.instagram_handle
                  ? `Follow ${settings.instagram_handle} on Instagram`
                  : 'Request Studio Instagram & Reels'}
              </a>
            </div>
            </div>
          </RevealSection>
        </Container>
      </section>
    </>
  );
}
