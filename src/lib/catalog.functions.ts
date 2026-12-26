import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  DEFAULT_HOME_SECTIONS,
  parseHomeSectionsConfig,
  type Category,
  type HeroSlide,
  type HomeCategoryShelf,
  type HomeShelvesData,
  type Product,
  type StorefrontData,
} from "@/data/products";
import { SEED_HERO_SLIDES, SEED_PROMO_OFFERS, SEED_SETTINGS } from "@/data/storefront-defaults";
import { SEED_CATEGORIES, SEED_PRODUCTS } from "@/lib/catalog-seed";
import { getCachedCatalogValue, invalidateCatalogCache } from "@/lib/catalog-cache.server";
import { getD1, getRuntimeEnvVar } from "@/lib/cloudflare.server";
import {
  mapCategoryRow,
  mapHeroSlideRow,
  mapProductRow,
  mapPromoOfferRow,
  mapSettingsRow,
  type D1CategoryRow,
  type D1HeroSlideRow,
  type D1ProductRow,
  type D1PromoOfferRow,
  type D1SettingsRow,
} from "@/lib/db-mappers.server";
import { signImagePaths } from "@/lib/images.server";
import { hasNonAsciiCharacters, searchCatalogFallback } from "@/lib/catalog-search.server";
import { deductOrderStockSchema } from "@/lib/stock-deduction";
import { deductOrderStockInDb, type DeductOrderStockResult } from "@/lib/stock-deduction.server";
import { recordCustomerOrderSchema } from "@/lib/orders";
import { recordOrderInDb } from "@/lib/orders.server";
import type { D1Database } from "@/lib/cloudflare.server";

interface CachedCategoryEntry extends Category {
  totalCount: number;
}

interface CategoryIndexSummary {
  categories: CachedCategoryEntry[];
  hasInactiveCategories: boolean;
  activeTotalCount: number;
}

const ORDERABLE_EXPR =
  "(CASE WHEN p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0) THEN 0 ELSE 1 END)";

function buildShopOrderBy(sortBy: "featured" | "price-asc" | "price-desc"): string {
  if (sortBy === "price-asc") {
    return `${ORDERABLE_EXPR} ASC, p.price_iqd ASC, p.sort_order ASC, p.name ASC`;
  }
  if (sortBy === "price-desc") {
    return `${ORDERABLE_EXPR} ASC, p.price_iqd DESC, p.sort_order ASC, p.name ASC`;
  }
  return `${ORDERABLE_EXPR} ASC, p.featured DESC, p.sort_order ASC, p.name ASC`;
}

function buildFtsMatchQuery(rawQuery: string): string {
  const cleaned = rawQuery
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  if (!cleaned) return "";
  const tokens = cleaned.split(/\s+/).filter(Boolean).slice(0, 5);
  return tokens.map((token) => `"${token.replace(/"/g, "")}"*`).join(" ");
}

async function getCategoryIndexSummary(providedDb?: D1Database): Promise<CategoryIndexSummary> {
  return getCachedCatalogValue("category-index", async () => {
    const db = providedDb ?? (await getD1());
    const [categoriesRes, countsRes] = await Promise.all([
      db
        .prepare(
          "SELECT id, name, description, image, sort_order, is_active FROM categories ORDER BY sort_order ASC, name ASC LIMIT 500",
        )
        .all<D1CategoryRow>(),
      db
        .prepare(
          `SELECT
            category_id,
            (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END) AS unavailable,
            COUNT(*) AS cnt
           FROM products
           GROUP BY category_id, (CASE WHEN available = 1 AND (stock_quantity IS NULL OR stock_quantity > 0) THEN 0 ELSE 1 END)`,
        )
        .all<{ category_id: string; unavailable: number; cnt: number }>(),
    ]);

    const orderableByCategory = new Map<string, number>();
    const totalByCategory = new Map<string, number>();
    for (const row of countsRes.results) {
      const cnt = Number(row.cnt ?? 0);
      totalByCategory.set(row.category_id, (totalByCategory.get(row.category_id) ?? 0) + cnt);
      if (Number(row.unavailable) === 0) {
        orderableByCategory.set(
          row.category_id,
          (orderableByCategory.get(row.category_id) ?? 0) + cnt,
        );
      }
    }

    const signedCategories = await signImagePaths(
      categoriesRes.results.map((row): CachedCategoryEntry => ({
        ...mapCategoryRow(row),
        productCount: orderableByCategory.get(row.id) ?? 0,
        totalCount: totalByCategory.get(row.id) ?? 0,
      })),
    );

    let hasInactiveCategories = false;
    let activeTotalCount = 0;
    for (const cat of signedCategories) {
      if (cat.isActive) {
        activeTotalCount += cat.totalCount;
      } else {
        hasInactiveCategories = true;
      }
    }

    return {
      categories: signedCategories,
      hasInactiveCategories,
      activeTotalCount,
    };
  });
}

