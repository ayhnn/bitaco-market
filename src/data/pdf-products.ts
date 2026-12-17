import type { Category, Product } from "@/data/products";
import type { Locale } from "@/lib/i18n";

import smartEnergyImg from "@/assets/pdf/smart-original-energy-330ml.webp";
import ulkerBiskremImg from "@/assets/pdf/ulker-biskrem-60g.webp";
import ulkerAlbeniImg from "@/assets/pdf/ulker-albeni-25g.webp";
import ulkerLavivaImg from "@/assets/pdf/ulker-laviva-35g.webp";
import kinderBuenoImg from "@/assets/pdf/kinder-bueno-43g.webp";

export const PDF_LOCAL_IMAGES: Record<string, string> = {
  "pdf-smart-original-energy-330ml.webp": smartEnergyImg,
  "pdf-ulker-biskrem-60g.webp": ulkerBiskremImg,
  "pdf-ulker-albeni-25g.webp": ulkerAlbeniImg,
  "pdf-ulker-laviva-35g.webp": ulkerLavivaImg,
  "pdf-kinder-bueno-43g.webp": kinderBuenoImg,
};

export const CHIPS_SNACKS_CATEGORY: Category = {
  id: "chips-snacks",
  name: "Chips & Savory Snacks",
  description: "Crispy potato chips, tortilla chips, and savory crunchy packs",
  image: "local:pdf2-lays-tomato-ketchup-25g.webp",
  sortOrder: 44,
  isActive: true,
};

export const CHIPS_SNACKS_CATEGORY_TRANSLATIONS: Partial<
  Record<Locale, { name: string; description: string }>
> = {
  ku: {
    name: "چیپس و سووکەخۆراکی سوێر",
    description: "چیپسی پەتاتە، دۆریتۆس، پرینگڵز و سووکەخۆراکی قرتێن",
  },
  ar: {
    name: "الشيبس والمقرمشات",
    description: "رقائق البطاطس، دوريتوس، برينجلز والمقرمشات المالحة",
  },
};

export const CHOCOLATE_BARS_CATEGORY: Category = {
  id: "chocolate-bars",
  name: "Chocolate Bars & Pralines",
  description: "Milk chocolate bars, wafer bars, pralines, and gift boxes",
  image: "local:pdf-kinder-bueno-43g.webp",
  sortOrder: 45,
  isActive: true,
};

export const CHOCOLATE_BARS_CATEGORY_TRANSLATIONS: Partial<
  Record<Locale, { name: string; description: string }>
> = {
  ku: {
    name: "شۆکۆلاتە و پرالین",
    description: "شۆکۆلاتەی شیر، بارەی کارامێل، وێفەر و سندووقی پرالین",
  },
  ar: {
    name: "ألواح الشوكولاتة والبرالين",
    description: "ألواح الشوكولاتة بالحليب والويفر والبرالين الفاخر",
  },
};

export const SNACKS_SWEETS_CATEGORY: Category = {
  id: "snacks-sweets",
  name: "Biscuits, Wafers & Cookies",
  description: "Cream-filled biscuits, wafers, tea cookies, and sweet pastries",
  image: "local:pdf-ulker-biskrem-60g.webp",
  sortOrder: 46,
  isActive: true,
};

export const SNACKS_SWEETS_CATEGORY_TRANSLATIONS: Partial<
  Record<Locale, { name: string; description: string }>
> = {
  ku: {
    name: "بسکویت و وێفەر",
    description: "بسکویتی پڕکراو، وێفەری قرتێن و کوکیزی چا",
  },
  ar: {
    name: "البسكويت والويفر والكوكيز",
    description: "بسكويت محشو، ويفر مقرمش وكوكيز يومي",
  },
};

export const PDF_PRODUCTS: Product[] = [
  {
    id: "smart-original-energy-drink",
    categoryId: "energy-drinks",
    category: "Energy Drinks",
    name: "Smart Original Energy Drink",
    unit: "330 ml",
    priceIqd: 1000,
    originalPriceIqd: null,
    description:
      "Chilled carbonated energy drink with B vitamins and crisp classic flavor in a 330 ml can.",
    image: "local:pdf-smart-original-energy-330ml.webp",
    available: true,
    stockQuantity: 48,
    featured: true,
    sortOrder: 105,
  },
  {
    id: "ulker-biskrem-60g",
    categoryId: "snacks-sweets",
    category: "Biscuits, Wafers & Cookies",
    name: "Ulker Biskrem Cocoa",
    unit: "60 g",
    priceIqd: 500,
    originalPriceIqd: null,
    description: "Crisp golden cookies filled with smooth rich cocoa cream in a 60 g pack.",
    image: "local:pdf-ulker-biskrem-60g.webp",
    available: true,
    stockQuantity: 60,
    featured: true,
    sortOrder: 710,
  },
  {
    id: "ulker-albeni-bar-25g",
    categoryId: "chocolate-bars",
    category: "Chocolate Bars & Pralines",
    name: "Ulker Albeni Chocolate Bar",
    unit: "25 g",
    priceIqd: 250,
    originalPriceIqd: null,
    description: "Milk chocolate coated biscuit bar layered with soft, chewy caramel.",
    image: "local:pdf-ulker-albeni-25g.webp",
    available: true,
    stockQuantity: 80,
    featured: true,
    sortOrder: 720,
  },
  {
    id: "ulker-albeni-bar-344g",
    categoryId: "chocolate-bars",
    category: "Chocolate Bars & Pralines",
    name: "Ulker Albeni Chocolate Bar Family Pack (344g)",
    unit: "344 g",
    priceIqd: 6000,
    originalPriceIqd: null,
    description:
      "Family pack of milk chocolate coated biscuit bars layered with soft chewy caramel.",
    image: "local:pdf-ulker-albeni-25g.webp",
    available: true,
    stockQuantity: 16,
    featured: false,
    sortOrder: 721,
  },
  {
    id: "ulker-laviva-35g",
    categoryId: "chocolate-bars",
    category: "Chocolate Bars",
    name: "Ulker Laviva Double Chocolate Bar",
    unit: "35 g",
    priceIqd: 750,
    originalPriceIqd: null,
    description:
      "Crunchy chocolate biscuit layered with velvety cocoa filling and smooth milk chocolate coating.",
    image: "local:pdf-ulker-laviva-35g.webp",
    available: true,
    stockQuantity: 55,
    featured: false,
    sortOrder: 730,
  },
  {
    id: "kinder-bueno-43g",
    categoryId: "chocolate-bars",
    category: "Chocolate Bars",
    name: "Kinder Bueno Chocolate Bar",
    unit: "43 g",
    priceIqd: 1000,
    originalPriceIqd: null,
    description:
      "Crispy hazelnut cream-filled wafer bars coated in delicate milk chocolate, two individually wrapped fingers.",
    image: "local:pdf-kinder-bueno-43g.webp",
    available: true,
    stockQuantity: 50,
    featured: true,
    sortOrder: 740,
  },
];

