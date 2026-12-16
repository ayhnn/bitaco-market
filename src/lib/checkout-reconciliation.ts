import { isProductOrderable, maxProductQuantity, type Product } from "@/data/products";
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
    const currentProduct = currentById.get(item.product.id);
    if (!currentProduct) {
      result.missingProductNames.push(item.product.name);
      result.hasChanges = true;
      continue;
    }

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

    result.items.push({ product: currentProduct, quantity });
  }

  return result;
}
