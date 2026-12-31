import {
  MOBILE_COVER_PRODUCTS,
  PRESS_ON_NAIL_PRODUCTS,
  STUDIO_SERVICES,
} from '@/data/catalogData';
import type {
  MobileCoverProduct,
  PressOnNailProduct,
  ServiceLocation,
  StudioService,
} from '@/types';

export function getPublishedPressOnNails(
  items: PressOnNailProduct[] = PRESS_ON_NAIL_PRODUCTS
): PressOnNailProduct[] {
  return items
    .filter((item) => item.is_published)
    .sort((a, b) => a.display_order - b.display_order);
}

export function getFeaturedPressOnNails(
  items: PressOnNailProduct[] = PRESS_ON_NAIL_PRODUCTS
): PressOnNailProduct[] {
  return getPublishedPressOnNails(items).filter((item) => item.is_featured);
}

export function getPressOnNailBySlug(
  slug: string,
  items: PressOnNailProduct[] = PRESS_ON_NAIL_PRODUCTS
): PressOnNailProduct | undefined {
  return getPublishedPressOnNails(items).find((item) => item.slug === slug);
}

export function getPublishedMobileCovers(
  items: MobileCoverProduct[] = MOBILE_COVER_PRODUCTS
): MobileCoverProduct[] {
  return items
    .filter((item) => item.is_published)
    .sort((a, b) => a.display_order - b.display_order);
}

export function getFeaturedMobileCovers(
  items: MobileCoverProduct[] = MOBILE_COVER_PRODUCTS
): MobileCoverProduct[] {
  return getPublishedMobileCovers(items).filter((item) => item.is_featured);
}

export function getMobileCoverBySlug(
  slug: string,
  items: MobileCoverProduct[] = MOBILE_COVER_PRODUCTS
): MobileCoverProduct | undefined {
  return getPublishedMobileCovers(items).find((item) => item.slug === slug);
}

export function getPublishedStudioServices(
  items: StudioService[] = STUDIO_SERVICES
): StudioService[] {
  return items
    .filter((item) => item.is_published)
    .sort((a, b) => a.display_order - b.display_order);
}

export function getFeaturedStudioServices(
  items: StudioService[] = STUDIO_SERVICES
): StudioService[] {
  return getPublishedStudioServices(items).filter((item) => item.is_featured);
}

export function getStudioServiceBySlug(
  slug: string,
  items: StudioService[] = STUDIO_SERVICES
): StudioService | undefined {
  return getPublishedStudioServices(items).find((item) => item.slug === slug);
}

export function isServiceAvailableAtLocation(
  service: StudioService,
  location: ServiceLocation | ''
): boolean {
  if (!location) return true;
  return service.available_locations.includes(location);
}

export function formatAvailabilityLabel(
  availability: PressOnNailProduct['availability']
): string {
  switch (availability) {
    case 'in_stock':
      return 'In Stock';
    case 'made_to_order':
      return 'Made to Order';
    case 'custom_order_only':
      return 'Custom Order Only';
    case 'out_of_stock':
      return 'Out of Stock';
    default:
      return 'Available on Enquiry';
  }
}
