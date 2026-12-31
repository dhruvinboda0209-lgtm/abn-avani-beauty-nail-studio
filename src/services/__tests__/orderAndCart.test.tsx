import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { CartProvider } from '@/context/CartContext';
import { useCart } from '@/context/cartStore';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import {
  buildCustomisationSignature,
  computeCheckoutBillSummary,
  validateCheckoutInput,
} from '@/services/orderService';
import type { CartItem } from '@/types';

function CartHarness() {
  const { items, cartCount, cartTotal, addToCart, updateQuantity, removeFromCart } =
    useCart();

  return (
    <div>
      <span data-testid="count">{cartCount}</span>
      <span data-testid="rows">{items.length}</span>
      <span data-testid="total">{cartTotal ?? 'null'}</span>
      <button
        type="button"
        onClick={() =>
          addToCart({
            productId: 'cover-1',
            productSlug: 'cover-1',
            productCategory: 'Mobile Covers',
            productName: 'Silver Cover',
            productImage: '/img.webp',
            unitPrice: 700,
            customisationCharge: 0,
            quantity: 1,
            availableStock: 3,
            customisation: {
              kind: 'cover',
              mobileModel: 'iPhone 15',
              customisationRequirements: 'Lotus charm',
            },
          })
        }
      >
        Add iPhone 15
      </button>
      <button
        type="button"
        onClick={() =>
          addToCart({
            productId: 'cover-1',
            productSlug: 'cover-1',
            productCategory: 'Mobile Covers',
            productName: 'Silver Cover',
            productImage: '/img.webp',
            unitPrice: 700,
            customisationCharge: 0,
            quantity: 1,
            availableStock: 3,
            customisation: {
              kind: 'cover',
              mobileModel: 'Samsung S24',
              customisationRequirements: 'Lotus charm',
            },
          })
        }
      >
        Add Samsung S24
      </button>
      {items.map((item) => (
        <div key={item.cartItemId}>
          <button
            type="button"
            onClick={() => updateQuantity(item.cartItemId, 10)}
          >
            Cap Qty {item.cartItemId}
          </button>
          <button
            type="button"
            onClick={() => removeFromCart(item.cartItemId)}
          >
            Remove {item.cartItemId}
          </button>
        </div>
      ))}
    </div>
  );
}

describe('Shopping Cart Persistence, Customisation Separation & Checkout Validation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('never merges two differently customised versions of the same product', () => {
    const sigA = buildCustomisationSignature('cover-1', {
      kind: 'cover',
      mobileModel: 'iPhone 15',
      customisationRequirements: 'Gold border',
    });
    const sigB = buildCustomisationSignature('cover-1', {
      kind: 'cover',
      mobileModel: 'Vivo V30',
      customisationRequirements: 'Gold border',
    });
    expect(sigA).not.toBe(sigB);

    const view = render(
      <CartProvider>
        <CartHarness />
      </CartProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add iPhone 15' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Samsung S24' }));
    // Adding identical iPhone 15 item again merges quantity (1 -> 2)
    fireEvent.click(screen.getByRole('button', { name: 'Add iPhone 15' }));

    expect(screen.getByTestId('rows')).toHaveTextContent('2');
    expect(screen.getByTestId('count')).toHaveTextContent('3');
    expect(screen.getByTestId('total')).toHaveTextContent('2100');

    // Persists across unmount/remount via localStorage
    view.unmount();
    render(
      <CartProvider>
        <CartHarness />
      </CartProvider>
    );
    expect(screen.getByTestId('rows')).toHaveTextContent('2');
    expect(screen.getByTestId('count')).toHaveTextContent('3');
  });

  it('validates checkout delivery details and enforces available stock', () => {
    const sampleItem: CartItem = {
      cartItemId: 'c1',
      productId: 'cover-1',
      productSlug: 'cover-1',
      productCategory: 'Mobile Covers',
      productName: 'Silver Cover',
      productImage: '/img.webp',
      unitPrice: 700,
      customisationCharge: 0,
      quantity: 2,
      availableStock: 2,
      addedAt: new Date().toISOString(),
      customisation: {
        kind: 'cover',
        mobileModel: 'iPhone 15',
        customisationRequirements: '',
      },
    };

    const badErrors = validateCheckoutInput(
      {
        customer_name: 'A',
        customer_phone: '123',
        delivery_address: 'Short',
        city: '',
        pincode: '123',
        order_notes: '',
      },
      [sampleItem]
    );
    expect(badErrors.customer_name).toBeDefined();
    expect(badErrors.customer_phone).toBeDefined();
    expect(badErrors.delivery_address).toBeDefined();
    expect(badErrors.city).toBeDefined();
    expect(badErrors.pincode).toBeDefined();

    const oversellErrors = validateCheckoutInput(
      {
        customer_name: 'Avani Patel',
        customer_phone: '9974253029',
        delivery_address: '12 Heritage Avenue, Near Main Square',
        city: 'Rajkot',
        pincode: '360001',
        order_notes: '',
      },
      [{ ...sampleItem, quantity: 5, availableStock: 2 }]
    );
    expect(oversellErrors.general).toMatch(/exceeds available stock/i);
  });

  it('computes subtotal, discount, additional charges, delivery fee, and awaiting consultation total accurately', () => {
    const items: CartItem[] = [
      {
        cartItemId: 'i1',
        productId: 'p1',
        productSlug: 'p1',
        productCategory: 'Mobile Covers',
        productName: 'Silver Cover',
        productImage: '/img.webp',
        originalUnitPrice: 1000,
        unitPrice: 800,
        customisationCharge: 0,
        quantity: 2,
        availableStock: 4,
        customisation: {
          kind: 'cover',
          mobileModel: 'iPhone 15',
          customisationRequirements: '',
        },
        addedAt: new Date().toISOString(),
      },
      {
        cartItemId: 'i2',
        productId: 'p2',
        productSlug: 'p2',
        productCategory: 'Press-On Nails',
        productName: 'Bridal Nails',
        productImage: '/nail.webp',
        originalUnitPrice: 500,
        unitPrice: 500,
        customisationCharge: 50,
        quantity: 1,
        availableStock: 4,
        customisation: {
          kind: 'press_on',
          colour: 'Nude',
          customColour: '',
          designStyle: 'Minimal',
          customDesignNote: '',
          shape: 'Almond',
          additionalRequirements: '',
        },
        addedAt: new Date().toISOString(),
      },
    ];

    const multiBill = computeCheckoutBillSummary(items, DEFAULT_BUSINESS_SETTINGS);
    expect(multiBill.awaitingPriceConfirmation).toBe(false);
    expect(multiBill.subtotalAmount).toBe(2500);
    expect(multiBill.discountAmount).toBe(400);
    expect(multiBill.additionalCharges).toBe(50);
    expect(multiBill.deliveryCharge).toBe(50);
    expect(multiBill.totalAmount).toBe(2200);

    // Consultation item never silently bills as ₹0
    const consultBill = computeCheckoutBillSummary(
      [
        {
          ...items[0],
          originalUnitPrice: null,
          unitPrice: null,
        },
      ],
      DEFAULT_BUSINESS_SETTINGS
    );
    expect(consultBill.awaitingPriceConfirmation).toBe(true);
    expect(consultBill.totalAmount).toBeNull();
  });
});
