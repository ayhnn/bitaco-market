import { z } from "zod";

export function normalizeIraqiPhone(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00964")) digits = digits.slice(2);
  return digits;
}

export function isValidIraqiPhone(value: string): boolean {
  return /^(?:964|0)?7\d{9}$/.test(normalizeIraqiPhone(value));
}

export const checkoutSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(3, "Please enter your full name.")
    .max(100, "Name must be 100 characters or fewer.")
    .refine(
      (value) => value.split(/\s+/).filter(Boolean).length >= 2,
      "Please enter both your first and last name.",
    ),
  phoneNumber: z
    .string()
    .trim()
    .max(25, "Phone number is too long.")
    .refine(isValidIraqiPhone, "Enter a valid Iraqi mobile number, such as 0750 123 4567."),
  deliveryAddress: z
    .string()
    .trim()
    .min(8, "Please include your neighborhood, street, or nearby landmark in Duhok.")
    .max(300, "Delivery address must be 300 characters or fewer."),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;
