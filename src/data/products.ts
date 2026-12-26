import heroBasketImg from "@/assets/images/hero_basket_green_1797437956636.webp";
import heroMarketImg from "@/assets/hero-market.webp";
import tomatoesImg from "@/assets/prod-tomatoes.webp";
import pomegranatesImg from "@/assets/prod-pomegranates.webp";
import cucumbersImg from "@/assets/prod-cucumbers.webp";
import riceImg from "@/assets/prod-rice.webp";
import oliveOilImg from "@/assets/prod-olive-oil.webp";
import lentilsImg from "@/assets/prod-lentils.webp";
import labnehImg from "@/assets/prod-labneh.webp";
import samoonImg from "@/assets/prod-samoon.webp";
import teaImg from "@/assets/prod-tea.webp";
import coffeeImg from "@/assets/prod-coffee.webp";
import dishSoapImg from "@/assets/prod-dish-soap.webp";
import paperTowelsImg from "@/assets/prod-paper-towels.webp";
import redApplesImg from "@/assets/images/prod_red_apples_1797439065487.webp";
import brownEggsImg from "@/assets/images/prod_brown_eggs_1797439066237.webp";
import whiteChickpeasImg from "@/assets/images/prod_white_chickpeas_1797439067898.webp";
import freshMilkImg from "@/assets/images/prod_fresh_milk_1797439068019.webp";
import halloumiCheeseImg from "@/assets/images/prod_halloumi_cheese_1797439068576.webp";
import mountainHoneyImg from "@/assets/images/prod_mountain_honey_1797439069372.webp";
import romaineLettuceImg from "@/assets/prod-romaine-lettuce.webp";
import bellPeppersImg from "@/assets/prod-bell-peppers.webp";
import { BUNDLED_PRODUCT_LOCAL_IMAGES } from "@/data/local-images";
import { CATEGORY_LOCAL_IMAGES } from "@/data/category-images";

export interface Category {
  id: string;
  name: string;
  description: string;
  image: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
  sampleImages?: string[];
}

export interface ProductVariant {
  id: string;
  unit: string;
  priceIqd: number;
  originalPriceIqd?: number | null;
  stockQuantity: number | null;
}

export interface Product {
  id: string;
  name: string;
  unit: string;
  categoryId: string;
  category: string;
  priceIqd: number;
  originalPriceIqd?: number | null;
  description: string;
  image: string;
  available: boolean;
  stockQuantity: number | null;
  featured: boolean;
  sortOrder: number;
  variants?: ProductVariant[];
  createdAt?: string;
}

export interface HomeSectionsConfig {
  showDeals: boolean;
  showBudget: boolean;
  budgetMaxIqd: number;
  showCategoryShelves: boolean;
  categoryShelfIds: string[];
  categoryShelfLimit: number;
  productsPerShelf: number;
  showExplore: boolean;
  showPopularTab: boolean;
  showDealsTab: boolean;
  showNewTab: boolean;
  showBudgetTab: boolean;
}

