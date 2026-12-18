import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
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
} from "@/data/products";
import { getLezzooSourceUrlByR2Key } from "@/data/lezzoo-products";
import { parseProductVariants } from "@/data/products";
import { SEED_SETTINGS } from "@/lib/catalog-seed";
import {
  claimInitialAdminCredentials,
  extractBearerToken,
  getAdminSetupStatus,
  updateClaimedAdminPassword,
  verifyAdminLogin,
  verifyAdminToken,
  type AdminSessionPayload,
} from "@/lib/admin-auth.server";
import {
  formatR2PublicUrl,
  getD1,
  getR2,
  getRuntimeEnvVar,
  sanitizeImageObjectKey,
} from "@/lib/cloudflare.server";
import { ALLOWED_IMAGE_MIME_TYPES, detectImageMimeType } from "@/lib/image-validation";
import { invalidateCatalogCache } from "@/lib/catalog-cache.server";
import { createManualOrderSchema, updateOrderStatusSchema, type StoreOrder } from "@/lib/orders";
import { listOrdersFromDb, recordOrderInDb } from "@/lib/orders.server";
import { isValidWhatsappNumber, normalizeWhatsappNumber } from "@/lib/whatsapp";

const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens only.");

const imageSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) =>
      value === "" ||
      value.startsWith("local:") ||
      value.startsWith("https://") ||
      value.startsWith("/api/images/") ||
      (!value.startsWith("/") && !value.includes("..")),
    "Choose an uploaded image or a valid image URL.",
  );

export const productVariantSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    unit: z.string().trim().min(1).max(40),
    priceIqd: z.number().int().min(0).max(100_000_000),
    originalPriceIqd: z.number().int().min(0).max(100_000_000).nullable().default(null),
    stockQuantity: z.number().int().min(0).max(1_000_000).nullable().default(null),
  })
  .refine(
    (variant) => variant.originalPriceIqd === null || variant.originalPriceIqd >= variant.priceIqd,
    {
      message: "Variant original price must be at least its current price.",
      path: ["originalPriceIqd"],
    },
  );

export const productInputSchema = z
  .object({
    id: slugSchema,
    categoryId: slugSchema,
    name: z.string().trim().min(2).max(120),
    unit: z.string().trim().min(1).max(40),
    priceIqd: z.number().int().min(0).max(100_000_000),
    originalPriceIqd: z.number().int().min(0).max(100_000_000).nullable().default(null),
    description: z.string().trim().max(500),
    image: imageSchema,
    available: z.boolean(),
    stockQuantity: z.number().int().min(0).max(1_000_000).nullable(),
    featured: z.boolean(),
    sortOrder: z.number().int().min(0).max(1_000_000),
    variants: z.array(productVariantSchema).max(12).default([]),
  })
  .refine(
    (product) => product.originalPriceIqd === null || product.originalPriceIqd >= product.priceIqd,
    {
      message: "Original price must be at least the current price.",
      path: ["originalPriceIqd"],
    },
  );

export const bulkQuickUpdateProductRowSchema = z
  .object({
    id: slugSchema,
    categoryId: slugSchema.optional(),
    priceIqd: z.number().int().min(0).max(100_000_000),
    originalPriceIqd: z.number().int().min(0).max(100_000_000).nullable(),
    stockQuantity: z.number().int().min(0).max(1_000_000).nullable(),
    sortOrder: z.number().int().min(0).max(1_000_000),
    available: z.boolean(),
    featured: z.boolean(),
  })
  .refine((item) => item.originalPriceIqd === null || item.originalPriceIqd >= item.priceIqd, {
    message: "Original price must be at least the current price.",
    path: ["originalPriceIqd"],
  });

export const bulkQuickUpdateProductsSchema = z.object({
  items: z.array(bulkQuickUpdateProductRowSchema).min(1).max(200),
});

export const bulkManageProductsSchema = z.object({
  ids: z.array(slugSchema).min(1).max(200),
  action: z.enum(["set-category", "set-available", "set-hidden", "set-featured", "clear-featured"]),
  categoryId: slugSchema.optional(),
});

export const productDiscountInputSchema = z
  .object({
    id: slugSchema,
    priceIqd: z.number().int().min(0).max(100_000_000),
    originalPriceIqd: z.number().int().min(0).max(100_000_000).nullable(),
  })
  .refine((item) => item.originalPriceIqd === null || item.originalPriceIqd >= item.priceIqd, {
    message: "Original price must be at least the sale price.",
    path: ["originalPriceIqd"],
  });

export const bulkDiscountInputSchema = z.object({
  scope: z.enum(["all", "category", "non-discounted"]),
  categoryId: slugSchema.optional(),
  discountPercent: z.number().int().min(1).max(90),
  roundStepIqd: z.enum(["1", "50", "250"]).default("250"),
});

export const clearBulkDiscountsInputSchema = z.object({
  scope: z.enum(["all", "category"]),
  categoryId: slugSchema.optional(),
  restoreOriginalPrice: z.boolean().default(true),
});

export const quickUpdateProductFlagsSchema = z.object({
  id: slugSchema,
  available: z.boolean().optional(),
  featured: z.boolean().optional(),
});

export const categoryInputSchema = z.object({
  id: slugSchema,
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300),
  image: imageSchema,
  sortOrder: z.number().int().min(0).max(100_000),
  isActive: z.boolean(),
});

export const settingsInputSchema = z.object({
  whatsappNumber: z
    .string()
    .trim()
    .max(30)
    .refine((value) => value === "" || isValidWhatsappNumber(value), {
      message: "Use an Iraqi WhatsApp number with country code, such as +964 750 123 4567.",
    }),
  deliveryFeeIqd: z.number().int().min(0).max(10_000_000).nullable(),
  deliveryZones: z.string().trim().max(1000),
  minimumOrderIqd: z.number().int().min(0).max(100_000_000),
  deliveryWindow: z.string().trim().max(300),
  storePhone: z.string().trim().max(40),
  storeAddress: z.string().trim().max(300),
  openingHours: z.string().trim().max(300),
  deliveryOpen: z.boolean().default(true),
  deliveryClosedNote: z.string().trim().max(300).default(""),
  freeDeliveryThresholdIqd: z.number().int().min(0).max(100_000_000).nullable().default(null),
});

