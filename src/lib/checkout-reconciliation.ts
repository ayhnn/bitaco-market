import {
  isProductOrderable,
  maxProductQuantity,
  resolveProductVariant,
  type Product,
} from "@/data/products";
import type { CartItem } from "@/lib/cart";

export interface CheckoutCartReconciliation {
  items: CartItem[];
  hasChanges: boolean;
  missingProductNames: string[];
  unavailableProductNames: string[];
  quantityAdjustedProductNames: string[];
  priceChangedProductNames: string[];
}

/**
 * Replaces localStorage product snapshots with current catalog records.
 * A changed price, removed item, unavailable item, or reduced stock requires
 * the customer to review the updated cart before creating an order.
 */
export function reconcileCheckoutCart(
  cartItems: readonly CartItem[],
  currentProducts: readonly Product[],
): CheckoutCartReconciliation {
  const currentById = new Map(currentProducts.map((product) => [product.id, product]));
  const result: CheckoutCartReconciliation = {
    items: [],
    hasChanges: false,
    missingProductNames: [],
    unavailableProductNames: [],
    quantityAdjustedProductNames: [],
    priceChangedProductNames: [],
  };

  for (const item of cartItems) {
    const baseCurrent = currentById.get(item.product.id);
    if (!baseCurrent) {
      result.missingProductNames.push(item.product.name);
      result.hasChanges = true;
      continue;
    }

    const variants = baseCurrent.variants ?? [];
    let resolvedVariantId: string | undefined = item.variantId;
    if (item.variantId && variants.length > 0 && !variants.some((v) => v.id === item.variantId)) {
      resolvedVariantId = variants[0]?.id;
    } else if (!item.variantId && variants.length > 0) {
      resolvedVariantId = variants[0]?.id;
    }

    const currentProduct = resolvedVariantId
      ? resolveProductVariant(baseCurrent, resolvedVariantId)
      : baseCurrent;

    if (!isProductOrderable(currentProduct)) {
      result.unavailableProductNames.push(currentProduct.name);
      result.hasChanges = true;
      continue;
    }

    const quantity = Math.min(
      Math.max(1, Math.floor(item.quantity)),
      maxProductQuantity(currentProduct),
    );

    if (quantity !== item.quantity) {
      result.quantityAdjustedProductNames.push(currentProduct.name);
      result.hasChanges = true;
    }

    if (currentProduct.priceIqd !== item.product.priceIqd) {
      result.priceChangedProductNames.push(currentProduct.name);
      result.hasChanges = true;
    }

    result.items.push({
      product: currentProduct,
      quantity,
      ...(resolvedVariantId ? { variantId: resolvedVariantId } : {}),
    });
  }

  return result;
}
