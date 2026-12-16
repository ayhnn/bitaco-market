import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_STORE_WHATSAPP,
  type Category,
  type Product,
  type StoreSettings,
  type StorefrontData,
} from "@/data/products";

const FALLBACK_CATEGORIES: Category[] = [
  {
    id: "fresh-produce",
    name: "Fresh Produce",
    description: "Daily picked seasonal fruits and vegetables",
    image: "local:prod-pomegranates.jpg",
    sortOrder: 10,
    isActive: true,
  },
  {
    id: "pantry-grains",
    name: "Pantry & Grains",
    description: "Basmati rice, olive oil, and everyday staples",
    image: "local:prod-olive-oil.jpg",
    sortOrder: 20,
    isActive: true,
  },
  {
    id: "dairy-bakery",
    name: "Dairy & Bakery",
    description: "Strained labneh and warm morning samoon",
    image: "local:prod-samoon.jpg",
    sortOrder: 30,
    isActive: true,
  },
  {
    id: "beverages",
    name: "Beverages",
    description: "Ceylon black tea and cardamom-roast coffee",
    image: "local:prod-tea.jpg",
    sortOrder: 40,
    isActive: true,
  },
  {
    id: "household",
    name: "Household",
    description: "Kitchen cleaning and daily home essentials",
    image: "local:prod-paper-towels.jpg",
    sortOrder: 50,
    isActive: true,
  },
];

const FALLBACK_PRODUCTS: Product[] = [
  {
    id: "duhok-mountain-tomatoes",
    categoryId: "fresh-produce",
    category: "Fresh Produce",
    name: "Duhok Mountain Tomatoes",
    unit: "1 kg",
    priceIqd: 1500,
    originalPriceIqd: null,
    description: "Sun-ripened vine tomatoes, firm and sweet for daily salads and stews.",
    image: "local:prod-tomatoes.jpg",
    available: true,
    stockQuantity: null,
    featured: true,
    sortOrder: 10,
  },
  {
    id: "kurdish-pomegranates",
    categoryId: "fresh-produce",
    category: "Fresh Produce",
    name: "Kurdish Pomegranates",
    unit: "1 kg",
    priceIqd: 3500,
    originalPriceIqd: null,
    description: "Ruby-red seasonal pomegranates bursting with crisp, sweet-tart seeds.",
    image: "local:prod-pomegranates.jpg",
    available: true,
    stockQuantity: null,
    featured: true,
    sortOrder: 20,
  },
  {
    id: "crisp-green-cucumbers",
    categoryId: "fresh-produce",
    category: "Fresh Produce",
    name: "Crisp Green Cucumbers",
    unit: "1 kg",
    priceIqd: 1250,
    originalPriceIqd: null,
    description: "Tender, thin-skinned cucumbers ideal for fresh salads and yogurt dips.",
    image: "local:prod-cucumbers.jpg",
    available: true,
    stockQuantity: null,
    featured: false,
    sortOrder: 30,
  },
  {
    id: "long-grain-basmati-rice",
    categoryId: "pantry-grains",
    category: "Pantry & Grains",
    name: "Long-Grain Basmati Rice",
    unit: "5 kg",
    priceIqd: 11500,
    originalPriceIqd: null,
    description: "Aromatic extra-long basmati grains that steam fluffy and separate every time.",
    image: "local:prod-rice.jpg",
    available: true,
    stockQuantity: null,
    featured: true,
    sortOrder: 40,
  },
  {
    id: "cold-pressed-olive-oil",
    categoryId: "pantry-grains",
    category: "Pantry & Grains",
    name: "Cold-Pressed Olive Oil",
    unit: "1 L",
    priceIqd: 14000,
    originalPriceIqd: null,
    description: "Smooth extra-virgin olive oil suited for mezze, salads, and everyday cooking.",
    image: "local:prod-olive-oil.jpg",
    available: true,
    stockQuantity: null,
    featured: true,
    sortOrder: 50,
  },
  {
    id: "red-split-lentils",
    categoryId: "pantry-grains",
    category: "Pantry & Grains",
    name: "Red Split Lentils",
    unit: "1 kg",
    priceIqd: 2750,
    originalPriceIqd: null,
    description: "Cleaned, quick-cooking red lentils for comforting traditional lentil soup.",
    image: "local:prod-lentils.jpg",
    available: true,
    stockQuantity: null,
    featured: false,
    sortOrder: 60,
  },
  {
    id: "thick-natural-labneh",
    categoryId: "dairy-bakery",
    category: "Dairy & Bakery",
    name: "Thick Natural Labneh",
    unit: "500 g",
    priceIqd: 3000,
    originalPriceIqd: null,
    description: "Rich, creamy strained yogurt ready to serve with olive oil and za'atar.",
    image: "local:prod-labneh.jpg",
    available: true,
    stockQuantity: null,
    featured: true,
    sortOrder: 70,
  },
  {
    id: "fresh-samoon-bread",
    categoryId: "dairy-bakery",
    category: "Dairy & Bakery",
    name: "Fresh Samoon Bread",
    unit: "6 pcs",
    priceIqd: 1000,
    originalPriceIqd: null,
    description: "Golden diamond-shaped Iraqi flatbread baked fresh each morning.",
    image: "local:prod-samoon.jpg",
    available: true,
    stockQuantity: null,
    featured: false,
    sortOrder: 80,
  },
  {
    id: "ceylon-black-tea",
    categoryId: "beverages",
    category: "Beverages",
    name: "Ceylon Loose-Leaf Black Tea",
    unit: "500 g",
    priceIqd: 6500,
    originalPriceIqd: null,
    description: "Full-bodied amber black tea leaves crafted for fragrant daily istikan pours.",
    image: "local:prod-tea.jpg",
    available: true,
    stockQuantity: null,
    featured: true,
    sortOrder: 90,
  },
  {
    id: "cardamom-arabic-coffee",
    categoryId: "beverages",
    category: "Beverages",
    name: "Cardamom Arabic Coffee",
    unit: "250 g",
    priceIqd: 5500,
    originalPriceIqd: null,
    description: "Finely ground dark-roast coffee blended with aromatic green cardamom.",
    image: "local:prod-coffee.jpg",
    available: true,
    stockQuantity: null,
    featured: false,
    sortOrder: 100,
  },
  {
    id: "lemon-dishwashing-liquid",
    categoryId: "household",
    category: "Household",
    name: "Lemon Dishwashing Liquid",
    unit: "1 L",
    priceIqd: 2500,
    originalPriceIqd: null,
    description: "Concentrated grease-cutting dish soap with a fresh citrus finish.",
    image: "local:prod-dish-soap.jpg",
    available: true,
    stockQuantity: null,
    featured: false,
    sortOrder: 110,
  },
  {
    id: "kitchen-paper-towels",
    categoryId: "household",
    category: "Household",
    name: "2-Ply Kitchen Paper Towels",
    unit: "6 rolls",
    priceIqd: 4500,
    originalPriceIqd: null,
    description: "Strong, absorbent embossed rolls built for everyday kitchen cleanup.",
    image: "local:prod-paper-towels.jpg",
    available: true,
    stockQuantity: null,
    featured: false,
    sortOrder: 120,
  },
];