const ctaHrefSchema = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .refine(
    (value) => value.startsWith("/") || value.startsWith("https://") || value.startsWith("http://"),
    "Use an internal path starting with / or an https:// URL.",
  );

const optionalIsoTimestampSchema = z
  .string()
  .trim()
  .max(40)
  .nullable()
  .refine((value) => value === null || value === "" || Number.isFinite(Date.parse(value)), {
    message: "Enter a valid date and time.",
  })
  .transform((value) => (value === "" ? null : value));

export const heroSlideInputSchema = z.object({
  id: slugSchema,
  badgeText: z.string().trim().max(60),
  titleTop: z.string().trim().min(2).max(80),
  titleAccent: z.string().trim().max(80),
  subtitle: z.string().trim().max(180),
  ctaLabel: z.string().trim().min(1).max(40),
  ctaHref: ctaHrefSchema,
  image: imageSchema,
  accentColor: z.enum(["lime", "amber", "emerald", "white"]),
  overlayStrength: z.enum(["light", "medium", "dark"]),
  textAlign: z.enum(["start", "center"]),
  sortOrder: z.number().int().min(0).max(100_000),
  isActive: z.boolean(),
  startsAt: optionalIsoTimestampSchema,
  endsAt: optionalIsoTimestampSchema,
});

export const promoOfferInputSchema = z.object({
  id: slugSchema,
  eyebrow: z.string().trim().max(60),
  productId: slugSchema,
  customTitle: z.string().trim().max(80),
  ctaLabel: z.string().trim().max(40),
  accentColor: z.enum(["lime", "amber", "emerald"]),
  sortOrder: z.number().int().min(0).max(100_000),
  isActive: z.boolean(),
});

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
  variants_json?: string | null;
  created_at?: string | null;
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
  delivery_open?: number | null;
  delivery_closed_note?: string | null;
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

async function getSessionFromRequest(): Promise<AdminSessionPayload | null> {
  const header = getRequestHeader("authorization");
  const token = extractBearerToken(header);
  return verifyAdminToken(token);
}

async function requireAdminSession(): Promise<AdminSessionPayload> {
  if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
    throw new Error("This preview is read-only. Changes are not saved to the live market.");
  }
  const session = await getSessionFromRequest();
  if (!session) {
    throw new Error("You are not authorized to manage the market. Please sign in.");
  }
  return session;
}

function mapProduct(row: D1ProductRow, categoryName: string): Product {
  const variants = parseProductVariants(row.variants_json);
  return {
    id: row.id,
    categoryId: row.category_id,
    category: categoryName,
    name: row.name,
    unit: row.unit,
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
    variants: variants.length > 0 ? variants : undefined,
    createdAt: row.created_at ?? undefined,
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

export const getAdminSetup = createServerFn({ method: "GET" }).handler(async () => {
  return getAdminSetupStatus();
});

export const setupAdminCredentials = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        email: z.string().trim().email(),
        password: z.string().min(8).max(200),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const token = await claimInitialAdminCredentials(data.email, data.password);
    return { token, email: data.email.trim().toLowerCase() };
  });

export const signInAdmin = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        email: z.string().trim().email(),
        password: z.string().min(1).max(200),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const token = await verifyAdminLogin(data.email, data.password);
    return { token, email: data.email.trim().toLowerCase() };
  });

export const getAdminData = createServerFn({ method: "GET" }).handler(async () => {
  const session = await getSessionFromRequest();
  if (!session) {
    return {
      isAdmin: false,
      email: "",
      categories: [] as Category[],
      products: [] as Product[],
      heroSlides: [] as HeroSlide[],
      promoOffers: [] as PromoOffer[],
      settings: null as StoreSettings | null,
    };
  }

  const db = await getD1();
  const [categoriesRes, productsRes, settingsRow, heroRes, promoRes] = await Promise.all([
    db
      .prepare(
        "SELECT id, name, description, image, sort_order, is_active FROM categories ORDER BY sort_order ASC, name ASC LIMIT 500",
      )
      .all<D1CategoryRow>(),
    db
      .prepare(
        "SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order, variants_json, created_at FROM products ORDER BY sort_order ASC, name ASC",
      )
      .all<D1ProductRow>(),
    db.prepare("SELECT * FROM store_settings WHERE id = 1").first<D1SettingsRow>(),
    db
      .prepare(
        "SELECT id, badge_text, title_top, title_accent, subtitle, cta_label, cta_href, image, accent_color, overlay_strength, text_align, sort_order, is_active, starts_at, ends_at FROM hero_slides ORDER BY sort_order ASC, id ASC LIMIT 20",
      )
      .all<D1HeroSlideRow>(),
    db
      .prepare(
        "SELECT id, eyebrow, product_id, custom_title, cta_label, accent_color, sort_order, is_active FROM promo_offers ORDER BY sort_order ASC, id ASC LIMIT 20",
      )
      .all<D1PromoOfferRow>(),
  ]);

  const categories: Category[] = categoriesRes.results.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
  }));
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const products = productsRes.results.map((row) =>
    mapProduct(row, categoryNames.get(row.category_id) ?? ""),
  );
  const heroSlides = heroRes.results.map(mapHeroSlide);
  const promoOffers = promoRes.results.map(mapPromoOffer);

  const settings: StoreSettings = settingsRow
    ? {
        whatsappNumber: settingsRow.whatsapp_number,
        deliveryFeeIqd:
          settingsRow.delivery_fee_iqd === null || settingsRow.delivery_fee_iqd === undefined
            ? null
            : Number(settingsRow.delivery_fee_iqd),
        deliveryZones: settingsRow.delivery_zones,
        minimumOrderIqd: Number(settingsRow.minimum_order_iqd),
        deliveryWindow: settingsRow.delivery_window,
        storePhone: settingsRow.store_phone,
        storeAddress: settingsRow.store_address,
        openingHours: settingsRow.opening_hours,
        deliveryOpen:
          settingsRow.delivery_open === null || settingsRow.delivery_open === undefined
            ? true
            : Boolean(settingsRow.delivery_open),
        deliveryClosedNote: settingsRow.delivery_closed_note ?? "",
        freeDeliveryThresholdIqd:
          settingsRow.free_delivery_threshold_iqd === null ||
          settingsRow.free_delivery_threshold_iqd === undefined
            ? null
            : Number(settingsRow.free_delivery_threshold_iqd),
      }
    : SEED_SETTINGS;

  return {
    isAdmin: true,
    email: session.email,
    categories,
    products,
    heroSlides,
    promoOffers,
    settings,
  };
});

