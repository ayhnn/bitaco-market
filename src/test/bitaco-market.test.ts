import { describe, expect, it } from "vitest";
import { getMarketSourceUrlByR2Key } from "@/data/market-products";
import {
  formatIqd,
  getDiscountPercentage,
  getEffectiveDeliveryFee,
  getProductCartKey,
  parseProductVariants,
  resolveProductImage,
  resolveProductVariant,
  type Product,
} from "@/data/products";
import {
  SEED_CATEGORIES,
  SEED_HERO_SLIDES,
  SEED_PRODUCTS,
  SEED_PROMO_OFFERS,
} from "@/lib/catalog-seed";
import {
  bulkDiscountInputSchema,
  bulkManageProductsSchema,
  bulkQuickUpdateProductsSchema,
  clearBulkDiscountsInputSchema,
  heroSlideInputSchema,
  productDiscountInputSchema,
  promoOfferInputSchema,
  quickUpdateProductFlagsSchema,
  settingsInputSchema,
} from "@/lib/admin.functions";
import { calculateSubtotal, generateOrderCode, calculateOrderTotal } from "@/lib/cart";
import { checkoutSchema } from "@/lib/checkout-schema";
import { reconcileCheckoutCart } from "@/lib/checkout-reconciliation";
import { matchesCatalogSearch } from "@/lib/catalog-search";
import {
  createAdminToken,
  hashAdminPassword,
  verifyAdminLogin,
  verifyAdminPasswordHash,
  verifyAdminToken,
} from "@/lib/admin-auth.server";
import { adminTranslations, formatAdminMessage } from "@/lib/admin-i18n";
import {
  getCachedCatalogValue,
  invalidateCatalogCache,
  setCatalogCachingForTests,
} from "@/lib/catalog-cache.server";
import { formatR2PublicUrl, getD1, getR2, sanitizeImageObjectKey } from "@/lib/cloudflare.server";
import { localizeCategoryName, localizeProductName, localizeUnit } from "@/lib/i18n";
import { detectImageMimeType, matchesImageMagicBytes } from "@/lib/image-validation";
import {
  buildOrderMessage,
  buildWhatsAppUrl,
  isValidWhatsappNumber,
  normalizeWhatsappNumber,
} from "@/lib/whatsapp";
import { computeDeductedProductStock } from "@/lib/stock-deduction";
import { deductOrderStockInDb } from "@/lib/stock-deduction.server";
import { listOrdersFromDb, recordOrderInDb } from "@/lib/orders.server";

const product: Product = {
  id: "veg-tomatoes",
  name: "Duhok Mountain Tomatoes",
  unit: "1 kg",
  categoryId: "fresh-produce",
  category: "Fruits, Vegetables & Greens",
  priceIqd: 1500,
  description: "Fresh tomatoes.",
  image: "local:prod-tomatoes.jpg",
  available: true,
  stockQuantity: 20,
  featured: true,
  sortOrder: 10,
};

