import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  Category,
  HeroAccentColor,
  HeroOverlayStrength,
  HeroSlide,
  HeroTextAlign,
  Product,
  PromoAccentColor,
  PromoOffer,
  StoreSettings,
  StorefrontData,
} from "@/data/products";
import {
  SEED_CATEGORIES,
  SEED_HERO_SLIDES,
  SEED_PRODUCTS,
  SEED_PROMO_OFFERS,
  SEED_SETTINGS,
} from "@/lib/catalog-seed";
import { parseProductVariants } from "@/data/products";
import { formatR2PublicUrl, getD1, getRuntimeEnvVar } from "@/lib/cloudflare.server";
import { signImagePaths } from "@/lib/images.server";
import { deductOrderStockSchema } from "@/lib/stock-deduction";
import { deductOrderStockInDb, type DeductOrderStockResult } from "@/lib/stock-deduction.server";
import { recordCustomerOrderSchema } from "@/lib/orders";
import { recordOrderInDb } from "@/lib/orders.server";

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
  variants_json?: string;
  created_at?: string;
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
  delivery_open?: number;
  delivery_closed_note?: string;
  free_delivery_threshold_iqd?: number | null;
}

interface D1HeroSlideRow {
  id: string;
  badge_text: string;
  title_top: string;
  title_accent: string;
  subtitle: string;
  cta_label: string;
  cta_href: string;
  image: string;
  accent_color: string;
  overlay_strength: string;
  text_align: string;
  sort_order: number;
  is_active: number;
  starts_at: string | null;
  ends_at: string | null;
}

interface D1PromoOfferRow {
  id: string;
  eyebrow: string;
  product_id: string;
  custom_title: string;
  cta_label: string;
  accent_color: string;
  sort_order: number;
  is_active: number;
}

function mapCategory(row: D1CategoryRow, productCount?: number, sampleImages?: string[]): Category {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    productCount,
    sampleImages,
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
    variants: parseProductVariants(row.variants_json),
    createdAt: row.created_at ?? undefined,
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
    deliveryOpen: row.delivery_open === undefined ? true : Boolean(row.delivery_open),
    deliveryClosedNote: row.delivery_closed_note ?? "",
    freeDeliveryThresholdIqd:
      row.free_delivery_threshold_iqd === null || row.free_delivery_threshold_iqd === undefined
        ? null
        : Number(row.free_delivery_threshold_iqd),
  };
}

function mapHeroSlide(row: D1HeroSlideRow): HeroSlide {
  const accentColor: HeroAccentColor =
    row.accent_color === "amber" || row.accent_color === "emerald" || row.accent_color === "white"
      ? row.accent_color
      : "lime";
  const overlayStrength: HeroOverlayStrength =
    row.overlay_strength === "light" || row.overlay_strength === "dark"
      ? row.overlay_strength
      : "medium";
  const textAlign: HeroTextAlign = row.text_align === "center" ? "center" : "start";

  return {
    id: row.id,
    badgeText: row.badge_text,
    titleTop: row.title_top,
    titleAccent: row.title_accent,
    subtitle: row.subtitle,
    ctaLabel: row.cta_label,
    ctaHref: row.cta_href,
    image: row.image,
    accentColor,
    overlayStrength,
    textAlign,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    startsAt: row.starts_at ?? null,
    endsAt: row.ends_at ?? null,
  };
}

function mapPromoOffer(row: D1PromoOfferRow): PromoOffer {
  const accentColor: PromoAccentColor =
    row.accent_color === "amber" || row.accent_color === "emerald" ? row.accent_color : "lime";

  return {
    id: row.id,
    eyebrow: row.eyebrow,
    productId: row.product_id,
    customTitle: row.custom_title,
    ctaLabel: row.cta_label,
    accentColor,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
  };
}