export const saveProduct = createServerFn({ method: "POST" })
  .inputValidator((input) => productInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const variantsJson = JSON.stringify(data.variants ?? []);
    try {
      await db
        .prepare(
          `INSERT INTO products (
            id, category_id, name, unit, price_iqd, original_price_iqd,
            description, image, available, stock_quantity, featured, sort_order, variants_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            category_id = excluded.category_id,
            name = excluded.name,
            unit = excluded.unit,
            price_iqd = excluded.price_iqd,
            original_price_iqd = excluded.original_price_iqd,
            description = excluded.description,
            image = excluded.image,
            available = excluded.available,
            stock_quantity = excluded.stock_quantity,
            featured = excluded.featured,
            sort_order = excluded.sort_order,
            variants_json = excluded.variants_json,
            updated_at = datetime('now')`,
        )
        .bind(
          data.id,
          data.categoryId,
          data.name,
          data.unit,
          data.priceIqd,
          data.originalPriceIqd,
          data.description,
          data.image,
          data.available ? 1 : 0,
          data.stockQuantity,
          data.featured ? 1 : 0,
          data.sortOrder,
          variantsJson,
        )
        .run();
    } catch (error) {
      console.error("Product save failed", error);
      throw new Error("The product could not be saved. Check its category and unique ID.");
    }
    await invalidateCatalogCache();
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: slugSchema }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    await db.prepare("DELETE FROM products WHERE id = ?").bind(data.id).run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const saveCategory = createServerFn({ method: "POST" })
  .inputValidator((input) => categoryInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    try {
      await db
        .prepare(
          `INSERT INTO categories (id, name, description, image, sort_order, is_active, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             description = excluded.description,
             image = excluded.image,
             sort_order = excluded.sort_order,
             is_active = excluded.is_active,
             updated_at = datetime('now')`,
        )
        .bind(
          data.id,
          data.name,
          data.description,
          data.image,
          data.sortOrder,
          data.isActive ? 1 : 0,
        )
        .run();
    } catch {
      throw new Error("The category could not be saved. Use a unique name and ID.");
    }
    await invalidateCatalogCache();
    return { ok: true };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: slugSchema }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    try {
      await db.prepare("DELETE FROM categories WHERE id = ?").bind(data.id).run();
    } catch {
      throw new Error("Move or delete this category's products before deleting the category.");
    }
    await invalidateCatalogCache();
    return { ok: true };
  });

export const saveSettings = createServerFn({ method: "POST" })
  .inputValidator((input) => settingsInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    await db
      .prepare(
        `UPDATE store_settings SET
          whatsapp_number = ?,
          delivery_fee_iqd = ?,
          delivery_zones = ?,
          minimum_order_iqd = ?,
          delivery_window = ?,
          store_phone = ?,
          store_address = ?,
          opening_hours = ?,
          delivery_open = ?,
          delivery_closed_note = ?,
          free_delivery_threshold_iqd = ?,
          updated_at = datetime('now')
         WHERE id = 1`,
      )
      .bind(
        data.whatsappNumber ? normalizeWhatsappNumber(data.whatsappNumber) : "",
        data.deliveryFeeIqd,
        data.deliveryZones,
        data.minimumOrderIqd,
        data.deliveryWindow,
        data.storePhone,
        data.storeAddress,
        data.openingHours,
        data.deliveryOpen ? 1 : 0,
        data.deliveryClosedNote,
        data.freeDeliveryThresholdIqd,
      )
      .run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const updateProductImagePath = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: slugSchema, image: imageSchema }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    await db
      .prepare("UPDATE products SET image = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(data.image, data.id)
      .run();
    await invalidateCatalogCache();
    return { ok: true };
  });

async function runBatchInChunks(db: D1Database, statements: D1PreparedStatement[], chunkSize = 50) {
  for (let i = 0; i < statements.length; i += chunkSize) {
    const chunk = statements.slice(i, i + chunkSize);
    if (chunk.length > 0) {
      await db.batch(chunk);
    }
  }
}

export const bulkImportCatalog = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        categories: z.array(categoryInputSchema).min(1).max(100),
        products: z.array(productInputSchema).min(1).max(500),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const statements = [
      ...data.categories.map((cat) =>
        db
          .prepare(
            `INSERT INTO categories (id, name, description, image, sort_order, is_active, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               description = excluded.description,
               image = excluded.image,
               sort_order = excluded.sort_order,
               is_active = excluded.is_active,
               updated_at = datetime('now')`,
          )
          .bind(cat.id, cat.name, cat.description, cat.image, cat.sortOrder, cat.isActive ? 1 : 0),
      ),
      ...data.products.map((prod) =>
        db
          .prepare(
            `INSERT INTO products (
              id, category_id, name, unit, price_iqd, original_price_iqd,
              description, image, available, stock_quantity, featured, sort_order, variants_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
              category_id = excluded.category_id,
              name = excluded.name,
              unit = excluded.unit,
              price_iqd = excluded.price_iqd,
              original_price_iqd = excluded.original_price_iqd,
              description = excluded.description,
              image = excluded.image,
              available = excluded.available,
              stock_quantity = excluded.stock_quantity,
              featured = excluded.featured,
              sort_order = excluded.sort_order,
              variants_json = excluded.variants_json,
              updated_at = datetime('now')`,
          )
          .bind(
            prod.id,
            prod.categoryId,
            prod.name,
            prod.unit,
            prod.priceIqd,
            prod.originalPriceIqd,
            prod.description,
            prod.image,
            prod.available ? 1 : 0,
            prod.stockQuantity,
            prod.featured ? 1 : 0,
            prod.sortOrder,
            JSON.stringify(prod.variants ?? []),
          ),
      ),
    ];
    try {
      await runBatchInChunks(db, statements, 50);
    } catch (error) {
      console.error("Bulk catalog import failed", error);
      throw new Error(
        "The catalog import could not be saved. Verify category IDs and unique names.",
      );
    }
    await invalidateCatalogCache();
    return { ok: true };
  });