export const DEFAULT_HOME_SECTIONS: HomeSectionsConfig = {
  showDeals: true,
  showBudget: true,
  budgetMaxIqd: 1000,
  showCategoryShelves: true,
  categoryShelfIds: [],
  categoryShelfLimit: 10,
  productsPerShelf: 10,
  showExplore: true,
  showPopularTab: true,
  showDealsTab: true,
  showNewTab: true,
  showBudgetTab: true,
};

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function parseHomeSectionsConfig(raw: unknown): HomeSectionsConfig {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "{}") return { ...DEFAULT_HOME_SECTIONS, categoryShelfIds: [] };
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { ...DEFAULT_HOME_SECTIONS, categoryShelfIds: [] };
    }
  }
  if (!parsed || typeof parsed !== "object") {
    return { ...DEFAULT_HOME_SECTIONS, categoryShelfIds: [] };
  }
  const obj = parsed as Partial<Record<keyof HomeSectionsConfig, unknown>>;
  const rawIds = Array.isArray(obj.categoryShelfIds) ? obj.categoryShelfIds : [];
  const seen = new Set<string>();
  const categoryShelfIds: string[] = [];
  for (const entry of rawIds) {
    if (typeof entry !== "string") continue;
    const clean = entry.trim().toLowerCase();
    if (!clean || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(clean) || seen.has(clean)) continue;
    seen.add(clean);
    categoryShelfIds.push(clean);
    if (categoryShelfIds.length >= 20) break;
  }

  return {
    showDeals: typeof obj.showDeals === "boolean" ? obj.showDeals : DEFAULT_HOME_SECTIONS.showDeals,
    showBudget:
      typeof obj.showBudget === "boolean" ? obj.showBudget : DEFAULT_HOME_SECTIONS.showBudget,
    budgetMaxIqd: clampInt(obj.budgetMaxIqd, DEFAULT_HOME_SECTIONS.budgetMaxIqd, 250, 100_000),
    showCategoryShelves:
      typeof obj.showCategoryShelves === "boolean"
        ? obj.showCategoryShelves
        : DEFAULT_HOME_SECTIONS.showCategoryShelves,
    categoryShelfIds,
    categoryShelfLimit: clampInt(
      obj.categoryShelfLimit,
      DEFAULT_HOME_SECTIONS.categoryShelfLimit,
      1,
      20,
    ),
    productsPerShelf: clampInt(obj.productsPerShelf, DEFAULT_HOME_SECTIONS.productsPerShelf, 4, 16),
    showExplore:
      typeof obj.showExplore === "boolean" ? obj.showExplore : DEFAULT_HOME_SECTIONS.showExplore,
    showPopularTab:
      typeof obj.showPopularTab === "boolean"
        ? obj.showPopularTab
        : DEFAULT_HOME_SECTIONS.showPopularTab,
    showDealsTab:
      typeof obj.showDealsTab === "boolean" ? obj.showDealsTab : DEFAULT_HOME_SECTIONS.showDealsTab,
    showNewTab:
      typeof obj.showNewTab === "boolean" ? obj.showNewTab : DEFAULT_HOME_SECTIONS.showNewTab,
    showBudgetTab:
      typeof obj.showBudgetTab === "boolean"
        ? obj.showBudgetTab
        : DEFAULT_HOME_SECTIONS.showBudgetTab,
  };
}

export interface HomeCategoryShelf {
  categoryId: string;
  products: Product[];
}

export interface HomeShelvesData {
  deals: Product[];
  budget: Product[];
  categoryShelves: HomeCategoryShelf[];
  newArrivals: Product[];
  popular: Product[];
}

export interface StoreSettings {
  whatsappNumber: string;
  deliveryFeeIqd: number | null;
  deliveryZones: string;
  minimumOrderIqd: number;
  deliveryWindow: string;
  storePhone: string;
  storeAddress: string;
  openingHours: string;
  deliveryOpen?: boolean;
  deliveryClosedNote?: string;
  freeDeliveryThresholdIqd?: number | null;
  homeSections?: HomeSectionsConfig;
}

export type HeroAccentColor = "lime" | "amber" | "emerald" | "white";
export type HeroOverlayStrength = "light" | "medium" | "dark";
export type HeroTextAlign = "start" | "center";

