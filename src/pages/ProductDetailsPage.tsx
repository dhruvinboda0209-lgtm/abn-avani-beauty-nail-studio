import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Maximize2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MobileCoverCard } from '@/components/catalog/MobileCoverCard';
import { ProductCard } from '@/components/catalog/ProductCard';
import { ServiceCard } from '@/components/catalog/ServiceCard';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput, TextareaField } from '@/components/ui/FormFields';
import { SafeImage } from '@/components/ui/SafeImage';
import { EmptyState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useCart } from '@/context/cartStore';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  NAIL_COLOUR_OPTIONS,
  NAIL_DESIGN_OPTIONS,
  NAIL_SHAPE_OPTIONS,
} from '@/lib/constants';
import { resolveServiceCategoryImage } from '@/lib/media';
import {
  calculateProductTotal,
  formatInrPrice,
  getEffectiveProductPrice,
  getProductDiscountInfo,
  sanitizePlainText,
} from '@/lib/validation';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import {
  getMobileCoverBySlug,
  getPressOnNailBySlug,
  getPublishedMobileCovers,
  getPublishedPressOnNails,
  getPublishedStudioServices,
  getStudioServiceBySlug,
} from '@/services/catalogService';
import type {
  BusinessSettings,
  CatalogItemKind,
  MobileCoverProduct,
  NailColourOption,
  NailDesignOption,
  NailShapeOption,
  PressOnNailProduct,
  StudioService,
} from '@/types';

interface ProductDetailsPageProps {
  kind: CatalogItemKind;
}

export function ProductDetailsPage({ kind }: ProductDetailsPageProps) {
  const { slug = '' } = useParams<{ slug: string }>();
  const { pressOnNails, mobileCovers, studioServices, settings } = useStudioData();

  const pressOn =
    kind === 'press_on' ? getPressOnNailBySlug(slug, pressOnNails) : undefined;
  const cover =
    kind === 'cover' ? getMobileCoverBySlug(slug, mobileCovers) : undefined;
  const service =
    kind === 'service' ? getStudioServiceBySlug(slug, studioServices) : undefined;

  const itemTitle =
    pressOn?.name ?? cover?.name ?? service?.name ?? 'Item Not Found';
  useDocumentTitle(itemTitle);

  const backLink =
    kind === 'press_on'
      ? { to: '/press-on-nails', label: 'Back to Press-On Nails' }
      : kind === 'cover'
        ? { to: '/mobile-covers', label: 'Back to Traditional Mobile Covers' }
        : { to: '/beauty-services', label: 'Back to Studio & Beauty Services' };

  if (!pressOn && !cover && !service) {
    return (
      <section className="py-16 sm:py-20">
        <Container className="max-w-2xl">
          <EmptyState
            title="Creation Not Found"
            description="The product or service you requested could not be found. It may have been updated or removed."
            action={
              <>
                <LinkButton to={backLink.to} variant="primary" size="sm">
                  {backLink.label}
                </LinkButton>
                <LinkButton to="/" variant="outline" size="sm">
                  Return Home
                </LinkButton>
              </>
            }
          />
        </Container>
      </section>
    );
  }

  if (service) {
    return (
      <ServiceDetailView
        service={service}
        allServices={studioServices}
        backLink={backLink}
        settings={settings}
      />
    );
  }

  if (cover) {
    return (
      <MobileCoverCustomiseView
        key={`cover:${slug}`}
        cover={cover}
        allCovers={mobileCovers}
        backLink={backLink}
        settings={settings}
      />
    );
  }

  return (
    <PressOnCustomiseView
      key={`press_on:${slug}`}
      pressOn={pressOn!}
      allPressOns={pressOnNails}
      backLink={backLink}
      settings={settings}
    />
  );
}

/* ============================================================================
 * PART 1: TRADITIONAL MOBILE COVER CUSTOMISATION & ORDERING INTERFACE
 * ========================================================================== */
