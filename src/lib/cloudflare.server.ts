import {
  SEED_CATEGORIES,
  SEED_HERO_SLIDES,
  SEED_PRODUCTS,
  SEED_PROMO_OFFERS,
  SEED_SETTINGS,
} from "@/lib/catalog-seed";
import {
  CANONICAL_CATEGORIES,
  CATEGORY_MERGE_MAP,
  MERGED_CATEGORY_IDS,
  PRODUCT_CATEGORY_OVERRIDES,
} from "@/data/category-reorg";
import {
  PRUNED_DUPLICATE_PRODUCT_IDS,
  USER_REMOVED_PRODUCT_IDS,
} from "@/data/pruned-duplicate-ids";

export interface D1Meta {
  changes?: number;
  last_row_id?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

export interface R2ObjectBody {
  body: ReadableStream<Uint8Array> | Uint8Array | ArrayBuffer;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  httpEtag?: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2ListedObject {
  key: string;
  size: number;
  etag?: string;
  uploaded?: Date;
}

export interface R2ListResult {
  objects: R2ListedObject[];
  truncated: boolean;
  cursor?: string;
}

export interface R2HeadObject {
  key: string;
  size: number;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  httpEtag?: string;
}

export interface R2Bucket {
  head?(key: string): Promise<R2HeadObject | null>;
  get(key: string): Promise<R2ObjectBody | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | Blob | string,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
    },
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
  list?(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<R2ListResult>;
}

export interface CloudflareBindings {
  DB?: D1Database;
  BUCKET?: R2Bucket;
  ADMIN_EMAILS?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  PREVIEW_READ_ONLY?: string;
}

interface StorageLike<T> {
  run<R>(store: T, callback: () => R): R;
  getStore(): T | undefined;
}

function getBuiltinNodeModule<T>(specifier: string): T | null {
  if (typeof process === "undefined") return null;
  const proc = process as unknown as { getBuiltinModule?: (id: string) => T };
  if (typeof proc.getBuiltinModule !== "function") return null;
  try {
    return proc.getBuiltinModule(specifier) ?? null;
  } catch {
    return null;
  }
}

let envStorage: StorageLike<CloudflareBindings> | null | undefined;
let envStoragePromise: Promise<StorageLike<CloudflareBindings> | null> | undefined;
let fallbackEnv: CloudflareBindings = {};

async function resolveEnvStorage(): Promise<StorageLike<CloudflareBindings> | null> {
  if (envStorage !== undefined) return envStorage;
  if (!envStoragePromise) {
    envStoragePromise = (async () => {
      type AsyncHooksMod = {
        AsyncLocalStorage?: new <T>() => StorageLike<T>;
      };
      const syncMod = getBuiltinNodeModule<AsyncHooksMod>("node:async_hooks");
      if (syncMod?.AsyncLocalStorage) {
        envStorage = new syncMod.AsyncLocalStorage<CloudflareBindings>();
        return envStorage;
      }
      try {
        const dynamicMod = (await import(
          /* @vite-ignore */ ["node", "async_hooks"].join(":")
        )) as AsyncHooksMod;
        if (dynamicMod.AsyncLocalStorage) {
          envStorage = new dynamicMod.AsyncLocalStorage<CloudflareBindings>();
          return envStorage;
        }
      } catch {
        // Fallback to single-request env binding below.
      }
      envStorage = null;
      return null;
    })();
  }
  return envStoragePromise;
}

export async function runWithCloudflareEnv<T>(env: unknown, fn: () => Promise<T> | T): Promise<T> {
  const bindings = env && typeof env === "object" ? (env as CloudflareBindings) : {};
  const storage = await resolveEnvStorage();
  if (storage) {
    return storage.run(bindings, fn);
  }
  const previous = fallbackEnv;
  fallbackEnv = bindings;
  try {
    return await fn();
  } finally {
    fallbackEnv = previous;
  }
}

export function getCloudflareEnv(): CloudflareBindings {
  if (envStorage) {
    return envStorage.getStore() ?? {};
  }
  return fallbackEnv;
}

export function getRuntimeEnvVar(name: keyof CloudflareBindings | string): string | undefined {
  const bindings = getCloudflareEnv() as Record<string, unknown>;
  const bound = bindings[name];
  if (typeof bound === "string") return bound;
  if (typeof process !== "undefined" && process.env) {
    return process.env[name];
  }
  return undefined;
}

// Local Node.js 22 SQLite fallback implementing Cloudflare D1Database interface
// when running outside Cloudflare Workers (e.g. local Vite dev or Vitest).
let localDbPromise: Promise<D1Database> | undefined;
let localR2Promise: Promise<R2Bucket> | undefined;

async function loadNodeModule<T>(name: string): Promise<T> {
  const specifier = `node:${name}`;
  const syncMod = getBuiltinNodeModule<T>(specifier);
  if (syncMod) return syncMod;
  return (await import(/* @vite-ignore */ specifier)) as T;
}

async function getLocalD1Database(): Promise<D1Database> {
  if (!localDbPromise) {
    localDbPromise = (async () => {
      type SqliteMod = {
        DatabaseSync: new (path: string) => {
          exec: (sql: string) => void;
          prepare: (sql: string) => {
            get: (...params: unknown[]) => unknown;
            run: (...params: unknown[]) => { changes?: number; lastInsertRowid?: number };
            all: (...params: unknown[]) => unknown[];
          };
        };
      };
      type FsPromisesMod = typeof import("node:fs/promises");
      type PathMod = typeof import("node:path");

      const [{ DatabaseSync }, fs, path] = await Promise.all([
        loadNodeModule<SqliteMod>("sqlite"),
        loadNodeModule<FsPromisesMod>("fs/promises"),
        loadNodeModule<PathMod>("path"),
      ]);
      const dataDir = path.resolve(process.cwd(), ".data");
      await fs.mkdir(dataDir, { recursive: true });
      const dbPath = path.join(dataDir, "bitaco-d1.sqlite");
      const sqlite = new DatabaseSync(dbPath);
      sqlite.exec("PRAGMA foreign_keys = ON;");

      const wrapStatement = (sql: string, params: unknown[] = []): D1PreparedStatement => ({
        bind(...values: unknown[]) {
          return wrapStatement(sql, values);
        },
        async first<T = Record<string, unknown>>(colName?: string) {
          const stmt = sqlite.prepare(sql);
          const row = stmt.get(...params) as Record<string, unknown> | undefined;
          if (!row) return null;
          if (colName) return (row[colName] as T) ?? null;
          return row as T;
        },
        async run<T = Record<string, unknown>>() {
          const stmt = sqlite.prepare(sql);
          const info = stmt.run(...params);
          return {
            results: [] as T[],
            success: true,
            meta: {
              changes: Number(info.changes ?? 0),
              last_row_id: Number(info.lastInsertRowid ?? 0),
            },
          };
        },
        async all<T = Record<string, unknown>>() {
          const stmt = sqlite.prepare(sql);
          const rows = stmt.all(...params) as T[];
          return {
            results: rows,
            success: true,
            meta: {},
          };
        },
      });

      return {
        prepare(query: string) {
          return wrapStatement(query);
        },
        async batch<T = unknown>(statements: D1PreparedStatement[]) {
          const results: D1Result<T>[] = [];
          sqlite.exec("BEGIN");
          try {
            for (const stmt of statements) {
              results.push(await stmt.all<T>());
            }
            sqlite.exec("COMMIT");
            return results;
          } catch (error) {
            sqlite.exec("ROLLBACK");
            throw error;
          }
        },
        async exec(query: string) {
          const start = Date.now();
          sqlite.exec(query);
          return { count: 1, duration: Date.now() - start };
        },
      };
    })();
  }
  return localDbPromise;
}

function sanitizeR2Key(key: string): string {
  const clean = key.replace(/^\/+/, "");
  if (
    !clean ||
    clean.includes("..") ||
    clean.includes("\\") ||
    !/^[a-zA-Z0-9/_\-.]+$/.test(clean)
  ) {
    throw new Error("Invalid object key.");
  }
  return clean;
}

async function getLocalR2Bucket(): Promise<R2Bucket> {
  if (!localR2Promise) {
    localR2Promise = (async () => {
      type FsPromisesMod = typeof import("node:fs/promises");
      type PathMod = typeof import("node:path");
      const [fs, path] = await Promise.all([
        loadNodeModule<FsPromisesMod>("fs/promises"),
        loadNodeModule<PathMod>("path"),
      ]);
      const baseDir = path.resolve(process.cwd(), ".data", "r2");
      await fs.mkdir(baseDir, { recursive: true });

      const resolveSafePath = (key: string) => {
        const clean = sanitizeR2Key(key);
        const resolved = path.resolve(baseDir, clean);
        if (!resolved.startsWith(baseDir + path.sep)) {
          throw new Error("Invalid storage path.");
        }
        return resolved;
      };

      const resolveMimeForKey = async (target: string, key: string) => {
        let contentType = "application/octet-stream";
        try {
          const metaRaw = await fs.readFile(`${target}.meta.json`, "utf8");
          const meta = JSON.parse(metaRaw) as { contentType?: string };
          if (meta.contentType) return meta.contentType;
        } catch {
          if (key.endsWith(".webp")) contentType = "image/webp";
          else if (key.endsWith(".png")) contentType = "image/png";
          else if (key.endsWith(".jpg") || key.endsWith(".jpeg")) contentType = "image/jpeg";
        }
        return contentType;
      };

      return {
        async head(key: string): Promise<R2HeadObject | null> {
          const target = resolveSafePath(key);
          try {
            const stat = await fs.stat(target);
            const contentType = await resolveMimeForKey(target, key);
            return {
              key,
              size: stat.size,
              httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" },
            };
          } catch {
            return null;
          }
        },
        async get(key: string): Promise<R2ObjectBody | null> {
          const target = resolveSafePath(key);
          try {
            const bytes = await fs.readFile(target);
            const contentType = await resolveMimeForKey(target, key);
            return {
              body: new Uint8Array(bytes),
              httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" },
              async arrayBuffer() {
                return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
              },
            };
          } catch {
            return null;
          }
        },
        async put(key, value, options) {
          const target = resolveSafePath(key);
          await fs.mkdir(path.dirname(target), { recursive: true });
          let buffer: Uint8Array;
          if (typeof value === "string") {
            buffer = new TextEncoder().encode(value);
          } else if (value instanceof Uint8Array) {
            buffer = value;
          } else if (value instanceof ArrayBuffer) {
            buffer = new Uint8Array(value);
          } else if (value instanceof Blob) {
            buffer = new Uint8Array(await value.arrayBuffer());
          } else {
            buffer = new Uint8Array(await new Response(value).arrayBuffer());
          }
          await fs.writeFile(target, buffer);
          if (options?.httpMetadata) {
            await fs.writeFile(`${target}.meta.json`, JSON.stringify(options.httpMetadata), "utf8");
          }
          return { key };
        },
        async delete(keys) {
          const list = Array.isArray(keys) ? keys : [keys];
          for (const key of list) {
            try {
              const target = resolveSafePath(key);
              await fs.rm(target, { force: true });
              await fs.rm(`${target}.meta.json`, { force: true });
            } catch {
              // Ignore missing keys during cleanup.
            }
          }
        },
        async list(options) {
          const objects: R2ListedObject[] = [];
          const walk = async (dir: string) => {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            for (const entry of entries) {
              const fullPath = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                await walk(fullPath);
              } else if (entry.isFile() && !entry.name.endsWith(".meta.json")) {
                const relKey = path.relative(baseDir, fullPath).split(path.sep).join("/");
                if (options?.prefix && !relKey.startsWith(options.prefix)) continue;
                const stat = await fs.stat(fullPath);
                objects.push({
                  key: relKey,
                  size: stat.size,
                  uploaded: stat.mtime,
                });
              }
            }
          };
          await walk(baseDir);
          objects.sort((a, b) => a.key.localeCompare(b.key));
          const limit = options?.limit ?? 1000;
          const sliced = objects.slice(0, limit);
          return {
            objects: sliced,
            truncated: objects.length > limit,
          };
        },
      };
    })();
  }
  return localR2Promise;
}

const initializedDatabases = new WeakSet<object>();

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    unit TEXT NOT NULL,
    price_iqd INTEGER NOT NULL CHECK (price_iqd >= 0),
    original_price_iqd INTEGER CHECK (original_price_iqd IS NULL OR original_price_iqd >= price_iqd),
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    available INTEGER NOT NULL DEFAULT 1,
    stock_quantity INTEGER CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
    featured INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    variants_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS products_category_id_idx ON products (category_id)`,
  `CREATE INDEX IF NOT EXISTS products_catalog_order_idx ON products (sort_order, name)`,
  `CREATE TABLE IF NOT EXISTS store_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    whatsapp_number TEXT NOT NULL DEFAULT '9647507932851',
    delivery_fee_iqd INTEGER CHECK (delivery_fee_iqd IS NULL OR delivery_fee_iqd >= 0),
    delivery_zones TEXT NOT NULL DEFAULT 'Duhok city neighborhoods',
    minimum_order_iqd INTEGER NOT NULL DEFAULT 0 CHECK (minimum_order_iqd >= 0),
    delivery_window TEXT NOT NULL DEFAULT 'Same-day local delivery',
    store_phone TEXT NOT NULL DEFAULT '+964 750 793 2851',
    store_address TEXT NOT NULL DEFAULT 'Duhok, Kurdistan Region, Iraq',
    opening_hours TEXT NOT NULL DEFAULT 'Daily, 8:00 AM - 11:00 PM',
    delivery_open INTEGER NOT NULL DEFAULT 1,
    delivery_closed_note TEXT NOT NULL DEFAULT '',
    free_delivery_threshold_iqd INTEGER CHECK (free_delivery_threshold_iqd IS NULL OR free_delivery_threshold_iqd >= 0),
    home_sections_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS admin_credentials (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS hero_slides (
    id TEXT PRIMARY KEY,
    badge_text TEXT NOT NULL DEFAULT '',
    title_top TEXT NOT NULL,
    title_accent TEXT NOT NULL DEFAULT '',
    subtitle TEXT NOT NULL DEFAULT '',
    cta_label TEXT NOT NULL DEFAULT 'Shop now',
    cta_href TEXT NOT NULL DEFAULT '/shop',
    image TEXT NOT NULL DEFAULT 'local:hero-basket.jpg',
    accent_color TEXT NOT NULL DEFAULT 'lime',
    overlay_strength TEXT NOT NULL DEFAULT 'medium',
    text_align TEXT NOT NULL DEFAULT 'start',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    starts_at TEXT,
    ends_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS hero_slides_order_idx ON hero_slides (sort_order, id)`,
  `CREATE TABLE IF NOT EXISTS promo_offers (
    id TEXT PRIMARY KEY,
    eyebrow TEXT NOT NULL DEFAULT '',
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    custom_title TEXT NOT NULL DEFAULT '',
    cta_label TEXT NOT NULL DEFAULT '',
    accent_color TEXT NOT NULL DEFAULT 'lime',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS promo_offers_order_idx ON promo_offers (sort_order, id)`,
  `CREATE INDEX IF NOT EXISTS products_featured_order_idx ON products (featured, available, sort_order)`,
  `CREATE INDEX IF NOT EXISTS categories_active_order_idx ON categories (is_active, sort_order)`,
  `CREATE TABLE IF NOT EXISTS order_stock_deductions (
    order_key TEXT PRIMARY KEY,
    order_code TEXT NOT NULL,
    items_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS order_stock_deductions_created_at_idx ON order_stock_deductions (created_at)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_code TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    phone_number TEXT NOT NULL,
    delivery_address TEXT NOT NULL,
    items_json TEXT NOT NULL,
    items_count INTEGER NOT NULL DEFAULT 0,
    subtotal_iqd INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_iqd >= 0),
    delivery_fee_iqd INTEGER CHECK (delivery_fee_iqd IS NULL OR delivery_fee_iqd >= 0),
    total_iqd INTEGER NOT NULL DEFAULT 0 CHECK (total_iqd >= 0),
    status TEXT NOT NULL DEFAULT 'pending',
    source TEXT NOT NULL DEFAULT 'whatsapp',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS products_created_order_idx ON products (created_at DESC, sort_order ASC)`,
  `CREATE INDEX IF NOT EXISTS products_orderable_featured_idx ON products (
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    featured DESC,
    sort_order ASC,
    name ASC
  )`,
  `CREATE INDEX IF NOT EXISTS products_orderable_price_asc_idx ON products (
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd ASC,
    sort_order ASC,
    name ASC
  )`,
  `CREATE INDEX IF NOT EXISTS products_orderable_price_desc_idx ON products (
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd DESC,
    sort_order ASC,
    name ASC
  )`,
  `CREATE INDEX IF NOT EXISTS products_cat_orderable_featured_idx ON products (
    category_id,
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    featured DESC,
    sort_order ASC,
    name ASC
  )`,
  `CREATE INDEX IF NOT EXISTS products_cat_orderable_price_asc_idx ON products (
    category_id,
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd ASC,
    sort_order ASC,
    name ASC
  )`,
  `CREATE INDEX IF NOT EXISTS products_cat_orderable_price_desc_idx ON products (
    category_id,
    (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END),
    price_iqd DESC,
    sort_order ASC,
    name ASC
  )`,
  `CREATE TABLE IF NOT EXISTS seed_markers (
    key TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

const FTS_SETUP_STATEMENTS = [
  `CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(
    name,
    unit,
    description,
    category_name,
    product_id,
    tokenize='unicode61 remove_diacritics 2'
  )`,
  `DELETE FROM products_fts`,
  `INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
   SELECT p.rowid, p.name, p.unit, p.description, COALESCE(c.name, ''), p.id
   FROM products p
   LEFT JOIN categories c ON c.id = p.category_id`,
  `CREATE TRIGGER IF NOT EXISTS products_fts_ai AFTER INSERT ON products BEGIN
    INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
    VALUES (
      NEW.rowid,
      NEW.name,
      NEW.unit,
      NEW.description,
      COALESCE((SELECT name FROM categories WHERE id = NEW.category_id), ''),
      NEW.id
    );
  END`,
  `CREATE TRIGGER IF NOT EXISTS products_fts_ad AFTER DELETE ON products BEGIN
    DELETE FROM products_fts WHERE rowid = OLD.rowid;
  END`,
  `CREATE TRIGGER IF NOT EXISTS products_fts_au AFTER UPDATE OF category_id, name, unit, description ON products BEGIN
    DELETE FROM products_fts WHERE rowid = OLD.rowid;
    INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
    VALUES (
      NEW.rowid,
      NEW.name,
      NEW.unit,
      NEW.description,
      COALESCE((SELECT name FROM categories WHERE id = NEW.category_id), ''),
      NEW.id
    );
  END`,
  `CREATE TRIGGER IF NOT EXISTS categories_fts_au AFTER UPDATE OF name ON categories BEGIN
    DELETE FROM products_fts WHERE rowid IN (SELECT rowid FROM products WHERE category_id = NEW.id);
    INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
    SELECT p.rowid, p.name, p.unit, p.description, NEW.name, p.id
    FROM products p
    WHERE p.category_id = NEW.id;
  END`,
];

const DEMO_SEED_MARKER = "catalog-v5-merged-produce-24cats";
const D1_READ_OPT_MARKER = "d1-read-opt-v1";
const RENAME_BM_IDS_MARKER = "rename-bm-ids-v1";
const CONSOLIDATE_16_CATS_MARKER = "consolidate-16-cats-v1";
const PRUNE_USER_REMOVED_45_MARKER = "prune-user-removed-45-v1";
const OLD_PRODUCT_PREFIX = "lezz" + "oo-";
const PRODUCT_INSERT_CHUNK_ROWS = 6; // 6 rows * 13 columns = 78 bound params (< SQLite 100-param D1 limit)
const PRODUCT_IMAGE_UPDATE_CHUNK_ROWS = 25; // 25 rows * 3 bound params (WHEN id, THEN image, IN id) = 75 <= 100 D1 param limit
const D1_BATCH_STATEMENT_LIMIT = 50;

function buildConsolidate16CategoriesStatements(db: D1Database): D1PreparedStatement[] {
  const statements: D1PreparedStatement[] = [];
  for (const cat of CANONICAL_CATEGORIES) {
    statements.push(
      db
        .prepare(
          `INSERT INTO categories (id, name, description, image, sort_order, is_active, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             description = excluded.description,
             sort_order = excluded.sort_order,
             is_active = excluded.is_active,
             updated_at = datetime('now')`,
        )
        .bind(cat.id, cat.name, cat.description, cat.image, cat.sortOrder, cat.isActive ? 1 : 0),
    );
  }
  for (const [oldId, nextId] of Object.entries(CATEGORY_MERGE_MAP)) {
    statements.push(
      db
        .prepare(
          "UPDATE products SET category_id = ?, updated_at = datetime('now') WHERE category_id = ?",
        )
        .bind(nextId, oldId),
      db
        .prepare("UPDATE hero_slides SET cta_href = ? WHERE cta_href = ?")
        .bind(`/shop?category=${nextId}`, `/shop?category=${oldId}`),
    );
  }
  for (const [productId, nextCategoryId] of Object.entries(PRODUCT_CATEGORY_OVERRIDES)) {
    statements.push(
      db
        .prepare("UPDATE products SET category_id = ?, updated_at = datetime('now') WHERE id = ?")
        .bind(nextCategoryId, productId),
    );
  }
  const mergedPlaceholders = MERGED_CATEGORY_IDS.map(() => "?").join(", ");
  statements.push(
    db
      .prepare(
        `DELETE FROM categories WHERE id IN (${mergedPlaceholders}) AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = categories.id)`,
      )
      .bind(...MERGED_CATEGORY_IDS),
    db
      .prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)")
      .bind(CONSOLIDATE_16_CATS_MARKER),
  );
  return statements;
}

function buildRenameBmProductIdStatements(db: D1Database): D1PreparedStatement[] {
  const oldPrefixLike = `${OLD_PRODUCT_PREFIX}%`;
  const oldImagePrefix = `products/${OLD_PRODUCT_PREFIX}`;
  const oldImagePrefixLike = `${oldImagePrefix}%`;
  const oldJsonPrefix = `"${OLD_PRODUCT_PREFIX}`;
  const oldJsonPrefixLike = `%${oldJsonPrefix}%`;
  const startPos = OLD_PRODUCT_PREFIX.length + 1;
  return [
    db
      .prepare(
        `INSERT OR IGNORE INTO products (
          id, category_id, name, unit, price_iqd, original_price_iqd,
          description, image, available, stock_quantity, featured, sort_order,
          variants_json, created_at, updated_at
        )
        SELECT
          'bm-' || substr(id, ?),
          category_id, name, unit, price_iqd, original_price_iqd,
          description,
          CASE WHEN image LIKE ? THEN replace(image, ?, 'products/bm-') ELSE image END,
          available, stock_quantity, featured, sort_order,
          variants_json, created_at, updated_at
        FROM products
        WHERE id LIKE ?`,
      )
      .bind(startPos, oldImagePrefixLike, oldImagePrefix, oldPrefixLike),
    db
      .prepare(
        `UPDATE promo_offers
         SET product_id = 'bm-' || substr(product_id, ?)
         WHERE product_id LIKE ?
           AND EXISTS (
             SELECT 1 FROM products p WHERE p.id = 'bm-' || substr(promo_offers.product_id, ?)
           )`,
      )
      .bind(startPos, oldPrefixLike, startPos),
    db
      .prepare(
        `DELETE FROM products
         WHERE id LIKE ?
           AND EXISTS (
             SELECT 1 FROM products p WHERE p.id = 'bm-' || substr(products.id, ?)
           )`,
      )
      .bind(oldPrefixLike, startPos),
    db
      .prepare(
        `UPDATE products
         SET image = replace(image, ?, 'products/bm-')
         WHERE image LIKE ?`,
      )
      .bind(oldImagePrefix, oldImagePrefixLike),
    db
      .prepare(
        `UPDATE orders
         SET items_json = replace(items_json, ?, '"bm-')
         WHERE items_json LIKE ?`,
      )
      .bind(oldJsonPrefix, oldJsonPrefixLike),
    db
      .prepare(
        `UPDATE order_stock_deductions
         SET items_json = replace(items_json, ?, '"bm-')
         WHERE items_json LIKE ?`,
      )
      .bind(oldJsonPrefix, oldJsonPrefixLike),
    db.prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)").bind(RENAME_BM_IDS_MARKER),
  ];
}

function buildProductInsertStatements(
  db: D1Database,
  products: typeof SEED_PRODUCTS,
): D1PreparedStatement[] {
  const statements: D1PreparedStatement[] = [];
  for (let i = 0; i < products.length; i += PRODUCT_INSERT_CHUNK_ROWS) {
    const slice = products.slice(i, i + PRODUCT_INSERT_CHUNK_ROWS);
    const placeholders = slice.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
    const params: unknown[] = [];
    for (const product of slice) {
      params.push(
        product.id,
        product.categoryId,
        product.name,
        product.unit,
        product.priceIqd,
        product.originalPriceIqd ?? null,
        product.description,
        product.image,
        product.available ? 1 : 0,
        product.stockQuantity,
        product.featured ? 1 : 0,
        product.sortOrder,
        JSON.stringify(product.variants ?? []),
      );
    }
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO products (
            id, category_id, name, unit, price_iqd, original_price_iqd,
            description, image, available, stock_quantity, featured, sort_order, variants_json
          ) VALUES ${placeholders}`,
        )
        .bind(...params),
    );
  }
  return statements;
}

function buildMarketR2ImageMigrationStatements(db: D1Database): D1PreparedStatement[] {
  const statements: D1PreparedStatement[] = [];
  for (const cat of SEED_CATEGORIES) {
    if (cat.image.startsWith("categories/")) {
      statements.push(
        db
          .prepare("UPDATE categories SET image = ? WHERE id = ? AND image LIKE 'https://%'")
          .bind(cat.image, cat.id),
      );
    }
  }
  const marketProducts = SEED_PRODUCTS.filter((p) => p.id.startsWith("bm-"));
  for (let i = 0; i < marketProducts.length; i += PRODUCT_IMAGE_UPDATE_CHUNK_ROWS) {
    const slice = marketProducts.slice(i, i + PRODUCT_IMAGE_UPDATE_CHUNK_ROWS);
    const whenClauses = slice.map(() => "WHEN ? THEN ?").join(" ");
    const idPlaceholders = slice.map(() => "?").join(", ");
    const params: unknown[] = [];
    for (const p of slice) {
      params.push(p.id, p.image);
    }
    for (const p of slice) {
      params.push(p.id);
    }
    statements.push(
      db
        .prepare(
          `UPDATE products SET image = CASE id ${whenClauses} ELSE image END WHERE id IN (${idPlaceholders}) AND image LIKE 'https://%'`,
        )
        .bind(...params),
    );
  }
  return statements;
}

const SPLIT_VARIANT_RESET_IDS = [
  "ulker-albeni-bar-25g",
  "pringles-salt-vinegar-165g",
  "lays-max-yogurt-herbs-30g",
  "lays-salt-vinegar-50g",
] as const;

function buildPruneUserRemovedProductsStatements(db: D1Database): D1PreparedStatement[] {
  const statements: D1PreparedStatement[] = [];
  for (let i = 0; i < USER_REMOVED_PRODUCT_IDS.length; i += PRODUCT_IMAGE_UPDATE_CHUNK_ROWS) {
    const slice = USER_REMOVED_PRODUCT_IDS.slice(i, i + PRODUCT_IMAGE_UPDATE_CHUNK_ROWS);
    const placeholders = slice.map(() => "?").join(", ");
    statements.push(
      db.prepare(`DELETE FROM promo_offers WHERE product_id IN (${placeholders})`).bind(...slice),
    );
    statements.push(
      db.prepare(`DELETE FROM products WHERE id IN (${placeholders})`).bind(...slice),
    );
  }
  statements.push(
    db
      .prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)")
      .bind(PRUNE_USER_REMOVED_45_MARKER),
  );
  return statements;
}

function buildSeedCategoryReassignmentStatements(db: D1Database): D1PreparedStatement[] {
  const statements: D1PreparedStatement[] = [];

  for (let i = 0; i < SEED_PRODUCTS.length; i += PRODUCT_IMAGE_UPDATE_CHUNK_ROWS) {
    const slice = SEED_PRODUCTS.slice(i, i + PRODUCT_IMAGE_UPDATE_CHUNK_ROWS);
    const whenClauses = slice.map(() => "WHEN ? THEN ?").join(" ");
    const idPlaceholders = slice.map(() => "?").join(", ");
    const params: unknown[] = [];
    for (const p of slice) {
      params.push(p.id, p.categoryId);
    }
    for (const p of slice) {
      params.push(p.id);
    }
    statements.push(
      db
        .prepare(
          `UPDATE products SET category_id = CASE id ${whenClauses} ELSE category_id END WHERE id IN (${idPlaceholders})`,
        )
        .bind(...params),
    );
  }

  for (const id of SPLIT_VARIANT_RESET_IDS) {
    const seedItem = SEED_PRODUCTS.find((p) => p.id === id);
    if (seedItem) {
      statements.push(
        db
          .prepare("UPDATE products SET name = ?, variants_json = '[]' WHERE id = ?")
          .bind(seedItem.name, seedItem.id),
      );
    }
  }

  return statements;
}

async function runBatchInChunks(db: D1Database, statements: D1PreparedStatement[]): Promise<void> {
  for (let i = 0; i < statements.length; i += D1_BATCH_STATEMENT_LIMIT) {
    await db.batch(statements.slice(i, i + D1_BATCH_STATEMENT_LIMIT));
  }
}

async function ensureD1Initialized(db: D1Database): Promise<void> {
  if (initializedDatabases.has(db)) return;

  // Fast path for already-migrated D1 / local SQLite databases: verify all tables,
  // latest columns, indexes/FTS, and seed markers exist in ~10 row reads (no COUNT(*) scans).
  try {
    const probe = await db
      .prepare(
        `SELECT
          EXISTS(SELECT 1 FROM categories) AS categories_ok,
          EXISTS(SELECT 1 FROM hero_slides) AS hero_ok,
          EXISTS(SELECT 1 FROM promo_offers) AS promo_ok,
          EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'order_stock_deductions') AS deductions_ok,
          EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'orders') AS orders_ok,
          EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'products_fts') AS fts_ok,
          (SELECT 1 FROM seed_markers WHERE key = ?) AS demo_seed_ok,
          (SELECT 1 FROM seed_markers WHERE key = ?) AS read_opt_ok,
          (SELECT 1 FROM seed_markers WHERE key = ?) AS rename_bm_ok,
          (SELECT 1 FROM seed_markers WHERE key = ?) AS consolidate_16_ok,
          (SELECT 1 FROM seed_markers WHERE key = ?) AS prune_removed_45_ok,
          (SELECT delivery_open + COALESCE(free_delivery_threshold_iqd, 0) + LENGTH(COALESCE(home_sections_json, '')) FROM store_settings WHERE id = 1) AS settings_ok,
          (SELECT LENGTH(variants_json) FROM products LIMIT 1) AS variants_ok`,
      )
      .bind(
        DEMO_SEED_MARKER,
        D1_READ_OPT_MARKER,
        RENAME_BM_IDS_MARKER,
        CONSOLIDATE_16_CATS_MARKER,
        PRUNE_USER_REMOVED_45_MARKER,
      )
      .first<{
        categories_ok: number;
        hero_ok: number;
        promo_ok: number;
        deductions_ok: number;
        orders_ok: number;
        fts_ok: number;
        demo_seed_ok: number | null;
        read_opt_ok: number | null;
        rename_bm_ok: number | null;
        consolidate_16_ok: number | null;
        prune_removed_45_ok: number | null;
        settings_ok: number | null;
        variants_ok: number | null;
      }>();

    if (
      probe &&
      Number(probe.categories_ok) === 1 &&
      Number(probe.hero_ok) === 1 &&
      Number(probe.promo_ok) === 1 &&
      Number(probe.deductions_ok) === 1 &&
      Number(probe.orders_ok) === 1 &&
      Number(probe.fts_ok) === 1 &&
      probe.demo_seed_ok === 1 &&
      probe.read_opt_ok === 1 &&
      probe.rename_bm_ok === 1 &&
      probe.consolidate_16_ok === 1 &&
      probe.prune_removed_45_ok === 1 &&
      probe.settings_ok !== null &&
      probe.variants_ok !== null
    ) {
      initializedDatabases.add(db);
      return;
    }
  } catch {
    // Missing table or column on a fresh/unmigrated DB — fall through to full setup.
  }

  for (const sql of SCHEMA_STATEMENTS) {
    await db.prepare(sql).run();
  }

  // Ensure new columns exist on pre-existing D1 / SQLite tables before reading/writing them.
  const [productCols, settingsCols] = await Promise.all([
    db.prepare("PRAGMA table_info(products)").all<{ name: string }>(),
    db.prepare("PRAGMA table_info(store_settings)").all<{ name: string }>(),
  ]);
  const productColNames = new Set(productCols.results.map((c) => c.name));
  const settingsColNames = new Set(settingsCols.results.map((c) => c.name));

  if (!productColNames.has("variants_json")) {
    await db
      .prepare("ALTER TABLE products ADD COLUMN variants_json TEXT NOT NULL DEFAULT '[]'")
      .run();
  }
  if (!settingsColNames.has("delivery_open")) {
    await db
      .prepare("ALTER TABLE store_settings ADD COLUMN delivery_open INTEGER NOT NULL DEFAULT 1")
      .run();
  }
  if (!settingsColNames.has("delivery_closed_note")) {
    await db
      .prepare(
        "ALTER TABLE store_settings ADD COLUMN delivery_closed_note TEXT NOT NULL DEFAULT ''",
      )
      .run();
  }
  if (!settingsColNames.has("free_delivery_threshold_iqd")) {
    await db
      .prepare(
        "ALTER TABLE store_settings ADD COLUMN free_delivery_threshold_iqd INTEGER CHECK (free_delivery_threshold_iqd IS NULL OR free_delivery_threshold_iqd >= 0)",
      )
      .run();
  }
  if (!settingsColNames.has("home_sections_json")) {
    await db
      .prepare(
        "ALTER TABLE store_settings ADD COLUMN home_sections_json TEXT NOT NULL DEFAULT '{}'",
      )
      .run();
  }

  const categoryExists = await db
    .prepare("SELECT EXISTS(SELECT 1 FROM categories) AS has_rows")
    .first<{ has_rows: number }>();

  if (!categoryExists || Number(categoryExists.has_rows) === 0) {
    const seedStatements: D1PreparedStatement[] = [];
    for (const category of SEED_CATEGORIES) {
      seedStatements.push(
        db
          .prepare(
            "INSERT OR IGNORE INTO categories (id, name, description, image, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)",
          )
          .bind(
            category.id,
            category.name,
            category.description,
            category.image,
            category.sortOrder,
            category.isActive ? 1 : 0,
          ),
      );
    }
    seedStatements.push(...buildProductInsertStatements(db, SEED_PRODUCTS));
    seedStatements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO store_settings (
            id, whatsapp_number, delivery_fee_iqd, delivery_zones, minimum_order_iqd,
            delivery_window, store_phone, store_address, opening_hours,
            delivery_open, delivery_closed_note, free_delivery_threshold_iqd
          ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          SEED_SETTINGS.whatsappNumber,
          SEED_SETTINGS.deliveryFeeIqd,
          SEED_SETTINGS.deliveryZones,
          SEED_SETTINGS.minimumOrderIqd,
          SEED_SETTINGS.deliveryWindow,
          SEED_SETTINGS.storePhone,
          SEED_SETTINGS.storeAddress,
          SEED_SETTINGS.openingHours,
          SEED_SETTINGS.deliveryOpen === false ? 0 : 1,
          SEED_SETTINGS.deliveryClosedNote ?? "",
          SEED_SETTINGS.freeDeliveryThresholdIqd ?? null,
        ),
    );
    seedStatements.push(
      db.prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)").bind(DEMO_SEED_MARKER),
      db.prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)").bind(RENAME_BM_IDS_MARKER),
      db
        .prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)")
        .bind(CONSOLIDATE_16_CATS_MARKER),
    );
    await runBatchInChunks(db, seedStatements);
  } else {
    await db
      .prepare(
        `INSERT OR IGNORE INTO store_settings (
          id, whatsapp_number, delivery_fee_iqd, delivery_zones, minimum_order_iqd,
          delivery_window, store_phone, store_address, opening_hours,
          delivery_open, delivery_closed_note, free_delivery_threshold_iqd
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        SEED_SETTINGS.whatsappNumber,
        SEED_SETTINGS.deliveryFeeIqd,
        SEED_SETTINGS.deliveryZones,
        SEED_SETTINGS.minimumOrderIqd,
        SEED_SETTINGS.deliveryWindow,
        SEED_SETTINGS.storePhone,
        SEED_SETTINGS.storeAddress,
        SEED_SETTINGS.openingHours,
        SEED_SETTINGS.deliveryOpen === false ? 0 : 1,
        SEED_SETTINGS.deliveryClosedNote ?? "",
        SEED_SETTINGS.freeDeliveryThresholdIqd ?? null,
      )
      .run();

    const demoSeedMarker = await db
      .prepare("SELECT 1 as ok FROM seed_markers WHERE key = ?")
      .bind(DEMO_SEED_MARKER)
      .first<{ ok: number }>();

    if (!demoSeedMarker) {
      const pruneStatements: D1PreparedStatement[] = [];
      for (
        let i = 0;
        i < PRUNED_DUPLICATE_PRODUCT_IDS.length;
        i += PRODUCT_IMAGE_UPDATE_CHUNK_ROWS
      ) {
        const slice = PRUNED_DUPLICATE_PRODUCT_IDS.slice(i, i + PRODUCT_IMAGE_UPDATE_CHUNK_ROWS);
        const placeholders = slice.map(() => "?").join(", ");
        pruneStatements.push(
          db.prepare(`DELETE FROM products WHERE id IN (${placeholders})`).bind(...slice),
        );
      }

      const insertMissingStatements: D1PreparedStatement[] = [
        ...SEED_CATEGORIES.map((category) =>
          db
            .prepare(
              `INSERT INTO categories (id, name, description, image, sort_order, is_active)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 description = excluded.description,
                 image = CASE WHEN categories.image LIKE 'local:%' OR categories.image LIKE 'categories/%' THEN excluded.image ELSE categories.image END,
                 sort_order = excluded.sort_order`,
            )
            .bind(
              category.id,
              category.name,
              category.description,
              category.image,
              category.sortOrder,
              category.isActive ? 1 : 0,
            ),
        ),
        // Remap any promo offers pointing at pruned produce IDs before deleting duplicates
        db.prepare(
          "UPDATE promo_offers SET product_id = 'fruit-pomegranates' WHERE product_id = 'kurdish-pomegranates'",
        ),
        db.prepare("DELETE FROM promo_offers WHERE product_id = 'red-gala-apples'"),
        db.prepare(
          "UPDATE promo_offers SET product_id = 'veg-tomatoes' WHERE product_id = 'duhok-mountain-tomatoes'",
        ),
        db.prepare(
          "UPDATE hero_slides SET cta_href = '/shop?category=fresh-produce' WHERE cta_href IN ('/shop?category=vegetables', '/shop?category=fresh-herbs-greens', '/shop?category=fruits')",
        ),
        db.prepare(
          "UPDATE products SET category_id = 'fresh-produce' WHERE category_id IN ('vegetables', 'fresh-herbs-greens', 'fruits')",
        ),
        ...buildProductInsertStatements(db, SEED_PRODUCTS),
        ...buildSeedCategoryReassignmentStatements(db),
        ...buildMarketR2ImageMigrationStatements(db),
        ...pruneStatements,
        db.prepare(
          "DELETE FROM categories WHERE id IN ('vegetables', 'fresh-herbs-greens', 'fruits')",
        ),
      ];
      insertMissingStatements.push(
        db.prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)").bind(DEMO_SEED_MARKER),
      );
      await runBatchInChunks(db, insertMissingStatements);
    }