export type { CategoryIndexSummary };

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
      const cached = await getCachedCatalogValue("storefront", async () => {
        const db = await getD1();
        const categorySummary = await getCategoryIndexSummary(db);
        const activeCategories: Category[] = categorySummary.categories
          .filter((cat) => cat.isActive)
          .map(({ totalCount: _totalCount, ...cat }) => cat);
        const activeCatIds = new Set(activeCategories.map((cat) => cat.id));
        const categoryNames = new Map(
          activeCategories.map((category) => [category.id, category.name]),
        );

        const activeCatWhere = categorySummary.hasInactiveCategories
          ? "AND EXISTS (SELECT 1 FROM categories c WHERE c.id = p.category_id AND c.is_active = 1)"
          : "";
        const orderableWhere =
          "p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0)";

        const [settingsRow, heroRes, promoRes, popularRes, newRes] = await Promise.all([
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
          db
            .prepare(
              `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd, p.description, p.image,
                p.available, p.stock_quantity, p.featured, p.sort_order, p.variants_json, p.created_at
               FROM products p
               WHERE ${orderableWhere} ${activeCatWhere}
               ORDER BY p.featured DESC, p.sort_order ASC, p.name ASC
               LIMIT 20`,
            )
            .all<D1ProductRow>(),
          db
            .prepare(
              `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd, p.description, p.image,
                p.available, p.stock_quantity, p.featured, p.sort_order, p.variants_json, p.created_at
               FROM products p
               WHERE ${orderableWhere} ${activeCatWhere}
               ORDER BY p.created_at DESC, p.sort_order ASC
               LIMIT 12`,
            )
            .all<D1ProductRow>(),
        ]);

        const settings = mapSettingsRow(settingsRow);
        const homeConfig = settings.homeSections ?? parseHomeSectionsConfig(undefined);

        const promoOffers = promoRes.results.map(mapPromoOfferRow);
        const promoProductIds = Array.from(new Set(promoOffers.map((offer) => offer.productId)));

        const targetCategoryIds: string[] = [];
        if (homeConfig.showCategoryShelves) {
          if (homeConfig.categoryShelfIds.length > 0) {
            for (const catId of homeConfig.categoryShelfIds) {
              if (activeCatIds.has(catId)) targetCategoryIds.push(catId);
              if (targetCategoryIds.length >= homeConfig.categoryShelfLimit) break;
            }
          } else {
            for (const cat of activeCategories) {
              targetCategoryIds.push(cat.id);
              if (targetCategoryIds.length >= homeConfig.categoryShelfLimit) break;
            }
          }
        }

        const [dealsRes, budgetRes, promoProductsRes, ...shelfResults] = await Promise.all([
          homeConfig.showDeals || homeConfig.showDealsTab
            ? db
                .prepare(
                  `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd, p.description, p.image,
                    p.available, p.stock_quantity, p.featured, p.sort_order, p.variants_json, p.created_at
                   FROM products p
                   WHERE ${orderableWhere}
                     AND p.original_price_iqd IS NOT NULL
                     AND p.original_price_iqd > p.price_iqd
                     ${activeCatWhere}
                   ORDER BY ((p.original_price_iqd - p.price_iqd) * 1.0 / p.original_price_iqd) DESC, p.featured DESC, p.sort_order ASC
                   LIMIT 12`,
                )
                .all<D1ProductRow>()
            : Promise.resolve({ results: [] as D1ProductRow[] }),
          homeConfig.showBudget || homeConfig.showBudgetTab
            ? db
                .prepare(
                  `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd, p.description, p.image,
                    p.available, p.stock_quantity, p.featured, p.sort_order, p.variants_json, p.created_at
                   FROM products p
                   WHERE ${orderableWhere}
                     AND p.price_iqd > 0
                     AND p.price_iqd <= ?
                     ${activeCatWhere}
                   ORDER BY p.featured DESC, p.sort_order ASC, p.price_iqd ASC
                   LIMIT 12`,
                )
                .bind(homeConfig.budgetMaxIqd)
                .all<D1ProductRow>()
            : Promise.resolve({ results: [] as D1ProductRow[] }),
          promoProductIds.length > 0
            ? db
                .prepare(
                  `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd, p.description, p.image,
                    p.available, p.stock_quantity, p.featured, p.sort_order, p.variants_json, p.created_at
                   FROM products p
                   WHERE p.id IN (${promoProductIds.map(() => "?").join(", ")}) ${activeCatWhere}
                   LIMIT 20`,
                )
                .bind(...promoProductIds)
                .all<D1ProductRow>()
            : Promise.resolve({ results: [] as D1ProductRow[] }),
          ...targetCategoryIds.map((catId) =>
            db
              .prepare(
                `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd, p.description, p.image,
                  p.available, p.stock_quantity, p.featured, p.sort_order, p.variants_json, p.created_at
                 FROM products p
                 WHERE p.category_id = ? AND ${orderableWhere}
                 ORDER BY p.featured DESC, p.sort_order ASC, p.name ASC
                 LIMIT ?`,
              )
              .bind(catId, homeConfig.productsPerShelf)
              .all<D1ProductRow>(),
          ),
        ]);

        // Deduplicate all fetched rows so image signing runs once per unique product.
        const uniqueRows = new Map<string, D1ProductRow>();
        const registerRows = (rows: D1ProductRow[]) => {
          for (const row of rows) {
            if (!uniqueRows.has(row.id)) uniqueRows.set(row.id, row);
          }
        };
        registerRows(popularRes.results);
        registerRows(newRes.results);
        registerRows(dealsRes.results);
        registerRows(budgetRes.results);
        registerRows(promoProductsRes.results);
        for (const res of shelfResults) {
          registerRows(res.results);
        }

        const signedAll = await signImagePaths(
          Array.from(uniqueRows.values()).map((row) =>
            mapProductRow(row, categoryNames.get(row.category_id) ?? ""),
          ),
        );
        const signedById = new Map(signedAll.map((product) => [product.id, product]));
        const pickSigned = (rows: D1ProductRow[]) =>
          rows.map((row) => signedById.get(row.id)).filter((p): p is Product => Boolean(p));

        const categoryShelves: HomeCategoryShelf[] = targetCategoryIds
          .map((catId, idx) => ({
            categoryId: catId,
            products: pickSigned(shelfResults[idx]?.results ?? []),
          }))
          .filter((shelf) => shelf.products.length > 0);

        const homeShelves: HomeShelvesData = {
          deals: pickSigned(dealsRes.results),
          budget: pickSigned(budgetRes.results),
          categoryShelves,
          newArrivals: pickSigned(newRes.results),
          popular: pickSigned(popularRes.results),
        };

        // Keep `products` compact with core storefront items (popular, arrivals, promos) for backwards compatibility.
        const coreIds = new Set<string>();
        const products: Product[] = [];
        for (const item of [
          ...homeShelves.popular,
          ...homeShelves.newArrivals,
          ...pickSigned(promoProductsRes.results),
        ]) {
          if (!coreIds.has(item.id)) {
            coreIds.add(item.id);
            products.push(item);
          }
        }

        const heroSlides = await signImagePaths(heroRes.results.map(mapHeroSlideRow));

        return {
          categories: activeCategories,
          products,
          settings,
          heroSlides,
          promoOffers,
          homeShelves,
        };
      });

      const nowMs = Date.now();
      return {
        ...cached,
        heroSlides: cached.heroSlides.filter((slide) => isHeroSlideScheduledNow(slide, nowMs)),
      };
    } catch (error) {
      console.warn("[Cloudflare D1] Storefront fetch failed — serving built-in catalog", error);
      const fallbackCounts = new Map<string, number>();
      const orderable = SEED_PRODUCTS.filter(
        (product) =>
          product.available && (product.stockQuantity === null || product.stockQuantity > 0),
      );
      for (const product of orderable) {
        fallbackCounts.set(product.categoryId, (fallbackCounts.get(product.categoryId) ?? 0) + 1);
      }
      const homeConfig = SEED_SETTINGS.homeSections ?? DEFAULT_HOME_SECTIONS;
      const popular = [...orderable]
        .sort((a, b) => Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder)
        .slice(0, 20);
      const deals = orderable
        .filter((p) => p.originalPriceIqd != null && p.originalPriceIqd > p.priceIqd)
        .slice(0, 12);
      const budget = orderable
        .filter((p) => p.priceIqd > 0 && p.priceIqd <= homeConfig.budgetMaxIqd)
        .slice(0, 12);
      const categoryShelves: HomeCategoryShelf[] = SEED_CATEGORIES.slice(
        0,
        homeConfig.categoryShelfLimit,
      )
        .map((cat) => ({
          categoryId: cat.id,
          products: orderable
            .filter((p) => p.categoryId === cat.id)
            .slice(0, homeConfig.productsPerShelf),
        }))
        .filter((shelf) => shelf.products.length > 0);

      return {
        categories: SEED_CATEGORIES.map((category) => ({
          ...category,
          productCount: fallbackCounts.get(category.id) ?? 0,
        })),
        products: SEED_PRODUCTS,
        settings: SEED_SETTINGS,
        heroSlides: SEED_HERO_SLIDES,
        promoOffers: SEED_PROMO_OFFERS,
        homeShelves: {
          deals,
          budget,
          categoryShelves,
          newArrivals: orderable.slice(0, 12),
          popular,
        },
      };
    }
  },
);

