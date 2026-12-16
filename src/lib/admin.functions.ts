import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { Category, Product, StoreSettings } from "@/data/products";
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
import { getD1, getR2, getRuntimeEnvVar, sanitizeImageObjectKey } from "@/lib/cloudflare.server";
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
  })
  .refine(
    (product) => product.originalPriceIqd === null || product.originalPriceIqd >= product.priceIqd,
    {
      message: "Original price must be at least the current price.",
      path: ["originalPriceIqd"],
    },
  );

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
      settings: null as StoreSettings | null,
    };
  }

  const db = await getD1();
  const [categoriesRes, productsRes, settingsRow] = await Promise.all([
    db
      .prepare(
        "SELECT id, name, description, image, sort_order, is_active FROM categories ORDER BY sort_order ASC, name ASC LIMIT 100",
      )
      .all<D1CategoryRow>(),
    db
      .prepare(
        "SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order FROM products ORDER BY sort_order ASC, name ASC LIMIT 500",
      )
      .all<D1ProductRow>(),
    db.prepare("SELECT * FROM store_settings WHERE id = 1").first<D1SettingsRow>(),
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
      }
    : SEED_SETTINGS;

  return { isAdmin: true, email: session.email, categories, products, settings };
});

export const saveProduct = createServerFn({ method: "POST" })
  .inputValidator((input) => productInputSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    try {
      await db
        .prepare(
          `INSERT INTO products (
            id, category_id, name, unit, price_iqd, original_price_iqd,
            description, image, available, stock_quantity, featured, sort_order, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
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
        )
        .run();
    } catch (error) {
      console.error("Product save failed", error);
      throw new Error("The product could not be saved. Check its category and unique ID.");
    }
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: slugSchema }).parse(input))
  .handler(async ({ data }) => {
    await requireAdminSession();
    const db = await getD1();
    await db.prepare("DELETE FROM products WHERE id = ?").bind(data.id).run();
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
      )
      .run();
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
    return { ok: true };
  });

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
              description, image, available, stock_quantity, featured, sort_order, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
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
          ),
      ),
    ];
    try {
      await db.batch(statements);
    } catch (error) {
      console.error("Bulk catalog import failed", error);
      throw new Error(
        "The catalog import could not be saved. Verify category IDs and unique names.",
      );
    }
    return { ok: true };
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