export const bulkQuickUpdateProducts = createServerFn({ method: "POST" })
  .inputValidator((input) => bulkQuickUpdateProductsSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const statements = data.items.map((item) => {
      const normalizedOriginal =
        item.originalPriceIqd !== null && item.originalPriceIqd > item.priceIqd
          ? item.originalPriceIqd
          : null;
      if (item.categoryId) {
        return db
          .prepare(
            `UPDATE products SET
              category_id = ?,
              price_iqd = ?,
              original_price_iqd = ?,
              stock_quantity = ?,
              sort_order = ?,
              available = ?,
              featured = ?,
              updated_at = datetime('now')
             WHERE id = ?`,
          )
          .bind(
            item.categoryId,
            item.priceIqd,
            normalizedOriginal,
            item.stockQuantity,
            item.sortOrder,
            item.available ? 1 : 0,
            item.featured ? 1 : 0,
            item.id,
          );
      }
      return db
        .prepare(
          `UPDATE products SET
            price_iqd = ?,
            original_price_iqd = ?,
            stock_quantity = ?,
            sort_order = ?,
            available = ?,
            featured = ?,
            updated_at = datetime('now')
           WHERE id = ?`,
        )
        .bind(
          item.priceIqd,
          normalizedOriginal,
          item.stockQuantity,
          item.sortOrder,
          item.available ? 1 : 0,
          item.featured ? 1 : 0,
          item.id,
        );
    });

    await runBatchInChunks(db, statements, 50);
    await invalidateCatalogCache();
    return { updatedCount: statements.length };
  });

export const bulkManageProducts = createServerFn({ method: "POST" })
  .inputValidator((input) => bulkManageProductsSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const uniqueIds = [...new Set(data.ids)];

    if (data.action === "set-category") {
      if (!data.categoryId) {
        throw new Error("Choose a category to move the selected products into.");
      }
      const catExists = await db
        .prepare("SELECT id FROM categories WHERE id = ?")
        .bind(data.categoryId)
        .first<{ id: string }>();
      if (!catExists) {
        throw new Error("Selected category does not exist.");
      }
    }

    const statements: D1PreparedStatement[] = [];
    for (let i = 0; i < uniqueIds.length; i += 25) {
      const slice = uniqueIds.slice(i, i + 25);
      const placeholders = slice.map(() => "?").join(", ");
      switch (data.action) {
        case "set-category":
          statements.push(
            db
              .prepare(
                `UPDATE products SET category_id = ?, updated_at = datetime('now') WHERE id IN (${placeholders})`,
              )
              .bind(data.categoryId!, ...slice),
          );
          break;
        case "set-available":
          statements.push(
            db
              .prepare(
                `UPDATE products SET available = 1, updated_at = datetime('now') WHERE id IN (${placeholders})`,
              )
              .bind(...slice),
          );
          break;
        case "set-hidden":
          statements.push(
            db
              .prepare(
                `UPDATE products SET available = 0, updated_at = datetime('now') WHERE id IN (${placeholders})`,
              )
              .bind(...slice),
          );
          break;
        case "set-featured":
          statements.push(
            db
              .prepare(
                `UPDATE products SET featured = 1, updated_at = datetime('now') WHERE id IN (${placeholders})`,
              )
              .bind(...slice),
          );
          break;
        case "clear-featured":
          statements.push(
            db
              .prepare(
                `UPDATE products SET featured = 0, updated_at = datetime('now') WHERE id IN (${placeholders})`,
              )
              .bind(...slice),
          );
          break;
      }
    }

    await runBatchInChunks(db, statements, 50);
    await invalidateCatalogCache();
    return { updatedCount: uniqueIds.length };
  });

function extractR2KeyFromImageRef(image: string): string | null {
  const trimmed = image.trim();
  if (
    !trimmed ||
    trimmed.startsWith("local:") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return null;
  }

  try {
    if (trimmed.startsWith("/api/images/")) {
      const rawPath = trimmed.slice("/api/images/".length);
      const decoded = rawPath
        .split("/")
        .map((segment) => decodeURIComponent(segment))
        .join("/");
      return sanitizeImageObjectKey(decoded);
    }
    return sanitizeImageObjectKey(trimmed);
  } catch {
    return null;
  }
}

