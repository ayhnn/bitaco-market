import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Category, Product, StoreSettings, StorefrontData } from "@/data/products";
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from "@/lib/catalog-seed";
import { getD1 } from "@/lib/cloudflare.server";
import { signImagePaths } from "@/lib/images.server";

interface D1CategoryRow {
  id: string;
  name: string;
  description: string;
  image: string;
  sort_order: number;
  is_active: number;
}

interface D1ProductRow {
  id: string;
  category_id: string;
  name: string;
  unit: string;
  price_iqd: number;
  original_price_iqd: number | null;
  description: string;
  image: string;
  available: number;
  stock_quantity: number | null;
  featured: number;
  sort_order: number;
}

interface D1SettingsRow {
  whatsapp_number: string;
  delivery_fee_iqd: number | null;
  delivery_zones: string;
  minimum_order_iqd: number;
  delivery_window: string;
  store_phone: string;
  store_address: string;
  opening_hours: string;
}

function mapCategory(row: D1CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
  };
}

function mapProduct(row: D1ProductRow, categoryName: string): Product {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    categoryId: row.category_id,
    category: categoryName,
    priceIqd: Number(row.price_iqd),
    originalPriceIqd:
      row.original_price_iqd === null || row.original_price_iqd === undefined
        ? null
        : Number(row.original_price_iqd),
    description: row.description,
    image: row.image,
    available: Boolean(row.available),
    stockQuantity:
      row.stock_quantity === null || row.stock_quantity === undefined
        ? null
        : Number(row.stock_quantity),
    featured: Boolean(row.featured),
    sortOrder: Number(row.sort_order),
  };
}

function mapSettings(row: D1SettingsRow | null): StoreSettings {
  if (!row) return SEED_SETTINGS;
  return {
    whatsappNumber: row.whatsapp_number,
    deliveryFeeIqd:
      row.delivery_fee_iqd === null || row.delivery_fee_iqd === undefined
        ? null
        : Number(row.delivery_fee_iqd),
    deliveryZones: row.delivery_zones,
    minimumOrderIqd: Number(row.minimum_order_iqd),
    deliveryWindow: row.delivery_window,
    storePhone: row.store_phone,
    storeAddress: row.store_address,
    openingHours: row.opening_hours,
  };
}

export const getStorefrontData = createServerFn({ method: "GET" }).handler(
  async (): Promise<StorefrontData> => {
    try {
      const db = await getD1();
      const [categoriesRes, productsRes, settingsRow] = await Promise.all([
        db
          .prepare(
            "SELECT id, name, description, image, sort_order, is_active FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, name ASC LIMIT 100",
          )
          .all<D1CategoryRow>(),
        db
          .prepare(
            "SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order FROM products WHERE category_id IN (SELECT id FROM categories WHERE is_active = 1) ORDER BY sort_order ASC, name ASC LIMIT 500",
          )
          .all<D1ProductRow>(),
        db.prepare("SELECT * FROM store_settings WHERE id = 1").first<D1SettingsRow>(),
      ]);

      const categories = await signImagePaths(categoriesRes.results.map(mapCategory));
      const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
      const products = await signImagePaths(
        productsRes.results.map((row) => mapProduct(row, categoryNames.get(row.category_id) ?? "")),
      );

      return { categories, products, settings: mapSettings(settingsRow) };
    } catch (error) {
      console.warn("[Cloudflare D1] Storefront fetch failed — serving built-in catalog", error);
      return {
        categories: SEED_CATEGORIES,
        products: SEED_PRODUCTS,
        settings: SEED_SETTINGS,
      };
    }
  },
);

export const getCheckoutProducts = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ ids: z.array(z.string().min(1).max(120)).min(1).max(100) }).parse(input),
  )
  .handler(async ({ data }): Promise<Product[]> => {
    try {
      const db = await getD1();
      const placeholders = data.ids.map(() => "?").join(", ");
      const [productsRes, categoriesRes] = await Promise.all([
        db
          .prepare(
            `SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order FROM products WHERE id IN (${placeholders}) LIMIT 100`,
          )
          .bind(...data.ids)
          .all<D1ProductRow>(),
        db
          .prepare("SELECT id, name, is_active FROM categories LIMIT 100")
          .all<{ id: string; name: string; is_active: number }>(),
      ]);

      const categoryMap = new Map(
        categoriesRes.results.map((c) => [c.id, { name: c.name, isActive: Boolean(c.is_active) }]),
      );
      return signImagePaths(
        productsRes.results.map((row) => {
          const cat = categoryMap.get(row.category_id);
          const mapped = mapProduct(row, cat?.name ?? "");
          if (!cat?.isActive) {
            return { ...mapped, available: false };
          }
          return mapped;
        }),
      );
    } catch {
      const requested = new Set(data.ids);
      return SEED_PRODUCTS.filter((product) => requested.has(product.id));
    }
  });
