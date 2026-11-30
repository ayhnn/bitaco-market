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

export type ProductCategory =
  | "Fresh Produce"
  | "Pantry & Grains"
  | "Dairy & Bakery"
  | "Beverages"
  | "Household";

export interface Product {
  id: string;
  name: string;
  unit: string;
  category: ProductCategory;
  priceIqd: number;
  description: string;
  image: string;
  popular?: boolean;
}

export interface CategoryMeta {
  id: ProductCategory;
  description: string;
  image: string;
}

/**
 * Replace these placeholder values with real Bitaco Market business details
 * before launching to customers.
 */
export const STORE_PLACEHOLDERS = {
  storeName: "Bitaco Market",
  city: "Duhok, Iraq",
  phoneDisplay: "[Replace with store phone number]",
  whatsappDisplay: "[Replace with store WhatsApp number]",
  whatsappPlaceholderDigits: "9647XXXXXXXXX",
  address: "[Replace with street address and nearby landmark, Duhok]",
  hours: "[Replace with daily opening & closing hours]",
  deliveryFee: "[Replace with confirmed Duhok delivery fee in IQD]",
  deliveryWindow: "[Replace with estimated delivery timeframe]",
  deliveryZones: "[Replace with covered Duhok neighborhoods]",
} as const;

export const CATEGORIES: readonly CategoryMeta[] = [
  {
    id: "Fresh Produce",
    description: "Daily picked seasonal fruits and vegetables",
    image: pomegranatesImg,
  },
  {
    id: "Pantry & Grains",
    description: "Basmati rice, olive oil, and everyday staples",
    image: oliveOilImg,
  },
  {
    id: "Dairy & Bakery",
    description: "Strained labneh and warm morning samoon",
    image: samoonImg,
  },
  {
    id: "Beverages",
    description: "Ceylon black tea and cardamom-roast coffee",
    image: teaImg,
  },
  {
    id: "Household",
    description: "Kitchen cleaning and daily home essentials",
    image: paperTowelsImg,
  },
];

/**
 * Sample demo inventory. To add a new product later, append one object below
 * with a unique id, category, priceIqd, description, and image import.
 */
export const PRODUCTS: readonly Product[] = [
  {
    id: "duhok-mountain-tomatoes",
    name: "Duhok Mountain Tomatoes",
    unit: "1 kg",
    category: "Fresh Produce",
    priceIqd: 1500,
    description: "Sun-ripened vine tomatoes, firm and sweet for daily salads and stews.",
    image: tomatoesImg,
    popular: true,
  },
  {
    id: "kurdish-pomegranates",
    name: "Kurdish Pomegranates",
    unit: "1 kg",
    category: "Fresh Produce",
    priceIqd: 3500,
    description: "Ruby-red seasonal pomegranates bursting with crisp, sweet-tart seeds.",
    image: pomegranatesImg,
    popular: true,
  },
  {
    id: "crisp-green-cucumbers",
    name: "Crisp Green Cucumbers",
    unit: "1 kg",
    category: "Fresh Produce",
    priceIqd: 1250,
    description: "Tender, thin-skinned cucumbers ideal for fresh salads and yogurt dips.",
    image: cucumbersImg,
  },
  {
    id: "long-grain-basmati-rice",
    name: "Long-Grain Basmati Rice",
    unit: "5 kg",
    category: "Pantry & Grains",
    priceIqd: 11500,
    description: "Aromatic extra-long basmati grains that steam fluffy and separate every time.",
    image: riceImg,
    popular: true,
  },
  {
    id: "cold-pressed-olive-oil",
    name: "Cold-Pressed Olive Oil",
    unit: "1 L",
    category: "Pantry & Grains",
    priceIqd: 14000,
    description: "Smooth extra-virgin olive oil suited for mezze, salads, and everyday cooking.",
    image: oliveOilImg,
    popular: true,
  },
  {
    id: "red-split-lentils",
    name: "Red Split Lentils",
    unit: "1 kg",
    category: "Pantry & Grains",
    priceIqd: 2750,
    description: "Cleaned, quick-cooking red lentils for comforting traditional lentil soup.",
    image: lentilsImg,
  },
  {
    id: "thick-natural-labneh",
    name: "Thick Natural Labneh",
    unit: "500 g",
    category: "Dairy & Bakery",
    priceIqd: 3000,
    description: "Rich, creamy strained yogurt ready to serve with olive oil and za'atar.",
    image: labnehImg,
    popular: true,
  },
  {
    id: "fresh-samoon-bread",
    name: "Fresh Samoon Bread",
    unit: "6 pcs",
    category: "Dairy & Bakery",
    priceIqd: 1000,
    description: "Golden diamond-shaped Iraqi flatbread baked fresh each morning.",
    image: samoonImg,
  },
  {
    id: "ceylon-black-tea",
    name: "Ceylon Loose-Leaf Black Tea",
    unit: "500 g",
    category: "Beverages",
    priceIqd: 6500,
    description: "Full-bodied amber black tea leaves crafted for fragrant daily istikan pours.",
    image: teaImg,
    popular: true,
  },
  {
    id: "cardamom-arabic-coffee",
    name: "Cardamom Arabic Coffee",
    unit: "250 g",
    category: "Beverages",
    priceIqd: 5500,
    description: "Finely ground dark-roast coffee blended with aromatic green cardamom.",
    image: coffeeImg,
  },
  {
    id: "lemon-dishwashing-liquid",
    name: "Lemon Dishwashing Liquid",
    unit: "1 L",
    category: "Household",
    priceIqd: 2500,
    description: "Concentrated grease-cutting dish soap with a fresh citrus finish.",
    image: dishSoapImg,
  },
  {
    id: "kitchen-paper-towels",
    name: "2-Ply Kitchen Paper Towels",
    unit: "6 rolls",
    category: "Household",
    priceIqd: 4500,
    description: "Strong, absorbent embossed rolls built for everyday kitchen cleanup.",
    image: paperTowelsImg,
  },
];

export function formatIqd(amount: number): string {
  return `${new Intl.NumberFormat("en-US").format(Math.round(amount))} IQD`;
}