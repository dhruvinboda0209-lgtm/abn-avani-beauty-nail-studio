import { useMemo, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { CategoryFilterBar } from '@/components/catalog/CategoryFilterBar';
import { MobileCoverCard } from '@/components/catalog/MobileCoverCard';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { RevealSection } from '@/components/ui/RevealSection';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/StateViews';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { getPublishedMobileCovers } from '@/services/catalogService';

export function MobileCoversPage() {
  useDocumentTitle('Traditional Designer Mobile Covers');

  const { mobileCovers, settings } = useStudioData();
  const [searchQuery, setSearchQuery] = useState<string>('');

  const allCovers = useMemo(
    () => getPublishedMobileCovers(mobileCovers),
    [mobileCovers]
  );

  const filteredCovers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return allCovers;
    return allCovers.filter(
      (cover) =>
        cover.name.toLowerCase().includes(query) ||
        cover.additional_design.toLowerCase().includes(query) ||
        (cover.sku ? cover.sku.toLowerCase().includes(query) : false)
    );
  }, [allCovers, searchQuery]);

  const customEnquiryUrl = buildWhatsAppUrl(
    {
      kind: 'general',
      note: 'Hello, I would like to enquire about customising a Traditional Mobile Cover for my mobile model.',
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
              eyebrow="Handcrafted Designer Collection"
              title="Traditional Designer Mobile Covers"
              subtitle="Select any cover to enter your exact smartphone model, choose quantity, add custom design instructions, and order directly on the website or via WhatsApp."
            />
            <a
              href={customEnquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-sm bg-mocha px-6 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-white shadow-soft transition-colors hover:bg-mocha-dark sm:w-auto"
            >
              <MessageCircle className="h-4 w-4 text-champagne" />
              WhatsApp Studio
            </a>
          </div>
        </Container>
      </section>

      <section className="py-9 sm:py-14">
        <Container className="space-y-6 sm:space-y-8">
          <CategoryFilterBar
            categories={[]}
            activeCategory="All"
            onCategoryChange={() => undefined}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search traditional covers by name or motif..."
          />

          {filteredCovers.length === 0 ? (
            <EmptyState
              title="No Mobile Covers Matched"
              description="Reset your search to view all available traditional mobile covers, or message us directly on WhatsApp for custom cover requests."
              action={
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSearchQuery('')}
                  >
                    Show All Covers
                  </Button>
                  <a
                    href={customEnquiryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-mocha px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-mocha-dark"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-champagne" />
                    WhatsApp Enquiry
                  </a>
                </>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {filteredCovers.map((cover, idx) => (
                <RevealSection key={cover.id} delayMs={Math.min(idx, 5) * 55}>
                  <MobileCoverCard cover={cover} />
                </RevealSection>
              ))}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