export const PDF_UNIT_TRANSLATIONS: Record<string, Partial<Record<Locale, string>>> = {
  "25 g": { ku: "٢٥ گم", ar: "25 غ" },
  "35 g": { ku: "٣٥ گم", ar: "35 غ" },
  "43 g": { ku: "٤٣ گم", ar: "43 غ" },
  "60 g": { ku: "٦٠ گم", ar: "60 غ" },
  "344 g": { ku: "٣٤٤ گم", ar: "344 غ" },
};

export const PDF_PRODUCT_TRANSLATIONS: Record<
  string,
  Partial<Record<Locale, { name: string; description: string }>>
> = {
  "smart-original-energy-drink": {
    ku: {
      name: "خواردنەوەی وزەبەخشی سمارت ئۆریجیناڵ",
      description: "خواردنەوەی گازی وزەبەخش بە تامی ڕەسەن و ڤیتامین B لە قوتووی ٣٣٠ مل.",
    },
    ar: {
      name: "مشروب طاقة سمارت الأصلي",
      description: "مشروب طاقة غازي منعش بفيتامينات B ونكهة كلاسيكية في عبوة 330 مل.",
    },
  },
  "ulker-biskrem-60g": {
    ku: {
      name: "ئۆڵکەر بسکرێم بە کاکاو",
      description: "بسکویتی زێڕینی تورت پڕکراو لە کرێمی کاکاوی نەرم لە پاکەتی ٦٠ گم.",
    },
    ar: {
      name: "أولكر بسكريم بالكاكاو",
      description: "بسكويت ذهبي مقرمش محشو بكريمة الكاكاو الغنية بوزن 60 غرام.",
    },
  },
  "ulker-albeni-bar-25g": {
    ku: {
      name: "شۆکۆلاتەی ئۆڵکەر ئەلبێنی ٢٥ گم",
      description: "بسکویتی داپۆشراو بە چۆکلێتی شیر و چینێک کارامێلی نەرم.",
    },
    ar: {
      name: "شوكولاتة أولكر ألبيني 25 غ",
      description: "بسكويت مغطى بشوكولاتة الحليب مع طبقة كراميل ناعمة ولذيذة.",
    },
  },
  "ulker-albeni-bar-344g": {
    ku: {
      name: "پاکەتی خێزانی ئۆڵکەر ئەلبێنی ٣٤٤ گم",
      description: "پاکەتی خێزانی بسکویتی داپۆشراو بە چۆکلێتی شیر و کارامێلی نەرم.",
    },
    ar: {
      name: "أولكر ألبيني عبوة عائلية 344 غ",
      description: "عبوة عائلية من بسكويت الكراميل المغطى بشوكولاتة الحليب بوزن 344 غ.",
    },
  },
  "ulker-laviva-35g": {
    ku: {
      name: "شۆکۆلاتەی ئۆڵکەر لاڤیڤا",
      description: "بسکویتی قاوەیی تورت بە کرێمی کاکاو و داپۆشراو بە چۆکلێتی شیر.",
    },
    ar: {
      name: "شوكولاتة أولكر لافيفا",
      description: "بسكويت شوكولاتة مقرمش محشو بكريمة الكاكاو ومغطى بشوكولاتة الحليب.",
    },
  },
  "kinder-bueno-43g": {
    ku: {
      name: "شۆکۆلاتەی کیندەر بوینۆ",
      description: "وێفەری تورت پڕکراو لە کرێمی فندق و چۆکلێتی شیر، دوو پارچەی پێچراو.",
    },
    ar: {
      name: "شوكولاتة كيندر بوينو",
      description: "ويفر مقرمش محشو بكريمة البندق ومغطى بشوكولاتة الحليب، قطعتان مغلفتان.",
    },
  },
};