export const scanOrphanR2Images = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdminSession();
  const [db, bucket] = await Promise.all([getD1(), getR2()]);
  const [productImgs, categoryImgs, heroImgs] = await Promise.all([
    db.prepare("SELECT image FROM products WHERE image != ''").all<{ image: string }>(),
    db.prepare("SELECT image FROM categories WHERE image != ''").all<{ image: string }>(),
    db.prepare("SELECT image FROM hero_slides WHERE image != ''").all<{ image: string }>(),
  ]);

  const usedKeys = new Set<string>();
  for (const row of [...productImgs.results, ...categoryImgs.results, ...heroImgs.results]) {
    const key = extractR2KeyFromImageRef(row.image);
    if (key) usedKeys.add(key);
  }

  if (typeof bucket.list !== "function") {
    return {
      totalObjects: 0,
      referencedCount: usedKeys.size,
      orphans: [] as Array<{ key: string; size: number; url: string }>,
      totalOrphanBytes: 0,
    };
  }

  const allObjects: Array<{ key: string; size: number }> = [];
  let cursor: string | undefined;
  let pages = 0;

  while (pages < 10) {
    pages += 1;
    const res = await bucket.list({ limit: 1000, cursor });
    for (const obj of res.objects) {
      allObjects.push({ key: obj.key, size: Number(obj.size ?? 0) });
    }
    if (!res.truncated || !res.cursor) break;
    cursor = res.cursor;
  }

  const orphans: Array<{ key: string; size: number; url: string }> = [];
  let totalOrphanBytes = 0;

  for (const obj of allObjects) {
    let normalizedKey = obj.key;
    try {
      normalizedKey = sanitizeImageObjectKey(obj.key);
    } catch {
      continue;
    }
    if (!usedKeys.has(normalizedKey)) {
      orphans.push({
        key: normalizedKey,
        size: obj.size,
        url: formatR2PublicUrl(normalizedKey),
      });
      totalOrphanBytes += obj.size;
    }
  }

  orphans.sort((a, b) => a.key.localeCompare(b.key));

  return {
    totalObjects: allObjects.length,
    referencedCount: usedKeys.size,
    orphans,
    totalOrphanBytes,
  };
});

export const deleteR2ImageObjects = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ keys: z.array(z.string().min(1)).max(500) }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const safeKeys = data.keys.map((key) => sanitizeImageObjectKey(key));
    const bucket = await getR2();
    await bucket.delete(safeKeys);
    return { ok: true };
  });

const MAX_R2_SYNC_BYTES = 5 * 1024 * 1024;

type CatalogImageTargetKind = "product" | "category" | "hero";

interface R2SyncCandidate {
  kind: CatalogImageTargetKind;
  id: string;
  targetKey: string;
  sourceUrl: string;
  needsDbUpdate: boolean;
}

function getExtFromRemoteImageUrl(sourceUrl: string): "webp" | "png" | "jpg" {
  try {
    const pathname = new URL(sourceUrl).pathname.toLowerCase();
    if (pathname.endsWith(".webp")) return "webp";
    if (pathname.endsWith(".png")) return "png";
    return "jpg";
  } catch {
    return "jpg";
  }
}

async function listAllR2Keys(bucket: R2Bucket): Promise<Set<string>> {
  const keys = new Set<string>();
  if (typeof bucket.list !== "function") {
    return keys;
  }
  let cursor: string | undefined;
  let pages = 0;
  while (pages < 10) {
    pages += 1;
    const res = await bucket.list({ limit: 1000, cursor });
    for (const obj of res.objects) {
      try {
        keys.add(sanitizeImageObjectKey(obj.key));
      } catch {
        // Ignore unexpected keys outside valid object paths.
      }
    }
    if (!res.truncated || !res.cursor) break;
    cursor = res.cursor;
  }
  return keys;
}

async function collectR2SyncState(
  db: D1Database,
  bucket: R2Bucket,
  skipKeys: Set<string> = new Set(),
  includeExistingR2Keys = true,
) {
  const [productRows, categoryRows, heroRows, existingR2Keys] = await Promise.all([
    db.prepare("SELECT id, name, image FROM products WHERE image != ''").all<{
      id: string;
      name: string;
      image: string;
    }>(),
    db.prepare("SELECT id, name, image FROM categories WHERE image != ''").all<{
      id: string;
      name: string;
      image: string;
    }>(),
    db.prepare("SELECT id, title_top as name, image FROM hero_slides WHERE image != ''").all<{
      id: string;
      name: string;
      image: string;
    }>(),
    includeExistingR2Keys ? listAllR2Keys(bucket) : Promise.resolve(new Set<string>()),
  ]);

  let inR2Count = 0;
  let missingCustomR2Count = 0;
  const remoteCandidates: R2SyncCandidate[] = [];
  const localItems: Array<{
    kind: CatalogImageTargetKind;
    id: string;
    name: string;
    image: string;
  }> = [];

  const inspectRow = (
    kind: CatalogImageTargetKind,
    row: { id: string; name: string; image: string },
  ) => {
    const trimmed = row.image.trim();
    if (!trimmed) return;

    if (trimmed.startsWith("local:")) {
      localItems.push({ kind, id: row.id, name: row.name, image: trimmed });
      return;
    }

    if (trimmed.startsWith("https://")) {
      const folder = kind === "category" ? "categories" : kind === "hero" ? "banners" : "products";
      const safeId = row.id.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      const targetKey = sanitizeImageObjectKey(
        `${folder}/${safeId}.${getExtFromRemoteImageUrl(trimmed)}`,
      );
      if (!skipKeys.has(targetKey)) {
        remoteCandidates.push({
          kind,
          id: row.id,
          targetKey,
          sourceUrl: trimmed,
          needsDbUpdate: true,
        });
      }
      return;
    }

    const r2Key = extractR2KeyFromImageRef(trimmed);
    if (!r2Key) return;

    if (existingR2Keys.has(r2Key)) {
      inR2Count += 1;
      return;
    }

    const sourceUrl = getLezzooSourceUrlByR2Key(r2Key);
    if (sourceUrl) {
      if (!skipKeys.has(r2Key)) {
        remoteCandidates.push({
          kind,
          id: row.id,
          targetKey: r2Key,
          sourceUrl,
          needsDbUpdate: false,
        });
      }
    } else {
      missingCustomR2Count += 1;
    }
  };

  for (const row of productRows.results) inspectRow("product", row);
  for (const row of categoryRows.results) inspectRow("category", row);
  for (const row of heroRows.results) inspectRow("hero", row);

  const totalItems =
    productRows.results.length + categoryRows.results.length + heroRows.results.length;

  return {
    totalItems,
    inR2Count,
    missingCustomR2Count,
    remoteCandidates,
    localItems,
    existingR2Keys,
  };
}