export interface HeroSlide {
  id: string;
  badgeText: string;
  titleTop: string;
  titleAccent: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  image: string;
  accentColor: HeroAccentColor;
  overlayStrength: HeroOverlayStrength;
  textAlign: HeroTextAlign;
  sortOrder: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export type PromoAccentColor = "lime" | "amber" | "emerald";

export interface PromoOffer {
  id: string;
  eyebrow: string;
  productId: string;
  customTitle: string;
  ctaLabel: string;
  accentColor: PromoAccentColor;
  sortOrder: number;
  isActive: boolean;
}

export interface StorefrontData {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  heroSlides?: HeroSlide[];
  promoOffers?: PromoOffer[];
  homeShelves?: HomeShelvesData;
}

const LOCAL_IMAGES: Record<string, string> = {
  "hero-basket.jpg": heroBasketImg,
  "hero-market.jpg": heroMarketImg,
  "prod-tomatoes.jpg": tomatoesImg,
  "prod-pomegranates.jpg": pomegranatesImg,
  "prod-cucumbers.jpg": cucumbersImg,
  "prod-rice.jpg": riceImg,
  "prod-olive-oil.jpg": oliveOilImg,
  "prod-lentils.jpg": lentilsImg,
  "prod-labneh.jpg": labnehImg,
  "prod-samoon.jpg": samoonImg,
  "prod-tea.jpg": teaImg,
  "prod-coffee.jpg": coffeeImg,
  "prod-dish-soap.jpg": dishSoapImg,
  "prod-paper-towels.jpg": paperTowelsImg,
  "prod-red-apples.jpg": redApplesImg,
  "prod-brown-eggs.jpg": brownEggsImg,
  "prod-white-chickpeas.jpg": whiteChickpeasImg,
  "prod-fresh-milk.jpg": freshMilkImg,
  "prod-halloumi-cheese.jpg": halloumiCheeseImg,
  "prod-mountain-honey.jpg": mountainHoneyImg,
  "prod-romaine-lettuce.jpg": romaineLettuceImg,
  "prod-bell-peppers.jpg": bellPeppersImg,
  ...BUNDLED_PRODUCT_LOCAL_IMAGES,
  ...CATEGORY_LOCAL_IMAGES,
};

export function resolveProductImage(image: string): string {
  if (!image) return heroMarketImg;
  if (image.startsWith("local:")) {
    return LOCAL_IMAGES[image.slice(6)] ?? heroMarketImg;
  }
  if (
    image.startsWith("http://") ||
    image.startsWith("https://") ||
    image.startsWith("/") ||
    image.startsWith("data:") ||
    image.startsWith("blob:")
  ) {
    return image;
  }
  const encoded = image
    .replace(/^\/+/, "")
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `/api/images/${encoded}`;
}

export function formatIqd(amount: number, locale: "en" | "ku" | "ar" = "en"): string {
  void locale;
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function getDiscountPercentage(product: {
  priceIqd: number;
  originalPriceIqd?: number | null;
}): number | null {
  const originalPrice = product.originalPriceIqd;
  if (originalPrice == null || originalPrice <= product.priceIqd) return null;
  return Math.max(1, Math.round(((originalPrice - product.priceIqd) / originalPrice) * 100));
}

export function isProductOrderable(product: {
  available: boolean;
  stockQuantity: number | null;
}): boolean {
  return product.available && product.stockQuantity !== 0;
}

export function maxProductQuantity(product: { stockQuantity: number | null }): number {
  return Math.max(1, Math.min(99, product.stockQuantity ?? 99));
}

export function parseProductVariants(raw: unknown): ProductVariant[] {
  if (!raw) return [];
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "[]") return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const variants: ProductVariant[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const v = item as Partial<ProductVariant>;
    if (
      typeof v.id === "string" &&
      v.id.trim().length > 0 &&
      typeof v.unit === "string" &&
      v.unit.trim().length > 0 &&
      typeof v.priceIqd === "number" &&
      Number.isFinite(v.priceIqd) &&
      v.priceIqd >= 0
    ) {
      const original =
        typeof v.originalPriceIqd === "number" &&
        Number.isFinite(v.originalPriceIqd) &&
        v.originalPriceIqd > v.priceIqd
          ? Math.round(v.originalPriceIqd)
          : null;
      const stock =
        typeof v.stockQuantity === "number" &&
        Number.isFinite(v.stockQuantity) &&
        v.stockQuantity >= 0
          ? Math.floor(v.stockQuantity)
          : null;
      variants.push({
        id: v.id.trim().slice(0, 60),
        unit: v.unit.trim().slice(0, 40),
        priceIqd: Math.round(v.priceIqd),
        originalPriceIqd: original,
        stockQuantity: stock,
      });
    }
  }
  return variants.slice(0, 12);
}

export function getProductCartKey(productId: string, variantId?: string): string {
  return variantId ? `${productId}::${variantId}` : productId;
}

export function resolveProductVariant(product: Product, variantId?: string): Product {
  const variants = product.variants ?? [];
  if (variants.length === 0) return product;
  const selected =
    (variantId ? variants.find((v) => v.id === variantId) : variants[0]) ?? variants[0];
  if (!selected) return product;
  return {
    ...product,
    unit: selected.unit,
    priceIqd: selected.priceIqd,
    originalPriceIqd: selected.originalPriceIqd ?? null,
    stockQuantity: selected.stockQuantity ?? product.stockQuantity,
  };
}

export function getEffectiveDeliveryFee(
  subtotalIqd: number,
  settings: Pick<StoreSettings, "deliveryFeeIqd" | "freeDeliveryThresholdIqd">,
): { feeIqd: number | null; isFreeByThreshold: boolean } {
  const threshold = settings.freeDeliveryThresholdIqd ?? null;
  if (threshold !== null && threshold > 0 && subtotalIqd >= threshold) {
    return { feeIqd: 0, isFreeByThreshold: true };
  }
  return { feeIqd: settings.deliveryFeeIqd, isFreeByThreshold: false };
}

// Public store contact used until the admin settings record is configured.
export const DEFAULT_STORE_WHATSAPP = "9647507932851";
