/**
 * Normalizes plain text input by trimming and removing unsafe ASCII control characters.
 */
export function sanitizePlainText(value: string, maxLength = 500): string {
  const cleaned = Array.from(value)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
  return cleaned.trim().slice(0, maxLength);
}

/**
 * Validates Indian 10-digit mobile numbers or international phone numbers (10-15 digits).
 */
export function isValidPhoneNumber(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

/**
 * Formats a phone string cleanly by stripping visual separators while preserving digits.
 */
export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '').slice(0, 15);
}

/**
 * Validates customer display names (letters, spaces, periods, hyphens, apostrophes).
 */
export function isValidPersonName(name: string): boolean {
  const trimmed = sanitizePlainText(name, 80);
  if (trimmed.length < 2) return false;
  return /^[A-Za-z][A-Za-z\s.'-]{1,79}$/.test(trimmed);
}

/**
 * Validates email addresses strictly.
 */
export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

/**
 * Validates strong passwords (minimum 8 chars, uppercase, lowercase, and digit).
 */
export function validatePasswordStrength(password: string): {
  valid: boolean;
  reason?: string;
} {
  if (password.length < 8) {
    return {
      valid: false,
      reason: 'Password must be at least 8 characters long.',
    };
  }
  if (!/[A-Z]/.test(password)) {
    return {
      valid: false,
      reason: 'Password must include at least one uppercase letter.',
    };
  }
  if (!/[a-z]/.test(password)) {
    return {
      valid: false,
      reason: 'Password must include at least one lowercase letter.',
    };
  }
  if (!/\d/.test(password)) {
    return {
      valid: false,
      reason: 'Password must include at least one number.',
    };
  }
  return { valid: true };
}

/**
 * Validates internal redirect paths to prevent open-redirect vulnerabilities.
 */
export function getSafeInternalRedirect(
  candidate: string | null | undefined,
  fallback = '/account'
): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  return trimmed;
}

/**
 * Validates 6-digit Indian postal PIN codes.
 */
export function isValidPincode(pincode: string): boolean {
  return /^\d{6}$/.test(pincode.trim());
}

/**
 * Ensures image URLs only use safe protocols, trusted local relative paths, or validated data URLs for uploaded previews.
 */
export function isSafeMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return !url.startsWith('//');
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates non-negative integer stock quantities.
 */
export function parseValidQuantity(raw: string | number): number | null {
  const num = typeof raw === 'number' ? raw : Number.parseInt(raw.trim(), 10);
  if (!Number.isInteger(num) || num < 0 || num > 10000) return null;
  return num;
}

/**
 * Validates optional non-negative price values entered by admin.
 */
export function parseOptionalPrice(raw: string | number | null | undefined): {
  valid: boolean;
  value: number | null;
} {
  if (raw === null || raw === undefined) return { valid: true, value: null };
  const text = typeof raw === 'number' ? String(raw) : raw.trim();
  if (!text) return { valid: true, value: null };
  const num = Number(text);
  if (!Number.isFinite(num) || num < 0 || num > 1000000) {
    return { valid: false, value: null };
  }
  return { valid: true, value: Math.round(num) };
}

export function getEffectiveProductPrice(
  price: number | null | undefined,
  discountPrice?: number | null
): number | null {
  if (price === null || price === undefined || Number.isNaN(price)) {
    return null;
  }
  if (
    discountPrice !== null &&
    discountPrice !== undefined &&
    !Number.isNaN(discountPrice) &&
    discountPrice >= 0 &&
    discountPrice < price
  ) {
    return discountPrice;
  }
  return price;
}

export interface ProductDiscountInfo {
  originalPrice: number;
  sellingPrice: number;
  savingsAmount: number;
  exactPercentage: number;
  roundedPercentage: number;
}

/**
 * Computes discounted savings and percentage breakdown (e.g. ₹2,000 -> ₹1,299 = 35.05%, ~35% OFF).
 */
export function getProductDiscountInfo(
  price: number | null | undefined,
  discountPrice?: number | null
): ProductDiscountInfo | null {
  if (
    price === null ||
    price === undefined ||
    Number.isNaN(price) ||
    price <= 0 ||
    discountPrice === null ||
    discountPrice === undefined ||
    Number.isNaN(discountPrice) ||
    discountPrice < 0 ||
    discountPrice >= price
  ) {
    return null;
  }
  const savingsAmount = price - discountPrice;
  const exactPercentage = Number(((savingsAmount / price) * 100).toFixed(2));
  const roundedPercentage = Math.round(exactPercentage);
  return {
    originalPrice: price,
    sellingPrice: discountPrice,
    savingsAmount,
    exactPercentage,
    roundedPercentage,
  };
}

/**
 * Formats an optional INR price safely for display without inventing figures.
 */
export function formatInrPrice(
  price: number | null | undefined,
  fallback = 'Price on Enquiry'
): string {
  if (price === null || price === undefined || Number.isNaN(price)) {
    return fallback;
  }
  return `₹${price.toLocaleString('en-IN')}`;
}

/**
 * Calculates total price accurately from unit price, customisation charge, and quantity.
 * Returns null if unit price has not yet been set by admin.
 */
export function calculateProductTotal(
  unitPrice: number | null | undefined,
  quantity: number,
  customisationCharge = 0
): number | null {
  if (unitPrice === null || unitPrice === undefined || Number.isNaN(unitPrice)) {
    return null;
  }
  const safeQty = Math.max(1, Math.floor(quantity));
  const safeCharge = Math.max(0, customisationCharge || 0);
  return (unitPrice + safeCharge) * safeQty;
}
