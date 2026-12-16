import { formatIqd } from "@/data/products";
import type { CartItem } from "@/lib/cart";
import type { CheckoutFormValues } from "@/lib/checkout-schema";
import { localizeProductName, localizeUnit } from "@/lib/i18n";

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

export function buildOrderMessage(order: OrderSnapshot, locale: "en" | "ku" | "ar" = "en"): string {
  const labels = {
    en: {
      request: "BITACO MARKET — ORDER REQUEST",
      code: "Order code",
      payment: "Payment: Cash on delivery",
      name: "Name",
      phone: "Phone",
      address: "Delivery address",
      items: "ITEMS",
      subtotal: "Subtotal",
      delivery: "Delivery fee",
      unset: "Not set",
      total: "Total",
      beforeFee: " (before any delivery fee)",
      confirm: "Please confirm availability and delivery details.",
    },
    ku: {
      request: "بازاڕی بیتاکۆ — داواکاری",
      code: "کۆدی داواکاری",
      payment: "پارەدان: پارەدان لە کاتی گەیاندن",
      name: "ناو",
      phone: "مۆبایل",
      address: "ناونیشانی گەیاندن",
      items: "بەرهەمەکان",
      subtotal: "کۆی بەشەکان",
      delivery: "کرێی گەیاندن",
      unset: "دیاری نەکراوە",
      total: "کۆی گشتی",
      beforeFee: " (پێش زیادکردنی کرێی گەیاندن)",
      confirm: "تکایە بەردەستبوونی بەرهەم و وردەکاری گەیاندن پشتڕاست بکەرەوە.",
    },
    ar: {
      request: "سوق بيتاكو — طلب جديد",
      code: "رقم الطلب",
      payment: "الدفع: نقدًا عند الاستلام",
      name: "الاسم",
      phone: "الهاتف",
      address: "عنوان التوصيل",
      items: "المنتجات",
      subtotal: "المجموع الفرعي",
      delivery: "رسوم التوصيل",
      unset: "غير محددة",
      total: "الإجمالي",
      beforeFee: " (قبل إضافة رسوم التوصيل)",
      confirm: "يرجى تأكيد توفر المنتجات وتفاصيل التوصيل.",
    },
  }[locale];
  const lines = [
    labels.request,
    `${labels.code}: #${order.code}`,
    labels.payment,
    "",
    `${labels.name}: ${order.customer.customerName}`,
    `${labels.phone}: ${order.customer.phoneNumber}`,
    `${labels.address}: ${order.customer.deliveryAddress}`,
    "",
    labels.items,
    ...order.items.map(({ product, quantity }, index) => {
      const name = localizeProductName(product.id, product.name, locale);
      const unit = localizeUnit(product.unit, locale);
      return `${index + 1}. ${quantity} × ${name} (${unit}) — ${formatIqd(product.priceIqd * quantity, locale)}`;
    }),
    "",
    `${labels.subtotal}: ${formatIqd(order.subtotalIqd, locale)}`,
  ];

  if (order.deliveryFeeIqd !== null) {
    lines.push(`${labels.delivery}: ${formatIqd(order.deliveryFeeIqd, locale)}`);
  } else {
    lines.push(`${labels.delivery}: ${labels.unset}`);
  }

  lines.push(
    `${labels.total}: ${formatIqd(order.totalIqd, locale)}${order.deliveryFeeIqd === null ? labels.beforeFee : ""}`,
    "",
    labels.confirm,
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
