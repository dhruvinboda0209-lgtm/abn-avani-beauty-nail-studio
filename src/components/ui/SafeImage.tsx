import { useState, type ImgHTMLAttributes } from 'react';
import {
  IMAGE_CATEGORY_FALLBACKS,
  normalizeImageSrc,
  type SafeImageCategory,
} from '@/lib/media';

export interface SafeImageProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallbackCategory?: SafeImageCategory;
  fallbackSrc?: string;
}

/**
 * Resilient image component that normalizes relative paths and swaps to a verified
 * local ABN studio photograph if an upstream image URL is missing or fails to load.
 */
export function SafeImage({
  src,
  alt,
  fallbackCategory = 'default',
  fallbackSrc,
  className = '',
  onError,
  ...rest
}: SafeImageProps) {
  const resolvedFallback =
    normalizeImageSrc(fallbackSrc) || IMAGE_CATEGORY_FALLBACKS[fallbackCategory];
  const candidateSrc = normalizeImageSrc(src) || resolvedFallback;

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc =
    failedSrc === candidateSrc ? resolvedFallback : candidateSrc;

  return (
    <img
      src={activeSrc}
      alt={alt}
      className={className}
      onError={(event) => {
        onError?.(event);
        if (activeSrc !== resolvedFallback && failedSrc !== candidateSrc) {
          setFailedSrc(candidateSrc);
        }
      }}
      {...rest}
    />
  );
}
