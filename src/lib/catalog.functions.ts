import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { Category, Product, StoreSettings, StorefrontData } from "@/data/products";

function createPublicClient(url: string, key: string) {
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function mapSettings(row: Database["public"]["Tables"]["store_settings"]["Row"]): StoreSettings {
  return {
    whatsappNumber: row.whatsapp_number,
    deliveryFeeIqd: row.delivery_fee_iqd,
    deliveryZones: row.delivery_zones,
    minimumOrderIqd: row.minimum_order_iqd,
    deliveryWindow: row.delivery_window,
    storePhone: row.store_phone,
    storeAddress: row.store_address,
    openingHours: row.opening_hours,
  };
}

type CategoryRow = Omit<
  Database["public"]["Tables"]["categories"]["Row"],
  "created_at" | "updated_at"
>;
type ProductRow = Omit<
  Database["public"]["Tables"]["products"]["Row"],
  "created_at" | "updated_at"
>;

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  };
}

function mapProduct(row: ProductRow, categoryName: string): Product {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    categoryId: row.category_id,
    category: categoryName,
    priceIqd: row.price_iqd,
    originalPriceIqd: row.original_price_iqd,
    description: row.description,
    image: row.image,
    available: row.available,
    stockQuantity: row.stock_quantity,
    featured: row.featured,
    sortOrder: row.sort_order,
  };
}

export const getStorefrontData = createServerFn({ method: "GET" }).handler(
  async (): Promise<StorefrontData> => {
    const supabase = createPublicClient(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_PUBLISHABLE_KEY"]!,
    );
    const [categoriesResult, productsResult, settingsResult] = await Promise.all([
      supabase
        .from("categories")
        .select("id, name, description, image, sort_order, is_active")
        .eq("is_active", true)
        .order("sort_order")
        .order("name")
        .limit(100),
      supabase
        .from("products")
        .select(
          "id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order",
        )
        .order("sort_order")
        .order("name")
        .limit(500),
      supabase.from("store_settings").select("*").eq("id", true).single(),
    ]);

    if (categoriesResult.error || productsResult.error || settingsResult.error) {
      console.error("Storefront data error", {
        categories: categoriesResult.error?.message,
        products: productsResult.error?.message,
        settings: settingsResult.error?.message,
      });
      throw new Error("The market catalog could not be loaded. Please try again.");
    }

    const { signImagePaths } = await import("@/lib/images.server");
    const categories = await signImagePaths(categoriesResult.data.map(mapCategory));
    const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
    const products = await signImagePaths(
      productsResult.data.map((row) => mapProduct(row, categoryNames.get(row.category_id) ?? "")),
    );

    return { categories, products, settings: mapSettings(settingsResult.data) };
  },
);

export const getCheckoutProducts = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ ids: z.array(z.string().min(1).max(120)).min(1).max(100) }).parse(input),
  )
  .handler(async ({ data }): Promise<Product[]> => {
    const supabase = createPublicClient(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_PUBLISHABLE_KEY"]!,
    );
    const [productsResult, categoriesResult] = await Promise.all([
      supabase.from("products").select("*").in("id", data.ids).limit(100),
      supabase.from("categories").select("id, name").limit(100),
    ]);
    if (productsResult.error || categoriesResult.error) {
      throw new Error("Current product details could not be checked. Please try again.");
    }
    const categoryNames = new Map(
      categoriesResult.data.map((category) => [category.id, category.name]),
    );
    const { signImagePaths } = await import("@/lib/images.server");
    return signImagePaths(
      productsResult.data.map((row) => mapProduct(row, categoryNames.get(row.category_id) ?? "")),
    );
  });
