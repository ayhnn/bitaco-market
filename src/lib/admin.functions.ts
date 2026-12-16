import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import type { Category, Product, StoreSettings } from "@/data/products";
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

type AuthContext = {
  supabase: SupabaseClient<Database>;
  userId: string;
};

async function isAdmin(context: AuthContext): Promise<boolean> {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error("Admin access could not be verified.");
  return Boolean(data);
}

async function requireAdmin(context: AuthContext) {
  if (process.env["PREVIEW_READ_ONLY"] === "true") {
    throw new Error("This preview is read-only. Changes are not saved to the live market.");
  }
  if (!(await isAdmin(context))) throw new Error("You are not authorized to manage the market.");
}

function mapProduct(
  row: Database["public"]["Tables"]["products"]["Row"],
  categoryName: string,
): Product {
  return {
    id: row.id,
    categoryId: row.category_id,
    category: categoryName,
    name: row.name,
    unit: row.unit,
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

export const claimAdminAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const allowedEmails = (process.env["ADMIN_EMAILS"] ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    const {
      data: { user },
      error,
    } = await context.supabase.auth.getUser();
    const email = user?.email?.toLowerCase() ?? "";
    const previewReadOnly = process.env["PREVIEW_READ_ONLY"] === "true";
    if (error || !email || (!previewReadOnly && !allowedEmails.includes(email))) {
      throw new Error("This account is not authorized for admin access.");
    }

    // Administrator access is granted explicitly in the database.
    // This endpoint only verifies the existing role; it never self-assigns privileges.
    if (!(await isAdmin(context))) {
      throw new Error("This account has not been assigned administrator access.");
    }
    return { isAdmin: true };
  });

export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const {
      data: { user },
    } = await context.supabase.auth.getUser();
    if (!(await isAdmin(context))) {
      return {
        isAdmin: false,
        email: user?.email ?? "",
        categories: [] as Category[],
        products: [] as Product[],
        settings: null as StoreSettings | null,
      };
    }

    const [categoriesResult, productsResult, settingsResult] = await Promise.all([
      context.supabase.from("categories").select("*").order("sort_order").order("name").limit(100),
      context.supabase.from("products").select("*").order("sort_order").order("name").limit(500),
      context.supabase.from("store_settings").select("*").eq("id", true).single(),
    ]);
    if (categoriesResult.error || productsResult.error || settingsResult.error) {
      throw new Error("Admin data could not be loaded.");
    }

    // Keep the original storage path in the admin editor. Signed URLs expire and must
    // never be written back as permanent product/category image values.
    const categories: Category[] = categoriesResult.data.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      image: row.image,
      sortOrder: row.sort_order,
      isActive: row.is_active,
    }));
    const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
    const products = productsResult.data.map((row) =>
      mapProduct(row, categoryNames.get(row.category_id) ?? ""),
    );
    const settingsRow = settingsResult.data;
    const settings: StoreSettings = {
      whatsappNumber: settingsRow.whatsapp_number,
      deliveryFeeIqd: settingsRow.delivery_fee_iqd,
      deliveryZones: settingsRow.delivery_zones,
      minimumOrderIqd: settingsRow.minimum_order_iqd,
      deliveryWindow: settingsRow.delivery_window,
      storePhone: settingsRow.store_phone,
      storeAddress: settingsRow.store_address,
      openingHours: settingsRow.opening_hours,
    };

    return { isAdmin: true, email: user?.email ?? "", categories, products, settings };
  });

export const saveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => productInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("products").upsert({
      id: data.id,
      category_id: data.categoryId,
      name: data.name,
      unit: data.unit,
      price_iqd: data.priceIqd,
      original_price_iqd: data.originalPriceIqd,
      description: data.description,
      image: data.image,
      available: data.available,
      stock_quantity: data.stockQuantity,
      featured: data.featured,
      sort_order: data.sortOrder,
    });
    if (error) {
      console.error("Product save failed", error.message);
      throw new Error("The product could not be saved. Check its category and unique ID.");
    }
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: slugSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("products").delete().eq("id", data.id);
    if (error) throw new Error("The product could not be deleted.");
    return { ok: true };
  });

export const saveCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => categoryInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("categories").upsert({
      id: data.id,
      name: data.name,
      description: data.description,
      image: data.image,
      sort_order: data.sortOrder,
      is_active: data.isActive,
    });
    if (error) throw new Error("The category could not be saved. Use a unique name and ID.");
    return { ok: true };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: slugSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("categories").delete().eq("id", data.id);
    if (error) {
      throw new Error("Move or delete this category's products before deleting the category.");
    }
    return { ok: true };
  });

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => settingsInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase
      .from("store_settings")
      .update({
        whatsapp_number: data.whatsappNumber ? normalizeWhatsappNumber(data.whatsappNumber) : "",
        delivery_fee_iqd: data.deliveryFeeIqd,
        delivery_zones: data.deliveryZones,
        minimum_order_iqd: data.minimumOrderIqd,
        delivery_window: data.deliveryWindow,
        store_phone: data.storePhone,
        store_address: data.storeAddress,
        opening_hours: data.openingHours,
      })
      .eq("id", true);
    if (error) throw new Error("Store settings could not be saved.");
    return { ok: true };
  });
