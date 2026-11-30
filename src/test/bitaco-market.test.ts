import { describe, expect, it } from "vitest";
import { formatIqd, PRODUCTS } from "@/data/products";
import { calculateSubtotal, generateDemoOrderCode } from "@/lib/cart";
import { checkoutSchema } from "@/lib/checkout-schema";

describe("Bitaco Market storefront rules", () => {
  it("provides at least 12 sample products with positive IQD prices", () => {
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(12);
    for (const product of PRODUCTS) {
      expect(product.priceIqd).toBeGreaterThan(0);
    }
  });

  it("formats prices consistently in Iraqi Dinar (IQD)", () => {
    expect(formatIqd(1500)).toBe("1,500 IQD");
    expect(formatIqd(14000)).toBe("14,000 IQD");
  });

  it("calculates cart subtotal accurately", () => {
    const tomatoes = PRODUCTS[0]!;
    const rice = PRODUCTS[3]!;
    const total = calculateSubtotal([
      { product: tomatoes, quantity: 2 },
      { product: rice, quantity: 1 },
    ]);
    expect(total).toBe(tomatoes.priceIqd * 2 + rice.priceIqd);
  });

  it("generates a 4-digit numeric demo order code", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateDemoOrderCode();
      expect(code).toMatch(/^\d{4}$/);
      const num = Number(code);
      expect(num).toBeGreaterThanOrEqual(1000);
      expect(num).toBeLessThanOrEqual(9999);
    }
  });

  it("validates required checkout fields for cash on delivery", () => {
    const invalid = checkoutSchema.safeParse({
      customerName: "",
      phoneNumber: "123",
      deliveryAddress: "Duhok",
    });
    expect(invalid.success).toBe(false);

    const valid = checkoutSchema.safeParse({
      customerName: "Karwan Ali",
      phoneNumber: "+964 750 000 0000",
      deliveryAddress: "KRO Road, Building 4, near Central Park, Duhok",
    });
    expect(valid.success).toBe(true);
  });
});