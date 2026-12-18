import {
  getEffectiveDeliveryFee,
  parseProductVariants,
  resolveProductVariant,
  type Product,
} from "@/data/products";
import type { D1Database } from "@/lib/cloudflare.server";
import {
  ORDER_STATUSES,
  type OrderItemSnapshot,
  type OrderSource,
  type OrderStatus,
  type StoreOrder,
} from "@/lib/orders";

interface D1OrderRow {
  id: string;
  order_code: string;
  customer_name: string;
  phone_number: string;
  delivery_address: string;
  items_json: string;
  items_count: number;
  subtotal_iqd: number;
  delivery_fee_iqd: number | null;
  total_iqd: number;
  status: string;
  source: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface D1OrderProductRow {
  id: string;
  name: string;
  unit: string;
  category_id: string;
  price_iqd: number;
  original_price_iqd: number | null;
  stock_quantity: number | null;
  variants_json?: string;
}

function parseOrderItemsJson(raw: string): OrderItemSnapshot[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: OrderItemSnapshot[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as Partial<OrderItemSnapshot>;
      if (
        typeof item.productId === "string" &&
        typeof item.name === "string" &&
        typeof item.priceIqd === "number" &&
        typeof item.quantity === "number"
      ) {
        items.push({
          productId: item.productId,
          ...(typeof item.variantId === "string" && item.variantId
            ? { variantId: item.variantId }
            : {}),
          name: item.name,
          unit: typeof item.unit === "string" ? item.unit : "1 pcs",
          priceIqd: Math.max(0, Math.round(item.priceIqd)),
          quantity: Math.max(1, Math.floor(item.quantity)),
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

export function mapOrderRow(row: D1OrderRow): StoreOrder {
  const status: OrderStatus = (ORDER_STATUSES as readonly string[]).includes(row.status)
    ? (row.status as OrderStatus)
    : "pending";
  const source: OrderSource = row.source === "manual" ? "manual" : "whatsapp";
  return {
    id: row.id,
    orderCode: row.order_code,
    customerName: row.customer_name,
    phoneNumber: row.phone_number,
    deliveryAddress: row.delivery_address,
    items: parseOrderItemsJson(row.items_json),
    itemsCount: Number(row.items_count ?? 0),
    subtotalIqd: Number(row.subtotal_iqd ?? 0),
    deliveryFeeIqd:
      row.delivery_fee_iqd === null || row.delivery_fee_iqd === undefined
        ? null
        : Number(row.delivery_fee_iqd),
    totalIqd: Number(row.total_iqd ?? 0),
    status,
    source,
    notes: row.notes ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function recordOrderInDb(
  db: D1Database,
  input: {
    id: string;
    orderCode: string;
    customerName: string;
    phoneNumber: string;
    deliveryAddress: string;
    items: Array<{ productId: string; variantId?: string; quantity: number }>;
    source?: OrderSource;
    status?: OrderStatus;
    overrideDeliveryFeeIqd?: number | null;
    notes?: string;
  },
): Promise<{ ok: true; orderId: string; totalIqd: number }> {
  const uniqueIds = Array.from(new Set(input.items.map((item) => item.productId)));
  const productMap = new Map<string, Product>();

  for (let i = 0; i < uniqueIds.length; i += 80) {
    const slice = uniqueIds.slice(i, i + 80);
    const placeholders = slice.map(() => "?").join(", ");
    const rows = await db
      .prepare(
        `SELECT id, name, unit, category_id, price_iqd, original_price_iqd, stock_quantity, variants_json
         FROM products WHERE id IN (${placeholders})`,
      )
      .bind(...slice)
      .all<D1OrderProductRow>();

    for (const row of rows.results) {
      productMap.set(row.id, {
        id: row.id,
        name: row.name,
        unit: row.unit,
        categoryId: row.category_id,
        category: "",
        priceIqd: Number(row.price_iqd),
        originalPriceIqd: row.original_price_iqd === null ? null : Number(row.original_price_iqd),
        description: "",
        image: "",
        available: true,
        stockQuantity: row.stock_quantity === null ? null : Number(row.stock_quantity),
        featured: false,
        sortOrder: 0,
        variants: parseProductVariants(row.variants_json),
      });
    }
  }

  const snapshots: OrderItemSnapshot[] = [];
  let subtotalIqd = 0;
  let itemsCount = 0;

  for (const line of input.items) {
    const baseProduct = productMap.get(line.productId);
    if (!baseProduct) continue;
    const resolved = line.variantId
      ? resolveProductVariant(baseProduct, line.variantId)
      : baseProduct;
    const unitPrice = Math.max(0, Math.round(resolved.priceIqd));
    const quantity = Math.max(1, Math.floor(line.quantity));
    subtotalIqd += unitPrice * quantity;
    itemsCount += quantity;
    snapshots.push({
      productId: resolved.id,
      ...(line.variantId ? { variantId: line.variantId } : {}),
      name: resolved.name,
      unit: resolved.unit,
      priceIqd: unitPrice,
      quantity,
    });
  }

  if (snapshots.length === 0) {
    throw new Error("No valid catalog products were provided for this order.");
  }

  const settingsRow = await db
    .prepare(
      "SELECT delivery_fee_iqd, free_delivery_threshold_iqd FROM store_settings WHERE id = 1",
    )
    .first<{ delivery_fee_iqd: number | null; free_delivery_threshold_iqd: number | null }>();

  let deliveryFeeIqd: number | null;
  if (input.overrideDeliveryFeeIqd !== undefined) {
    deliveryFeeIqd = input.overrideDeliveryFeeIqd;
  } else {
    const computed = getEffectiveDeliveryFee(subtotalIqd, {
      deliveryFeeIqd:
        settingsRow?.delivery_fee_iqd === null || settingsRow?.delivery_fee_iqd === undefined
          ? null
          : Number(settingsRow.delivery_fee_iqd),
      freeDeliveryThresholdIqd:
        settingsRow?.free_delivery_threshold_iqd === null ||
        settingsRow?.free_delivery_threshold_iqd === undefined
          ? null
          : Number(settingsRow.free_delivery_threshold_iqd),
    });
    deliveryFeeIqd = computed.feeIqd;
  }

  const totalIqd = subtotalIqd + (deliveryFeeIqd ?? 0);
  const status: OrderStatus = input.status ?? "pending";
  const source: OrderSource = input.source ?? "whatsapp";

  await db
    .prepare(
      `INSERT OR IGNORE INTO orders (
        id, order_code, customer_name, phone_number, delivery_address,
        items_json, items_count, subtotal_iqd, delivery_fee_iqd, total_iqd,
        status, source, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      input.id,
      input.orderCode,
      input.customerName,
      input.phoneNumber,
      input.deliveryAddress,
      JSON.stringify(snapshots),
      itemsCount,
      subtotalIqd,
      deliveryFeeIqd,
      totalIqd,
      status,
      source,
      input.notes ?? "",
    )
    .run();

  return { ok: true, orderId: input.id, totalIqd };
}

export async function listOrdersFromDb(db: D1Database, limit = 250): Promise<StoreOrder[]> {
  const res = await db
    .prepare(
      `SELECT id, order_code, customer_name, phone_number, delivery_address,
        items_json, items_count, subtotal_iqd, delivery_fee_iqd, total_iqd,
        status, source, notes, created_at, updated_at
       FROM orders
       ORDER BY created_at DESC, rowid DESC
       LIMIT ?`,
    )
    .bind(Math.max(1, Math.min(500, Math.floor(limit))))
    .all<D1OrderRow>();
  return res.results.map(mapOrderRow);
}