describe("Bitaco Market storefront rules", () => {
  it("formats prices as grouped whole numbers without currency labels", () => {
    expect(formatIqd(2500)).toBe("2,500");
    expect(formatIqd(1750)).toBe("1,750");
    expect(formatIqd(10000)).toBe("10,000");
    expect(formatIqd(25000)).toBe("25,000");
    expect(formatIqd(1500.4, "ar")).toBe("1,500");
  });

  it("calculates a discount only when an original price is higher", () => {
    expect(getDiscountPercentage({ ...product, priceIqd: 1750, originalPriceIqd: 2500 })).toBe(30);
    expect(getDiscountPercentage(product)).toBeNull();
    expect(getDiscountPercentage({ ...product, originalPriceIqd: product.priceIqd })).toBeNull();
  });

  it("normalizes Arabic-script search and tolerates a one-character typo", () => {
    const kurdishProduct = { ...product, name: "کەلار تۆماتە", category: "خواردەمەنی" };
    expect(matchesCatalogSearch(kurdishProduct, "كەلار")).toBe(true);
    expect(matchesCatalogSearch(product, "tomatoe")).toBe(true);
    expect(matchesCatalogSearch(product, "تەماتە")).toBe(true);
    expect(matchesCatalogSearch(product, "طماطم")).toBe(true);
    expect(matchesCatalogSearch(product, "not-a-match")).toBe(false);
  });

  it("calculates cart subtotal and delivery total accurately", () => {
    const subtotal = calculateSubtotal([
      { product, quantity: 2 },
      { product: { ...product, id: "rice", priceIqd: 11500 }, quantity: 1 },
    ]);
    expect(subtotal).toBe(14500);
    expect(calculateOrderTotal(subtotal, 2500)).toBe(17000);
    expect(calculateOrderTotal(subtotal, null)).toBe(subtotal);
  });

  it("generates a 4-digit numeric order reference", () => {
    for (let i = 0; i < 30; i++) {
      const code = generateOrderCode();
      expect(code).toMatch(/^\d{4}$/);
      expect(Number(code)).toBeGreaterThanOrEqual(1000);
      expect(Number(code)).toBeLessThanOrEqual(9999);
    }
  });

  it("validates Iraqi customer phone numbers and normalizes them", () => {
    expect(isValidWhatsappNumber("+964 750 793 2851")).toBe(true);
    expect(normalizeWhatsappNumber("00964 750 793 2851")).toBe("9647507932851");
    expect(isValidWhatsappNumber("12345")).toBe(false);
  });

  it("creates an encoded WhatsApp message with order details and COD", () => {
    const order = {
      code: "4812",
      customer: {
        customerName: "Karwan Ali",
        phoneNumber: "0750 123 4567",
        deliveryAddress: "KRO Road, Building 4, Duhok",
      },
      items: [{ product, quantity: 2 }],
      subtotalIqd: 3000,
      deliveryFeeIqd: 2500,
      totalIqd: 5500,
    };
    const message = buildOrderMessage(order);
    expect(message).toContain("Order code: #4812");
    expect(message).toContain("Cash on delivery");
    expect(message).toContain("Duhok Mountain Tomatoes");
    expect(message).toContain("Total: 5,500");
    const url = buildWhatsAppUrl("+964 750 793 2851", message);
    expect(url).toContain("https://wa.me/9647507932851?text=");
    expect(decodeURIComponent(url.split("?text=")[1]!)).toBe(message);
  });

  it("refreshes cart prices and requires review when the catalog price changes", () => {
    const currentProduct = { ...product, priceIqd: 1800 };
    const result = reconcileCheckoutCart([{ product, quantity: 2 }], [currentProduct]);
    expect(result.hasChanges).toBe(true);
    expect(result.priceChangedProductNames).toEqual([product.name]);
    expect(result.items[0]?.product.priceIqd).toBe(1800);
    expect(result.items[0]?.quantity).toBe(2);
  });

  it("removes unavailable or deleted products and caps quantities to current stock", () => {
    const unavailable = { ...product, id: "unavailable", name: "Unavailable", available: false };
    const lowStock = { ...product, id: "low-stock", name: "Low Stock", stockQuantity: 2 };
    const deleted = { ...product, id: "deleted", name: "Deleted" };
    const result = reconcileCheckoutCart(
      [
        { product: unavailable, quantity: 1 },
        { product: lowStock, quantity: 5 },
        { product: deleted, quantity: 1 },
      ],
      [unavailable, lowStock],
    );
    expect(result.hasChanges).toBe(true);
    expect(result.unavailableProductNames).toEqual(["Unavailable"]);
    expect(result.missingProductNames).toEqual(["Deleted"]);
    expect(result.quantityAdjustedProductNames).toEqual(["Low Stock"]);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.quantity).toBe(2);
  });

  it("uses current catalog records when checkout-relevant values are unchanged", () => {
    const currentProduct = { ...product, name: "Updated product description" };
    const result = reconcileCheckoutCart([{ product, quantity: 2 }], [currentProduct]);
    expect(result.hasChanges).toBe(false);
    expect(result.items[0]?.product).toBe(currentProduct);
  });

  it("validates required checkout fields for COD", () => {
    const invalid = checkoutSchema.safeParse({
      customerName: "",
      phoneNumber: "123",
      deliveryAddress: "Duhok",
    });
    expect(invalid.success).toBe(false);

    const valid = checkoutSchema.safeParse({
      customerName: "Karwan Ali",
      phoneNumber: "+964 750 000 0000",
      deliveryAddress: "KRO Road, Building 4, near Central Park, Duhok",
    });
    expect(valid.success).toBe(true);
  });

  it("provides 2,426 deduplicated grocery products across 16 consolidated categories without pack variants", async () => {
    expect(SEED_CATEGORIES.length).toBe(16);
    expect(SEED_PRODUCTS.length).toBe(2426);

    const seenKeys = new Set<string>();
    const categoryIds = new Set(SEED_CATEGORIES.map((c) => c.id));
    expect(categoryIds.has("fresh-produce")).toBe(true);
    expect(categoryIds.has("vegetables")).toBe(false);
    expect(categoryIds.has("fresh-herbs-greens")).toBe(false);
    expect(categoryIds.has("fruits")).toBe(false);
    expect(categoryIds.has("ice-cream-desserts")).toBe(false);
    expect(categoryIds.has("water-mineral")).toBe(false);
    expect(categoryIds.has("honey-breakfast")).toBe(false);
    expect(categoryIds.has("canned-pickles")).toBe(false);
    expect(categoryIds.has("sauces-condiments")).toBe(false);
    expect(categoryIds.has("nuts-dried-fruit")).toBe(false);
    expect(categoryIds.has("snacks-sweets")).toBe(false);
    expect(categoryIds.has("candy-gum")).toBe(false);

    for (const item of SEED_PRODUCTS) {
      expect(categoryIds.has(item.categoryId)).toBe(true);
      const tokenKey = `${item.name
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .trim()
        .split(/\s+/)
        .sort()
        .join(" ")}|${item.unit.trim().toLowerCase()}`;
      expect(seenKeys.has(tokenKey)).toBe(false);
      seenKeys.add(tokenKey);

      expect(item.variants?.length ?? 0).toBe(0);
      expect(item.priceIqd).toBeGreaterThan(0);
      expect(item.stockQuantity).not.toBeNull();
      expect(item.stockQuantity!).toBeGreaterThan(0);
      expect(
        item.image.startsWith("local:") ||
          item.image.startsWith("products/") ||
          item.image.startsWith("https://"),
      ).toBe(true);
      expect(resolveProductImage(item.image)).toBeTruthy();
      if (item.id.startsWith("bm-")) {
        expect(item.image.startsWith("products/bm-")).toBe(true);
        expect(resolveProductImage(item.image)).toBe(`/api/images/${item.image}`);
        expect(getMarketSourceUrlByR2Key(item.image)).toMatch(/^https:\/\//);
      } else {
        expect(localizeProductName(item.id, item.name, "ku")).not.toBe(item.name);
        expect(localizeProductName(item.id, item.name, "ar")).not.toBe(item.name);
      }
      expect(localizeUnit(item.unit, "ku")).not.toBe(item.unit);
      expect(localizeUnit(item.unit, "ar")).not.toBe(item.unit);
    }

    for (const cat of SEED_CATEGORIES) {
      expect(localizeCategoryName(cat.id, cat.name, "ku")).not.toBe(cat.name);
      expect(localizeCategoryName(cat.id, cat.name, "ar")).not.toBe(cat.name);
    }

    const db = await getD1();
    const countRow = await db
      .prepare(
        "SELECT COUNT(*) as total FROM products WHERE category_id IN (SELECT id FROM categories WHERE is_active = 1)",
      )
      .first<{ total: number }>();
    expect(Number(countRow?.total)).toBe(2426);

    const activeCategoryRows = await db
      .prepare("SELECT id, COUNT(*) as cnt FROM products GROUP BY category_id")
      .all<{ id: string; cnt: number }>();
    expect(activeCategoryRows.results.length).toBe(16);
    for (const row of activeCategoryRows.results) {
      expect(Number(row.cnt)).toBeGreaterThan(0);
    }

    const chipsRow = await db
      .prepare("SELECT category_id FROM products WHERE id = 'doritos-taco-21g'")
      .first<{ category_id: string }>();
    expect(chipsRow?.category_id).toBe("chips-snacks");

    const chocoRow = await db
      .prepare("SELECT category_id FROM products WHERE id = 'ulker-albeni-bar-25g'")
      .first<{ category_id: string }>();
    expect(chocoRow?.category_id).toBe("chocolate-bars");

    const splitPringles165 = await db
      .prepare("SELECT id, variants_json FROM products WHERE id = 'pringles-salt-vinegar-165g'")
      .first<{ id: string; variants_json: string | null }>();
    expect(splitPringles165?.variants_json).toBe("[]");

    const splitPringles40 = await db
      .prepare(
        "SELECT id, category_id, variants_json FROM products WHERE id = 'pringles-salt-vinegar-40g'",
      )
      .first<{ id: string; category_id: string; variants_json: string | null }>();
    expect(splitPringles40?.category_id).toBe("chips-snacks");
    expect(splitPringles40?.variants_json).toBe("[]");

    const frozenRow = await db
      .prepare("SELECT category_id, image FROM products WHERE id = 'bm-2318474'")
      .first<{ category_id: string; image: string }>();
    expect(frozenRow?.category_id).toBe("frozen-meats");
    expect(frozenRow?.image.startsWith("products/bm-")).toBe(true);

    // Verify miscategorized product fixes
    const fixedRows = await db
      .prepare(
        "SELECT id, category_id FROM products WHERE id IN ('bm-2338090', 'bm-2329450', 'bm-2418823', 'bm-2318371', 'bm-2427304', 'bm-2338205', 'bm-2437864', 'bm-2318903', 'bm-2425292')",
      )
      .all<{ id: string; category_id: string }>();
    const fixedMap = new Map(fixedRows.results.map((r) => [r.id, r.category_id]));
    expect(fixedMap.get("bm-2338090")).toBe("frozen-meats");
    expect(fixedMap.get("bm-2329450")).toBe("dairy-bakery");
    expect(fixedMap.get("bm-2418823")).toBe("spices-seasonings");
    expect(fixedMap.get("bm-2318371")).toBe("tea-coffee");
    expect(fixedMap.get("bm-2427304")).toBe("beverages");
    expect(fixedMap.get("bm-2338205")).toBe("dairy-bakery");
    expect(fixedMap.get("bm-2437864")).toBe("dairy-bakery");
    expect(fixedMap.get("bm-2318903")).toBe("household");
    expect(fixedMap.get("bm-2425292")).toBe("household");
  });

  it("resolves Cloudflare R2 object keys safely and verifies image magic bytes", () => {
    expect(formatR2PublicUrl("products/apple.webp")).toBe("/api/images/products/apple.webp");
    expect(resolveProductImage("products/apple.webp")).toBe("/api/images/products/apple.webp");
    expect(getMarketSourceUrlByR2Key("categories/frozen-meats.jpg")).toMatch(/^https:\/\//);
    expect(getMarketSourceUrlByR2Key("products/does-not-exist.jpg")).toBeNull();
    expect(() => sanitizeImageObjectKey("../secret")).toThrow();

    const validWebp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const spoofedSvg = new TextEncoder().encode("<svg><script>alert(1)</script></svg>");

    expect(matchesImageMagicBytes(validWebp, "image/webp")).toBe(true);
    expect(matchesImageMagicBytes(validJpeg, "image/jpeg")).toBe(true);
    expect(matchesImageMagicBytes(validPng, "image/png")).toBe(true);
    expect(matchesImageMagicBytes(spoofedSvg, "image/webp")).toBe(false);
    expect(matchesImageMagicBytes(spoofedSvg, "image/png")).toBe(false);
    expect(matchesImageMagicBytes(validPng, "image/svg+xml")).toBe(false);

    expect(detectImageMimeType(validWebp)).toBe("image/webp");
    expect(detectImageMimeType(validJpeg)).toBe("image/jpeg");
    expect(detectImageMimeType(validPng)).toBe("image/png");
    expect(detectImageMimeType(spoofedSvg)).toBeNull();
  });

  it("hashes and verifies admin credentials and environment login securely", async () => {
    const hashed = await hashAdminPassword("StrongAdminPass123!");
    expect(await verifyAdminPasswordHash("StrongAdminPass123!", hashed)).toBe(true);
    expect(await verifyAdminPasswordHash("WrongPassword", hashed)).toBe(false);

    const token = await createAdminToken("admin@bitacomarket.iq");
    const verified = await verifyAdminToken(token);
    expect(verified?.email).toBe("admin@bitacomarket.iq");
    expect(verified?.role).toBe("admin");

    const previousPassword = process.env["ADMIN_PASSWORD"];
    process.env["ADMIN_PASSWORD"] = "EnvSecretPassword2026!";
    try {
      const loginToken = await verifyAdminLogin("admin@bitacomarket.iq", "EnvSecretPassword2026!");
      const loginPayload = await verifyAdminToken(loginToken);
      expect(loginPayload?.email).toBe("admin@bitacomarket.iq");
      await expect(verifyAdminLogin("admin@bitacomarket.iq", "wrong")).rejects.toThrow();
    } finally {
      if (previousPassword === undefined) {
        delete process.env["ADMIN_PASSWORD"];
      } else {
        process.env["ADMIN_PASSWORD"] = previousPassword;
      }
    }
  });

  it("provides complete English, Kurdish, and Arabic translations for all admin keys", () => {
    const enKeys = Object.keys(adminTranslations.en) as Array<keyof typeof adminTranslations.en>;
    for (const key of enKeys) {
      expect(adminTranslations.en[key].trim().length).toBeGreaterThan(0);
      expect(adminTranslations.ku[key].trim().length).toBeGreaterThan(0);
      expect(adminTranslations.ar[key].trim().length).toBeGreaterThan(0);
    }
    expect(formatAdminMessage("en", "productsCount", { count: 20 })).toBe("20 products");
    expect(formatAdminMessage("ku", "productsCount", { count: 20 })).toBe("20 بەرهەم");
    expect(formatAdminMessage("ar", "productsCount", { count: 20 })).toBe("20 منتجًا");
  });

  it("seeds 3 hero carousel slides in D1 and validates hero slide admin payloads", async () => {
    expect(SEED_HERO_SLIDES.length).toBe(3);
    expect(resolveProductImage("local:hero-basket.jpg")).toBeTruthy();
    expect(resolveProductImage("local:hero-market.jpg")).toBeTruthy();

    const db = await getD1();
    const countRow = await db
      .prepare("SELECT COUNT(*) as total FROM hero_slides WHERE is_active = 1")
      .first<{ total: number }>();
    expect(Number(countRow?.total)).toBe(3);

    const validSlide = heroSlideInputSchema.safeParse({
      id: "weekend-produce-offer",
      badgeText: "Weekend Special",
      titleTop: "Fresh Duhok",
      titleAccent: "Harvest Box",
      subtitle: "Delivered cold across Duhok.",
      ctaLabel: "Shop Produce",
      ctaHref: "/shop?category=fresh-produce",
      image: "local:hero-basket.jpg",
      accentColor: "lime",
      overlayStrength: "medium",
      textAlign: "start",
      sortOrder: 10,
      isActive: true,
      startsAt: null,
      endsAt: "",
    });
    expect(validSlide.success).toBe(true);
    if (validSlide.success) {
      expect(validSlide.data.endsAt).toBeNull();
    }

    const invalidHref = heroSlideInputSchema.safeParse({
      id: "bad-link",
      badgeText: "",
      titleTop: "Invalid Banner",
      titleAccent: "",
      subtitle: "",
      ctaLabel: "Go",
      ctaHref: "javascript:alert(1)",
      image: "local:hero-basket.jpg",
      accentColor: "lime",
      overlayStrength: "medium",
      textAlign: "start",
      sortOrder: 20,
      isActive: true,
      startsAt: null,
      endsAt: null,
    });
    expect(invalidHref.success).toBe(false);
  });

  it("seeds 1 homepage promo offer card in D1 and validates promo card admin payloads", async () => {
    expect(SEED_PROMO_OFFERS.length).toBe(1);

    const db = await getD1();
    const countRow = await db
      .prepare("SELECT COUNT(*) as total FROM promo_offers WHERE is_active = 1")
      .first<{ total: number }>();
    expect(Number(countRow?.total)).toBe(1);

    const validOffer = promoOfferInputSchema.safeParse({
      id: "fresh-picks-tomatoes",
      eyebrow: "Weekend Offer",
      productId: "veg-tomatoes",
      customTitle: "",
      ctaLabel: "Shop now",
      accentColor: "amber",
      sortOrder: 10,
      isActive: true,
    });
    expect(validOffer.success).toBe(true);

    const invalidOffer = promoOfferInputSchema.safeParse({
      id: "Invalid ID!",
      eyebrow: "Fresh picks",
      productId: "veg-tomatoes",
      customTitle: "",
      ctaLabel: "Shop now",
      accentColor: "lime",
      sortOrder: 10,
      isActive: true,
    });
    expect(invalidOffer.success).toBe(false);
  });

  it("validates single-product discounts, bulk campaigns, and quick flag updates", () => {
    expect(
      productDiscountInputSchema.safeParse({
        id: "veg-tomatoes",
        priceIqd: 1200,
        originalPriceIqd: 1500,
      }).success,
    ).toBe(true);

    expect(
      productDiscountInputSchema.safeParse({
        id: "veg-tomatoes",
        priceIqd: 2000,
        originalPriceIqd: 1500,
      }).success,
    ).toBe(false);

    expect(
      bulkDiscountInputSchema.safeParse({
        scope: "category",
        categoryId: "fresh-produce",
        discountPercent: 20,
        roundStepIqd: "250",
      }).success,
    ).toBe(true);

    expect(
      bulkDiscountInputSchema.safeParse({
        scope: "all",
        discountPercent: 95,
        roundStepIqd: "250",
      }).success,
    ).toBe(false);

    expect(
      clearBulkDiscountsInputSchema.safeParse({
        scope: "category",
        categoryId: "fresh-produce",
        restoreOriginalPrice: true,
      }).success,
    ).toBe(true);

    expect(
      quickUpdateProductFlagsSchema.safeParse({
        id: "veg-tomatoes",
        featured: true,
        available: false,
      }).success,
    ).toBe(true);
  });

  it("parses product variants, resolves variant pricing, and computes free delivery threshold", () => {
    const variants = parseProductVariants(
      JSON.stringify([
        { id: "1kg", unit: "1 kg", priceIqd: 2500, originalPriceIqd: 3000, stockQuantity: 10 },
        { id: "5kg", unit: "5 kg", priceIqd: 11500, originalPriceIqd: null, stockQuantity: 4 },
      ]),
    );
    expect(variants).toHaveLength(2);
    expect(parseProductVariants("not-json")).toEqual([]);
    expect(getProductCartKey("kurdish-basmati-rice", "5kg")).toBe("kurdish-basmati-rice::5kg");
    expect(getProductCartKey("kurdish-basmati-rice")).toBe("kurdish-basmati-rice");

    const rice: Product = {
      ...product,
      id: "kurdish-basmati-rice",
      unit: "1 kg",
      priceIqd: 2500,
      variants,
    };
    const resolved5kg = resolveProductVariant(rice, "5kg");
    expect(resolved5kg.unit).toBe("5 kg");
    expect(resolved5kg.priceIqd).toBe(11500);
    expect(resolved5kg.stockQuantity).toBe(4);

    const feeBelow = getEffectiveDeliveryFee(15000, {
      deliveryFeeIqd: 2500,
      freeDeliveryThresholdIqd: 25000,
    });
    expect(feeBelow).toEqual({ feeIqd: 2500, isFreeByThreshold: false });

    const feeAbove = getEffectiveDeliveryFee(25000, {
      deliveryFeeIqd: 2500,
      freeDeliveryThresholdIqd: 25000,
    });
    expect(feeAbove).toEqual({ feeIqd: 0, isFreeByThreshold: true });
  });

  it("reconciles cart line items with variants against live catalog variants", () => {
    const riceCatalog: Product = {
      ...product,
      id: "kurdish-basmati-rice",
      name: "Basmati Rice",
      unit: "1 kg",
      priceIqd: 2500,
      variants: [
        { id: "1kg", unit: "1 kg", priceIqd: 2500, originalPriceIqd: null, stockQuantity: 10 },
        { id: "5kg", unit: "5 kg", priceIqd: 12000, originalPriceIqd: null, stockQuantity: 2 },
      ],
    };
    const staleCartItemProduct = resolveProductVariant(
      {
        ...riceCatalog,
        variants: [
          { id: "5kg", unit: "5 kg", priceIqd: 11000, originalPriceIqd: null, stockQuantity: 5 },
        ],
      },
      "5kg",
    );

    const result = reconcileCheckoutCart(
      [{ product: staleCartItemProduct, quantity: 4, variantId: "5kg" }],
      [riceCatalog],
    );
    expect(result.hasChanges).toBe(true);
    expect(result.priceChangedProductNames).toEqual(["Basmati Rice"]);
    expect(result.quantityAdjustedProductNames).toEqual(["Basmati Rice"]);
    expect(result.items[0]?.product.priceIqd).toBe(12000);
    expect(result.items[0]?.quantity).toBe(2);
    expect(result.items[0]?.variantId).toBe("5kg");
  });

  it("validates Excel bulk updates, bulk manage actions, extended delivery settings, and R2 bucket listing", async () => {
    expect(
      bulkQuickUpdateProductsSchema.safeParse({
        items: [
          {
            id: "veg-tomatoes",
            categoryId: "fresh-produce",
            priceIqd: 1250,
            originalPriceIqd: 1500,
            stockQuantity: 18,
            sortOrder: 10,
            available: true,
            featured: true,
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      bulkQuickUpdateProductsSchema.safeParse({
        items: [
          {
            id: "veg-tomatoes",
            priceIqd: 2000,
            originalPriceIqd: 1500,
            stockQuantity: 18,
            sortOrder: 10,
            available: true,
            featured: true,
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      bulkManageProductsSchema.safeParse({
        ids: ["veg-tomatoes", "pringles-salt-vinegar-40g"],
        action: "set-category",
        categoryId: "fresh-produce",
      }).success,
    ).toBe(true);

    expect(
      bulkManageProductsSchema.safeParse({
        ids: [],
        action: "set-available",
      }).success,
    ).toBe(false);

    const settingsParsed = settingsInputSchema.safeParse({
      whatsappNumber: "+964 750 793 2851",
      deliveryFeeIqd: 2500,
      deliveryZones: "Duhok Center, Malta",
      minimumOrderIqd: 10000,
      deliveryWindow: "Same-day delivery",
      storePhone: "+964 750 793 2851",
      storeAddress: "Duhok",
      openingHours: "8:00 AM - 10:00 PM",
      deliveryOpen: false,
      deliveryClosedNote: "Paused briefly",
      freeDeliveryThresholdIqd: 25000,
    });
    expect(settingsParsed.success).toBe(true);

    const bucket = await getR2();
    expect(typeof bucket.list).toBe("function");
    expect(typeof bucket.head).toBe("function");
    const listed = await bucket.list!({ limit: 50 });
    expect(Array.isArray(listed.objects)).toBe(true);
    const missingHead = await bucket.head!("products/definitely-missing-check.webp");
    expect(missingHead).toBeNull();
  });

  it("computes stock deductions for standard, variant, unlimited, and zero-clamped products", () => {
    const simple = computeDeductedProductStock({ stockQuantity: 5, variantsJson: "[]" }, [
      { productId: "veg-tomatoes", quantity: 3 },
    ]);
    expect(simple.changed).toBe(true);
    expect(simple.stockQuantity).toBe(2);

    const clamped = computeDeductedProductStock({ stockQuantity: 2, variantsJson: "[]" }, [
      { productId: "veg-tomatoes", quantity: 5 },
    ]);
    expect(clamped.changed).toBe(true);
    expect(clamped.stockQuantity).toBe(0);

    const unlimited = computeDeductedProductStock({ stockQuantity: null, variantsJson: "[]" }, [
      { productId: "veg-tomatoes", quantity: 4 },
    ]);
    expect(unlimited.changed).toBe(false);
    expect(unlimited.stockQuantity).toBeNull();

    const withVariants = computeDeductedProductStock(
      {
        stockQuantity: 10,
        variants: [
          { id: "1kg", unit: "1 kg", priceIqd: 2500, originalPriceIqd: null, stockQuantity: 8 },
          { id: "5kg", unit: "5 kg", priceIqd: 11500, originalPriceIqd: null, stockQuantity: 3 },
        ],
      },
      [
        { productId: "kurdish-basmati-rice", variantId: "1kg", quantity: 2 },
        { productId: "kurdish-basmati-rice", variantId: "5kg", quantity: 1 },
      ],
    );
    expect(withVariants.changed).toBe(true);
    expect(withVariants.variants[0]?.stockQuantity).toBe(6);
    expect(withVariants.variants[1]?.stockQuantity).toBe(2);
    expect(withVariants.stockQuantity).toBe(10);
  });

  it("deducts order stock in D1 idempotently when WhatsApp opens", async () => {
    const db = await getD1();
    const targetId = "veg-tomatoes";
    const before = await db
      .prepare("SELECT stock_quantity, variants_json FROM products WHERE id = ?")
      .bind(targetId)
      .first<{ stock_quantity: number | null; variants_json: string | null }>();
    expect(before).not.toBeNull();

    const orderKey = `test-deduct-${Date.now()}`;
    try {
      await db.prepare("UPDATE products SET stock_quantity = 12 WHERE id = ?").bind(targetId).run();

      const first = await deductOrderStockInDb(db, {
        orderKey,
        orderCode: "4812",
        items: [{ productId: targetId, quantity: 3 }],
      });
      expect(first.deducted).toBe(true);
      expect(first.alreadyProcessed).toBe(false);
      expect(first.updatedCount).toBe(1);

      const afterFirst = await db
        .prepare("SELECT stock_quantity FROM products WHERE id = ?")
        .bind(targetId)
        .first<{ stock_quantity: number | null }>();
      expect(afterFirst?.stock_quantity).toBe(9);

      // Re-clicking Open WhatsApp for the same order must not deduct a second time.
      const second = await deductOrderStockInDb(db, {
        orderKey,
        orderCode: "4812",
        items: [{ productId: targetId, quantity: 3 }],
      });
      expect(second.deducted).toBe(false);
      expect(second.alreadyProcessed).toBe(true);

      const afterSecond = await db
        .prepare("SELECT stock_quantity FROM products WHERE id = ?")
        .bind(targetId)
        .first<{ stock_quantity: number | null }>();
      expect(afterSecond?.stock_quantity).toBe(9);
    } finally {
      await db
        .prepare("UPDATE products SET stock_quantity = ?, variants_json = ? WHERE id = ?")
        .bind(before?.stock_quantity ?? null, before?.variants_json ?? "[]", targetId)
        .run();
      await db
        .prepare("DELETE FROM order_stock_deductions WHERE order_key = ?")
        .bind(orderKey)
        .run();
    }
  });

  it("persists orders in D1 using server-authoritative prices", async () => {
    const db = await getD1();
    const orderId = `ORD-TEST-${Date.now()}`;
    try {
      const targetRow = await db
        .prepare("SELECT price_iqd FROM products WHERE id = 'veg-tomatoes'")
        .first<{ price_iqd: number }>();
      expect(targetRow).not.toBeNull();
      const realPrice = Number(targetRow!.price_iqd);

      const saved = await recordOrderInDb(db, {
        id: orderId,
        orderCode: "7788",
        customerName: "Dara Kurdi",
        phoneNumber: "0750 111 2233",
        deliveryAddress: "Malta, Duhok",
        items: [{ productId: "veg-tomatoes", quantity: 2 }],
        source: "whatsapp",
        status: "pending",
      });
      expect(saved.ok).toBe(true);
      expect(saved.orderId).toBe(orderId);

      const listed = await listOrdersFromDb(db, 20);
      const persisted = listed.find((order) => order.id === orderId);
      expect(persisted).toBeDefined();
      expect(persisted?.subtotalIqd).toBe(realPrice * 2);
      expect(persisted?.items[0]?.priceIqd).toBe(realPrice);
    } finally {
      await db.prepare("DELETE FROM orders WHERE id = ?").bind(orderId).run();
    }
  });

  it("creates composite expression indexes, FTS5 search table/triggers, and executes index-backed query plans", async () => {
    const db = await getD1();

    const marker = await db
      .prepare("SELECT 1 AS ok FROM seed_markers WHERE key = 'd1-read-opt-v1'")
      .first<{ ok: number }>();
    expect(marker?.ok).toBe(1);

    const indexesRes = await db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type IN ('index', 'table') AND name IN ('products_created_order_idx', 'products_orderable_featured_idx', 'products_orderable_price_asc_idx', 'products_orderable_price_desc_idx', 'products_cat_orderable_featured_idx', 'products_cat_orderable_price_asc_idx', 'products_cat_orderable_price_desc_idx', 'products_fts')",
      )
      .all<{ name: string }>();
    expect(indexesRes.results.length).toBe(8);

    const allPlan = await db
      .prepare(
        `EXPLAIN QUERY PLAN
         SELECT p.id FROM products p
         ORDER BY (CASE WHEN p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0) THEN 0 ELSE 1 END) ASC, p.featured DESC, p.sort_order ASC, p.name ASC
         LIMIT 48 OFFSET 0`,
      )
      .all<{ detail: string }>();
    const allDetails = allPlan.results.map((r) => r.detail).join(" | ");
    expect(allDetails).toContain("products_orderable_featured_idx");
    expect(allDetails).not.toContain("TEMP B-TREE");

    const catPlan = await db
      .prepare(
        `EXPLAIN QUERY PLAN
         SELECT p.id FROM products p
         WHERE p.category_id = 'chips-snacks'
         ORDER BY (CASE WHEN p.available = 1 AND (p.stock_quantity IS NULL OR p.stock_quantity > 0) THEN 0 ELSE 1 END) ASC, p.price_iqd DESC, p.sort_order ASC, p.name ASC
         LIMIT 48 OFFSET 0`,
      )
      .all<{ detail: string }>();
    const catDetails = catPlan.results.map((r) => r.detail).join(" | ");
    expect(catDetails).toContain("products_cat_orderable_price_desc_idx");
    expect(catDetails).not.toContain("TEMP B-TREE");

    const ftsMatches = await db
      .prepare(
        `SELECT p.id FROM products_fts f
         INNER JOIN products p ON p.rowid = f.rowid
         WHERE products_fts MATCH '"albeni"* "25g"*'
         LIMIT 5`,
      )
      .all<{ id: string }>();
    expect(ftsMatches.results.some((row) => row.id === "ulker-albeni-bar-25g")).toBe(true);

    const tempId = `test-fts-${Date.now()}`;
    try {
      await db
        .prepare(
          "INSERT INTO products (id, category_id, name, unit, price_iqd, description, image) VALUES (?, 'chips-snacks', 'ZestUniqueCrunch99', '99 g', 1500, 'Trigger test item', '')",
        )
        .bind(tempId)
        .run();

      const afterInsert = await db
        .prepare(
          `SELECT p.id FROM products_fts f INNER JOIN products p ON p.rowid = f.rowid WHERE products_fts MATCH '"zestuniquecrunch99"*'`,
        )
        .all<{ id: string }>();
      expect(afterInsert.results.map((r) => r.id)).toEqual([tempId]);

      await db
        .prepare("UPDATE products SET name = 'ZestUpdatedCrunch88' WHERE id = ?")
        .bind(tempId)
        .run();

      const afterUpdateOld = await db
        .prepare(
          `SELECT p.id FROM products_fts f INNER JOIN products p ON p.rowid = f.rowid WHERE products_fts MATCH '"zestuniquecrunch99"*'`,
        )
        .all<{ id: string }>();
      expect(afterUpdateOld.results).toHaveLength(0);

      const afterUpdateNew = await db
        .prepare(
          `SELECT p.id FROM products_fts f INNER JOIN products p ON p.rowid = f.rowid WHERE products_fts MATCH '"zestupdatedcrunch88"*'`,
        )
        .all<{ id: string }>();
      expect(afterUpdateNew.results.map((r) => r.id)).toEqual([tempId]);
    } finally {
      await db.prepare("DELETE FROM products WHERE id = ?").bind(tempId).run();
      const afterDelete = await db
        .prepare(
          `SELECT p.id FROM products_fts f INNER JOIN products p ON p.rowid = f.rowid WHERE products_fts MATCH '"zestupdatedcrunch88"*'`,
        )
        .all<{ id: string }>();
      expect(afterDelete.results).toHaveLength(0);
    }
  });

  it("caches catalog reads and busts entries immediately on invalidation", async () => {
    setCatalogCachingForTests(true);
    try {
      let loadCalls = 0;
      const loader = async () => {
        loadCalls += 1;
        return { count: loadCalls };
      };

      const first = await getCachedCatalogValue("test-key", loader);
      const second = await getCachedCatalogValue("test-key", loader);
      expect(first).toEqual({ count: 1 });
      expect(second).toEqual({ count: 1 });
      expect(loadCalls).toBe(1);

      await invalidateCatalogCache();
      const third = await getCachedCatalogValue("test-key", loader);
      expect(third).toEqual({ count: 2 });
      expect(loadCalls).toBe(2);
    } finally {
      setCatalogCachingForTests(null);
    }
  });
});
