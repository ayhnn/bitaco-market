import type { Product } from "@/data/products";

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;
export const LOW_STOCK_THRESHOLD_OPTIONS = [3, 5, 10, 15] as const;
export const LOW_STOCK_THRESHOLD_STORAGE_KEY = "bitaco-admin-low-stock-threshold";

export function readLowStockThreshold(): number {
  if (typeof window === "undefined") return DEFAULT_LOW_STOCK_THRESHOLD;
  try {
    const raw = window.localStorage.getItem(LOW_STOCK_THRESHOLD_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
      return parsed;
    }
  } catch {
    // Ignore storage read failures in restricted environments.
  }
  return DEFAULT_LOW_STOCK_THRESHOLD;
}

export function saveLowStockThreshold(threshold: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOW_STOCK_THRESHOLD_STORAGE_KEY, String(threshold));
  } catch {
    // Ignore storage write failures.
  }
}

export function getLowStockProducts(
  products: readonly Product[],
  threshold: number = DEFAULT_LOW_STOCK_THRESHOLD,
): Product[] {
  const safeThreshold = Math.max(0, Math.floor(threshold));
  return products
    .filter((product) => product.stockQuantity !== null && product.stockQuantity <= safeThreshold)
    .sort((a, b) => {
      const stockDiff = (a.stockQuantity ?? 0) - (b.stockQuantity ?? 0);
      if (stockDiff !== 0) return stockDiff;
      const availableDiff = Number(b.available) - Number(a.available);
      if (availableDiff !== 0) return availableDiff;
      return a.name.localeCompare(b.name);
    });
}
