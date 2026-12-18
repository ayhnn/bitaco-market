import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  getProductCartKey,
  isProductOrderable,
  maxProductQuantity,
  resolveProductVariant,
  type Product,
} from "@/data/products";
import {
  calculateSubtotal,
  CART_STORAGE_KEY,
  CartActionsContext,
  CartContext,
  getCartLineKey,
  isStoredProduct,
  type CartActions,
  type CartContextValue,
  type CartItem,
} from "@/lib/cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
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
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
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
