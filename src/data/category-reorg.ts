import type { Category } from "@/data/products";

export const MERGED_CATEGORY_IDS = [
  "ice-cream-desserts",
  "water-mineral",
  "honey-breakfast",
  "canned-pickles",
  "sauces-condiments",
  "nuts-dried-fruit",
  "snacks-sweets",
  "candy-gum",
] as const;

export const CATEGORY_MERGE_MAP: Record<string, string> = {
  "ice-cream-desserts": "frozen-meats",
  "water-mineral": "beverages",
  "honey-breakfast": "tea-coffee",
  "canned-pickles": "pantry-grains",
  "sauces-condiments": "spices-seasonings",
  "nuts-dried-fruit": "chips-snacks",
  "snacks-sweets": "chocolate-bars",
  "candy-gum": "chocolate-bars",
};

/** Verified one-off category corrections for miscategorized products. */
export const PRODUCT_CATEGORY_OVERRIDES: Record<string, string> = {
  "bm-2338090": "frozen-meats", // Al Rahma Frozen Peas with Carrots
  "bm-2329450": "dairy-bakery", // Kalleh Light Cream
  "bm-2418823": "spices-seasonings", // Family Lemon Sauce
  "bm-2318371": "tea-coffee", // Babylon Sahlab Instant Drink Powder
  "bm-2427304": "beverages", // Gowell Cola Functional Drink
  "bm-2338205": "dairy-bakery", // Vitamilk Double Chocolate Shake Soya Milk
  "bm-2437864": "dairy-bakery", // Bjorg Organic Chocolate Soy Milk
  "bm-2318903": "household", // Al-Wazir Baby Clothes Laundry Detergent
  "bm-2425292": "household", // Alen Plus Baby Liquid Laundry Detergent
};

export const CANONICAL_CATEGORIES: Category[] = [
  {
    id: "fresh-produce",
    name: "Fresh Produce",
    description: "Daily fruits, vegetables, salad boxes, and fresh greens",
    image: "local:cat-fresh-produce.webp",
    sortOrder: 10,
    isActive: true,
  },
  {
    id: "dairy-bakery",
    name: "Dairy, Cheese & Eggs",
    description: "Milk, yogurt, labneh, cheese, cream, butter, and farm eggs",
    image: "local:cat-dairy-bakery.webp",
    sortOrder: 20,
    isActive: true,
  },
  {
    id: "bakery-cakes",
    name: "Bakery & Cakes",
    description: "Fresh bread, buns, tortillas, croissants, pastries, and cakes",
    image: "local:cat-bakery-cakes.webp",
    sortOrder: 30,
    isActive: true,
  },
  {
    id: "frozen-meats",
    name: "Frozen, Meat & Ice Cream",
    description: "Frozen chicken, burgers, fries, vegetables, seafood, and ice cream",
    image: "local:cat-frozen-meats.webp",
    sortOrder: 40,
    isActive: true,
  },
  {
    id: "beverages",
    name: "Water, Juices & Soft Drinks",
    description: "Mineral water, sparkling sodas, juices, and cold refreshers",
    image: "local:cat-beverages.webp",
    sortOrder: 50,
    isActive: true,
  },
  {
    id: "energy-drinks",
    name: "Energy Drinks",
    description: "Chilled energy drinks and vitamin refreshers",
    image: "local:cat-energy-drinks.webp",
    sortOrder: 60,
    isActive: true,
  },
  {
    id: "tea-coffee",
    name: "Tea, Coffee & Breakfast",
    description: "Tea, coffee, honey, jams, cereals, spreads, and hot drinks",
    image: "local:cat-tea-coffee.webp",
    sortOrder: 70,
    isActive: true,
  },
  {
    id: "pantry-grains",
    name: "Rice, Pasta & Canned",
    description: "Basmati rice, pasta, legumes, flour, canned food, olives, and pickles",
    image: "local:cat-pantry-grains.webp",
    sortOrder: 80,
    isActive: true,
  },
  {
    id: "spices-seasonings",
    name: "Oils, Sauces & Spices",
    description: "Cooking oils, sauces, vinegar, spices, herbs, salt, and stocks",
    image: "local:cat-spices-seasonings.webp",
    sortOrder: 90,
    isActive: true,
  },
  {
    id: "chips-snacks",
    name: "Chips & Nuts",
    description: "Potato chips, corn snacks, crackers, roasted nuts, and dried fruit",
    image: "local:cat-chips-snacks.webp",
    sortOrder: 100,
    isActive: true,
  },
  {
    id: "chocolate-bars",
    name: "Chocolate, Biscuits & Sweets",
    description: "Chocolate bars, biscuits, wafers, cookies, candy, and gum",
    image: "local:cat-chocolate-bars.webp",
    sortOrder: 110,
    isActive: true,
  },
  {
    id: "household",
    name: "Laundry & Cleaning",
    description: "Laundry detergents, dish soap, bleach, and home cleaners",
    image: "local:cat-household.webp",
    sortOrder: 120,
    isActive: true,
  },
  {
    id: "kitchen-home-supplies",
    name: "Kitchen & Home Gear",
    description: "Paper towels, foil, food storage, cookware, and home essentials",
    image: "local:cat-kitchen-home-supplies.webp",
    sortOrder: 130,
    isActive: true,
  },
  {
    id: "baby-personal-care",
    name: "Personal Care & Hygiene",
    description: "Soaps, hair care, skincare, oral care, and daily hygiene",
    image: "local:cat-baby-personal-care.webp",
    sortOrder: 140,
    isActive: true,
  },
  {
    id: "baby-care",
    name: "Baby Food & Diapers",
    description: "Baby diapers, wipes, milk formula, and gentle baby foods",
    image: "local:cat-baby-care.webp",
    sortOrder: 150,
    isActive: true,
  },
  {
    id: "pet-supplies",
    name: "Pet Supplies",
    description: "Cat food, dog food, bird feed, and pet care essentials",
    image: "local:cat-pet-supplies.webp",
    sortOrder: 160,
    isActive: true,
  },
];

const CANONICAL_CATEGORY_NAME_MAP = new Map(CANONICAL_CATEGORIES.map((c) => [c.id, c.name]));

export function resolveCanonicalCategoryId(productId: string, categoryId: string): string {
  const override = PRODUCT_CATEGORY_OVERRIDES[productId];
  if (override) return override;
  return CATEGORY_MERGE_MAP[categoryId] ?? categoryId;
}

export function getCanonicalCategoryName(categoryId: string): string {
  return CANONICAL_CATEGORY_NAME_MAP.get(categoryId) ?? categoryId;
}
