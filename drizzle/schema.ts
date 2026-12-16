import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default(""),
  image: text("image").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  priceIqd: integer("price_iqd").notNull(),
  originalPriceIqd: integer("original_price_iqd"),
  description: text("description").notNull().default(""),
  image: text("image").notNull().default(""),
  available: integer("available", { mode: "boolean" }).notNull().default(true),
  stockQuantity: integer("stock_quantity"),
  featured: integer("featured", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const storeSettings = sqliteTable(
  "store_settings",
  {
    id: integer("id").primaryKey(),
    whatsappNumber: text("whatsapp_number").notNull().default("9647507932851"),
    deliveryFeeIqd: integer("delivery_fee_iqd"),
    deliveryZones: text("delivery_zones").notNull().default("Duhok city neighborhoods"),
    minimumOrderIqd: integer("minimum_order_iqd").notNull().default(0),
    deliveryWindow: text("delivery_window").notNull().default("Same-day local delivery"),
    storePhone: text("store_phone").notNull().default("+964 750 793 2851"),
    storeAddress: text("store_address").notNull().default("Duhok, Kurdistan Region, Iraq"),
    openingHours: text("opening_hours").notNull().default("Daily, 8:00 AM - 11:00 PM"),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [check("store_settings_singleton", sql`${table.id} = 1`)],
);

export const adminCredentials = sqliteTable(
  "admin_credentials",
  {
    id: integer("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [check("admin_credentials_singleton", sql`${table.id} = 1`)],
);
