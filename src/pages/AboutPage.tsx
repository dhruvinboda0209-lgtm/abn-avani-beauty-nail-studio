import { Calendar, HeartHandshake, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { RevealSection } from '@/components/ui/RevealSection';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { BRAND } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

const STUDIO_PILLARS = [
  {
    icon: Sparkles,
    title: 'Handcrafted Press-On Nails',
    description:
      'Reusable salon-finish press-on nail sets featuring magnetic cat-eye gels, 3D bows, gold leaf foil, and pearl accents made to fit comfortably.',
  },
  {
    icon: HeartHandshake,
    title: 'Traditional Designer Covers',
    description:
      'Hand-embellished oxidised silver and antique gold traditional mobile covers crafted around your smartphone model with clear pricing.',
  },
  {
    icon: ShieldCheck,
    title: 'Rajkot, Tankara & Morbi Studio Services',
    description:
      'Dedicated studio appointments for Hair Styling, Nail Extensions, Makeup, and beauty care performed with sanitized instruments.',
  },
] as const;

export function AboutPage() {
  useDocumentTitle('About Us');
  const { settings } = useStudioData();
  const whatsappUrl = buildWhatsAppUrl({ kind: 'general' }, settings);

  return (
    <>
      <section className="border-b border-brand-hairline bg-white py-9 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="abn-fade-up space-y-4 sm:space-y-5 lg:col-span-7">
              <Badge tone="gold">About {BRAND.shortName}</Badge>
              <h1 className="font-editorial text-[30px] font-semibold leading-[1.15] text-mocha sm:text-4xl lg:text-5xl">
                {BRAND.fullName}
              </h1>
              <p className="font-editorial text-xl italic text-dusty-rose sm:text-2xl">
                &ldquo;{BRAND.headline}&rdquo;
              </p>
              <p className="text-sm leading-relaxed text-mocha-light sm:text-base">
                ABN – Avani Beauty and Nail Studio unites handcrafted Press-On Nails and
                Traditional Designer Mobile Covers with studio appointments for Hair Styling,
                Nail Extensions, and Makeup across Rajkot, Tankara, and Morbi.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
                <LinkButton
                  to="/book-appointment"
                  variant="primary"
                  size="md"
                  className="w-full sm:w-auto"
                >
                  <Calendar className="h-4 w-4" />
                  Book Appointment
                </LinkButton>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm border border-mocha/35 px-5 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-mocha transition-colors hover:border-mocha hover:bg-ivory sm:w-auto"
                >
                  <MessageCircle className="h-4 w-4 text-dusty-rose" />
                  Chat With Studio
                </a>
              </div>
            </div>

            <div className="abn-scale-soft flex justify-center lg:col-span-5">
              <div className="flex w-full max-w-sm flex-col items-center rounded-sm border border-gold-hairline bg-ivory p-6 text-center shadow-card sm:p-10">
                <BrandLogo size="xl" priority />
                <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne sm:mt-5">
                  Official ABN Studio Crest
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-16">
        <Container>
          <RevealSection>
            <SectionHeader
              eyebrow="Studio Standards"
              title="What Defines Every ABN Experience"
              subtitle="Thoughtful craftsmanship, transparent pricing, and clean attention to detail."
            />
          </RevealSection>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-12 md:grid-cols-3 md:gap-6">
            {STUDIO_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <RevealSection key={pillar.title} delayMs={idx * 70}>
                  <article className="abn-card-lift h-full rounded-sm border border-brand-hairline bg-white p-5 shadow-soft sm:p-7">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ivory text-champagne ring-1 ring-champagne/35 sm:h-11 sm:w-11">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h2 className="mt-4 font-editorial text-[22px] font-semibold text-mocha sm:mt-5 sm:text-2xl">
                      {pillar.title}
                    </h2>
                    <p className="mt-2.5 text-sm leading-relaxed text-mocha-light">
                      {pillar.description}
                    </p>
                  </article>
                </RevealSection>
              );
            })}
          </div>
        </Container>
      </section>
    </>
  );
}
