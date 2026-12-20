import type { HeroSlide, PromoOffer, StoreSettings } from "@/data/products";

const SEED_DEFAULT_WHATSAPP = "9647507932851";

export const SEED_SETTINGS: StoreSettings = {
  whatsappNumber: SEED_DEFAULT_WHATSAPP,
  deliveryFeeIqd: null,
  deliveryZones: "Duhok city neighborhoods",
  minimumOrderIqd: 0,
  deliveryWindow: "Same-day local delivery",
  storePhone: "+964 750 793 2851",
  storeAddress: "Duhok, Kurdistan Region, Iraq",
  openingHours: "Daily, 8:00 AM - 11:00 PM",
  deliveryOpen: true,
  deliveryClosedNote: "",
  freeDeliveryThresholdIqd: null,
};

export const SEED_HERO_SLIDES: HeroSlide[] = [
  {
    id: "fresh-products-better-life",
    badgeText: "Same-day Duhok delivery",
    titleTop: "Fresh Products",
    titleAccent: "Better Life",
    subtitle: "Good food, fresh produce, and daily essentials delivered to your door.",
    ctaLabel: "Shop now",
    ctaHref: "/shop",
    image: "local:hero-basket.jpg",
    accentColor: "lime",
    overlayStrength: "medium",
    textAlign: "start",
    sortOrder: 10,
    isActive: true,
    startsAt: null,
    endsAt: null,
  },
  {
    id: "duhok-daily-harvest",
    badgeText: "Picked every morning",
    titleTop: "Duhok Market",
    titleAccent: "Daily Harvest",
    subtitle: "Seasonal fruits, mountain tomatoes, and crisp greens ready today.",
    ctaLabel: "Fresh produce",
    ctaHref: "/shop?category=fresh-produce",
    image: "local:hero-market.jpg",
    accentColor: "lime",
    overlayStrength: "medium",
    textAlign: "start",
    sortOrder: 20,
    isActive: true,
    startsAt: null,
    endsAt: null,
  },
  {
    id: "pantry-home-fast-delivery",
    badgeText: "Cash on delivery",
    titleTop: "Pantry & Home",
    titleAccent: "Delivered Fast",
    subtitle: "Basmati rice, olive oil, bakery staples, and household care in one order.",
    ctaLabel: "Browse staples",
    ctaHref: "/shop?category=pantry-grains",
    image: "local:hero-basket.jpg",
    accentColor: "amber",
    overlayStrength: "medium",
    textAlign: "start",
    sortOrder: 30,
    isActive: true,
    startsAt: null,
    endsAt: null,
  },
];

export const SEED_PROMO_OFFERS: PromoOffer[] = [
  {
    id: "fresh-picks-pomegranates",
    eyebrow: "Fresh picks",
    productId: "fruit-pomegranates",
    customTitle: "",
    ctaLabel: "Shop now",
    accentColor: "lime",
    sortOrder: 10,
    isActive: true,
  },
];
