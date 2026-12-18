import { z } from "zod";
import { isValidIraqiPhone } from "@/lib/checkout-schema";

export const ORDER_STATUSES = ["pending", "confirmed", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_SOURCES = ["whatsapp", "manual"] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export interface OrderItemSnapshot {
  productId: string;
  variantId?: string;
  name: string;
  unit: string;
  priceIqd: number;
  quantity: number;
}

export interface StoreOrder {
  id: string;
  orderCode: string;
  customerName: string;
  phoneNumber: string;
  deliveryAddress: string;
  items: OrderItemSnapshot[];
  itemsCount: number;
  subtotalIqd: number;
  deliveryFeeIqd: number | null;
  totalIqd: number;
  status: OrderStatus;
  source: OrderSource;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export const orderItemInputSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  variantId: z.string().trim().min(1).max(60).optional(),
  quantity: z.number().int().min(1).max(99),
});

export const recordCustomerOrderSchema = z.object({
  id: z.string().trim().min(4).max(140),
  orderCode: z.string().trim().min(2).max(20),
  customerName: z.string().trim().min(2).max(100),
  phoneNumber: z.string().trim().min(6).max(25).refine(isValidIraqiPhone, "Invalid phone number."),
  deliveryAddress: z.string().trim().min(3).max(300),
  items: z.array(orderItemInputSchema).min(1).max(100),
});

export const createManualOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phoneNumber: z.string().trim().min(4).max(30),
  deliveryAddress: z.string().trim().min(2).max(300),
  items: z.array(orderItemInputSchema).min(1).max(100),
  deliveryFeeIqd: z.number().int().min(0).max(100_000).nullable().optional(),
  status: z.enum(ORDER_STATUSES).default("confirmed"),
  notes: z.string().trim().max(300).default(""),
});

export const updateOrderStatusSchema = z.object({
  id: z.string().trim().min(2).max(140),
  status: z.enum(ORDER_STATUSES),
  notes: z.string().trim().max(300).optional(),
});
