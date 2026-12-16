import heroBasketImg from "@/assets/images/hero_basket_green_1797437956636.jpg";
import heroMarketImg from "@/assets/hero-market.jpg";
import tomatoesImg from "@/assets/prod-tomatoes.jpg";
import pomegranatesImg from "@/assets/prod-pomegranates.jpg";
import cucumbersImg from "@/assets/prod-cucumbers.jpg";
import riceImg from "@/assets/prod-rice.jpg";
import oliveOilImg from "@/assets/prod-olive-oil.jpg";
import lentilsImg from "@/assets/prod-lentils.jpg";
import labnehImg from "@/assets/prod-labneh.jpg";
import samoonImg from "@/assets/prod-samoon.jpg";
import teaImg from "@/assets/prod-tea.jpg";
import coffeeImg from "@/assets/prod-coffee.jpg";
import dishSoapImg from "@/assets/prod-dish-soap.jpg";
import paperTowelsImg from "@/assets/prod-paper-towels.jpg";
import redApplesImg from "@/assets/images/prod_red_apples_1797439065487.jpg";
import brownEggsImg from "@/assets/images/prod_brown_eggs_1797439066237.jpg";
import whiteChickpeasImg from "@/assets/images/prod_white_chickpeas_1797439067898.jpg";
import freshMilkImg from "@/assets/images/prod_fresh_milk_1797439068019.jpg";
import halloumiCheeseImg from "@/assets/images/prod_halloumi_cheese_1797439068576.jpg";
import mountainHoneyImg from "@/assets/images/prod_mountain_honey_1797439069372.jpg";
import romaineLettuceImg from "@/assets/prod-romaine-lettuce.jpg";
import bellPeppersImg from "@/assets/prod-bell-peppers.jpg";

export interface Category {
  id: string;
  name: string;
  description: string;
  image: string;
  sortOrder: number;
  isActive: boolean;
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

export function getDiscountPercentage(product: Product): number | null {
  const originalPrice = product.originalPriceIqd;
  if (originalPrice == null || originalPrice <= product.priceIqd) return null;
  return Math.max(1, Math.round(((originalPrice - product.priceIqd) / originalPrice) * 100));
}

export function isProductOrderable(product: Product): boolean {
  return product.available && product.stockQuantity !== 0;
}

export function maxProductQuantity(product: Product): number {
  return Math.max(1, Math.min(99, product.stockQuantity ?? 99));
}

// Public store contact used until the admin settings record is configured.
export const DEFAULT_STORE_WHATSAPP = "9647507932851";
