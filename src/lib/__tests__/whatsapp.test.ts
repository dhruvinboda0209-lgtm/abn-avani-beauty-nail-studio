import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatWhatsAppDigits,
} from '@/lib/whatsapp';

describe('WhatsApp integration helpers', () => {
  it('formats 10-digit Indian phone numbers with country code', () => {
    expect(formatWhatsAppDigits('9974253029', '91')).toBe('919974253029');
    expect(formatWhatsAppDigits('99742 53029', '+91')).toBe('919974253029');
    expect(formatWhatsAppDigits('+91 9974253029', '91')).toBe('919974253029');
  });

  it('builds prefilled Press-On Nails WhatsApp messages with colour, shape, qty, and prices', () => {
    const url = buildWhatsAppUrl({
      kind: 'press_on',
      designName: 'Blush Rose Velvet Bow & Pearl Press-On Set',
      selectedColour: 'Pink',
      selectedDesignStyle: 'Bridal',
      selectedShape: 'Almond',
      quantity: 2,
      unitPrice: '₹800',
      totalPrice: '₹1,600',
      customisationRequirements: 'Extra pearls on ring fingers',
    });

    expect(url).toMatch(/^https:\/\/wa\.me\/919974253029\?text=/);
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain('Blush Rose Velvet Bow & Pearl Press-On Set');
    expect(decoded).toContain('Selected Colour: Pink');
    expect(decoded).toContain('Selected Nail Shape: Almond');
    expect(decoded).toContain('Quantity: 2');
    expect(decoded).toContain('Unit Price: ₹800');
    expect(decoded).toContain('Total Price: ₹1,600');
    expect(decoded).toContain('Extra pearls on ring fingers');
  });

  it('builds prefilled Mobile Cover WhatsApp messages with product, model, qty, prices, and notes', () => {
    const msg = buildWhatsAppMessage({
      kind: 'cover',
      productName: 'Oxidised Silver Radha-Krishna Traditional Cover',
      mobileModel: 'iPhone 15 Pro',
      quantity: 2,
      unitPrice: '₹650',
      totalPrice: '₹1,300',
      customisationRequirements: 'Add silver ghungroo border',
    });

    expect(msg).toContain(
      'Product Name: Oxidised Silver Radha-Krishna Traditional Cover'
    );
    expect(msg).toContain('Mobile Model: iPhone 15 Pro');
    expect(msg).toContain('Quantity: 2');
    expect(msg).toContain('Unit Price: ₹650');
    expect(msg).toContain('Total Price: ₹1,300');
    expect(msg).toContain('Add silver ghungroo border');
  });
});
