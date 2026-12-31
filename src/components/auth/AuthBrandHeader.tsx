import { BrandLogo } from '@/components/brand/BrandLogo';

/**
 * Minimal, centered ABN studio identity header shared by authentication pages.
 * Renders ONLY the official ABN crest and full brand name with zero product cards.
 */
export function AuthBrandHeader() {
  return (
    <div className="flex flex-col items-center text-center">
      <BrandLogo size="md" priority />
      <p className="mt-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne sm:text-xs sm:tracking-[0.24em]">
        ABN &ndash; AVANI BEAUTY AND NAIL STUDIO
      </p>
    </div>
  );
}
