import { z } from "zod";
import { parseProductVariants, type ProductVariant } from "@/data/products";

export const orderStockLineSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  variantId: z.string().trim().min(1).max(60).optional(),
  quantity: z.number().int().min(1).max(99),
});

export const deductOrderStockSchema = z.object({
  orderKey: z
    .string()
    .trim()
    .min(6)
    .max(120)
    .regex(/^[a-zA-Z0-9_-]+$/),
  orderCode: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[a-zA-Z0-9_-]+$/),
  items: z.array(orderStockLineSchema).min(1).max(100),
});

export type OrderStockLine = z.infer<typeof orderStockLineSchema>;
export type DeductOrderStockInput = z.infer<typeof deductOrderStockSchema>;

export interface ProductStockState {
  stockQuantity: number | null;
  variants: ProductVariant[];
}

export interface DeductedProductStockResult extends ProductStockState {
  changed: boolean;
}

export function computeDeductedProductStock(
  current: {
    stockQuantity: number | null;
    variantsJson?: string | null;
    variants?: ProductVariant[];
  },
  orderLines: readonly OrderStockLine[],
): DeductedProductStockResult {
  const initialVariants = current.variants
    ? current.variants.map((variant) => ({ ...variant }))
    : parseProductVariants(current.variantsJson);

  let nextStockQuantity =
    current.stockQuantity === null || current.stockQuantity === undefined
      ? null
      : Math.max(0, Math.floor(current.stockQuantity));
  const nextVariants = initialVariants.map((variant) => ({ ...variant }));
  let changed = false;

  for (const line of orderLines) {
    const qty = Math.max(1, Math.floor(line.quantity));

    if (nextVariants.length > 0) {
      const targetIndex = line.variantId
        ? nextVariants.findIndex((variant) => variant.id === line.variantId)
        : 0;
      const resolvedIndex = targetIndex >= 0 ? targetIndex : 0;
      const targetVariant = nextVariants[resolvedIndex];

      if (targetVariant) {
        if (targetVariant.stockQuantity !== null && targetVariant.stockQuantity !== undefined) {
          const updatedVariantStock = Math.max(0, targetVariant.stockQuantity - qty);
          if (updatedVariantStock !== targetVariant.stockQuantity) {
            nextVariants[resolvedIndex] = {
              ...targetVariant,
              stockQuantity: updatedVariantStock,
            };
            changed = true;
          }
          continue;
        }
      }
    }

    if (nextStockQuantity !== null) {
      const updatedStock = Math.max(0, nextStockQuantity - qty);
      if (updatedStock !== nextStockQuantity) {
        nextStockQuantity = updatedStock;
        changed = true;
      }
    }
  }

  return {
    stockQuantity: nextStockQuantity,
    variants: nextVariants,
    changed,
  };
}
