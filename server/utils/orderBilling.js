/**
 * Authoritative Server-Side Order Bill Calculation Utility.
 * Never trusts client-submitted prices, discounts, or delivery fees.
 */

export function computeItemBillLine({ product, quantity, customisation = {} }) {
  const basePrice =
    product.price !== null && product.price !== undefined
      ? Number(product.price)
      : null;

  const hasValidDiscount =
    basePrice !== null &&
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    Number(product.discountPrice) < basePrice;

  const effectiveUnitPrice = hasValidDiscount
    ? Number(product.discountPrice)
    : basePrice;

  const unitSavings =
    basePrice !== null && effectiveUnitPrice !== null && effectiveUnitPrice < basePrice
      ? basePrice - effectiveUnitPrice
      : 0;

  const customChargePerUnit =
    product.category === 'Press-On Nails'
      ? Math.max(0, Number(product.customisationCharge || 0))
      : 0;

  const originalSubtotal = basePrice !== null ? basePrice * quantity : null;
  const lineDiscount = unitSavings * quantity;
  const lineCustomCharge =
    effectiveUnitPrice !== null ? customChargePerUnit * quantity : 0;

  const lineTotal =
    effectiveUnitPrice !== null
      ? effectiveUnitPrice * quantity + lineCustomCharge
      : null;

  return {
    productId: product._id,
    productCategory: product.category,
    productName: product.name,
    productImage: product.imageUrl,
    quantity,
    originalUnitPrice: basePrice,
    unitPrice: effectiveUnitPrice,
    lineTotal,
    customisation,
    _meta: {
      originalSubtotal,
      lineDiscount,
      lineCustomCharge,
    },
  };
}

export function computeOrderBillTotals({
  items = [],
  settings = {},
  overrideDiscount = null,
  overrideAdditionalCharges = null,
  overrideDeliveryCharge = null,
}) {
  const hasUnpricedItems = items.some(
    (item) =>
      item.unitPrice === null ||
      item.unitPrice === undefined ||
      item.lineTotal === null ||
      item.lineTotal === undefined
  );

  if (hasUnpricedItems || items.length === 0) {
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
  let catalogDiscount = 0;
  let additionalCharges = 0;

  for (const item of items) {
    const qty = Number(item.quantity || 1);
    const origUnit =
      item.originalUnitPrice !== null && item.originalUnitPrice !== undefined
        ? Number(item.originalUnitPrice)
        : Number(item.unitPrice);
    const effectiveUnit = Number(item.unitPrice);
    const lineOrig = origUnit * qty;
    const itemCustom =
      item._meta?.lineCustomCharge ??
      Math.max(0, Number(item.lineTotal) - effectiveUnit * qty);

    subtotalAmount += lineOrig;
    catalogDiscount += Math.max(0, (origUnit - effectiveUnit) * qty);
    additionalCharges += itemCustom;
  }

  const discountAmount =
    overrideDiscount !== null && overrideDiscount !== undefined
      ? Math.max(0, Number(overrideDiscount))
      : catalogDiscount;

  const finalAdditional =
    overrideAdditionalCharges !== null && overrideAdditionalCharges !== undefined
      ? Math.max(0, Number(overrideAdditionalCharges))
      : additionalCharges;

  const netProductAmount = Math.max(0, subtotalAmount - discountAmount + finalAdditional);

  const defaultDeliveryFee = Math.max(0, Number(settings.deliveryChargeAmount ?? 50));
  const freeThreshold = Math.max(0, Number(settings.freeDeliveryThreshold ?? 0));

  const computedDelivery =
    freeThreshold > 0 && netProductAmount >= freeThreshold ? 0 : defaultDeliveryFee;

  const deliveryCharge =
    overrideDeliveryCharge !== null && overrideDeliveryCharge !== undefined
      ? Math.max(0, Number(overrideDeliveryCharge))
      : computedDelivery;

  const totalAmount = Math.max(0, netProductAmount + deliveryCharge);

  return {
    awaitingPriceConfirmation: false,
    subtotalAmount,
    discountAmount,
    additionalCharges: finalAdditional,
    deliveryCharge,
    totalAmount,
  };
}
