import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { SafeImage } from '@/components/ui/SafeImage';
import {
  formatInrPrice,
  getEffectiveProductPrice,
  getProductDiscountInfo,
} from '@/lib/validation';
import type { PressOnNailProduct } from '@/types';

interface ProductCardProps {
  item: PressOnNailProduct;
}

/**
 * Clean, minimalist Press-On Nails product card showing:
 * - Product photograph
 * - Design name
 * - Product price
 * - Available stock quantity
 * - Customise & Order CTA
 */
export function ProductCard({ item }: ProductCardProps) {
  const detailPath = `/press-on-nails/${item.slug}`;
  const effectivePrice = getEffectiveProductPrice(item.price, item.discount_price);
  const discountInfo = getProductDiscountInfo(item.price, item.discount_price);
  const hasDiscount = Boolean(discountInfo);
  const priceText = formatInrPrice(
    effectivePrice,
    item.price_label ?? 'Price on Enquiry'
  );
  const isOutOfStock = item.availability === 'out_of_stock' || item.quantity <= 0;

  return (
    <article className="group abn-card-lift flex h-full flex-col overflow-hidden rounded-sm border border-brand-hairline bg-white shadow-soft">
      <Link
        to={detailPath}
        className="relative block aspect-[4/3] overflow-hidden border-b border-brand-hairline bg-ivory"
      >
        <SafeImage
          src={item.image_url}
          fallbackCategory="nail"
          alt={`${item.name} — ABN Press-On Nails`}
          loading="lazy"
          decoding="async"
          className="abn-fade-in h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
        />

        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {!item.is_illustrative && (
            <Badge tone="gold" className="bg-white/95 backdrop-blur-xs">
              <Sparkles className="h-3 w-3 text-champagne" />
              Actual ABN Work
            </Badge>
          )}
          {discountInfo && (
            <Badge tone="gold" className="bg-white/95 font-semibold text-mocha backdrop-blur-xs">
              {discountInfo.roundedPercentage}% OFF
            </Badge>
          )}
          {isOutOfStock && (
            <Badge tone="rose" className="bg-white/95 backdrop-blur-xs">
              Out of Stock
            </Badge>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-6">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne">
            {item.category}
          </p>

          <h3 className="font-editorial text-xl font-semibold leading-snug text-mocha sm:text-2xl">
            <Link to={detailPath} className="transition-colors hover:text-mocha-light">
              {item.name}
            </Link>
          </h3>

          <dl className="space-y-1.5 border-t border-brand-hairline pt-3 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-champagne">
                Price
              </dt>
              <dd className="flex flex-wrap items-baseline justify-end gap-1.5 font-semibold text-mocha">
                <span>{priceText}</span>
                {hasDiscount && (
                  <span className="text-xs font-normal text-mocha-light line-through">
                    {formatInrPrice(item.price)}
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
                {isOutOfStock ? 'Out of Stock' : item.quantity}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5">
          <LinkButton to={detailPath} variant="primary" size="md" className="w-full">
            {isOutOfStock ? 'View Design' : 'Customise & Order'}
            <ArrowRight className="h-4 w-4" />
          </LinkButton>
        </div>
      </div>
    </article>
  );
}
