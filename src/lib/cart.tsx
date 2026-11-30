import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PRODUCTS, type Product } from "@/data/products";

export interface CartItem {
  product: Product;
  quantity: number;
}

interface StoredCartEntry {
  id: string;
  quantity: number;
}

const STORAGE_KEY = "bitaco-market-cart-v1";

export function calculateSubtotal(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.product.priceIqd * item.quantity, 0);
}

export function generateDemoOrderCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

interface CartContextValue {
  items: readonly CartItem[];
  itemCount: number;
  subtotalIqd: number;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const productById = new Map(PRODUCTS.map((p) => [p.id, p]));
          const restored: CartItem[] = [];
          for (const entry of parsed) {
            if (
              typeof entry === "object" &&
              entry !== null &&
              typeof (entry as StoredCartEntry).id === "string" &&
              typeof (entry as StoredCartEntry).quantity === "number" &&
              (entry as StoredCartEntry).quantity > 0
            ) {
              const product = productById.get((entry as StoredCartEntry).id);
              if (product) {
                restored.push({
                  product,
                  quantity: Math.min(99, Math.floor((entry as StoredCartEntry).quantity)),
                });
              }
            }
          }
          setItems(restored);
        }
      }
    } catch {
      // Ignore corrupted or unavailable localStorage
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      const serialized: StoredCartEntry[] = items.map((i) => ({
        id: i.product.id,
        quantity: i.quantity,
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
    } catch {
      // Ignore quota or storage errors
    }
  }, [items]);

  const addItem = useCallback((product: Product, quantity = 1) => {
    const safeQty = Math.max(1, Math.min(99, Math.floor(quantity)));
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(99, i.quantity + safeQty) }
            : i,
        );
      }
      return [...prev, { product, quantity: safeQty }];
    });
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    const safeQty = Math.min(99, Math.floor(quantity));
    setItems((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, quantity: safeQty } : i)),
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotalIqd: calculateSubtotal(items),
      isOpen,
      setIsOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, isOpen, addItem, updateQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}