function MobileCoverCustomiseView({
  cover,
  allCovers,
  backLink,
  settings,
}: {
  cover: MobileCoverProduct;
  allCovers: MobileCoverProduct[];
  backLink: { to: string; label: string };
  settings: BusinessSettings;
}) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart, setDirectOrderItem } = useCart();

  const isOutOfStock = cover.quantity <= 0;
  const maxQty = Math.max(1, cover.quantity);

  const [mobileModel, setMobileModel] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [customisationReq, setCustomisationReq] = useState('');
  const [modelError, setModelError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedCoverImgIdx, setSelectedCoverImgIdx] = useState(0);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxOpen]);

  const coverGallery =
    cover.gallery_urls.length > 0 ? cover.gallery_urls : [cover.image_url];
  const activeCoverImage = coverGallery[selectedCoverImgIdx] ?? cover.image_url;

  const safeQty = isOutOfStock ? 0 : Math.min(quantity, maxQty);
  const effectiveUnitPrice = getEffectiveProductPrice(
    cover.price,
    cover.discount_price
  );
  const discountInfo = getProductDiscountInfo(cover.price, cover.discount_price);
  const hasCoverDiscount = Boolean(discountInfo);
  const unitPriceText = formatInrPrice(effectiveUnitPrice, 'Price on Enquiry');
  const numericTotal = calculateProductTotal(
    effectiveUnitPrice,
    safeQty || 1,
    0
  );
  const totalPriceText = formatInrPrice(numericTotal, 'Price on Enquiry');

  function validateMobileCoverFields(): string | null {
    if (isOutOfStock) {
      setActionMessage({
        type: 'error',
        text: 'This cover is currently out of stock.',
      });
      return null;
    }
    const cleanModel = sanitizePlainText(mobileModel, 80);
    if (cleanModel.length < 2) {
      setModelError(
        'Please enter your required mobile model (e.g. iPhone 15, Samsung S24).'
      );
      return null;
    }
    setModelError(null);
    return cleanModel;
  }

  function buildCoverCartPayload(cleanModel: string) {
    return {
      productId: cover.id,
      productSlug: cover.slug,
      productCategory: 'Mobile Covers' as const,
      productName: cover.name,
      productImage: cover.image_url,
      originalUnitPrice: cover.price,
      unitPrice: effectiveUnitPrice,
      customisationCharge: 0,
      quantity: safeQty,
      availableStock: cover.quantity,
      customisation: {
        kind: 'cover' as const,
        mobileModel: cleanModel,
        customisationRequirements: sanitizePlainText(customisationReq, 400),
      },
    };
  }

  function handleAddToCart() {
    setActionMessage(null);
    const cleanModel = validateMobileCoverFields();
    if (!cleanModel) return;

    const res = addToCart(buildCoverCartPayload(cleanModel));
    if (!res.ok) {
      setActionMessage({
        type: 'error',
        text: res.error ?? 'Could not add item to cart.',
      });
      return;
    }
    setActionMessage({
      type: 'success',
      text: `Added ${safeQty} × ${cover.name} (${cleanModel}) to your shopping cart.`,
    });
  }

  function handleDirectWebsiteOrder() {
    setActionMessage(null);
    const cleanModel = validateMobileCoverFields();
    if (!cleanModel) return;

    setDirectOrderItem(buildCoverCartPayload(cleanModel));
    if (!isAuthenticated) {
      navigate(
        `/login?redirect=${encodeURIComponent('/checkout?mode=direct')}`
      );
      return;
    }
    navigate('/checkout?mode=direct');
  }

  function handleWhatsAppEnquiry() {
    setActionMessage(null);
    const cleanModel = validateMobileCoverFields();
    if (!cleanModel) return;

    const url = buildWhatsAppUrl(
      {
        kind: 'cover',
        productName: cover.name,
        mobileModel: cleanModel,
        quantity: safeQty,
        unitPrice: unitPriceText,
        totalPrice: totalPriceText,
        customisationRequirements: sanitizePlainText(customisationReq, 400),
      },
      settings
    );
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  const relatedCovers = getPublishedMobileCovers(allCovers).filter(
    (c) => c.slug !== cover.slug
  );

  return (
    <>
      <section className="py-7 sm:py-14">
        <Container className="space-y-10 sm:space-y-14">
          <Link
            to={backLink.to}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-mocha-light transition-colors hover:text-mocha"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLink.label}
          </Link>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* A. Product Photograph */}
            <div className="abn-fade-up space-y-3 lg:col-span-5">
              <div className="relative aspect-[4/5] overflow-hidden rounded-sm border border-gold-hairline bg-ivory-warm p-4 shadow-card">
                <SafeImage
                  key={activeCoverImage}
                  src={activeCoverImage}
                  fallbackCategory="cover"
                  alt={cover.name}
                  className="abn-fade-in h-full w-full object-contain transition-transform duration-500 hover:scale-[1.02]"
                />
                {isOutOfStock && (
                  <div className="absolute left-3 top-3">
                    <Badge tone="rose" className="bg-white/95">
                      Out of Stock
                    </Badge>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Zoom product photograph"
                  className="absolute bottom-3 right-3 inline-flex h-10 items-center gap-1.5 rounded-sm border border-mocha/20 bg-white/95 px-3 text-xs font-medium text-mocha shadow-soft transition-colors hover:border-mocha cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-champagne" />
                  Zoom
                </button>
              </div>
              {coverGallery.length > 1 && (
                <div className="flex flex-wrap gap-2.5">
                  {coverGallery.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setSelectedCoverImgIdx(idx)}
                      aria-label={`View photo ${idx + 1} of ${cover.name}`}
                      className={`h-18 w-16 overflow-hidden rounded-sm border bg-ivory-warm p-1 cursor-pointer ${
                        idx === selectedCoverImgIdx
                          ? 'border-mocha ring-2 ring-champagne/60'
                          : 'border-brand-hairline opacity-75 hover:opacity-100'
                      }`}
                    >
                      <SafeImage
                        src={url}
                        fallbackCategory="cover"
                        alt={`${cover.name} thumbnail ${idx + 1}`}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* A/B/C/D. Information, Customisation, Pricing & Ordering */}
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="gold">Traditional Designer Mobile Cover</Badge>
                  {cover.sku && (
                    <Badge tone="ivory">SKU: {cover.sku}</Badge>
                  )}
                  {discountInfo && (
                    <Badge tone="rose">
                      {discountInfo.roundedPercentage}% OFF ({discountInfo.exactPercentage}%)
                    </Badge>
                  )}
                </div>
                <h1 className="font-editorial text-[28px] font-semibold leading-[1.18] text-mocha sm:text-4xl">
                  {cover.name}
                </h1>
                <div className="flex flex-wrap items-center gap-6 border-y border-brand-hairline py-3 text-sm">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
                      Selling Price:
                    </span>{' '}
                    <strong className="rounded-xs bg-champagne-soft/60 px-2 py-0.5 text-lg font-bold text-mocha">
                      {unitPriceText}
                    </strong>
                    {hasCoverDiscount && (
                      <span className="text-sm text-mocha-light line-through">
                        {formatInrPrice(cover.price)}
                      </span>
                    )}
                    {discountInfo && (
                      <span className="text-xs font-semibold text-dusty-rose">
                        Save {formatInrPrice(discountInfo.savingsAmount)} ({discountInfo.exactPercentage}% OFF)
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
                      Available Stock:
                    </span>{' '}
                    <strong
                      className={
                        isOutOfStock ? 'text-dusty-rose' : 'text-mocha'
                      }
                    >
                      {isOutOfStock ? 'Out of Stock (0)' : cover.quantity}
                    </strong>
                  </div>
                </div>
              </div>

              {/* B. Customer Customisation Options */}
              <div className="space-y-5 rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:p-6">
                <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
                  Customise Your Cover
                </h2>

                {/* 1. Mandatory Blank Mobile Model Text Input (NO dropdown) */}
                <TextInput
                  id="cover-mobile-model-input"
                  label="Mobile Model"
                  required
                  placeholder="Enter your mobile model (e.g. iPhone 15, Samsung S24, Vivo V30)"
                  maxLength={80}
                  value={mobileModel}
                  error={modelError ?? undefined}
                  onChange={(e) => {
                    setMobileModel(e.target.value);
                    if (modelError) setModelError(null);
                  }}
                />

                {/* 2. Quantity Selector [-] 1 [+] */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                    Quantity
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="inline-flex h-11 items-center rounded-sm border border-mocha/25 bg-ivory/60">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={isOutOfStock || safeQty <= 1}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="inline-flex h-11 w-11 items-center justify-center text-mocha transition-[background-color,transform] duration-150 hover:bg-ivory active:scale-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span
                        key={safeQty}
                        data-testid="cover-selected-quantity"
                        className="abn-pop-subtle min-w-10 text-center text-sm font-semibold text-mocha"
                      >
                        {safeQty}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={isOutOfStock || safeQty >= cover.quantity}
                        onClick={() =>
                          setQuantity((q) => Math.min(cover.quantity, q + 1))
                        }
                        className="inline-flex h-11 w-11 items-center justify-center text-mocha transition-[background-color,transform] duration-150 hover:bg-ivory active:scale-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="text-xs text-mocha-light">
                      {isOutOfStock
                        ? 'Currently out of stock'
                        : `Max available: ${cover.quantity}`}
                    </span>
                  </div>
                </div>

                {/* 3. Customisation Requirements Textarea */}
                <TextareaField
                  id="cover-customisation-notes"
                  label="Customisation Requirements"
                  placeholder="Describe your preferred design, colour, pattern, name, decoration or any other customisation requirements..."
                  maxLength={400}
                  value={customisationReq}
                  onChange={(e) => setCustomisationReq(e.target.value)}
                />

                {/* C. Live Pricing Breakdown */}
                <dl className="space-y-2 rounded-sm border border-brand-hairline bg-ivory p-4 text-sm">
                  {discountInfo && (
                    <>
                      <div className="flex justify-between">
                        <dt className="text-mocha-light">Original Price</dt>
                        <dd className="text-mocha-light line-through">
                          {formatInrPrice(discountInfo.originalPrice)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-mocha-light">
                          Discount ({discountInfo.exactPercentage}% / ~{discountInfo.roundedPercentage}% OFF)
                        </dt>
                        <dd className="font-semibold text-dusty-rose">
                          -{formatInrPrice(discountInfo.savingsAmount * safeQty)}
                        </dd>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-mocha-light">Selling Unit Price</dt>
                    <dd className="font-semibold text-mocha">{unitPriceText}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-mocha-light">Selected Quantity</dt>
                    <dd className="font-medium text-mocha">{safeQty}</dd>
                  </div>
                  <div className="flex justify-between border-t border-brand-hairline pt-2 text-base font-semibold">
                    <dt className="text-mocha">Total Price</dt>
                    <dd data-testid="cover-total-price" className="text-mocha">
                      {totalPriceText}
                    </dd>
                  </div>
                </dl>

                {actionMessage && (
                  <div
                    role="status"
                    className={`abn-alert-enter flex flex-wrap items-center justify-between gap-2 rounded-sm border p-3 text-xs font-medium ${
                      actionMessage.type === 'success'
                        ? 'border-champagne bg-champagne-soft/60 text-mocha'
                        : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {actionMessage.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 text-champagne" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-mocha" />
                      )}
                      {actionMessage.text}
                    </span>
                    {actionMessage.type === 'success' && (
                      <Link
                        to="/cart"
                        className="font-semibold underline hover:text-champagne"
                      >
                        View Shopping Cart &rarr;
                      </Link>
                    )}
                  </div>
                )}

                {/* D. Two Ordering Options + Add to Cart */}
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={isOutOfStock}
                      onClick={handleDirectWebsiteOrder}
                      className="w-full"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      Order Directly from Website
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      disabled={isOutOfStock}
                      onClick={handleWhatsAppEnquiry}
                      className="w-full"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp Enquiry
                    </Button>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={isOutOfStock}
                    onClick={handleAddToCart}
                    className="w-full"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add to Shopping Cart
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {relatedCovers.length > 0 && (
            <div className="space-y-5 border-t border-brand-hairline pt-10 sm:space-y-6 sm:pt-12">
              <h2 className="font-editorial text-[24px] font-semibold text-mocha sm:text-3xl">
                More Traditional Mobile Covers
              </h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
                {relatedCovers.map((item) => (
                  <MobileCoverCard key={item.id} cover={item} />
                ))}
              </div>
            </div>
          )}
        </Container>
      </section>

      {lightboxOpen && (
        <LightboxModal
          image={activeCoverImage}
          title={cover.name}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
}

/* ============================================================================
 * PART 2: PRESS-ON NAILS CUSTOMISATION & ORDERING INTERFACE
 * ========================================================================== */
function PressOnCustomiseView({
  pressOn,
  allPressOns,
  backLink,
  settings,
}: {
  pressOn: PressOnNailProduct;
  allPressOns: PressOnNailProduct[];
  backLink: { to: string; label: string };
  settings: BusinessSettings;
}) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart, setDirectOrderItem } = useCart();

  const colourChoices = pressOn.available_colours?.length
    ? pressOn.available_colours
    : NAIL_COLOUR_OPTIONS;
  const designChoices = pressOn.available_designs?.length
    ? pressOn.available_designs
    : NAIL_DESIGN_OPTIONS;
  const shapeChoices = pressOn.available_shapes?.length
    ? pressOn.available_shapes
    : NAIL_SHAPE_OPTIONS;

  const isOutOfStock =
    pressOn.availability === 'out_of_stock' || pressOn.quantity <= 0;
  const maxQty = Math.max(1, pressOn.quantity);

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [colour, setColour] = useState<NailColourOption>(
    colourChoices.includes('Pink') ? 'Pink' : (colourChoices[0] ?? 'Pink')
  );
  const [customColour, setCustomColour] = useState('');
  const [designStyle, setDesignStyle] = useState<NailDesignOption>(
    designChoices.includes('Bridal') ? 'Bridal' : (designChoices[0] ?? 'Bridal')
  );
  const [customDesignNote, setCustomDesignNote] = useState('');
  const [shape, setShape] = useState<NailShapeOption>(
    shapeChoices.includes('Almond') ? 'Almond' : (shapeChoices[0] ?? 'Almond')
  );
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [customColourError, setCustomColourError] = useState<string | null>(
    null
  );
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxOpen]);

  const gallery =
    pressOn.gallery_urls.length > 0 ? pressOn.gallery_urls : [pressOn.image_url];
  const activeImage = gallery[selectedImageIndex] ?? pressOn.image_url;

  const safeQty = isOutOfStock ? 0 : Math.min(quantity, maxQty);
  const effectiveUnitPrice = getEffectiveProductPrice(
    pressOn.price,
    pressOn.discount_price
  );
  const hasPressOnDiscount =
    pressOn.price !== null &&
    effectiveUnitPrice !== null &&
    effectiveUnitPrice < pressOn.price;
  const unitPriceText = formatInrPrice(
    effectiveUnitPrice,
    pressOn.price_label ?? 'Price on Enquiry'
  );
  const numericTotal = calculateProductTotal(
    effectiveUnitPrice,
    safeQty || 1,
    pressOn.customisation_charge
  );
  const totalPriceText = formatInrPrice(
    numericTotal,
    pressOn.price_label ?? 'Price on Enquiry'
  );

  const resolvedColourDisplay =
    colour === 'Custom Colour' && customColour.trim()
      ? `Custom (${customColour.trim()})`
      : colour;

  function validatePressOnFields(): boolean {
    if (isOutOfStock) {
      setActionMessage({
        type: 'error',
        text: 'This press-on nail set is currently out of stock.',
      });
      return false;
    }
    if (colour === 'Custom Colour' && sanitizePlainText(customColour, 60).length < 2) {
      setCustomColourError('Please specify your custom nail colour.');
      return false;
    }
    setCustomColourError(null);
    return true;
  }

  function buildPressOnCartPayload() {
    return {
      productId: pressOn.id,
      productSlug: pressOn.slug,
      productCategory: 'Press-On Nails' as const,
      productName: pressOn.name,
      productImage: pressOn.image_url,
      originalUnitPrice: pressOn.price,
      unitPrice: effectiveUnitPrice,
      customisationCharge: pressOn.customisation_charge,
      quantity: safeQty,
      availableStock: pressOn.quantity,
      customisation: {
        kind: 'press_on' as const,
        colour,
        customColour: sanitizePlainText(customColour, 60),
        designStyle,
        customDesignNote: sanitizePlainText(customDesignNote, 120),
        shape,
        additionalRequirements: sanitizePlainText(additionalRequirements, 400),
      },
    };
  }

  function handleAddToCart() {
    setActionMessage(null);
    if (!validatePressOnFields()) return;
    const res = addToCart(buildPressOnCartPayload());
    if (!res.ok) {
      setActionMessage({
        type: 'error',
        text: res.error ?? 'Could not add item to cart.',
      });
      return;
    }
    setActionMessage({
      type: 'success',
      text: `Added ${safeQty} × ${pressOn.name} (${resolvedColourDisplay}, ${shape}) to your shopping cart.`,
    });
  }

  function handleDirectWebsiteOrder() {
    setActionMessage(null);
    if (!validatePressOnFields()) return;
    setDirectOrderItem(buildPressOnCartPayload());
    if (!isAuthenticated) {
      navigate(
        `/login?redirect=${encodeURIComponent('/checkout?mode=direct')}`
      );
      return;
    }
    navigate('/checkout?mode=direct');
  }

  function handleWhatsAppEnquiry() {
    setActionMessage(null);
    if (!validatePressOnFields()) return;

    const combinedNotes = [
      customDesignNote.trim() ? `Design Detail: ${customDesignNote.trim()}` : null,
      additionalRequirements.trim() || null,
    ]
      .filter(Boolean)
      .join(' | ');

    const url = buildWhatsAppUrl(
      {
        kind: 'press_on',
        designName: pressOn.name,
        selectedColour: resolvedColourDisplay,
        selectedDesignStyle: designStyle,
        selectedShape: shape,
        quantity: safeQty,
        unitPrice: unitPriceText,
        totalPrice: totalPriceText,
        customisationRequirements: combinedNotes,
      },
      settings
    );
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  const relatedPressOns = getPublishedPressOnNails(allPressOns).filter(
    (d) => d.slug !== pressOn.slug
  );

  return (
    <>
      <section className="py-7 sm:py-14">
        <Container className="space-y-10 sm:space-y-14">
          <Link
            to={backLink.to}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-mocha-light transition-colors hover:text-mocha"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLink.label}
          </Link>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Image Gallery Column */}
            <div className="abn-fade-up space-y-4 lg:col-span-5">
              <div className="relative aspect-[4/3] overflow-hidden rounded-sm border border-gold-hairline bg-white shadow-card">
                <SafeImage
                  key={activeImage}
                  src={activeImage}
                  fallbackCategory="nail"
                  alt={`${pressOn.name} — view ${selectedImageIndex + 1}`}
                  className="abn-fade-in h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Zoom product photograph"
                  className="absolute bottom-3 right-3 inline-flex h-10 items-center gap-1.5 rounded-sm border border-mocha/20 bg-white/95 px-3 text-xs font-medium text-mocha shadow-soft transition-colors hover:border-mocha cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-champagne" />
                  Zoom
                </button>
              </div>

              {gallery.length > 1 && (
                <div className="flex flex-wrap gap-3">
                  {gallery.map((url, idx) => {
                    const isCurrent = idx === selectedImageIndex;
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setSelectedImageIndex(idx)}
                        aria-label={`View photo ${idx + 1} of ${pressOn.name}`}
                        className={`h-20 w-24 overflow-hidden rounded-sm border transition-all cursor-pointer ${
                          isCurrent
                            ? 'border-mocha ring-2 ring-champagne/60'
                            : 'border-brand-hairline opacity-75 hover:opacity-100'
                        }`}
                      >
                        <SafeImage
                          src={url}
                          fallbackCategory="nail"
                          alt={`${pressOn.name} thumbnail ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="text-xs leading-relaxed text-mocha-light">
                {pressOn.description}
              </p>
            </div>

            {/* Customisation & Ordering Column */}
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="gold">
                    <Sparkles className="h-3 w-3 text-champagne" />
                    Press-On Nails
                  </Badge>
                  <Badge tone="ivory">{pressOn.category}</Badge>
                </div>
                <h1 className="font-editorial text-[28px] font-semibold leading-[1.18] text-mocha sm:text-4xl">
                  {pressOn.name}
                </h1>
                <div className="flex flex-wrap gap-6 border-y border-brand-hairline py-3 text-sm">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
                      Unit Price:
                    </span>{' '}
                    <strong className="text-base text-mocha">{unitPriceText}</strong>
                    {hasPressOnDiscount && (
                      <span className="ml-2 text-xs text-mocha-light line-through">
                        {formatInrPrice(pressOn.price)}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
                      Available Stock:
                    </span>{' '}
                    <strong
                      className={
                        isOutOfStock ? 'text-dusty-rose' : 'text-mocha'
                      }
                    >
                      {isOutOfStock ? 'Out of Stock (0)' : pressOn.quantity}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Nail Customisation Form */}
              <div className="space-y-5 rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:p-6">
                <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
                  Customise Your Press-On Nails
                </h2>

                {/* 1. Colour Selection */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                    1. Colour Selection <span className="text-dusty-rose">*</span>
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Nail colour selection"
                    className="flex flex-wrap gap-2"
                  >
                    {colourChoices.map((opt) => {
                      const active = colour === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setColour(opt);
                            setCustomColourError(null);
                          }}
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-mocha bg-mocha text-white'
                              : 'border-mocha/20 bg-ivory/60 text-mocha hover:border-mocha'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 text-champagne" />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {colour === 'Custom Colour' && (
                    <TextInput
                      id="presson-custom-colour"
                      label="Specify Custom Colour"
                      required
                      placeholder="e.g. Dusty Rose, Maroon, Sage Green"
                      maxLength={60}
                      value={customColour}
                      error={customColourError ?? undefined}
                      onChange={(e) => {
                        setCustomColour(e.target.value);
                        if (customColourError) setCustomColourError(null);
                      }}
                    />
                  )}
                </div>

                {/* 2. Design Selection */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                    2. Design Selection <span className="text-dusty-rose">*</span>
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Nail design style"
                    className="flex flex-wrap gap-2"
                  >
                    {designChoices.map((opt) => {
                      const active = designStyle === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setDesignStyle(opt)}
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-mocha bg-mocha text-white'
                              : 'border-mocha/20 bg-ivory/60 text-mocha hover:border-mocha'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 text-champagne" />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <TextInput
                    id="presson-custom-design-note"
                    label="Additional Design Instructions (Optional)"
                    placeholder="e.g. Extra pearls on ring finger, gold foil border"
                    maxLength={120}
                    value={customDesignNote}
                    onChange={(e) => setCustomDesignNote(e.target.value)}
                  />
                </div>

                {/* 3. Nail Shape Selection */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                    3. Nail Shape Selection <span className="text-dusty-rose">*</span>
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Nail shape selection"
                    className="flex flex-wrap gap-2"
                  >
                    {shapeChoices.map((opt) => {
                      const active = shape === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setShape(opt)}
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-mocha bg-mocha text-white'
                              : 'border-mocha/20 bg-ivory/60 text-mocha hover:border-mocha'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 text-champagne" />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Additional Customisation */}
                <TextareaField
                  id="presson-additional-req"
                  label="4. Additional Customisation"
                  placeholder="Describe any additional requirements for your custom press-on nails..."
                  maxLength={400}
                  value={additionalRequirements}
                  onChange={(e) => setAdditionalRequirements(e.target.value)}
                />

                {/* 5. Quantity Selector */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
                    5. Quantity
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="inline-flex h-11 items-center rounded-sm border border-mocha/25 bg-ivory/60">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={isOutOfStock || safeQty <= 1}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="inline-flex h-11 w-11 items-center justify-center text-mocha transition-[background-color,transform] duration-150 hover:bg-ivory active:scale-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span
                        key={safeQty}
                        data-testid="presson-selected-quantity"
                        className="abn-pop-subtle min-w-10 text-center text-sm font-semibold text-mocha"
                      >
                        {safeQty}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={isOutOfStock || safeQty >= pressOn.quantity}
                        onClick={() =>
                          setQuantity((q) => Math.min(pressOn.quantity, q + 1))
                        }
                        className="inline-flex h-11 w-11 items-center justify-center text-mocha transition-[background-color,transform] duration-150 hover:bg-ivory active:scale-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="text-xs text-mocha-light">
                      {isOutOfStock
                        ? 'Currently out of stock'
                        : `Max available: ${pressOn.quantity}`}
                    </span>
                  </div>
                </div>

                {/* 6. Live Pricing Breakdown */}
                <dl className="space-y-2 rounded-sm border border-brand-hairline bg-ivory p-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-mocha-light">Unit Price</dt>
                    <dd className="font-medium text-mocha">{unitPriceText}</dd>
                  </div>
                  {pressOn.customisation_charge > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-mocha-light">Customisation Charge</dt>
                      <dd className="font-medium text-mocha">
                        {formatInrPrice(pressOn.customisation_charge)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-mocha-light">Selected Quantity</dt>
                    <dd className="font-medium text-mocha">{safeQty}</dd>
                  </div>
                  <div className="flex justify-between border-t border-brand-hairline pt-2 text-base font-semibold">
                    <dt className="text-mocha">Total Price</dt>
                    <dd data-testid="presson-total-price" className="text-mocha">
                      {totalPriceText}
                    </dd>
                  </div>
                </dl>

                {actionMessage && (
                  <div
                    role="status"
                    className={`abn-alert-enter flex flex-wrap items-center justify-between gap-2 rounded-sm border p-3 text-xs font-medium ${
                      actionMessage.type === 'success'
                        ? 'border-champagne bg-champagne-soft/60 text-mocha'
                        : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {actionMessage.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 text-champagne" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-mocha" />
                      )}
                      {actionMessage.text}
                    </span>
                    {actionMessage.type === 'success' && (
                      <Link
                        to="/cart"
                        className="font-semibold underline hover:text-champagne"
                      >
                        View Shopping Cart &rarr;
                      </Link>
                    )}
                  </div>
                )}

                {/* Ordering Options */}
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={isOutOfStock}
                      onClick={handleDirectWebsiteOrder}
                      className="w-full"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      Order Directly from Website
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      disabled={isOutOfStock}
                      onClick={handleWhatsAppEnquiry}
                      className="w-full"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp Enquiry
                    </Button>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={isOutOfStock}
                    onClick={handleAddToCart}
                    className="w-full"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add to Shopping Cart
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {relatedPressOns.length > 0 && (
            <div className="space-y-5 border-t border-brand-hairline pt-10 sm:space-y-6 sm:pt-12">
              <h2 className="font-editorial text-[24px] font-semibold text-mocha sm:text-3xl">
                More Press-On Nail Sets
              </h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
                {relatedPressOns.map((item) => (
                  <ProductCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          )}
        </Container>
      </section>

      {lightboxOpen && (
        <LightboxModal
          image={activeImage}
          title={pressOn.name}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
}

/* ============================================================================
 * STUDIO SERVICE DETAIL VIEW
 * ========================================================================== */
function ServiceDetailView({
  service,
  allServices,
  backLink,
  settings,
}: {
  service: StudioService;
  allServices: StudioService[];
  backLink: { to: string; label: string };
  settings: BusinessSettings;
}) {
  const relatedServices = getPublishedStudioServices(allServices)
    .filter((s) => s.slug !== service.slug)
    .slice(0, 3);
  const bookUrl = `/book-appointment?category=${encodeURIComponent(
    service.appointment_category
  )}&service=${encodeURIComponent(service.slug)}`;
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
    <section className="py-8 sm:py-14">
      <Container className="space-y-10 sm:space-y-14">
        <Link
          to={backLink.to}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-mocha-light transition-colors hover:text-mocha"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLink.label}
        </Link>

        <div className="grid grid-cols-1 gap-6 rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-10 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-7">
            <div className="aspect-[16/9] overflow-hidden rounded-sm border border-brand-hairline bg-ivory">
              <SafeImage
                src={
                  service.image_url ||
                  resolveServiceCategoryImage(service.appointment_category)
                }
                fallbackCategory="service"
                fallbackSrc={resolveServiceCategoryImage(
                  service.appointment_category
                )}
                alt={`${service.name} — ${service.appointment_category}`}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="gold">{service.appointment_category}</Badge>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-mocha-light">
                <Clock className="h-4 w-4 text-champagne" />
                Estimated Session: {service.duration_minutes} mins
              </span>
            </div>

            <h1 className="font-editorial text-[30px] font-semibold leading-[1.15] text-mocha sm:text-4xl lg:text-5xl">
              {service.name}
            </h1>

            <p className="text-base leading-relaxed text-mocha-light">
              {service.description}
            </p>

            <div className="space-y-2.5 border-t border-brand-hairline pt-5 text-sm text-mocha">
              <p className="font-semibold">Studio Standards at ABN:</p>
              <ul className="space-y-2 text-sm text-mocha-light">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                  Pre-session consultation tailored to your preferences and event schedule.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                  Sanitized tools, clean workstation, and comfortable products.
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-sm border border-brand-hairline bg-ivory p-6 lg:col-span-5">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-champagne">
                Booking &amp; Pricing
              </p>
              <p className="font-editorial text-2xl font-semibold text-mocha">
                {priceText}
              </p>
              <p className="text-xs leading-relaxed text-mocha-light">
                Service pricing and session scheduling are managed directly by
                ABN studio administrators upon appointment request.
              </p>
            </div>

            <div className="mt-8 space-y-3">
              <LinkButton to={bookUrl} variant="primary" size="lg" className="w-full">
                <Calendar className="h-4 w-4" />
                Book This Service
              </LinkButton>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm border border-mocha/35 bg-white px-6 py-3 text-xs font-medium uppercase tracking-[0.12em] text-mocha transition-colors hover:border-mocha"
              >
                <MessageCircle className="h-4 w-4 text-dusty-rose" />
                Enquire via WhatsApp
              </a>
            </div>
          </div>
        </div>

        {relatedServices.length > 0 && (
          <div className="space-y-6">
            <h2 className="font-editorial text-3xl font-semibold text-mocha">
              More Studio Services
            </h2>
            <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
              {relatedServices.map((item) => (
                <ServiceCard key={item.id} service={item} settings={settings} />
              ))}
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}

function LightboxModal({
  image,
  title,
  onClose,
}: {
  image: string;
  title: string;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Full-size view of ${title}`}
      onClick={onClose}
      className="abn-fade-in fixed inset-0 z-50 flex items-center justify-center bg-mocha-dark/85 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="abn-scale-soft relative max-h-[90vh] max-w-4xl overflow-hidden rounded-sm border border-gold-hairline bg-white p-3 shadow-card"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close zoom preview"
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-mocha shadow-soft hover:bg-ivory cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
        <SafeImage
          src={image}
          fallbackCategory="default"
          alt={`${title} full preview`}
          className="max-h-[82vh] w-auto object-contain"
        />
      </div>
    </div>
  );
}
