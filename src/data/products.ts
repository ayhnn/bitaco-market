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

export interface StorefrontData {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
}

const LOCAL_IMAGES: Record<string, string> = {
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
};

export function resolveProductImage(image: string): string {
  if (image.startsWith("local:")) {
    return LOCAL_IMAGES[image.slice(6)] ?? heroMarketImg;
  }
  return image || heroMarketImg;
}

export function formatIqd(amount: number, locale: "en" | "ku" | "ar" = "en"): string {
  const numberLocale = locale === "en" ? "en-US" : "ar-IQ";
  const currency = locale === "en" ? "IQD" : "د.ع";
  return `${new Intl.NumberFormat(numberLocale).format(Math.round(amount))} ${currency}`;
}

export function isProductOrderable(product: Product): boolean {
  return product.available && product.stockQuantity !== 0;
}

export function maxProductQuantity(product: Product): number {
  return Math.max(1, Math.min(99, product.stockQuantity ?? 99));
}

// Public store contact used until the admin settings record is configured.
export const DEFAULT_STORE_WHATSAPP = "9647507932851";
