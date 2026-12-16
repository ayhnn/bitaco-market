import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { isProductOrderable, maxProductQuantity, type Product } from "@/data/products";

export interface CartItem {
  product: Product;
  quantity: number;
}

const STORAGE_KEY = "bitaco-market-cart-v2";

export function calculateSubtotal(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.product.priceIqd * item.quantity, 0);
}

export function calculateOrderTotal(subtotalIqd: number, deliveryFeeIqd: number | null): number {
  return subtotalIqd + (deliveryFeeIqd ?? 0);
}

export function generateOrderCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function isStoredProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false;
  const product = value as Partial<Product>;
  return (
    typeof product.id === "string" &&
    typeof product.name === "string" &&
    typeof product.unit === "string" &&
    typeof product.categoryId === "string" &&
    typeof product.category === "string" &&
    typeof product.priceIqd === "number" &&
    Number.isFinite(product.priceIqd) &&
    product.priceIqd >= 0 &&
    (product.originalPriceIqd === undefined ||
      product.originalPriceIqd === null ||
      (typeof product.originalPriceIqd === "number" &&
        Number.isFinite(product.originalPriceIqd) &&
        product.originalPriceIqd >= product.priceIqd)) &&
    typeof product.description === "string" &&
    typeof product.image === "string" &&
    typeof product.available === "boolean" &&
    (typeof product.stockQuantity === "number" || product.stockQuantity === null) &&
    typeof product.featured === "boolean" &&
    typeof product.sortOrder === "number"
  );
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
  replaceItems: (items: CartItem[]) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
type CartActions = Pick<
  CartContextValue,
  "setIsOpen" | "addItem" | "updateQuantity" | "removeItem" | "replaceItems" | "clearCart"
>;
const CartActionsContext = createContext<CartActions | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const restored: CartItem[] = [];
          for (const entry of parsed) {
            if (!entry || typeof entry !== "object") continue;
            const candidate = entry as { product?: unknown; quantity?: unknown };
            if (
              isStoredProduct(candidate.product) &&
              typeof candidate.quantity === "number" &&
              candidate.quantity > 0
            ) {
              restored.push({
                product: candidate.product,
                quantity: Math.min(
                  maxProductQuantity(candidate.product),
                  Math.floor(candidate.quantity),
                ),
              });
            }
          }
          setItems(restored);
        }
      }
    } catch {
      // An unavailable or corrupted cart should never block shopping.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // The live cart still works when browser storage is unavailable.
    }
  }, [items, hydrated]);

  const addItem = useCallback((product: Product, quantity = 1) => {
    if (!isProductOrderable(product)) return;
    const safeQty = Math.max(1, Math.min(maxProductQuantity(product), Math.floor(quantity)));
    setItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? {
                product,
                quantity: Math.min(maxProductQuantity(product), item.quantity + safeQty),
              }
            : item,
        );
      }
      return [...prev, { product, quantity: safeQty }];
    });
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity: Math.min(maxProductQuantity(item.product), Math.floor(quantity)),
            }
          : item,
      ),
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const replaceItems = useCallback((nextItems: CartItem[]) => {
    setItems(nextItems);
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const actions = useMemo<CartActions>(
    () => ({
      setIsOpen,
      addItem,
      updateQuantity,
      removeItem,
      replaceItems,
      clearCart,
    }),
    [setIsOpen, addItem, updateQuantity, removeItem, replaceItems, clearCart],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotalIqd: calculateSubtotal(items),
      isOpen,
      setIsOpen,
      addItem,
      updateQuantity,
      removeItem,
      replaceItems,
      clearCart,
    }),
    [items, isOpen, addItem, updateQuantity, removeItem, replaceItems, clearCart],
  );

  return (
    <CartActionsContext.Provider value={actions}>
      <CartContext.Provider value={value}>{children}</CartContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}

export function useCartActions(): CartActions {
  const context = useContext(CartActionsContext);
  if (!context) throw new Error("useCartActions must be used within a CartProvider");
  return context;
}
