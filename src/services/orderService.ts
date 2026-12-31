import {
  calculateProductTotal,
  formatInrPrice,
  isValidPersonName,
  isValidPhoneNumber,
  isValidPincode,
  normalizePhoneDigits,
  sanitizePlainText,
} from '@/lib/validation';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type {
  BusinessSettings,
  CartItem,
  CheckoutFormInput,
  OrderPaymentStatus,
  ProductCustomisation,
  ProductOrder,
  ProductOrderItem,
} from '@/types';

export interface CheckoutValidationErrors {
  customer_name?: string;
  customer_phone?: string;
  delivery_address?: string;
  city?: string;
  pincode?: string;
  general?: string;
}

/**
 * Generates a canonical signature from productId + customisation so two differently
 * customised products never merge in the shopping cart.
 */
export function buildCustomisationSignature(
  productId: string,
  customisation: ProductCustomisation
): string {
  if (customisation.kind === 'cover') {
    return JSON.stringify([
      productId,
      'cover',
      sanitizePlainText(customisation.mobileModel, 80).toLowerCase(),
      sanitizePlainText(customisation.customisationRequirements, 400).toLowerCase(),
    ]);
  }
  return JSON.stringify([
    productId,
    'press_on',
    customisation.colour,
    sanitizePlainText(customisation.customColour, 60).toLowerCase(),
    customisation.designStyle,
    sanitizePlainText(customisation.customDesignNote, 120).toLowerCase(),
    customisation.shape,
    sanitizePlainText(customisation.additionalRequirements, 400).toLowerCase(),
  ]);
}

export function validateCheckoutInput(
  input: CheckoutFormInput,
  items: CartItem[]
): CheckoutValidationErrors {
  const errors: CheckoutValidationErrors = {};

  if (input.honeypot && input.honeypot.trim().length > 0) {
    errors.general = 'Invalid submission detected.';
    return errors;
  }

  if (items.length === 0) {
    errors.general = 'Your order has no items.';
    return errors;
  }

  if (!isValidPersonName(input.customer_name)) {
    errors.customer_name = 'Please enter your full name (2–80 letters).';
  }

  if (!isValidPhoneNumber(input.customer_phone)) {
    errors.customer_phone = 'Please enter a valid 10–15 digit mobile number.';
  }

  if (sanitizePlainText(input.delivery_address, 300).length < 8) {
    errors.delivery_address =
      'Please enter your complete delivery address (street, landmark, area).';
  }

  if (sanitizePlainText(input.city, 80).length < 2) {
    errors.city = 'Please enter your city or town.';
  }

  if (!isValidPincode(input.pincode)) {
    errors.pincode = 'Please enter a valid 6-digit PIN code.';
  }

  for (const item of items) {
    if (item.availableStock <= 0 || item.quantity > item.availableStock) {
      errors.general = `${item.productName} exceeds available stock (${item.availableStock}). Please update quantity before submitting.`;
      break;
    }
    if (
      item.customisation.kind === 'cover' &&
      sanitizePlainText(item.customisation.mobileModel, 80).length < 2
    ) {
      errors.general = `Mobile model is required for ${item.productName}.`;
      break;
    }
  }

  return errors;
}

