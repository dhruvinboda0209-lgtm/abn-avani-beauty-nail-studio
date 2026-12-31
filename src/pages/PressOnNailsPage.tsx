import { useMemo, useState } from 'react';
import { Calendar, MessageCircle, Sparkles } from 'lucide-react';
import { CategoryFilterBar } from '@/components/catalog/CategoryFilterBar';
import { ProductCard } from '@/components/catalog/ProductCard';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { RevealSection } from '@/components/ui/RevealSection';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/StateViews';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PRESS_ON_NAIL_CATEGORIES } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { getPublishedPressOnNails } from '@/services/catalogService';

export function PressOnNailsPage() {
  useDocumentTitle('Press-On Nails');

  const { pressOnNails, settings } = useStudioData();
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const allPressOnNails = useMemo(
    () => getPublishedPressOnNails(pressOnNails),
    [pressOnNails]
  );

  const filteredDesigns = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allPressOnNails.filter((design) => {
      const matchesCategory =
        activeCategory === 'All' || design.category === activeCategory;
      const matchesQuery =
        !query ||
        design.name.toLowerCase().includes(query) ||
        design.category.toLowerCase().includes(query) ||
        design.description.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, allPressOnNails, searchQuery]);

  const customPressOnWhatsappUrl = buildWhatsAppUrl(
    {
      kind: 'press_on',
      designName:
        activeCategory !== 'All'
          ? `Custom ${activeCategory} Set`
          : 'Custom Press-On Nail Set',
      selectedColour: 'Custom Colour',
      selectedDesignStyle: 'Custom Design',
      selectedShape: 'Almond',
      quantity: 1,
      unitPrice: 'Price on Enquiry',
      totalPrice: 'Price on Enquiry',
      customisationRequirements:
        'Requesting custom nail size, colour, design, and shape details.',
    },
    settings
  );

  return (
    <>
      {/* Editorial Header */}
      <section className="border-b border-brand-hairline bg-white py-9 sm:py-14">
        <Container className="abn-fade-up">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end lg:gap-6">
            <SectionHeader
              as="h1"
              align="left"
              eyebrow="Handcrafted Reusable Nail Sets"
              title="Press-On Nails"
              subtitle="Explore authentic ABN press-on nail designs featuring magnetic cat-eye gels, 3D bows, gold leaf artistry, and delicate pearls. Looking for in-studio Nail Extensions? Book an appointment with us."
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a
                href={customPressOnWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-mocha px-5 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-white shadow-soft transition-colors hover:bg-mocha-dark sm:w-auto"
              >
                <MessageCircle className="h-4 w-4 text-champagne" />
                Custom Press-On Enquiry
              </a>
              <LinkButton
                to="/book-appointment?category=Nail+Extensions"
                variant="outline"
                size="md"
                className="w-full sm:w-auto"
              >
                <Calendar className="h-4 w-4" />
                Book Nail Extensions
              </LinkButton>
            </div>
          </div>
        </Container>
      </section>

      {/* Filter & Press-On Gallery Grid */}
      <section className="py-9 sm:py-14">
        <Container className="space-y-6 sm:space-y-8">
          <CategoryFilterBar
            categories={
              settings.press_on_categories?.length
                ? settings.press_on_categories
                : PRESS_ON_NAIL_CATEGORIES
            }
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search press-on nail styles, pearl, gold..."
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mocha-light">
            <span>
              Showing <strong className="text-mocha">{filteredDesigns.length}</strong>{' '}
              {filteredDesigns.length === 1 ? 'press-on set' : 'press-on sets'}
              {activeCategory !== 'All' ? ` in ${activeCategory}` : ''}
            </span>
            <Badge tone="gold">
              <Sparkles className="h-3 w-3 text-champagne" />
              Authentic ABN Press-On Sets
            </Badge>
          </div>

          {filteredDesigns.length === 0 ? (
            <EmptyState
              title={
                activeCategory !== 'All'
                  ? `Custom Orders for ${activeCategory}`
                  : 'No Matching Press-On Nails Found'
              }
              description={
                activeCategory !== 'All'
                  ? `All ${activeCategory} sets at ABN are crafted fresh to your nail bed measurements, preferred shape, and colour palette. Send a custom enquiry via WhatsApp.`
                  : 'No press-on nail sets matched your search. Reset filters to view all available designs or request a custom set.'
              }
              action={
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActiveCategory('All');
                      setSearchQuery('');
                    }}
                  >
                    Show All Press-On Nails
                  </Button>
                  <a
                    href={customPressOnWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-mocha px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-mocha-dark"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-champagne" />
                    Enquire on WhatsApp
                  </a>
                </>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {filteredDesigns.map((design, idx) => (
                <RevealSection key={design.id} delayMs={Math.min(idx, 5) * 55}>
                  <ProductCard item={design} />
                </RevealSection>
              ))}
            </div>
          )}

          {/* Custom Press-On & Sizing Callout */}
          <div className="rounded-sm border border-gold-hairline bg-white p-5 shadow-soft sm:p-8">
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center md:gap-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne">
                  Custom Press-On Nail Orders
                </p>
                <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-3xl">
                  Custom Sized Press-On Sets Made to Match Your Attire
                </h2>
                <p className="max-w-2xl text-sm text-mocha-light">
                  Choose almond, coffin, stiletto, or short square shapes sized specifically to your
                  nails — ready to wear repeatedly for weddings and celebrations.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <a
                  href={customPressOnWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-mocha px-5 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-mocha-dark sm:w-auto"
                >
                  <MessageCircle className="h-4 w-4 text-champagne" />
                  Request Custom Set
                </a>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
