import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { SafeImage } from '@/components/ui/SafeImage';
import {
  formatInrPrice,
  getEffectiveProductPrice,
  getProductDiscountInfo,
} from '@/lib/validation';
import type { MobileCoverProduct } from '@/types';

interface MobileCoverCardProps {
  cover: MobileCoverProduct;
}

/**
 * Clean, minimalist Traditional Mobile Cover card showing:
 * - Product photograph + automatic discount badge
 * - Product name & SKU (if set)
 * - Highlighted selling price + original strikethrough price
 * - Available stock quantity
 * - Direct CTA to Customise & Order
 */
export function MobileCoverCard({ cover }: MobileCoverCardProps) {
  const detailPath = `/mobile-covers/${cover.slug}`;
  const isOutOfStock = cover.quantity <= 0;
  const effectivePrice = getEffectiveProductPrice(cover.price, cover.discount_price);
  const discountInfo = getProductDiscountInfo(cover.price, cover.discount_price);
  const hasDiscount = Boolean(discountInfo);
  const displayedPrice = formatInrPrice(effectivePrice, 'Price on Enquiry');

  return (
    <article className="group abn-card-lift flex h-full flex-col overflow-hidden rounded-sm border border-brand-hairline bg-white shadow-soft">
      <Link
        to={detailPath}
        className="relative block aspect-[4/5] overflow-hidden border-b border-brand-hairline bg-ivory-warm p-3"
      >
        <SafeImage
          src={cover.image_url}
          fallbackCategory="cover"
          alt={cover.name}
          loading="lazy"
          decoding="async"
          className="abn-fade-in h-full w-full object-contain transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />
        {discountInfo && (
          <div className="absolute left-3 top-3">
            <Badge tone="gold" className="bg-white/95 font-semibold text-mocha shadow-xs">
              {discountInfo.roundedPercentage}% OFF
            </Badge>
          </div>
        )}
        {isOutOfStock && (
          <div className="absolute right-3 top-3">
            <Badge tone="rose" className="bg-white/95">
              Out of Stock
            </Badge>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-6">
        <div className="space-y-3">
          {cover.sku && (
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-champagne">
              SKU: {cover.sku}
            </p>
          )}
          <h3 className="font-editorial text-xl font-semibold leading-snug text-mocha sm:text-2xl">
            <Link to={detailPath} className="transition-colors hover:text-mocha-light">
              {cover.name}
            </Link>
          </h3>

          <dl className="space-y-1.5 border-t border-brand-hairline pt-3 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-champagne">
                Price
              </dt>
              <dd className="flex flex-wrap items-baseline justify-end gap-1.5 font-semibold text-mocha">
                <span className="rounded-xs bg-champagne-soft/60 px-1.5 py-0.5 text-base font-bold text-mocha">
                  {displayedPrice}
                </span>
                {hasDiscount && (
                  <span className="text-xs font-normal text-mocha-light line-through">
                    {formatInrPrice(cover.price)}
                  </span>
                )}
                {discountInfo && (
                  <span className="text-[11px] font-semibold text-dusty-rose">
                    ({discountInfo.exactPercentage}% OFF)
                  </span>
                )}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-champagne">
                Available Stock
              </dt>
              <dd
                className={`font-semibold ${
                  isOutOfStock ? 'text-dusty-rose' : 'text-mocha'
                }`}
              >
                {isOutOfStock ? 'Out of Stock' : cover.quantity}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5">
          <LinkButton to={detailPath} variant="primary" size="md" className="w-full">
            {isOutOfStock ? 'View Product' : 'Customise & Order'}
            <ArrowRight className="h-4 w-4" />
          </LinkButton>
        </div>
      </div>
    </article>
  );
}