export const getR2SyncStatus = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdminSession();
  const [db, bucket] = await Promise.all([getD1(), getR2()]);
  const state = await collectR2SyncState(db, bucket);
  return {
    totalItems: state.totalItems,
    inR2Count: state.inR2Count,
    pendingRemoteCount: state.remoteCandidates.length,
    pendingLocalCount: state.localItems.length,
    missingCustomR2Count: state.missingCustomR2Count,
    localItems: state.localItems,
    remoteItems: state.remoteCandidates,
  };
});

const r2SyncCandidateSchema = z.object({
  kind: z.enum(["product", "category", "hero"]),
  id: slugSchema,
  targetKey: z.string().min(1).max(300),
  sourceUrl: z.string().url().max(1000),
  needsDbUpdate: z.boolean(),
});

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx]!);
    }
  });
  await Promise.all(runners);
  return results;
}

export const syncR2ImageBatch = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        limit: z.number().int().min(1).max(12).default(6),
        skipKeys: z.array(z.string().max(300)).max(5000).default([]),
        candidates: z.array(r2SyncCandidateSchema).max(12).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      throw new Error("Preview is read-only. R2 image transfer is disabled.");
    }

    const [db, bucket] = await Promise.all([getD1(), getR2()]);

    let batch: R2SyncCandidate[];
    let remaining = 0;
    if (data.candidates) {
      batch = data.candidates.map((item) => ({
        ...item,
        targetKey: sanitizeImageObjectKey(item.targetKey),
      }));
    } else {
      const state = await collectR2SyncState(db, bucket, new Set(data.skipKeys), true);
      batch = state.remoteCandidates.slice(0, data.limit);
      remaining = Math.max(0, state.remoteCandidates.length - batch.length);
    }

    const results = await mapWithConcurrency(batch, 3, async (candidate) => {
      let finalKey = candidate.targetKey;
      try {
        if (typeof bucket.head === "function" && (await bucket.head(finalKey))) {
          if (candidate.needsDbUpdate) {
            const table =
              candidate.kind === "category"
                ? "categories"
                : candidate.kind === "hero"
                  ? "hero_slides"
                  : "products";
            await db
              .prepare(`UPDATE ${table} SET image = ?, updated_at = datetime('now') WHERE id = ?`)
              .bind(finalKey, candidate.id)
              .run();
          }
          return {
            uploaded: 0,
            failedKey: null as string | null,
            processedKey: candidate.targetKey,
          };
        }

        let response: Response | null = null;
        let lastError: unknown = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            response = await fetch(candidate.sourceUrl, {
              headers: { Accept: "image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8" },
              signal: AbortSignal.timeout(10_000),
            });
            if (response.ok) break;
            lastError = new Error(`Image source returned HTTP ${response.status}`);
            if (response.status !== 429 && response.status < 500) throw lastError;
          } catch (error) {
            lastError = error;
            if (
              error instanceof Error &&
              /HTTP 4\d\d/.test(error.message) &&
              !/HTTP 429/.test(error.message)
            ) {
              throw error;
            }
          }
          if (attempt < 1) {
            await new Promise((resolve) => setTimeout(resolve, 350));
          }
        }
        if (!response?.ok) {
          throw lastError instanceof Error
            ? lastError
            : new Error("Image request failed after retries");
        }

        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length === 0 || bytes.length > MAX_R2_SYNC_BYTES) {
          throw new Error("Invalid image payload size");
        }
        const detectedMime = detectImageMimeType(bytes);
        if (!detectedMime) {
          throw new Error("Unsupported image format");
        }

        const ext = ALLOWED_IMAGE_MIME_TYPES.get(detectedMime) ?? "webp";
        if (candidate.needsDbUpdate) {
          const dotIdx = finalKey.lastIndexOf(".");
          const baseWithoutExt = dotIdx > 0 ? finalKey.slice(0, dotIdx) : finalKey;
          finalKey = sanitizeImageObjectKey(`${baseWithoutExt}.${ext}`);
        }

        await bucket.put(finalKey, bytes, {
          httpMetadata: {
            contentType: detectedMime,
            cacheControl: "public, max-age=31536000, immutable",
          },
        });

        if (candidate.needsDbUpdate) {
          const table =
            candidate.kind === "category"
              ? "categories"
              : candidate.kind === "hero"
                ? "hero_slides"
                : "products";
          await db
            .prepare(`UPDATE ${table} SET image = ?, updated_at = datetime('now') WHERE id = ?`)
            .bind(finalKey, candidate.id)
            .run();
        }
        return { uploaded: 1, failedKey: null as string | null, processedKey: candidate.targetKey };
      } catch (error) {
        console.warn("R2 image sync failed", { id: candidate.id, targetKey: finalKey, error });
        return { uploaded: 0, failedKey: candidate.targetKey, processedKey: candidate.targetKey };
      }
    });

    const failedKeys = results.flatMap((result) => (result.failedKey ? [result.failedKey] : []));
    const processedKeys = results.map((result) => result.processedKey);
    const uploaded = results.reduce((sum, result) => sum + result.uploaded, 0);
    if (uploaded > 0 || batch.some((candidate) => candidate.needsDbUpdate)) {
      await invalidateCatalogCache();
    }
    return {
      processed: batch.length,
      uploaded,
      failed: failedKeys.length,
      failedKeys,
      processedKeys,
      remaining,
    };
  });

