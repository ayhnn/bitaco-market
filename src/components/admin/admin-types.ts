import type { Product, ProductVariant } from "@/data/products";
import type { getAdminData } from "@/lib/admin.functions";

export type AdminSection =
  | "products"
  | "popular"
  | "alerts"
  | "orders"
  | "discounts"
  | "categories"
  | "banners"
  | "settings";

export type ProductStatusFilter = "all" | "discounted" | "featured" | "low-stock" | "unavailable";

export type AdminData = Awaited<ReturnType<typeof getAdminData>>;

export type ProductDraft = Pick<
  Product,
  | "id"
  | "categoryId"
  | "name"
  | "unit"
  | "priceIqd"
  | "originalPriceIqd"
  | "description"
  | "image"
  | "available"
  | "stockQuantity"
  | "featured"
  | "sortOrder"
> & {
  variants: ProductVariant[];
};

export interface PendingDelete {
  type: "product" | "category";
  id: string;
  name: string;
}

export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}
