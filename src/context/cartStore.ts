import { createContext, useContext } from 'react';
import type { CartItem, ProductCustomisation } from '@/types';

export type AddToCartInput = Omit<CartItem, 'cartItemId' | 'addedAt'>;

export interface CartContextValue {
  items: CartItem[];
  cartCount: number;
  cartTotal: number | null;
  directOrderItem: CartItem | null;
  addToCart: (input: AddToCartInput) => { ok: boolean; error?: string };
  updateQuantity: (cartItemId: string, quantity: number) => void;
  updateCustomisation: (
    cartItemId: string,
    customisation: ProductCustomisation
  ) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  setDirectOrderItem: (input: AddToCartInput) => void;
  clearDirectOrderItem: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
