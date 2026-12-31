import { ArrowLeft, Calendar, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');

  return (
    <section className="py-12 sm:py-20">
      <Container className="max-w-xl text-center">
        <Badge tone="gold">
          <Sparkles className="h-3 w-3 text-champagne" />
          404 &bull; Page Not Found
        </Badge>
        <h1 className="mt-4 font-editorial text-[30px] font-semibold leading-[1.15] text-mocha sm:text-4xl lg:text-5xl">
          This Page Could Not Be Found
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-mocha-light sm:text-base">
          The page you are looking for may have moved or is no longer available. Explore our
          nail art gallery, handcrafted mobile covers, or book an appointment below.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <LinkButton to="/" variant="primary" size="md">
            <ArrowLeft className="h-4 w-4" />
            Return Home
          </LinkButton>
          <LinkButton to="/book-appointment" variant="outline" size="md">
            <Calendar className="h-4 w-4" />
            Book Appointment
          </LinkButton>
        </div>
      </Container>
    </section>
  );
}
