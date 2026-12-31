import { Container } from '@/components/ui/Container';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function TermsConditionsPage() {
  useDocumentTitle('Terms & Conditions');

  return (
    <section className="py-10 sm:py-16">
      <Container className="max-w-3xl space-y-6 sm:space-y-8">
        <SectionHeader
          as="h1"
          align="left"
          eyebrow="Studio Guidelines"
          title="Terms & Conditions"
          subtitle="Simple, transparent guidelines for studio appointments and custom handcrafted mobile covers."
        />

        <div className="space-y-6 rounded-sm border border-brand-hairline bg-white p-5 text-sm leading-relaxed text-mocha-light shadow-soft sm:p-8">
          <div>
            <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
              1. Studio Appointments &amp; Rescheduling
            </h2>
            <p className="mt-2">
              Appointment slots are confirmed by the studio based on artist availability. If your
              plans change, please notify us via WhatsApp at least 12 hours before your slot so
              we can accommodate another client.
            </p>
          </div>

          <div>
            <h2 className="font-editorial text-2xl font-semibold text-mocha">
              2. Custom Traditional Mobile Covers
            </h2>
            <p className="mt-2">
              Each designer mobile cover is hand-crafted to order for your specified smartphone model
              and custom name/charm requests. Because personalized pieces are handmade, slight
              artisan variations in charm placement are natural.
            </p>
          </div>

          <div>
            <h2 className="font-editorial text-2xl font-semibold text-mocha">
              3. Pricing &amp; Consultations
            </h2>
            <p className="mt-2">
              Custom nail extensions, bridal makeup packages, and customized phone covers are quoted
              transparently prior to final confirmation based on selected complexity and materials.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
