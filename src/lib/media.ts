export type SafeImageCategory = 'nail' | 'cover' | 'service' | 'default';

export const IMAGE_CATEGORY_FALLBACKS: Record<SafeImageCategory, string> = {
  nail: '/images/nails/blush-pink-bow-cat-eye-nails.webp',
  cover: '/images/covers/silver-radha-krishna-traditional-cover.webp',
  service: '/images/services/nail-extensions.jpg',
  default: '/images/nails/blush-pink-bow-cat-eye-nails.webp',
};

export function resolveServiceCategoryImage(category?: string | null): string {
  switch (category) {
    case 'Hair Styling':
      return '/images/services/hair-styling.jpg';
    case 'Nail Extensions':
      return '/images/services/nail-extensions.jpg';
    case 'Makeup':
    case 'Other Services':
    default:
      return '/images/services/makeup-artistry.jpg';
  }
}

export function normalizeImageSrc(rawSrc?: string | null): string {
  const trimmed = rawSrc?.trim() ?? '';
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return `/${trimmed}`;
}
