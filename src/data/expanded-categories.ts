import type { Category } from "@/data/products";
import type { Locale } from "@/lib/i18n";

export const EXPANDED_CATEGORIES: Category[] = [
  {
    id: "bakery-cakes",
    name: "Bakery, Bread & Cakes",
    description: "Warm samoon, sliced bread, wraps, croissants, muffins, and snack cakes",
    image: "local:prod-samoon.jpg",
    sortOrder: 32,
    isActive: true,
  },
  {
    id: "ice-cream-desserts",
    name: "Ice Cream & Desserts",
    description: "Creamy ice cream tubs, puddings, whipped cream, and dessert toppings",
    image: "local:demo-vanilla-ice-cream-tub.webp",
    sortOrder: 37,
    isActive: true,
  },
  {
    id: "spices-seasonings",
    name: "Spices, Herbs & Stock",
    description:
      "Kurdish spice blends, ground spices, dried herbs, salt, stock cubes, and baking yeast",
    image: "local:demo-fine-sea-salt.webp",
    sortOrder: 22,
    isActive: true,
  },
  {
    id: "sauces-condiments",
    name: "Oils, Sauces & Vinegar",
    description: "Olive oil, sunflower oil, ketchup, mayonnaise, dressings, pastes, and vinegars",
    image: "local:prod-olive-oil.jpg",
    sortOrder: 24,
    isActive: true,
  },
  {
    id: "canned-pickles",
    name: "Canned Food & Pickles",
    description: "Tuna, beans, sweet corn, olives, cucumber pickles, mango pickles, and hummus",
    image: "local:demo-golden-sweet-corn.webp",
    sortOrder: 26,
    isActive: true,
  },
  {
    id: "honey-breakfast",
    name: "Honey, Jams & Cereals",
    description: "Natural honey, fruit spreads, peanut butter, corn flakes, oats, and sweeteners",
    image: "local:prod-mountain-honey.jpg",
    sortOrder: 28,
    isActive: true,
  },
  {
    id: "water-mineral",
    name: "Water & Still Drinks",
    description: "Bottled spring water, mineral water, sparkling water, and still hydration",
    image: "local:demo-natural-spring-water.webp",
    sortOrder: 41,
    isActive: true,
  },
  {
    id: "energy-drinks",
    name: "Energy Drinks",
    description: "Chilled carbonated energy cans and vitamin-boosted refresher drinks",
    image: "local:pdf-smart-original-energy-330ml.webp",
    sortOrder: 42,
    isActive: true,
  },
  {
    id: "tea-coffee",
    name: "Tea, Coffee & Hot Drinks",
    description: "Ceylon black tea, cardamom coffee, instant coffee, cappuccino, and plant milks",
    image: "local:prod-tea.jpg",
    sortOrder: 43,
    isActive: true,
  },
  {
    id: "candy-gum",
    name: "Candy, Gum & Jelly",
    description: "Sugar-free chewing gum, mints, gummy bears, and colorful lollipops",
    image: "local:pdf2-haribo-happy-cola-80g.webp",
    sortOrder: 47,
    isActive: true,
  },
  {
    id: "nuts-dried-fruit",
    name: "Nuts, Seeds & Dried Fruit",
    description:
      "Roasted mixed nuts, pistachios, cashews, sunflower seeds, raisins, and fruit bars",
    image: "categories/nuts-dried-fruit.jpg",
    sortOrder: 48,
    isActive: true,
  },
  {
    id: "kitchen-home-supplies",
    name: "Kitchen, Paper & Home Gear",
    description: "Paper towels, facial tissues, garbage bags, cookware, utensils, and batteries",
    image: "local:prod-paper-towels.jpg",
    sortOrder: 51,
    isActive: true,
  },
  {
    id: "baby-care",
    name: "Baby Food & Diapers",
    description: "Baby diapers, wet wipes, infant milk, pureed jars, and gentle baby care",
    image: "categories/baby-care.jpg",
    sortOrder: 53,
    isActive: true,
  },
];

export const EXPANDED_CATEGORY_TRANSLATIONS: Record<
  string,
  Partial<Record<Locale, { name: string; description: string }>>
