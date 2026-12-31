import type { BusinessSettings } from '@/types';
import { DEFAULT_BUSINESS_SETTINGS } from './constants';

export type WhatsAppEnquiryContext =
  | { kind: 'general'; note?: string }
  | {
      kind: 'press_on';
      designName: string;
      selectedColour: string;
      selectedDesignStyle?: string;
      selectedShape: string;
      quantity: number;
      unitPrice: string;
      totalPrice: string;
      customisationRequirements?: string;
    }
  | {
      kind: 'nail';
      designName: string;
      category?: string;
    }
  | {
      kind: 'cover';
      productName: string;
      mobileModel: string;
      quantity: number;
      unitPrice: string;
      totalPrice: string;
      customisationRequirements?: string;
    }
  | {
      kind: 'service';
      serviceName: string;
      category?: string;
      location?: string;
      preferredDate?: string;
    };

/**
 * Strips non-digit characters and builds a valid E.164-like numeric WhatsApp target.
 */
export function formatWhatsAppDigits(
  phone: string = DEFAULT_BUSINESS_SETTINGS.whatsapp_number,
  countryCode: string = DEFAULT_BUSINESS_SETTINGS.whatsapp_country_code
): string {
  const cleanPhone = phone.replace(/\D/g, '');
  const cleanCode = countryCode.replace(/\D/g, '');

  if (!cleanPhone) {
    return `${cleanCode}${DEFAULT_BUSINESS_SETTINGS.whatsapp_number}`;
  }

  if (cleanPhone.length > 10 && cleanPhone.startsWith(cleanCode)) {
    return cleanPhone;
  }

  return `${cleanCode}${cleanPhone}`;
}

/**
 * Generates a prefilled wa.me link using configurable studio contact details.
 */
export function buildWhatsAppUrl(
  context: WhatsAppEnquiryContext,
  settings: Pick<
    BusinessSettings,
    'whatsapp_number' | 'whatsapp_country_code'
  > = DEFAULT_BUSINESS_SETTINGS
): string {
  const target = formatWhatsAppDigits(
    settings.whatsapp_number,
    settings.whatsapp_country_code
  );
  const message = buildWhatsAppMessage(context);
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppMessage(context: WhatsAppEnquiryContext): string {
  switch (context.kind) {
    case 'press_on':
      return [
        'Hello Avani Beauty and Nail Studio (ABN),',
        'I would like to enquire about a Custom Press-On Nails Order:',
        `Press-On Nail Design: ${context.designName}`,
        `Selected Colour: ${context.selectedColour}`,
        context.selectedDesignStyle
          ? `Selected Design Style: ${context.selectedDesignStyle}`
          : null,
        `Selected Nail Shape: ${context.selectedShape}`,
        `Quantity: ${context.quantity}`,
        `Unit Price: ${context.unitPrice}`,
        `Total Price: ${context.totalPrice}`,
        `Customisation Requirements: ${
          context.customisationRequirements?.trim() || 'None specified'
        }`,
        'Please confirm availability and order details.',
      ]
        .filter(Boolean)
        .join('\n');

    case 'nail':
      return [
        'Hello Avani Beauty and Nail Studio (ABN),',
        `I would like to enquire about the nail design: "${context.designName}"${context.category ? ` (${context.category})` : ''}.`,
        'Please share availability and details.',
      ].join('\n');

    case 'cover':
      return [
        'Hello Avani Beauty and Nail Studio (ABN),',
        'I would like to enquire about this Traditional Mobile Cover:',
        `Product Name: ${context.productName}`,
        `Mobile Model: ${context.mobileModel}`,
        `Quantity: ${context.quantity}`,
        `Unit Price: ${context.unitPrice}`,
        `Total Price: ${context.totalPrice}`,
        `Customisation Requirements: ${
          context.customisationRequirements?.trim() || 'Standard design as shown'
        }`,
        'Please confirm availability and order details.',
      ].join('\n');

    case 'service':
      return [
        'Hello Avani Beauty and Nail Studio (ABN),',
        `I would like to enquire about: "${context.serviceName}"${context.category ? ` (${context.category})` : ''}.`,
        context.location ? `Preferred Location: ${context.location}` : null,
        context.preferredDate ? `Preferred Date: ${context.preferredDate}` : null,
        'Please share pricing and slot availability.',
      ]
        .filter(Boolean)
        .join('\n');

    case 'general':
    default:
      return context.note?.trim()
        ? `Hello Avani Beauty and Nail Studio (ABN),\n${context.note.trim()}`
        : 'Hello Avani Beauty and Nail Studio (ABN),\nI would like to enquire about your press-on nails, traditional mobile covers, and studio appointment services.';
  }
}