    const renameBmMarker = await db
      .prepare("SELECT 1 as ok FROM seed_markers WHERE key = ?")
      .bind(RENAME_BM_IDS_MARKER)
      .first<{ ok: number }>();

    if (!renameBmMarker) {
      await db.batch(buildRenameBmProductIdStatements(db));
    }
  }

  const heroSlideExists = await db
    .prepare("SELECT EXISTS(SELECT 1 FROM hero_slides) AS has_rows")
    .first<{ has_rows: number }>();

  if (!heroSlideExists || Number(heroSlideExists.has_rows) === 0) {
    const heroSeedStatements: D1PreparedStatement[] = SEED_HERO_SLIDES.map((slide) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO hero_slides (
            id, badge_text, title_top, title_accent, subtitle, cta_label, cta_href,
            image, accent_color, overlay_strength, text_align, sort_order, is_active, starts_at, ends_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          slide.id,
          slide.badgeText,
          slide.titleTop,
          slide.titleAccent,
          slide.subtitle,
          slide.ctaLabel,
          slide.ctaHref,
          slide.image,
          slide.accentColor,
          slide.overlayStrength,
          slide.textAlign,
          slide.sortOrder,
          slide.isActive ? 1 : 0,
          slide.startsAt,
          slide.endsAt,
        ),
    );
    await db.batch(heroSeedStatements);
  }

  const promoOfferExists = await db
    .prepare("SELECT EXISTS(SELECT 1 FROM promo_offers) AS has_rows")
    .first<{ has_rows: number }>();

  if (!promoOfferExists || Number(promoOfferExists.has_rows) === 0) {
    const promoSeedStatements: D1PreparedStatement[] = SEED_PROMO_OFFERS.map((offer) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO promo_offers (
            id, eyebrow, product_id, custom_title, cta_label, accent_color, sort_order, is_active
          )
          SELECT ?, ?, p.id, ?, ?, ?, ?, ?
          FROM products p
          WHERE p.id = ?`,
        )
        .bind(
          offer.id,
          offer.eyebrow,
          offer.customTitle,
          offer.ctaLabel,
          offer.accentColor,
          offer.sortOrder,
          offer.isActive ? 1 : 0,
          offer.productId,
        ),
    );
    await db.batch(promoSeedStatements);
  }

  const readOptState = await db
    .prepare(
      `SELECT
        (SELECT 1 FROM seed_markers WHERE key = ?) AS marker_ok,
        (SELECT 1 FROM seed_markers WHERE key = ?) AS rename_bm_ok,
        (SELECT 1 FROM seed_markers WHERE key = ?) AS consolidate_16_ok,
        (SELECT 1 FROM seed_markers WHERE key = ?) AS prune_removed_45_ok,
        EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'products_fts') AS fts_ok`,
    )
    .bind(
      D1_READ_OPT_MARKER,
      RENAME_BM_IDS_MARKER,
      CONSOLIDATE_16_CATS_MARKER,
      PRUNE_USER_REMOVED_45_MARKER,
    )
    .first<{
      marker_ok: number | null;
      rename_bm_ok: number | null;
      consolidate_16_ok: number | null;
      prune_removed_45_ok: number | null;
      fts_ok: number;
    }>();

  let needsFtsRebuild = false;

  if (readOptState?.marker_ok !== 1 || Number(readOptState?.fts_ok) !== 1) {
    for (const sql of FTS_SETUP_STATEMENTS) {
      await db.prepare(sql).run();
    }
    await db
      .prepare("INSERT OR IGNORE INTO seed_markers (key) VALUES (?)")
      .bind(D1_READ_OPT_MARKER)
      .run();
  }

  if (readOptState?.rename_bm_ok !== 1) {
    await db.batch(buildRenameBmProductIdStatements(db));
    needsFtsRebuild = true;
  }

  if (readOptState?.consolidate_16_ok !== 1) {
    await runBatchInChunks(db, buildConsolidate16CategoriesStatements(db));
    needsFtsRebuild = true;
  }

  if (readOptState?.prune_removed_45_ok !== 1) {
    await runBatchInChunks(db, buildPruneUserRemovedProductsStatements(db));
    needsFtsRebuild = true;
  }

  if (needsFtsRebuild && Number(readOptState?.fts_ok) === 1) {
    await db.prepare("DELETE FROM products_fts").run();
    await db
      .prepare(
        `INSERT INTO products_fts (rowid, name, unit, description, category_name, product_id)
         SELECT p.rowid, p.name, p.unit, p.description, COALESCE(c.name, ''), p.id
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id`,
      )
      .run();
  }

  initializedDatabases.add(db);
}

export async function getD1(): Promise<D1Database> {
  const boundDb = getCloudflareEnv().DB;
  const db = boundDb ?? (await getLocalD1Database());
  await ensureD1Initialized(db);
  return db;
}

export async function getR2(): Promise<R2Bucket> {
  const boundBucket = getCloudflareEnv().BUCKET;
  return boundBucket ?? (await getLocalR2Bucket());
}

export function sanitizeImageObjectKey(key: string): string {
  return sanitizeR2Key(key);
}

export function formatR2PublicUrl(path: string): string {
  if (!path) return "";
  if (
    path.startsWith("local:") ||
    path.startsWith("https://") ||
    path.startsWith("http://") ||
    path.startsWith("/api/images/")
  ) {
    return path;
  }
  const encoded = path
    .replace(/^\/+/, "")
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `/api/images/${encoded}`;
}