> = {
  "bakery-cakes": {
    ku: {
      name: "نانەواخانە و کێک",
      description: "سەموونی گەرم، نانی تۆست، تۆرتێلا، کرۆسان، کێک و مافن",
    },
    ar: {
      name: "المخبوزات والكيك",
      description: "صمون دافئ، خبز، تورتيلا، كرواسون، كيك ومعجنات طازجة",
    },
  },
  "ice-cream-desserts": {
    ku: {
      name: "ئایسکرێم و شیرینی سارد",
      description: "ئایسکرێم، کرێم کارامێل، کرێمی شانتی و سۆسی شیرینی",
    },
    ar: {
      name: "الآيس كريم والحلويات",
      description: "آيس كريم، بودينغ، كريمة خفق وصلصات التحلية",
    },
  },
  "spices-seasonings": {
    ku: {
      name: "بەهارات و تامخۆشکەرەکان",
      description: "بەهاراتی کوردی، بیبەر، زەردەچەوە، خوێ، ماجی و خەمیرە",
    },
    ar: {
      name: "البهارات والتوابل",
      description: "بهارات مشكلة، فلفل، كركم، ملح، مكعبات مرق وخميرة",
    },
  },
  "sauces-condiments": {
    ku: {
      name: "زەیت، سۆس و سرکە",
      description: "زەیتی زەیتوون، زەیتی گوڵەبەڕۆژە، کەچەپ، مایۆنیز و سرکە",
    },
    ar: {
      name: "الزيوت والصلصات والخل",
      description: "زيت زيتون، زيت دوار الشمس، كاتشب، مايونيز وخل",
    },
  },
  "canned-pickles": {
    ku: {
      name: "خۆراکی قووتوو، زەیتوون و ترشیات",
      description: "توونە، فاسۆلیا، گەنمەشامی، زەیتوون، ترشیات و عەنبە",
    },
    ar: {
      name: "المعلبات والزيتون والمخللات",
      description: "تونة، بقوليات، ذرة، زيتون، مخللات وعنبة",
    },
  },
  "honey-breakfast": {
    ku: {
      name: "هەنگوین، مرەبا و سریڵ",
      description: "هەنگوینی سروشتی، مرەبا، کەرەی فستق، کۆرن فلەیکس و شەکر",
    },
    ar: {
      name: "العسل والمربى والحبوب",
      description: "عسل طبيعي، مربى، زبدة الفول السوداني، كورن فليكس وسكر",
    },
  },
  "water-mineral": {
    ku: {
      name: "ئاو و ئاوی کانزایی",
      description: "ئاوی خواردنەوەی سروشتی، ئاوی کانزایی و بتڵی گەورە و بچووک",
    },
    ar: {
      name: "المياه والمشروبات الطبيعية",
      description: "مياه شرب نقية، مياه معدنية وعبوات يومية",
    },
  },
  "energy-drinks": {
    ku: {
      name: "خواردنەوەی وزەبەخش",
      description: "هەموو جۆرە خواردنەوەی وزەبەخش بە ساردی و خێرایی",
    },
    ar: {
      name: "مشروبات الطاقة",
      description: "تشكيلة واسعة من مشروبات الطاقة المبردة بالفيتامينات",
    },
  },
  "tea-coffee": {
    ku: {
      name: "چا، قاوە و خواردنەوەی گەرم",
      description: "چای سیلانی، قاوەی عەرەبی، نسکافە، کاپوچینۆ و شیری ڕووەکی",
    },
    ar: {
      name: "الشاي والقهوة الساخنة",
      description: "شاي أسود، قهوة عربية، نسكافيه، كابتشينو وحليب نباتي",
    },
  },
  "candy-gum": {
    ku: {
      name: "بنێشت، جەلی و مژمژە",
      description: "بنێشتی بێ شەکر، نەعناع، جەلی هاریبۆ و مژمژەی ڕەنگاوڕەنگ",
    },
    ar: {
      name: "العلكة والجيلي والسكاكر",
      description: "علكة خالية من السكر، نعناع، حلوى جيلي ومصاصات",
    },
  },
  "nuts-dried-fruit": {
    ku: {
      name: "چەرەزات، دەنک و میوەی وشک",
      description: "چەرەزاتی تێکەڵ، فستق، کازۆ، گوڵەبەڕۆژە و مێوژ",
    },
    ar: {
      name: "المكسرات والبذور والفواكه المجففة",
      description: "مكسرات محمصة، فستق، كاجو، بذور وزبيب وفواكه مجففة",
    },
  },
  "kitchen-home-supplies": {
    ku: {
      name: "کەرەستەی چێشتخانە و کاغەز",
      description: "کلینێکس، کیسی زبڵ، فۆیل، قاپ و کەوچک، مەنجەڵ و باتری",
    },
    ar: {
      name: "أدوات المطبخ والورقيات",
      description: "مناديل، أكياس نفايات، أواني طبخ، أكواب وبطاريات",
    },
  },
  "baby-care": {
    ku: {
      name: "خۆراکی منداڵ و دایپەر",
      description: "دایپەر، کلینێکسی تەڕ، شیری منداڵ و خۆراکی هاڕدراوی منداڵ",
    },
    ar: {
      name: "طعام الأطفال والحفاضات",
      description: "حفاضات أطفال، مناديل مبللة، حليب أطفال ووجبات مهروسة",
    },
  },
};
