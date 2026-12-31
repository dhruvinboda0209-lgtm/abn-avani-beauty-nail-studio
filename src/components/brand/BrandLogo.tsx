import logoLarge from '@/assets/brand/abn-logo.webp';
import logoSmall from '@/assets/brand/abn-logo-256.webp';

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface BrandLogoProps {
  size?: BrandLogoSize;
  showWordmark?: boolean;
  wordmarkTone?: 'dark' | 'light';
  className?: string;
  priority?: boolean;
}

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'h-9 w-9',
  sm: 'h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12',
  md: 'h-14 w-14 sm:h-16 sm:w-16',
  lg: 'h-20 w-20 sm:h-28 sm:w-28',
  xl: 'h-32 w-32 sm:h-40 sm:w-40',
};

const PIXEL_SIZE: Record<BrandLogoSize, number> = {
  xs: 36,
  sm: 48,
  md: 64,
  lg: 112,
  xl: 176,
};

/**
 * Official ABN – Avani Beauty and Nail Studio logo component.
 * Strictly preserves original artwork, proportions (1:1), typography, and background
 * without cropping or distortion.
 */
export function BrandLogo({
  size = 'sm',
  showWordmark = false,
  wordmarkTone = 'dark',
  className = '',
  priority = false,
}: BrandLogoProps) {
  const src = size === 'lg' || size === 'xl' ? logoLarge : logoSmall;
  const px = PIXEL_SIZE[size];

  return (
    <span className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap sm:gap-3 ${className}`}>
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ivory-warm ring-1 ring-champagne/35 ${SIZE_CLASSES[size]}`}
      >
        <img
          src={src}
          alt="ABN – Avani Beauty and Nail Studio official logo"
          width={px}
          height={px}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-contain"
        />
      </span>

      {showWordmark && (
        <span className="flex flex-col leading-tight whitespace-nowrap">
          <span
            className={`font-editorial text-base font-semibold tracking-[0.14em] sm:text-xl ${
              wordmarkTone === 'light' ? 'text-white' : 'text-mocha'
            }`}
          >
            ABN
          </span>
          <span
            className={`text-[8.5px] font-medium uppercase tracking-[0.09em] sm:text-[10px] sm:tracking-[0.16em] ${
              size === 'sm' ? 'lg:hidden xl:block ' : ''
            }${wordmarkTone === 'light' ? 'text-ivory/85' : 'text-mocha-light'}`}
          >
            Avani Beauty &amp; Nail Studio
          </span>
        </span>
      )}
    </span>
  );
}