export const updateCatalogImagePath = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        kind: z.enum(["product", "category", "hero"]),
        id: slugSchema,
        image: imageSchema,
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      throw new Error("Preview is read-only. Updates are disabled.");
    }
    const db = await getD1();
    const table =
      data.kind === "category" ? "categories" : data.kind === "hero" ? "hero_slides" : "products";
    await db
      .prepare(`UPDATE ${table} SET image = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(data.image, data.id)
      .run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const changeAdminPassword = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        currentPassword: z.string().min(1).max(200),
        newPassword: z.string().min(8).max(200),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const session = await requireAdminSession();
    const token = await updateClaimedAdminPassword(
      session.email,
      data.currentPassword,
      data.newPassword,
    );
    return { token };
  });

export const saveHeroSlide = createServerFn({ method: "POST" })
  .inputValidator((input) => heroSlideInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    try {
      await db
        .prepare(
          `INSERT INTO hero_slides (
            id, badge_text, title_top, title_accent, subtitle, cta_label, cta_href,
            image, accent_color, overlay_strength, text_align, sort_order, is_active, starts_at, ends_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            badge_text = excluded.badge_text,
            title_top = excluded.title_top,
            title_accent = excluded.title_accent,
            subtitle = excluded.subtitle,
            cta_label = excluded.cta_label,
            cta_href = excluded.cta_href,
            image = excluded.image,
            accent_color = excluded.accent_color,
            overlay_strength = excluded.overlay_strength,
            text_align = excluded.text_align,
            sort_order = excluded.sort_order,
            is_active = excluded.is_active,
            starts_at = excluded.starts_at,
            ends_at = excluded.ends_at,
            updated_at = datetime('now')`,
        )
        .bind(
          data.id,
          data.badgeText,
          data.titleTop,
          data.titleAccent,
          data.subtitle,
          data.ctaLabel,
          data.ctaHref,
          data.image || "local:hero-basket.jpg",
          data.accentColor,
          data.overlayStrength,
          data.textAlign,
          data.sortOrder,
          data.isActive ? 1 : 0,
          data.startsAt,
          data.endsAt,
        )
        .run();
    } catch (error) {
      console.error("Hero slide save failed", error);
      throw new Error("The hero banner slide could not be saved.");
    }
    await invalidateCatalogCache();
    return { ok: true };
  });

export const deleteHeroSlide = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: slugSchema }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    await db.prepare("DELETE FROM hero_slides WHERE id = ?").bind(data.id).run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const reorderHeroSlides = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        orderedIds: z.array(slugSchema).min(1).max(20),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const statements = data.orderedIds.map((id, index) =>
      db
        .prepare("UPDATE hero_slides SET sort_order = ?, updated_at = datetime('now') WHERE id = ?")
        .bind((index + 1) * 10, id),
    );
    await db.batch(statements);
    await invalidateCatalogCache();
    return { ok: true };
  });

export const savePromoOffer = createServerFn({ method: "POST" })
  .inputValidator((input) => promoOfferInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const product = await db
      .prepare("SELECT id FROM products WHERE id = ?")
      .bind(data.productId)
      .first<{ id: string }>();
    if (!product) {
      throw new Error("Choose an existing product for this promo card.");
    }

    try {
      await db
        .prepare(
          `INSERT INTO promo_offers (
            id, eyebrow, product_id, custom_title, cta_label, accent_color, sort_order, is_active, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            eyebrow = excluded.eyebrow,
            product_id = excluded.product_id,
            custom_title = excluded.custom_title,
            cta_label = excluded.cta_label,
            accent_color = excluded.accent_color,
            sort_order = excluded.sort_order,
            is_active = excluded.is_active,
            updated_at = datetime('now')`,
        )
        .bind(
          data.id,
          data.eyebrow,
          data.productId,
          data.customTitle,
          data.ctaLabel,
          data.accentColor,
          data.sortOrder,
          data.isActive ? 1 : 0,
        )
        .run();
    } catch (error) {
      console.error("Promo offer save failed", error);
      throw new Error("The promo banner could not be saved.");
    }
    await invalidateCatalogCache();
    return { ok: true };
  });

export const deletePromoOffer = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: slugSchema }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    await db.prepare("DELETE FROM promo_offers WHERE id = ?").bind(data.id).run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const reorderPromoOffers = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        orderedIds: z.array(slugSchema).min(1).max(20),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const statements = data.orderedIds.map((id, index) =>
      db
        .prepare(
          "UPDATE promo_offers SET sort_order = ?, updated_at = datetime('now') WHERE id = ?",
        )
        .bind((index + 1) * 10, id),
    );
    await db.batch(statements);
    await invalidateCatalogCache();
    return { ok: true };
  });

export const quickUpdateProductFlags = createServerFn({ method: "POST" })
  .inputValidator((input) => quickUpdateProductFlagsSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const existing = await db
      .prepare("SELECT available, featured FROM products WHERE id = ?")
      .bind(data.id)
      .first<{ available: number; featured: number }>();
    if (!existing) {
      throw new Error("Product not found.");
    }
    const nextAvailable = data.available ?? Boolean(existing.available);
    const nextFeatured = data.featured ?? Boolean(existing.featured);

    await db
      .prepare(
        "UPDATE products SET available = ?, featured = ?, updated_at = datetime('now') WHERE id = ?",
      )
      .bind(nextAvailable ? 1 : 0, nextFeatured ? 1 : 0, data.id)
      .run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const updateProductDiscount = createServerFn({ method: "POST" })
  .inputValidator((input) => productDiscountInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const normalizedOriginal =
      data.originalPriceIqd !== null && data.originalPriceIqd > data.priceIqd
        ? data.originalPriceIqd
        : null;
    await db
      .prepare(
        "UPDATE products SET price_iqd = ?, original_price_iqd = ?, updated_at = datetime('now') WHERE id = ?",
      )
      .bind(data.priceIqd, normalizedOriginal, data.id)
      .run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const applyBulkDiscount = createServerFn({ method: "POST" })
  .inputValidator((input) => bulkDiscountInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();

    let rows: Array<{ id: string; price_iqd: number; original_price_iqd: number | null }> = [];
    if (data.scope === "category") {
      if (!data.categoryId) {
        throw new Error("Choose a category for this discount campaign.");
      }
      const res = await db
        .prepare("SELECT id, price_iqd, original_price_iqd FROM products WHERE category_id = ?")
        .bind(data.categoryId)
        .all<{ id: string; price_iqd: number; original_price_iqd: number | null }>();
      rows = res.results;
    } else if (data.scope === "non-discounted") {
      const res = await db
        .prepare(
          "SELECT id, price_iqd, original_price_iqd FROM products WHERE original_price_iqd IS NULL OR original_price_iqd <= price_iqd",
        )
        .all<{ id: string; price_iqd: number; original_price_iqd: number | null }>();
      rows = res.results;
    } else {
      const res = await db
        .prepare("SELECT id, price_iqd, original_price_iqd FROM products")
        .all<{ id: string; price_iqd: number; original_price_iqd: number | null }>();
      rows = res.results;
    }

    if (rows.length === 0) {
      return { updatedCount: 0 };
    }

    const step = Number(data.roundStepIqd);
    const statements = rows
      .map((row) => {
        const basePrice = Math.max(
          Number(row.price_iqd),
          row.original_price_iqd !== null ? Number(row.original_price_iqd) : 0,
        );
        if (basePrice <= 0) return null;
        const rawDiscounted = (basePrice * (100 - data.discountPercent)) / 100;
        let salePrice =
          step > 1 ? Math.round(rawDiscounted / step) * step : Math.round(rawDiscounted);
        if (salePrice >= basePrice) {
          salePrice = Math.max(0, Math.floor(rawDiscounted));
        }
        return db
          .prepare(
            "UPDATE products SET price_iqd = ?, original_price_iqd = ?, updated_at = datetime('now') WHERE id = ?",
          )
          .bind(salePrice, salePrice < basePrice ? basePrice : null, row.id);
      })
      .filter((stmt): stmt is NonNullable<typeof stmt> => stmt !== null);

    if (statements.length > 0) {
      await runBatchInChunks(db, statements, 50);
      await invalidateCatalogCache();
    }
    return { updatedCount: statements.length };
  });

export const clearBulkDiscounts = createServerFn({ method: "POST" })
  .inputValidator((input) => clearBulkDiscountsInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();

    if (data.scope === "category") {
      if (!data.categoryId) {
        throw new Error("Choose a category to clear discounts from.");
      }
      if (data.restoreOriginalPrice) {
        await db
          .prepare(
            "UPDATE products SET price_iqd = COALESCE(original_price_iqd, price_iqd), original_price_iqd = NULL, updated_at = datetime('now') WHERE category_id = ? AND original_price_iqd IS NOT NULL",
          )
          .bind(data.categoryId)
          .run();
      } else {
        await db
          .prepare(
            "UPDATE products SET original_price_iqd = NULL, updated_at = datetime('now') WHERE category_id = ? AND original_price_iqd IS NOT NULL",
          )
          .bind(data.categoryId)
          .run();
      }
    } else if (data.restoreOriginalPrice) {
      await db
        .prepare(
          "UPDATE products SET price_iqd = COALESCE(original_price_iqd, price_iqd), original_price_iqd = NULL, updated_at = datetime('now') WHERE original_price_iqd IS NOT NULL",
        )
        .run();
    } else {
      await db
        .prepare(
          "UPDATE products SET original_price_iqd = NULL, updated_at = datetime('now') WHERE original_price_iqd IS NOT NULL",
        )
        .run();
    }

    await invalidateCatalogCache();
    return { ok: true };
  });

export const reorderCategories = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        orderedIds: z.array(slugSchema).min(1).max(200),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const statements = data.orderedIds.map((id, index) =>
      db
        .prepare("UPDATE categories SET sort_order = ?, updated_at = datetime('now') WHERE id = ?")
        .bind((index + 1) * 10, id),
    );
    await runBatchInChunks(db, statements, 50);
    await invalidateCatalogCache();
    return { ok: true };
  });

export const quickToggleCategoryActive = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        id: slugSchema,
        isActive: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    await db
      .prepare("UPDATE categories SET is_active = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(data.isActive ? 1 : 0, data.id)
      .run();
    await invalidateCatalogCache();
    return { ok: true };
  });

export const reorderFeaturedProducts = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        orderedIds: z.array(slugSchema).max(100),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    const statements = data.orderedIds.map((id, index) =>
      db
        .prepare(
          "UPDATE products SET featured = 1, sort_order = ?, updated_at = datetime('now') WHERE id = ?",
        )
        .bind(index + 1, id),
    );
    if (statements.length > 0) {
      await runBatchInChunks(db, statements, 50);
      await invalidateCatalogCache();
    }
    return { ok: true };
  });

export const getAdminOrders = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        limit: z.number().int().min(1).max(500).default(250),
      })
      .optional()
      .transform((v) => v ?? { limit: 250 }),
  )
  .handler(async ({ data }): Promise<{ orders: StoreOrder[] }> => {
    await requireAdminSession();
    const db = await getD1();
    const orders = await listOrdersFromDb(db, data.limit);
    return { orders };
  });

export const createManualOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => createManualOrderSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      throw new Error("Preview is read-only. Orders cannot be modified.");
    }
    const db = await getD1();
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const id = `ORD-${code}-${Date.now().toString(36)}`;
    return recordOrderInDb(db, {
      id,
      orderCode: code,
      customerName: data.customerName,
      phoneNumber: data.phoneNumber,
      deliveryAddress: data.deliveryAddress,
      items: data.items,
      source: "manual",
      status: data.status,
      overrideDeliveryFeeIqd: data.deliveryFeeIqd,
      notes: data.notes,
    });
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((input) => updateOrderStatusSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      throw new Error("Preview is read-only. Orders cannot be modified.");
    }
    const db = await getD1();
    if (data.notes !== undefined) {
      await db
        .prepare(
          "UPDATE orders SET status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?",
        )
        .bind(data.status, data.notes, data.id)
        .run();
    } else {
      await db
        .prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?")
        .bind(data.status, data.id)
        .run();
    }
    return { ok: true };
  });

export const deleteOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().trim().min(2).max(140) }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      throw new Error("Preview is read-only. Orders cannot be deleted.");
    }
    const db = await getD1();
    await db.prepare("DELETE FROM orders WHERE id = ?").bind(data.id).run();
    return { ok: true };
  });