function isHeroSlideScheduledNow(slide: HeroSlide, nowMs: number): boolean {
  if (!slide.isActive) return false;
  if (slide.startsAt) {
    const startMs = Date.parse(slide.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (slide.endsAt) {
    const endMs = Date.parse(slide.endsAt);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export const getStorefrontData = createServerFn({ method: "GET" }).handler(
  async (): Promise<StorefrontData> => {
    try {
      const db = await getD1();
      const [
        categoriesRes,
        categoryCountsRes,
        categorySamplesRes,
        productsRes,
        settingsRow,
        heroRes,
        promoRes,
      ] = await Promise.all([
        db
          .prepare(
            "SELECT id, name, description, image, sort_order, is_active FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, name ASC LIMIT 500",
          )
          .all<D1CategoryRow>(),
        db
          .prepare(
            "SELECT category_id, COUNT(*) AS total FROM products WHERE available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) GROUP BY category_id",
          )
          .all<{ category_id: string; total: number }>(),
        db
          .prepare(
            `SELECT category_id, image FROM (
              SELECT category_id, image,
                ROW_NUMBER() OVER (
                  PARTITION BY category_id
                  ORDER BY featured DESC, sort_order ASC, name ASC
                ) AS rn
              FROM products
              WHERE available = 1 AND image != ''
                AND category_id IN (SELECT id FROM categories WHERE is_active = 1)
            ) WHERE rn <= 8`,
          )
          .all<{ category_id: string; image: string }>(),
        db
          .prepare(
            `WITH selected_ids AS (
              SELECT id FROM (
                SELECT id FROM products
                WHERE category_id IN (SELECT id FROM categories WHERE is_active = 1) AND featured = 1
                ORDER BY sort_order ASC, name ASC LIMIT 24
              )
              UNION
              SELECT id FROM (
                SELECT id FROM products
                WHERE category_id IN (SELECT id FROM categories WHERE is_active = 1)
                ORDER BY created_at DESC, sort_order ASC LIMIT 12
              )
              UNION
              SELECT product_id AS id FROM promo_offers WHERE is_active = 1
            )
            SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image,
              available, stock_quantity, featured, sort_order, variants_json, created_at
            FROM products
            WHERE id IN (SELECT id FROM selected_ids)
              AND category_id IN (SELECT id FROM categories WHERE is_active = 1)
            ORDER BY featured DESC, sort_order ASC, name ASC LIMIT 60`,
          )
          .all<D1ProductRow>(),
        db.prepare("SELECT * FROM store_settings WHERE id = 1").first<D1SettingsRow>(),
        db
          .prepare(
            "SELECT id, badge_text, title_top, title_accent, subtitle, cta_label, cta_href, image, accent_color, overlay_strength, text_align, sort_order, is_active, starts_at, ends_at FROM hero_slides WHERE is_active = 1 ORDER BY sort_order ASC, id ASC LIMIT 20",
          )
          .all<D1HeroSlideRow>(),
        db
          .prepare(
            "SELECT id, eyebrow, product_id, custom_title, cta_label, accent_color, sort_order, is_active FROM promo_offers WHERE is_active = 1 ORDER BY sort_order ASC, id ASC LIMIT 12",
          )
          .all<D1PromoOfferRow>(),
      ]);

      const countByCategoryId = new Map(
        categoryCountsRes.results.map((row) => [row.category_id, Number(row.total)]),
      );
      const samplesByCategoryId = new Map<string, string[]>();
      for (const row of categorySamplesRes.results) {
        const formatted = formatR2PublicUrl(row.image);
        if (!formatted) continue;
        const list = samplesByCategoryId.get(row.category_id) ?? [];
        if (list.length < 4 && !list.includes(formatted)) {
          list.push(formatted);
          samplesByCategoryId.set(row.category_id, list);
        }
      }
      const categories = await signImagePaths(
        categoriesRes.results.map((row) =>
          mapCategory(row, countByCategoryId.get(row.id) ?? 0, samplesByCategoryId.get(row.id)),
        ),
      );
      const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
      const products = await signImagePaths(
        productsRes.results.map((row) => mapProduct(row, categoryNames.get(row.category_id) ?? "")),
      );
      const nowMs = Date.now();
      const heroSlides = await signImagePaths(
        heroRes.results.map(mapHeroSlide).filter((slide) => isHeroSlideScheduledNow(slide, nowMs)),
      );
      const promoOffers = promoRes.results.map(mapPromoOffer);

      return { categories, products, settings: mapSettings(settingsRow), heroSlides, promoOffers };
    } catch (error) {
      console.warn("[Cloudflare D1] Storefront fetch failed — serving built-in catalog", error);
      const fallbackCounts = new Map<string, number>();
      const fallbackSamples = new Map<string, string[]>();
      for (const product of SEED_PRODUCTS) {
        if (product.available && (product.stockQuantity === null || product.stockQuantity > 0)) {
          fallbackCounts.set(product.categoryId, (fallbackCounts.get(product.categoryId) ?? 0) + 1);
          if (product.image) {
            const list = fallbackSamples.get(product.categoryId) ?? [];
            if (list.length < 4 && !list.includes(product.image)) {
              list.push(product.image);
              fallbackSamples.set(product.categoryId, list);
            }
          }
        }
      }
      return {
        categories: SEED_CATEGORIES.map((category) => ({
          ...category,
          productCount: fallbackCounts.get(category.id) ?? 0,
          sampleImages: fallbackSamples.get(category.id),
        })),
        products: SEED_PRODUCTS,
        settings: SEED_SETTINGS,
        heroSlides: SEED_HERO_SLIDES,
        promoOffers: SEED_PROMO_OFFERS,
      };
    }
  },
);

const shopProductsInputSchema = z.object({
  categoryId: z.string().trim().max(120).optional(),
  query: z.string().trim().max(120).default(""),
  sortBy: z.enum(["featured", "price-asc", "price-desc"]).default("featured"),
  limit: z.number().int().min(1).max(48).default(48),
  offset: z.number().int().min(0).max(100_000).default(0),
});

export const getShopProducts = createServerFn({ method: "POST" })
  .inputValidator((input) => shopProductsInputSchema.parse(input))
  .handler(async ({ data }) => {
    try {
      const db = await getD1();
      const where: string[] = ["c.is_active = 1"];
      const values: Array<string | number> = [];

      if (data.categoryId) {
        where.push("p.category_id = ?");
        values.push(data.categoryId);
      }

      const terms = data.query
        .normalize("NFKC")
        .toLocaleLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 5);

      for (const term of terms) {
        const safeTerm = term.replace(/[%_]/g, "");
        if (!safeTerm) continue;
        const pattern = `%${safeTerm}%`;
        where.push(
          "(lower(p.name) LIKE ? OR lower(p.id) LIKE ? OR lower(p.description) LIKE ? OR lower(c.name) LIKE ? OR lower(p.unit) LIKE ?)",
        );
        values.push(pattern, pattern, pattern, pattern, pattern);
      }

      const whereSql = where.join(" AND ");
      const orderBy =
        data.sortBy === "price-asc"
          ? "CASE WHEN p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0) THEN 0 ELSE 1 END ASC, p.price_iqd ASC, p.sort_order ASC, p.name ASC"
          : data.sortBy === "price-desc"
            ? "CASE WHEN p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0) THEN 0 ELSE 1 END ASC, p.price_iqd DESC, p.sort_order ASC, p.name ASC"
            : "CASE WHEN p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0) THEN 0 ELSE 1 END ASC, p.featured DESC, p.sort_order ASC, p.name ASC";

      const [countRow, productsRes, categoriesRes] = await Promise.all([
        db
          .prepare(
            `SELECT COUNT(*) AS total FROM products p
             INNER JOIN categories c ON c.id = p.category_id
             WHERE ${whereSql}`,
          )
          .bind(...values)
          .first<{ total: number }>(),
        db
          .prepare(
            `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd,
              p.description, p.image, p.available, p.stock_quantity, p.featured, p.sort_order,
              p.variants_json, p.created_at
             FROM products p
             INNER JOIN categories c ON c.id = p.category_id
             WHERE ${whereSql}
             ORDER BY ${orderBy}
             LIMIT ? OFFSET ?`,
          )
          .bind(...values, data.limit, data.offset)
          .all<D1ProductRow>(),
        db
          .prepare("SELECT id, name FROM categories WHERE is_active = 1 LIMIT 100")
          .all<{ id: string; name: string }>(),
      ]);

      const categoryNames = new Map(categoriesRes.results.map((row) => [row.id, row.name]));
      const products = await signImagePaths(
        productsRes.results.map((row) => mapProduct(row, categoryNames.get(row.category_id) ?? "")),
      );
      const total = Number(countRow?.total ?? 0);
      const nextOffset =
        data.offset + products.length < total ? data.offset + products.length : null;
      return { products, total, nextOffset };
    } catch (error) {
      console.error("[Cloudflare D1] Shop product page failed", error);
      const filtered = SEED_PRODUCTS.filter((product) => {
        if (data.categoryId && product.categoryId !== data.categoryId) return false;
        const query = data.query.toLocaleLowerCase();
        return (
          !query || product.name.toLocaleLowerCase().includes(query) || product.id.includes(query)
        );
      });
      const sorted = [...filtered].sort((a, b) =>
        data.sortBy === "price-asc"
          ? a.priceIqd - b.priceIqd
          : data.sortBy === "price-desc"
            ? b.priceIqd - a.priceIqd
            : Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder,
      );
      const products = sorted.slice(data.offset, data.offset + data.limit);
      return {
        products,
        total: sorted.length,
        nextOffset:
          data.offset + products.length < sorted.length ? data.offset + products.length : null,
      };
    }
  });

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
            `SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order, variants_json, created_at FROM products WHERE id IN (${placeholders}) LIMIT 100`,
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

export const deductOrderStock = createServerFn({ method: "POST" })
  .inputValidator((input) => deductOrderStockSchema.parse(input))
  .handler(async ({ data }): Promise<DeductOrderStockResult> => {
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      return {
        ok: true,
        deducted: false,
        alreadyProcessed: false,
        updatedCount: 0,
      };
    }

    const db = await getD1();
    return deductOrderStockInDb(db, data);
  });

export const recordCustomerOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => recordCustomerOrderSchema.parse(input))
  .handler(async ({ data }) => {
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      return { ok: true, orderId: data.id, totalIqd: 0 };
    }
    const db = await getD1();
    return recordOrderInDb(db, {
      id: data.id,
      orderCode: data.orderCode,
      customerName: data.customerName,
      phoneNumber: data.phoneNumber,
      deliveryAddress: data.deliveryAddress,
      items: data.items,
      source: "whatsapp",
      status: "pending",
    });
  });
