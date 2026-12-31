import { describe, expect, it } from 'vitest';
import {
  calculateProductTotal,
  formatInrPrice,
  getProductDiscountInfo,
  getSafeInternalRedirect,
  isSafeMediaUrl,
  isValidEmail,
  isValidPersonName,
  isValidPhoneNumber,
  isValidPincode,
  parseOptionalPrice,
  parseValidQuantity,
  sanitizePlainText,
  validatePasswordStrength,
} from '@/lib/validation';

describe('Security and form validation helpers', () => {
  it('validates phone numbers cleanly', () => {
    expect(isValidPhoneNumber('9974253029')).toBe(true);
    expect(isValidPhoneNumber('+91 99742 53029')).toBe(true);
    expect(isValidPhoneNumber('12345')).toBe(false);
  });

  it('validates person names, emails, pincodes, and strong passwords', () => {
    expect(isValidPersonName('Avani Shah')).toBe(true);
    expect(isValidPersonName('A')).toBe(false);
    expect(isValidPersonName('<script>alert(1)</script>')).toBe(false);

    expect(isValidEmail('avani@example.com')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);

    expect(isValidPincode('360001')).toBe(true);
    expect(isValidPincode('36000')).toBe(false);
    expect(isValidPincode('36000A')).toBe(false);

    expect(validatePasswordStrength('AbnStudio1').valid).toBe(true);
    expect(validatePasswordStrength('weak').valid).toBe(false);
    expect(validatePasswordStrength('alllowercase1').valid).toBe(false);
    expect(validatePasswordStrength('NoDigitsHere').valid).toBe(false);
  });

  it('prevents open redirects on redirect query parameter', () => {
    expect(getSafeInternalRedirect('/checkout?mode=direct')).toBe(
      '/checkout?mode=direct'
    );
    expect(getSafeInternalRedirect('https://evil.example.com')).toBe('/account');
    expect(getSafeInternalRedirect('//evil.example.com')).toBe('/account');
  });

  it('strips control characters and trims text safely', () => {
    expect(sanitizePlainText('  Hello\u0000 World  ')).toBe('Hello World');
  });

  it('allows only safe https, local relative, or uploaded image data URLs', () => {
    expect(isSafeMediaUrl('/brand/abn-logo.webp')).toBe(true);
    expect(
      isSafeMediaUrl(
        'https://res.cloudinary.com/abn-studio/image/upload/v1/covers/img.webp'
      )
    ).toBe(true);
    expect(isSafeMediaUrl('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(true);
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeMediaUrl('http://insecure.example.com/img.jpg')).toBe(false);
    expect(isSafeMediaUrl('//protocol-relative.example.com/img.jpg')).toBe(false);
  });

  it('validates product quantities, optional INR prices, and total calculations', () => {
    expect(parseValidQuantity('0')).toBe(0);
    expect(parseValidQuantity('5')).toBe(5);
    expect(parseValidQuantity('-1')).toBeNull();
    expect(parseValidQuantity('abc')).toBeNull();

    expect(parseOptionalPrice('')).toEqual({ valid: true, value: null });
    expect(parseOptionalPrice('799')).toEqual({ valid: true, value: 799 });
    expect(parseOptionalPrice('-50')).toEqual({ valid: false, value: null });

    expect(formatInrPrice(799)).toBe('₹799');
    expect(formatInrPrice(null)).toBe('Price on Enquiry');

    expect(calculateProductTotal(500, 3)).toBe(1500);
    expect(calculateProductTotal(500, 2, 100)).toBe(1200);
    expect(calculateProductTotal(null, 2)).toBeNull();

    expect(getProductDiscountInfo(2000, 1299)).toEqual({
      originalPrice: 2000,
      sellingPrice: 1299,
      savingsAmount: 701,
      exactPercentage: 35.05,
      roundedPercentage: 35,
    });
    expect(getProductDiscountInfo(2000, 2000)).toBeNull();
    expect(getProductDiscountInfo(null, 1299)).toBeNull();
  });
});
