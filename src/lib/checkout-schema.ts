import { z } from "zod";

export const checkoutSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Please enter your full name.")
    .max(100, "Name must be 100 characters or fewer."),
  phoneNumber: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(25, "Phone number is too long.")
    .regex(/^[+\d\s()-]+$/, "Phone number may only contain digits, spaces, +, -, or parentheses."),
  deliveryAddress: z
    .string()
    .trim()
    .min(8, "Please include your neighborhood, street, or nearby landmark in Duhok.")
    .max(300, "Delivery address must be 300 characters or fewer."),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;