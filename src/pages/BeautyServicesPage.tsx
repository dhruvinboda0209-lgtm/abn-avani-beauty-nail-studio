import { useMemo, useState } from 'react';
import { Calendar, MessageCircle } from 'lucide-react';
import { CategoryFilterBar } from '@/components/catalog/CategoryFilterBar';
import { ServiceCard } from '@/components/catalog/ServiceCard';
import { Button, LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { RevealSection } from '@/components/ui/RevealSection';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/StateViews';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { APPOINTMENT_CATEGORIES } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { getPublishedStudioServices } from '@/services/catalogService';

export function BeautyServicesPage() {
  useDocumentTitle('Studio & Beauty Services');

  const { studioServices, settings } = useStudioData();
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const allServices = useMemo(
    () => getPublishedStudioServices(studioServices),
    [studioServices]
  );

  const filteredServices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allServices.filter((service) => {
      const matchesCategory =
        activeCategory === 'All' || service.appointment_category === activeCategory;
      const matchesQuery =
        !query ||
        service.name.toLowerCase().includes(query) ||
        service.appointment_category.toLowerCase().includes(query) ||
        service.sub_category.toLowerCase().includes(query) ||
        service.description.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, allServices, searchQuery]);

  const consultationWhatsappUrl = buildWhatsAppUrl(
    {
      kind: 'service',
      serviceName: 'Hair Styling, Nail Extensions & Makeup Consultation',
    },
    settings
  );

  return (
    <>
      <section className="border-b border-brand-hairline bg-white py-9 sm:py-14">
        <Container className="abn-fade-up">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end lg:gap-6">
            <SectionHeader
              as="h1"
              align="left"
              eyebrow="Hair • Nails • Makeup"
              title="Studio & Beauty Services"
              subtitle="Book personalised Hair Styling, Nail Extensions, Makeup, and beauty care appointments tailored to your occasion and schedule."
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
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
                href={consultationWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm border border-mocha/35 px-5 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-mocha transition-colors hover:border-mocha hover:bg-ivory sm:w-auto"
              >
                <MessageCircle className="h-4 w-4 text-dusty-rose" />
                Consultation
              </a>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-9 sm:py-14">
        <Container className="space-y-6">
          <CategoryFilterBar
            categories={APPOINTMENT_CATEGORIES}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search curls, hair straightening, cat-eye nails, HD makeup..."
          />

          {filteredServices.length === 0 ? (
            <EmptyState
              title="No Services Matched Your Selection"
              description="Try clearing your category or search filters to view all available Hair Styling, Nail Extensions, Makeup, and Other Services."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActiveCategory('All');
                    setSearchQuery('');
                  }}
                >
                  Show All Services
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {filteredServices.map((service, idx) => (
                <RevealSection key={service.id} delayMs={Math.min(idx, 5) * 55}>
                  <ServiceCard service={service} settings={settings} />
                </RevealSection>
              ))}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
