import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CartContext, type AddToCartInput, type CartContextValue } from '@/context/cartStore';
import {
  buildCustomisationSignature,
  computeCartItemLineTotal,
} from '@/services/orderService';
import type { CartItem, ProductCustomisation } from '@/types';

const CART_STORAGE_KEY = 'abn_shopping_cart_v1';
const DIRECT_ORDER_STORAGE_KEY = 'abn_direct_order_v1';

function readStoredCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

function readStoredDirectOrder(): CartItem | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(DIRECT_ORDER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CartItem;
  } catch {
    return null;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readStoredCart);
  const [directOrderItem, setDirectOrderState] = useState<CartItem | null>(
    readStoredDirectOrder
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota issues safely
    }
  }, [items]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (directOrderItem) {
        window.sessionStorage.setItem(
          DIRECT_ORDER_STORAGE_KEY,
          JSON.stringify(directOrderItem)
        );
      } else {
        window.sessionStorage.removeItem(DIRECT_ORDER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors safely
    }
  }, [directOrderItem]);

  const value = useMemo<CartContextValue>(() => {
    const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const allPriced = items.length > 0 && items.every((i) => i.unitPrice !== null);
    const cartTotal = allPriced
      ? items.reduce((sum, item) => sum + (computeCartItemLineTotal(item) ?? 0), 0)
      : null;

    return {
      items,
      cartCount,
      cartTotal,
      directOrderItem,

      addToCart: (input: AddToCartInput) => {
        if (input.availableStock <= 0) {
          return { ok: false, error: 'This product is currently out of stock.' };
        }
        const safeQty = Math.min(Math.max(1, input.quantity), input.availableStock);
        const signature = buildCustomisationSignature(
          input.productId,
          input.customisation
        );

        let stockExceeded = false;

        setItems((prev) => {
          const matchIndex = prev.findIndex(
            (existing) =>
              buildCustomisationSignature(
                existing.productId,
                existing.customisation
              ) === signature
          );

          if (matchIndex >= 0) {
            const target = prev[matchIndex]!;
            const nextQty = target.quantity + safeQty;
            if (nextQty > input.availableStock) {
              stockExceeded = true;
              return prev;
            }
            return prev.map((it, idx) =>
              idx === matchIndex ? { ...it, quantity: nextQty } : it
            );
          }

          const newItem: CartItem = {
            ...input,
            quantity: safeQty,
            cartItemId: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            addedAt: new Date().toISOString(),
          };
          return [...prev, newItem];
        });

        if (stockExceeded) {
          return {
            ok: false,
            error: `Cannot add more than available stock (${input.availableStock}).`,
          };
        }
        return { ok: true };
      },

      updateQuantity: (cartItemId: string, quantity: number) => {
        setItems((prev) =>
          prev.map((item) => {
            if (item.cartItemId !== cartItemId) return item;
            const capped = Math.min(
              Math.max(1, Math.floor(quantity)),
              Math.max(1, item.availableStock)
            );
            return { ...item, quantity: capped };
          })
        );
      },

      updateCustomisation: (
        cartItemId: string,
        customisation: ProductCustomisation
      ) => {
        setItems((prev) =>
          prev.map((item) =>
            item.cartItemId === cartItemId ? { ...item, customisation } : item
          )
        );
      },

      removeFromCart: (cartItemId: string) => {
        setItems((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
      },

      clearCart: () => {
        setItems([]);
      },

      setDirectOrderItem: (input: AddToCartInput) => {
        const direct: CartItem = {
          ...input,
          quantity: Math.min(
            Math.max(1, input.quantity),
            Math.max(1, input.availableStock)
          ),
          cartItemId: `direct-${Date.now()}`,
          addedAt: new Date().toISOString(),
        };
        setDirectOrderState(direct);
      },

      clearDirectOrderItem: () => {
        setDirectOrderState(null);
      },
    };
  }, [items, directOrderItem]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
