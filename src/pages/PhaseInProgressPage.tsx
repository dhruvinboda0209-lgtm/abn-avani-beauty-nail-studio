import { MessageCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

interface PhaseInProgressPageProps {
  title: string;
  phaseNote: string;
}

export function PhaseInProgressPage({ title, phaseNote }: PhaseInProgressPageProps) {
  useDocumentTitle(title);
  const whatsappUrl = buildWhatsAppUrl(
    { kind: 'general', note: `Hello, I am enquiring about ${title}.` },
    DEFAULT_BUSINESS_SETTINGS
  );

  return (
    <section className="py-20">
      <Container className="max-w-2xl text-center">
        <Badge tone="gold">Scheduled for Next Build Phase</Badge>
        <h1 className="mt-4 font-editorial text-4xl font-semibold text-mocha">
          {title}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-mocha-light sm:text-base">
          {phaseNote}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <LinkButton to="/" variant="primary">
            Back to Home
          </LinkButton>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-mocha/35 px-6 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-mocha transition-colors hover:border-mocha"
          >
            <MessageCircle className="h-4 w-4 text-dusty-rose" />
            WhatsApp Enquiry
          </a>
        </div>
      </Container>
    </section>
  );
}
