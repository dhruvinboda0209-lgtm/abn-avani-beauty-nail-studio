import { Container } from '@/components/ui/Container';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function PrivacyPolicyPage() {
  useDocumentTitle('Privacy Policy');

  return (
    <section className="py-10 sm:py-16">
      <Container className="max-w-3xl space-y-6 sm:space-y-8">
        <SectionHeader
          as="h1"
          align="left"
          eyebrow="Studio Policies"
          title="Privacy Policy"
          subtitle="How ABN – Avani Beauty and Nail Studio handles appointment details and custom cover order enquiries."
        />

        <div className="space-y-6 rounded-sm border border-brand-hairline bg-white p-5 text-sm leading-relaxed text-mocha-light shadow-soft sm:p-8">
          <div>
            <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
              1. Information We Collect
            </h2>
            <p className="mt-2">
              When you book an appointment or submit a custom mobile cover enquiry, we collect
              only the details needed to coordinate your session or order: your name, mobile/WhatsApp
              number, chosen service or design, preferred date and time slot, and optional
              customization notes.
            </p>
          </div>

          <div>
            <h2 className="font-editorial text-2xl font-semibold text-mocha">
              2. How Your Details Are Used
            </h2>
            <p className="mt-2">
              Your contact details are used strictly to confirm appointments, clarify custom
              smartphone model requirements, and communicate order readiness. We never sell or
              share customer phone numbers with third-party marketers.
            </p>
          </div>

          <div>
            <h2 className="font-editorial text-2xl font-semibold text-mocha">
              3. Data Security &amp; Updates
            </h2>
            <p className="mt-2">
              You may request correction or removal of your booking notes at any time by contacting
              ABN directly via WhatsApp or our Contact page.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
