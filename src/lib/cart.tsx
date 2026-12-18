import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getProductCartKey,
  isProductOrderable,
  maxProductQuantity,
  resolveProductVariant,
  type Product,
} from "@/data/products";

export interface CartItem {
  product: Product;
  quantity: number;
  variantId?: string;
}

const STORAGE_KEY = "bitaco-market-cart-v2";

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
  isHydrated: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (product: Product, quantity?: number, variantId?: string) => void;
  updateQuantity: (cartKeyOrProductId: string, quantity: number) => void;
  removeItem: (cartKeyOrProductId: string) => void;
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
            const candidate = entry as {
              product?: unknown;
              quantity?: unknown;
              variantId?: unknown;
            };
            if (
              isStoredProduct(candidate.product) &&
              typeof candidate.quantity === "number" &&
              candidate.quantity > 0
            ) {
              const variantId =
                typeof candidate.variantId === "string" && candidate.variantId.trim().length > 0
                  ? candidate.variantId.trim()
                  : undefined;
              restored.push({
                product: candidate.product,
                quantity: Math.min(
                  maxProductQuantity(candidate.product),
                  Math.floor(candidate.quantity),
                ),
                ...(variantId ? { variantId } : {}),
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

  const addItem = useCallback((product: Product, quantity = 1, variantId?: string) => {
    const effectiveVariantId =
      variantId ??
      (product.variants && product.variants.length > 0 ? product.variants[0].id : undefined);
    const resolvedProduct = effectiveVariantId
      ? resolveProductVariant(product, effectiveVariantId)
      : product;
    if (!isProductOrderable(resolvedProduct)) return;

    const safeQty = Math.max(
      1,
      Math.min(maxProductQuantity(resolvedProduct), Math.floor(quantity)),
    );
    const targetKey = getProductCartKey(product.id, effectiveVariantId);

    setItems((prev) => {
      const existing = prev.find((item) => getCartLineKey(item) === targetKey);
      if (existing) {
        return prev.map((item) =>
          getCartLineKey(item) === targetKey
            ? {
                product: resolvedProduct,
                quantity: Math.min(maxProductQuantity(resolvedProduct), item.quantity + safeQty),
                ...(effectiveVariantId ? { variantId: effectiveVariantId } : {}),
              }
            : item,
        );
      }
      return [
        ...prev,
        {
          product: resolvedProduct,
          quantity: safeQty,
          ...(effectiveVariantId ? { variantId: effectiveVariantId } : {}),
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((cartKeyOrProductId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => getCartLineKey(item) !== cartKeyOrProductId));
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        getCartLineKey(item) === cartKeyOrProductId
          ? {
              ...item,
              quantity: Math.min(maxProductQuantity(item.product), Math.floor(quantity)),
            }
          : item,
      ),
    );
  }, []);

  const removeItem = useCallback((cartKeyOrProductId: string) => {
    setItems((prev) => prev.filter((item) => getCartLineKey(item) !== cartKeyOrProductId));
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
      isHydrated: hydrated,
      isOpen,
      setIsOpen,
      addItem,
      updateQuantity,
      removeItem,
      replaceItems,
      clearCart,
    }),
    [items, hydrated, isOpen, addItem, updateQuantity, removeItem, replaceItems, clearCart],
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
