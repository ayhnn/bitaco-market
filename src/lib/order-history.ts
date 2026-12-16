import type { OrderSnapshot } from "@/lib/whatsapp";

export interface SavedCustomerProfile {
  customerName: string;
  phoneNumber: string;
  deliveryAddress: string;
  updatedAt: string;
}

export interface SavedOrderItemRecord {
  productId: string;
  variantId?: string;
  name: string;
  unit: string;
  quantity: number;
  priceIqd: number;
  image: string;
}

export interface SavedOrderRecord {
  id: string;
  code: string;
  createdAt: string;
  items: SavedOrderItemRecord[];
  subtotalIqd: number;
  deliveryFeeIqd: number | null;
  totalIqd: number;
  customerName: string;
  phoneNumber: string;
  deliveryAddress: string;
}

const CUSTOMER_STORAGE_KEY = "bitaco-market-customer-v1";
const ORDERS_STORAGE_KEY = "bitaco-market-order-history-v1";
const MAX_SAVED_ORDERS = 15;

export function loadSavedCustomerProfile(): SavedCustomerProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CUSTOMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCustomerProfile>;
    if (
      typeof parsed.customerName === "string" &&
      typeof parsed.phoneNumber === "string" &&
      typeof parsed.deliveryAddress === "string"
    ) {
      return {
        customerName: parsed.customerName,
        phoneNumber: parsed.phoneNumber,
        deliveryAddress: parsed.deliveryAddress,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCustomerProfile(profile: {
  customerName: string;
  phoneNumber: string;
  deliveryAddress: string;
}): void {
  if (typeof window === "undefined") return;
  try {
    const payload: SavedCustomerProfile = {
      customerName: profile.customerName.trim(),
      phoneNumber: profile.phoneNumber.trim(),
      deliveryAddress: profile.deliveryAddress.trim(),
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Browser storage is optional.
  }
}

export function clearSavedCustomerProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CUSTOMER_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}

export function loadOrderHistory(): SavedOrderRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is SavedOrderRecord =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as SavedOrderRecord).code === "string" &&
        Array.isArray((entry as SavedOrderRecord).items),
    );
  } catch {
    return [];
  }
}

export function saveOrderToHistory(snapshot: OrderSnapshot): SavedOrderRecord[] {
  const record: SavedOrderRecord = {
    id: `${snapshot.code}-${Date.now()}`,
    code: snapshot.code,
    createdAt: new Date().toISOString(),
    items: snapshot.items.map((item) => ({
      productId: item.product.id,
      ...(item.variantId ? { variantId: item.variantId } : {}),
      name: item.product.name,
      unit: item.product.unit,
      quantity: item.quantity,
      priceIqd: item.product.priceIqd,
      image: item.product.image,
    })),
    subtotalIqd: snapshot.subtotalIqd,
    deliveryFeeIqd: snapshot.deliveryFeeIqd,
    totalIqd: snapshot.totalIqd,
    customerName: snapshot.customer.customerName,
    phoneNumber: snapshot.customer.phoneNumber,
    deliveryAddress: snapshot.customer.deliveryAddress,
  };

  const current = loadOrderHistory().filter((existing) => existing.code !== snapshot.code);
  const next = [record, ...current].slice(0, MAX_SAVED_ORDERS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors.
    }
  }
  return next;
}

export function clearOrderHistory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ORDERS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}
