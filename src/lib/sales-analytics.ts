import type { Locale } from "@/lib/i18n";
import type { StoreOrder } from "@/lib/orders";

export interface DailyRevenueBucket {
  label: string;
  key: string;
  revenue: number;
  count: number;
}

export interface TopProductStat {
  productId: string;
  name: string;
  quantity: number;
  revenue: number;
}

export interface TopNeighborhoodStat {
  neighborhood: string;
  orderCount: number;
  revenueIqd: number;
}

export interface SalesAnalyticsSummary {
  totalOrders: number;
  revenueIqd: number;
  pendingCount: number;
  avgOrderIqd: number;
  todayRevenueIqd: number;
  todayOrdersCount: number;
  sevenDayRevenueIqd: number;
  sevenDayOrdersCount: number;
  dayBuckets: DailyRevenueBucket[];
  maxDayRevenue: number;
  topProducts: TopProductStat[];
  topNeighborhoods: TopNeighborhoodStat[];
}

export function parseSqliteDate(value: string): Date {
  const iso = value.includes("T") ? value : value.replace(" ", "T") + "Z";
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

const CITY_ONLY_SEGMENTS = new Set(["duhok", "dohuk", "دهۆک", "دهوك", "دهوک", "دهۆك", "دهوك"]);
const GENERIC_ADDRESS_PART_PATTERN =
  /^(building|bldg|apt|apartment|floor|house|street|st|road|rd|near|block|no\.?|#|\d+|شقة|بناية|طابق|شارع|قرب|باڵەخانە|نهۆم|شەقام)\b/i;

export function extractNeighborhoodLabel(deliveryAddress: string): string {
  const trimmed = deliveryAddress.trim();
  if (!trimmed) return "Other";

  const rawParts = trimmed
    .split(/[,،\n\r\-/]+/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  if (rawParts.length === 0) return "Other";

  const candidate = rawParts.find((part) => {
    const lower = part.toLowerCase();
    if (CITY_ONLY_SEGMENTS.has(lower)) return false;
    if (GENERIC_ADDRESS_PART_PATTERN.test(part)) return false;
    return part.length >= 2;
  });

  if (candidate) return candidate;

  const nonDigit = rawParts.find((part) => !/^\d+$/.test(part));
  return nonDigit ?? rawParts[0] ?? "Other";
}

export function computeSalesAnalytics(
  allOrders: readonly StoreOrder[],
  rangeOrders: readonly StoreOrder[],
  locale: Locale,
  now: Date = new Date(),
): SalesAnalyticsSummary {
  const activeRangeOrders = rangeOrders.filter((order) => order.status !== "cancelled");
  const revenueIqd = activeRangeOrders.reduce((sum, order) => sum + order.totalIqd, 0);
  const pendingCount = rangeOrders.filter((order) => order.status === "pending").length;
  const avgOrderIqd =
    activeRangeOrders.length > 0 ? Math.round(revenueIqd / activeRangeOrders.length) : 0;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const localeTag = locale === "en" ? "en-US" : locale === "ar" ? "ar-IQ" : "ckb-IQ";

  const dayBuckets: DailyRevenueBucket[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = `${dayDate.getFullYear()}-${dayDate.getMonth()}-${dayDate.getDate()}`;
    const label = dayDate.toLocaleDateString(localeTag, { weekday: "short" });
    dayBuckets.push({ label, key, revenue: 0, count: 0 });
  }
  const bucketMap = new Map(dayBuckets.map((bucket) => [bucket.key, bucket]));

  let todayRevenueIqd = 0;
  let todayOrdersCount = 0;
  let sevenDayRevenueIqd = 0;
  let sevenDayOrdersCount = 0;

  for (const order of allOrders) {
    if (order.status === "cancelled") continue;
    const parsedDate = parseSqliteDate(order.createdAt);
    const timestamp = parsedDate.getTime();
    if (timestamp >= startOfToday) {
      todayRevenueIqd += order.totalIqd;
      todayOrdersCount += 1;
    }
    const bucketKey = `${parsedDate.getFullYear()}-${parsedDate.getMonth()}-${parsedDate.getDate()}`;
    const bucket = bucketMap.get(bucketKey);
    if (bucket) {
      bucket.revenue += order.totalIqd;
      bucket.count += 1;
      sevenDayRevenueIqd += order.totalIqd;
      sevenDayOrdersCount += 1;
    }
  }

  const maxDayRevenue = Math.max(1, ...dayBuckets.map((bucket) => bucket.revenue));

  const productStats = new Map<string, TopProductStat>();
  const neighborhoodStats = new Map<
    string,
    { label: string; orderCount: number; revenueIqd: number }
  >();

  for (const order of activeRangeOrders) {
    for (const item of order.items) {
      const current = productStats.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        quantity: 0,
        revenue: 0,
      };
      current.quantity += item.quantity;
      current.revenue += item.priceIqd * item.quantity;
      productStats.set(item.productId, current);
    }

    const label = extractNeighborhoodLabel(order.deliveryAddress);
    const normKey = label.toLowerCase();
    const area = neighborhoodStats.get(normKey) ?? {
      label,
      orderCount: 0,
      revenueIqd: 0,
    };
    area.orderCount += 1;
    area.revenueIqd += order.totalIqd;
    neighborhoodStats.set(normKey, area);
  }

  const topProducts = Array.from(productStats.values())
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 10);

  const topNeighborhoods: TopNeighborhoodStat[] = Array.from(neighborhoodStats.values())
    .sort((a, b) => b.orderCount - a.orderCount || b.revenueIqd - a.revenueIqd)
    .slice(0, 8)
    .map((entry) => ({
      neighborhood: entry.label,
      orderCount: entry.orderCount,
      revenueIqd: entry.revenueIqd,
    }));

  return {
    totalOrders: rangeOrders.length,
    revenueIqd,
    pendingCount,
    avgOrderIqd,
    todayRevenueIqd,
    todayOrdersCount,
    sevenDayRevenueIqd,
    sevenDayOrdersCount,
    dayBuckets,
    maxDayRevenue,
    topProducts,
    topNeighborhoods,
  };
}