const exploreProductsInputSchema = z.object({
  tab: z.enum(["all", "popular", "deals", "new", "budget"]).default("all"),
  budgetMaxIqd: z.number().int().min(250).max(100_000).default(1000),
  limit: z.number().int().min(1).max(40).default(20),
  offset: z.number().int().min(0).max(100_000).default(0),
});

export const getExploreProducts = createServerFn({ method: "POST" })
  .inputValidator((input) => exploreProductsInputSchema.parse(input))
  .handler(async ({ data }) => {
    const cacheKey = `explore:v1:${data.tab}:${data.tab === "budget" ? data.budgetMaxIqd : "x"}:${data.limit}:${data.offset}`;
    const execute = async () => {
      const db = await getD1();
      const categorySummary = await getCategoryIndexSummary(db);
      const categoryNames = new Map(categorySummary.categories.map((cat) => [cat.id, cat.name]));
      const activeCatWhere = categorySummary.hasInactiveCategories
        ? "AND EXISTS (SELECT 1 FROM categories c WHERE c.id = p.category_id AND c.is_active = 1)"
        : "";
      const whereParts: string[] = [
        "p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0)",
      ];
      const bindValues: Array<string | number> = [];

      let orderBy = "p.featured DESC, p.sort_order ASC, p.name ASC";
      if (data.tab === "popular") {
        orderBy = "p.featured DESC, p.sort_order ASC, p.name ASC";
      } else if (data.tab === "deals") {
        whereParts.push("p.original_price_iqd IS NOT NULL AND p.original_price_iqd > p.price_iqd");
        orderBy =
          "((p.original_price_iqd - p.price_iqd) * 1.0 / p.original_price_iqd) DESC, p.featured DESC, p.sort_order ASC";
      } else if (data.tab === "new") {
        orderBy = "p.created_at DESC, p.sort_order ASC, p.name ASC";
      } else if (data.tab === "budget") {
        whereParts.push("p.price_iqd > 0 AND p.price_iqd <= ?");
        bindValues.push(data.budgetMaxIqd);
        orderBy = "p.featured DESC, p.price_iqd ASC, p.sort_order ASC";
      } else {
        orderBy = "p.sort_order ASC, p.featured DESC, p.name ASC";
      }

      const whereSql = `WHERE ${whereParts.join(" AND ")} ${activeCatWhere}`;
      const rowsRes = await db
        .prepare(
          `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd, p.description, p.image,
            p.available, p.stock_quantity, p.featured, p.sort_order, p.variants_json, p.created_at
           FROM products p
           ${whereSql}
           ORDER BY ${orderBy}
           LIMIT ? OFFSET ?`,
        )
        .bind(...bindValues, data.limit + 1, data.offset)
        .all<D1ProductRow>();

      const hasMore = rowsRes.results.length > data.limit;
      const pageRows = hasMore ? rowsRes.results.slice(0, data.limit) : rowsRes.results;
      const products = await signImagePaths(
        pageRows.map((row) => mapProductRow(row, categoryNames.get(row.category_id) ?? "")),
      );
      return {
        products,
        nextOffset: hasMore ? data.offset + products.length : null,
      };
    };

    try {
      if (data.offset <= 240) {
        return await getCachedCatalogValue(cacheKey, execute);
      }
      return await execute();
    } catch (error) {
      console.error("[Cloudflare D1] Explore products query failed", error);
      const orderable = SEED_PRODUCTS.filter(
        (p) => p.available && (p.stockQuantity === null || p.stockQuantity > 0),
      );
      const filtered =
        data.tab === "deals"
          ? orderable.filter((p) => p.originalPriceIqd != null && p.originalPriceIqd > p.priceIqd)
          : data.tab === "budget"
            ? orderable.filter((p) => p.priceIqd > 0 && p.priceIqd <= data.budgetMaxIqd)
            : orderable;
      const products = filtered.slice(data.offset, data.offset + data.limit);
      return {
        products,
        nextOffset:
          data.offset + products.length < filtered.length ? data.offset + products.length : null,
      };
    }
  });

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
      const trimmedCategoryId = data.categoryId?.trim() || undefined;
      const trimmedQuery = data.query.trim();
      const isMultilingualQuery = Boolean(trimmedQuery && hasNonAsciiCharacters(trimmedQuery));
      const ftsQuery = trimmedQuery && !isMultilingualQuery ? buildFtsMatchQuery(trimmedQuery) : "";

      if (trimmedQuery && !isMultilingualQuery && !ftsQuery) {
        return { products: [] as Product[], total: 0, nextOffset: null as number | null };
      }

      const executeQuery = async () => {
        const db = await getD1();
        const categorySummary = await getCategoryIndexSummary(db);
        const categoryEntryById = new Map(categorySummary.categories.map((cat) => [cat.id, cat]));
        const categoryNames = new Map(categorySummary.categories.map((cat) => [cat.id, cat.name]));
        const activeCategoryIds = new Set(
          categorySummary.categories.filter((cat) => cat.isActive).map((cat) => cat.id),
        );

        if (trimmedCategoryId) {
          const matchedCat = categoryEntryById.get(trimmedCategoryId);
          if (!matchedCat || !matchedCat.isActive) {
            return { products: [] as Product[], total: 0, nextOffset: null as number | null };
          }
        }

        if (isMultilingualQuery) {
          const fallback = await searchCatalogFallback({
            db,
            query: trimmedQuery,
            categoryId: trimmedCategoryId,
            activeCategoryIds,
            categoryNames,
            sortBy: data.sortBy,
            limit: data.limit,
            offset: data.offset,
          });
          const nextOffset =
            data.offset + fallback.products.length < fallback.total
              ? data.offset + fallback.products.length
              : null;
          return { products: fallback.products, total: fallback.total, nextOffset };
        }

        const orderBy = buildShopOrderBy(data.sortBy);
        const where: string[] = [];
        const values: Array<string | number> = [];

        if (ftsQuery) {
          where.push("products_fts MATCH ?");
          values.push(ftsQuery);
        }

        if (trimmedCategoryId) {
          where.push("p.category_id = ?");
          values.push(trimmedCategoryId);
        } else if (categorySummary.hasInactiveCategories) {
          where.push(
            "EXISTS (SELECT 1 FROM categories c WHERE c.id = p.category_id AND c.is_active = 1)",
          );
        }

        const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
        const fromSql = ftsQuery
          ? "FROM products_fts f INNER JOIN products p ON p.rowid = f.rowid"
          : "FROM products p";

        const productsRes = await db
          .prepare(
            `SELECT p.id, p.category_id, p.name, p.unit, p.price_iqd, p.original_price_iqd,
              p.description, p.image, p.available, p.stock_quantity, p.featured, p.sort_order,
              p.variants_json, p.created_at
             ${fromSql}
             ${whereSql}
             ORDER BY ${orderBy}
             LIMIT ? OFFSET ?`,
          )
          .bind(...values, data.limit, data.offset)
          .all<D1ProductRow>();

        const ftsProducts = await signImagePaths(
          productsRes.results.map((row) =>
            mapProductRow(row, categoryEntryById.get(row.category_id)?.name ?? ""),
          ),
        );

        // If FTS returns fewer than a full page on the first page (including 0 hits on typos),
        // enrich with typo-tolerant / synonym search matches.
        if (ftsQuery && data.offset === 0 && ftsProducts.length < data.limit) {
          const seenIds = new Set(ftsProducts.map((p) => p.id));
          const remaining = data.limit - ftsProducts.length;
          const fuzzy = await searchCatalogFallback({
            db,
            query: trimmedQuery,
            categoryId: trimmedCategoryId,
            activeCategoryIds,
            categoryNames,
            sortBy: data.sortBy,
            limit: remaining,
            offset: 0,
            excludeIds: seenIds,
          });
          const merged = [...ftsProducts, ...fuzzy.products];
          const total = ftsProducts.length + fuzzy.total;
          const nextOffset = merged.length < total ? merged.length : null;
          return { products: merged, total, nextOffset };
        }

        let total: number;
        if (!ftsQuery) {
          total = trimmedCategoryId
            ? (categoryEntryById.get(trimmedCategoryId)?.totalCount ?? 0)
            : categorySummary.activeTotalCount;
        } else {
          const countRow = await db
            .prepare(`SELECT COUNT(*) AS total ${fromSql} ${whereSql}`)
            .bind(...values)
            .first<{ total: number }>();
          total = Number(countRow?.total ?? 0);
        }

        const nextOffset =
          data.offset + ftsProducts.length < total ? data.offset + ftsProducts.length : null;
        return { products: ftsProducts, total, nextOffset };
      };

      if (!trimmedQuery && data.offset <= 384) {
        return await getCachedCatalogValue(
          `shop:v1:${trimmedCategoryId ?? "all"}:${data.sortBy}:${data.limit}:${data.offset}`,
          executeQuery,
        );
      }

      if (trimmedQuery && data.offset === 0) {
        return await getCachedCatalogValue(
          `search:v2:${trimmedCategoryId ?? "all"}:${data.sortBy}:${data.limit}:${trimmedQuery.toLocaleLowerCase()}`,
          executeQuery,
          { memoryTtlMs: 3 * 60_000, edgeTtlSeconds: 600 },
        );
      }

      return await executeQuery();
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
      const [productsRes, categorySummary] = await Promise.all([
        db
          .prepare(
            `SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image, available, stock_quantity, featured, sort_order, variants_json, created_at FROM products WHERE id IN (${placeholders}) LIMIT 100`,
          )
          .bind(...data.ids)
          .all<D1ProductRow>(),
        getCategoryIndexSummary(db),
      ]);

      const categoryMap = new Map(
        categorySummary.categories.map((c) => [c.id, { name: c.name, isActive: c.isActive }]),
      );
      return signImagePaths(
        productsRes.results.map((row) => {
          const cat = categoryMap.get(row.category_id);
          const mapped = mapProductRow(row, cat?.name ?? "");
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
    const result = await deductOrderStockInDb(db, data);
    if (result.deducted) {
      await invalidateCatalogCache();
    }
    return result;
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