export function createOrderPreviewRecord(
  input: CheckoutFormInput,
  orderItems: ProductOrderItem[],
  orderReference?: string,
  persistedToDb = false
): ProductOrder {
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const ref =
    orderReference ??
    `ABN-ORD-${now.slice(2, 10).replaceAll('-', '')}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

  const allPriced = orderItems.every((i) => i.line_total !== null);
  const totalAmount = allPriced
    ? orderItems.reduce((sum, item) => sum + (item.line_total ?? 0), 0)
    : null;

  return {
    id: orderId,
    order_reference: ref,
    customer_name: sanitizePlainText(input.customer_name, 80),
    customer_phone: normalizePhoneDigits(input.customer_phone),
    delivery_address: sanitizePlainText(input.delivery_address, 300),
    city: sanitizePlainText(input.city, 80),
    pincode: input.pincode.trim(),
    order_notes: sanitizePlainText(input.order_notes, 400) || null,
    items: orderItems.map((item) => ({ ...item, order_id: orderId })),
    payment_method: input.paymentMethod ?? 'COD',
    payment_status:
      allPriced && (input.paymentMethod ?? 'COD') === 'COD'
        ? 'COD Pending'
        : 'Pending',
    subtotal_amount: totalAmount,
    discount_amount: 0,
    additional_charges: 0,
    delivery_charge: 0,
    total_amount: totalAmount,
    awaiting_price_confirmation: !allPriced,
    status: 'Pending',
    is_persisted_to_db: persistedToDb,
    admin_notes: null,
    created_at: now,
    updated_at: now,
  };
}

export function formatCustomisationSummary(
  customisation: ProductCustomisation
): string[] {
  if (customisation.kind === 'cover') {
    return [
      `Mobile Model: ${customisation.mobileModel}`,
      customisation.customisationRequirements.trim()
        ? `Customisation: ${customisation.customisationRequirements.trim()}`
        : 'Customisation: Standard design as shown',
    ];
  }
  const colourDisplay =
    customisation.colour === 'Custom Colour' && customisation.customColour.trim()
      ? `Custom (${customisation.customColour.trim()})`
      : customisation.colour;
  const designDisplay =
    customisation.designStyle === 'Custom Design' &&
    customisation.customDesignNote.trim()
      ? `Custom (${customisation.customDesignNote.trim()})`
      : customisation.customDesignNote.trim()
        ? `${customisation.designStyle} — ${customisation.customDesignNote.trim()}`
        : customisation.designStyle;

  return [
    `Colour: ${colourDisplay}`,
    `Design: ${designDisplay}`,
    `Nail Shape: ${customisation.shape}`,
    customisation.additionalRequirements.trim()
      ? `Notes: ${customisation.additionalRequirements.trim()}`
      : null,
  ].filter(Boolean) as string[];
}

export function buildOrderWhatsAppUrl(
  order: ProductOrder,
  settings: BusinessSettings
): string {
  const lines = [
    `Website Order Reference: ${order.order_reference}`,
    `Customer: ${order.customer_name} (${order.customer_phone})`,
    `Delivery: ${order.delivery_address}, ${order.city} - ${order.pincode}`,
    '--- Items ---',
    ...order.items.map((item, idx) => {
      const unitStr = formatInrPrice(item.unit_price, 'Admin Quote');
      const totalStr = formatInrPrice(item.line_total, 'Admin Quote');
      const details = formatCustomisationSummary(item.customisation).join(' | ');
      return `${idx + 1}. ${item.product_name} (${item.product_category}) x ${item.quantity} | Unit: ${unitStr} | Total: ${totalStr} | ${details}`;
    }),
    `Order Total: ${formatInrPrice(order.total_amount, 'Pending Studio Quote')}`,
    order.order_notes ? `Order Notes: ${order.order_notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return buildWhatsAppUrl({ kind: 'general', note: lines }, settings);
}

export function computeCartItemLineTotal(item: CartItem): number | null {
  return calculateProductTotal(
    item.unitPrice,
    item.quantity,
    item.customisationCharge
  );
}

export interface CheckoutBillSummary {
  awaitingPriceConfirmation: boolean;
  subtotalAmount: number | null;
  discountAmount: number;
  additionalCharges: number;
  deliveryCharge: number;
  totalAmount: number | null;
}

export function computeCheckoutBillSummary(
  items: CartItem[],
  settings: BusinessSettings,
  catalogPriceMap?: Map<string, { price: number | null; discountPrice?: number | null }>
): CheckoutBillSummary {
  if (items.length === 0) {
    return {
      awaitingPriceConfirmation: false,
      subtotalAmount: 0,
      discountAmount: 0,
      additionalCharges: 0,
      deliveryCharge: 0,
      totalAmount: 0,
    };
  }

  const hasUnpriced = items.some((i) => i.unitPrice === null);
  if (hasUnpriced) {
    return {
      awaitingPriceConfirmation: true,
      subtotalAmount: null,
      discountAmount: 0,
      additionalCharges: 0,
      deliveryCharge: 0,
      totalAmount: null,
    };
  }

  let subtotalAmount = 0;
  let discountAmount = 0;
  let additionalCharges = 0;

  for (const item of items) {
    const qty = item.quantity;
    const catEntry = catalogPriceMap?.get(item.productId);
    const catalogOrig = catEntry?.price ?? item.originalUnitPrice ?? item.unitPrice;
    const effectiveUnit = Number(item.unitPrice ?? 0);
    const origUnit = Number(catalogOrig ?? effectiveUnit);

    subtotalAmount += origUnit * qty;
    if (origUnit > effectiveUnit) {
      discountAmount += (origUnit - effectiveUnit) * qty;
    }
    additionalCharges += Math.max(0, Number(item.customisationCharge || 0)) * qty;
  }

  const netProducts = Math.max(0, subtotalAmount - discountAmount + additionalCharges);
  const fee = Math.max(0, Number(settings.delivery_charge_amount ?? 50));
  const threshold = Math.max(0, Number(settings.free_delivery_threshold ?? 0));
  const deliveryCharge = threshold > 0 && netProducts >= threshold ? 0 : fee;
  const totalAmount = Math.max(0, netProducts + deliveryCharge);

  return {
    awaitingPriceConfirmation: false,
    subtotalAmount,
    discountAmount,
    additionalCharges,
    deliveryCharge,
    totalAmount,
  };
}

export function getPaymentBadgeTone(
  status?: OrderPaymentStatus
): 'gold' | 'mocha' | 'rose' | 'neutral' {
  if (status === 'Paid' || status === 'COD Collected') return 'mocha';
  if (status === 'Failed') return 'rose';
  if (status === 'Refunded') return 'neutral';
  return 'gold';
}
