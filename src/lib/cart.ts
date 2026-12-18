import { createContext, useContext } from "react";
import { getProductCartKey, type Product } from "@/data/products";

export interface CartItem {
  product: Product;
  quantity: number;
  variantId?: string;
}

export const CART_STORAGE_KEY = "bitaco-market-cart-v2";

export function getCartLineKey(item: Pick<CartItem, "product" | "variantId">): string {
  return getProductCartKey(item.product.id, item.variantId);
}

export function getCartItemQuantity(
  items: readonly CartItem[],
  productId: string,
  variantId?: string,
): number {
  const key = getProductCartKey(productId, variantId);
  const found = items.find((item) => getCartLineKey(item) === key);
  if (found) return found.quantity;
  if (!variantId) {
    const legacy = items.find((item) => item.product.id === productId);
    return legacy?.quantity ?? 0;
  }
  return 0;
}

export function calculateSubtotal(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.product.priceIqd * item.quantity, 0);
}

export function calculateOrderTotal(subtotalIqd: number, deliveryFeeIqd: number | null): number {
  return subtotalIqd + (deliveryFeeIqd ?? 0);
}

export function generateOrderCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function isStoredProduct(value: unknown): value is Product {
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

export interface CartContextValue {
  items: readonly CartItem[];
  itemCount: number;
  subtotalIqd: number;
  isHydrated: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (product: Product, quantity?: number, variantId?: string) => void;
  updateQuantity: (cartKeyOrProductId: string, quantity: number) => void;
  removeItem: (cartKeyOrProductId: string) => void;
  replaceItems: (items: CartItem[]) => void;
  clearCart: () => void;
}

export type CartActions = Pick<
  CartContextValue,
  "setIsOpen" | "addItem" | "updateQuantity" | "removeItem" | "replaceItems" | "clearCart"
>;

export const CartContext = createContext<CartContextValue | null>(null);
export const CartActionsContext = createContext<CartActions | null>(null);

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