const FALLBACK_SETTINGS: StoreSettings = {
  whatsappNumber: DEFAULT_STORE_WHATSAPP,
  deliveryFeeIqd: null,
  deliveryZones: "Duhok city neighborhoods",
  minimumOrderIqd: 0,
  deliveryWindow: "Same-day local delivery",
  storePhone: "+964 750 793 2851",
  storeAddress: "Duhok, Kurdistan Region, Iraq",
  openingHours: "Daily, 8:00 AM – 11:00 PM",
};

function getSupabaseCredentials(): { url: string; key: string } | null {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  return { url, key };
}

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
    const creds = getSupabaseCredentials();
    if (!creds) {
      console.warn("[AI Studio] Supabase not configured — serving fallback storefront catalog");
      return {
        catalogMode: "demo",
        categories: FALLBACK_CATEGORIES,
        products: FALLBACK_PRODUCTS,
        settings: FALLBACK_SETTINGS,
      };
    }

    try {
      const supabase = createPublicClient(creds.url, creds.key);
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
        const details = [
          categoriesResult.error?.message,
          productsResult.error?.message,
          settingsResult.error?.message,
        ]
          .filter(Boolean)
          .join("; ");
        throw new Error(`Live catalog query failed: ${details}`);
      }

      const { signImagePaths } = await import("@/lib/images.server");
      const categories = await signImagePaths(categoriesResult.data.map(mapCategory));
      const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
      const products = await signImagePaths(
        productsResult.data.map((row) => mapProduct(row, categoryNames.get(row.category_id) ?? "")),
      );

      return { catalogMode: "live", categories, products, settings: mapSettings(settingsResult.data) };
    } catch (error) {
      console.warn("Live storefront catalog could not be loaded", error);
      throw new Error(
        error instanceof Error
          ? `Live catalog unavailable: ${error.message}`
          : "Live catalog is unavailable. Please try again later.",
      );
    }
  },
);

export const getCheckoutProducts = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ ids: z.array(z.string().min(1).max(120)).min(1).max(100) }).parse(input),
  )
  .handler(async ({ data }): Promise<Product[]> => {
    const creds = getSupabaseCredentials();
    if (!creds) {
      throw new Error("Supabase is not configured. Checkout is disabled while the sample catalog is displayed.");
    }

    try {
      const supabase = createPublicClient(creds.url, creds.key);
      const [productsResult, categoriesResult] = await Promise.all([
        supabase.from("products").select("*").in("id", data.ids).limit(100),
        supabase.from("categories").select("id, name").limit(100),
      ]);
      if (productsResult.error || categoriesResult.error) {
        throw new Error(
          productsResult.error?.message ??
            categoriesResult.error?.message ??
            "Current product details could not be verified.",
        );
      }
      const categoryNames = new Map(
        categoriesResult.data.map((category) => [category.id, category.name]),
      );
      const { signImagePaths } = await import("@/lib/images.server");
      return signImagePaths(
        productsResult.data.map((row) => mapProduct(row, categoryNames.get(row.category_id) ?? "")),
      );
    } catch (error) {
      console.warn("Checkout catalog verification failed", error);
      throw new Error(
        error instanceof Error
          ? `Could not verify current product details: ${error.message}`
          : "Could not verify current product details. Please try again.",
      );
    }
  });
