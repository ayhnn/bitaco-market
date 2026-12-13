import { formatIqd } from "@/data/products";
import type { CartItem } from "@/lib/cart";
import type { CheckoutFormValues } from "@/lib/checkout-schema";

export interface OrderSnapshot {
  code: string;
  customer: CheckoutFormValues;
  items: readonly CartItem[];
  subtotalIqd: number;
  deliveryFeeIqd: number | null;
  totalIqd: number;
}

export function normalizeWhatsappNumber(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  return digits;
}

export function isValidWhatsappNumber(value: string): boolean {
  return /^9647\d{9}$/.test(normalizeWhatsappNumber(value));
}

export function buildOrderMessage(order: OrderSnapshot): string {
  const lines = [
    "BITACO MARKET — ORDER REQUEST",
    `Order code: #${order.code}`,
    "Payment: Cash on delivery (IQD)",
    "",
    `Name: ${order.customer.customerName}`,
    `Phone: ${order.customer.phoneNumber}`,
    `Delivery address: ${order.customer.deliveryAddress}`,
    "",
    "ITEMS",
    ...order.items.map(
      ({ product, quantity }, index) =>
        `${index + 1}. ${quantity} × ${product.name} (${product.unit}) — ${formatIqd(product.priceIqd * quantity)}`,
    ),
    "",
    `Subtotal: ${formatIqd(order.subtotalIqd)}`,
  ];

  if (order.deliveryFeeIqd !== null) {
    lines.push(`Delivery fee: ${formatIqd(order.deliveryFeeIqd)}`);
  } else {
    lines.push("Delivery fee: Not set");
  }

  lines.push(
    `Total: ${formatIqd(order.totalIqd)}${order.deliveryFeeIqd === null ? " (before any delivery fee)" : ""}`,
    "",
    "Please confirm availability and delivery details.",
  );

  return lines.join("\n");
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string): string {
  const number = normalizeWhatsappNumber(whatsappNumber);
  if (!isValidWhatsappNumber(number)) {
    throw new Error("The store WhatsApp number is not configured correctly.");
  }
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
