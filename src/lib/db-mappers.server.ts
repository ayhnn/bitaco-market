import {
  parseHomeSectionsConfig,
  parseProductVariants,
  type Category,
  type HeroAccentColor,
  type HeroOverlayStrength,
  type HeroSlide,
  type HeroTextAlign,
  type Product,
  type PromoAccentColor,
  type PromoOffer,
  type StoreSettings,
} from "@/data/products";
import { SEED_SETTINGS } from "@/data/storefront-defaults";

export interface D1CategoryRow {
  id: string;
  name: string;
  description: string;
  image: string;
  sort_order: number;
  is_active: number;
}

export interface D1ProductRow {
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

export interface D1SettingsRow {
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
  home_sections_json?: string | null;
}

export interface D1HeroSlideRow {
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

export interface D1PromoOfferRow {
  id: string;
  eyebrow: string;
  product_id: string;
  custom_title: string;
  cta_label: string;
  accent_color: string;
  sort_order: number;
  is_active: number;
}

export function mapCategoryRow(row: D1CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
  };
}

export function mapProductRow(row: D1ProductRow, categoryName: string): Product {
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

export function mapSettingsRow(row: D1SettingsRow | null | undefined): StoreSettings {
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
    deliveryOpen:
      row.delivery_open === null || row.delivery_open === undefined
        ? true
        : Boolean(row.delivery_open),
    deliveryClosedNote: row.delivery_closed_note ?? "",
    freeDeliveryThresholdIqd:
      row.free_delivery_threshold_iqd === null || row.free_delivery_threshold_iqd === undefined
        ? null
        : Number(row.free_delivery_threshold_iqd),
    homeSections: parseHomeSectionsConfig(row.home_sections_json),
  };
}

export function mapHeroSlideRow(row: D1HeroSlideRow): HeroSlide {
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

export function mapPromoOfferRow(row: D1PromoOfferRow): PromoOffer {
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
