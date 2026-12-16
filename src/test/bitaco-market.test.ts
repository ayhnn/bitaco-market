import { describe, expect, it } from "vitest";
import { formatIqd, getDiscountPercentage, type Product } from "@/data/products";
import { calculateSubtotal, generateOrderCode, calculateOrderTotal } from "@/lib/cart";
import { checkoutSchema } from "@/lib/checkout-schema";
import { reconcileCheckoutCart } from "@/lib/checkout-reconciliation";
import { matchesCatalogSearch } from "@/lib/catalog-search";
import {
  buildOrderMessage,
  buildWhatsAppUrl,
  isValidWhatsappNumber,
  normalizeWhatsappNumber,
} from "@/lib/whatsapp";

const product: Product = {
  id: "duhok-mountain-tomatoes",
  name: "Duhok Mountain Tomatoes",
  unit: "1 kg",
  categoryId: "fresh-produce",
  category: "Fresh Produce",
  priceIqd: 1500,
  description: "Fresh tomatoes.",
  image: "local:prod-tomatoes.jpg",
  available: true,
  stockQuantity: 20,
  featured: true,
  sortOrder: 10,
};

describe("Bitaco Market storefront rules", () => {
  it("formats prices as grouped whole numbers without currency labels", () => {
    expect(formatIqd(2500)).toBe("2,500");
    expect(formatIqd(1750)).toBe("1,750");
    expect(formatIqd(10000)).toBe("10,000");
    expect(formatIqd(25000)).toBe("25,000");
    expect(formatIqd(1500.4, "ar")).toBe("1,500");
  });

  it("calculates a discount only when an original price is higher", () => {
    expect(getDiscountPercentage({ ...product, priceIqd: 1750, originalPriceIqd: 2500 })).toBe(30);
    expect(getDiscountPercentage(product)).toBeNull();
    expect(getDiscountPercentage({ ...product, originalPriceIqd: product.priceIqd })).toBeNull();
  });

  it("normalizes Arabic-script search and tolerates a one-character typo", () => {
    const kurdishProduct = { ...product, name: "کەلار تۆماتە", category: "خواردەمەنی" };
    expect(matchesCatalogSearch(kurdishProduct, "كەلار")).toBe(true);
    expect(matchesCatalogSearch(product, "tomatoe")).toBe(true);
    expect(matchesCatalogSearch(product, "not-a-match")).toBe(false);
  });

  it("calculates cart subtotal and delivery total accurately", () => {
    const subtotal = calculateSubtotal([
      { product, quantity: 2 },
      { product: { ...product, id: "rice", priceIqd: 11500 }, quantity: 1 },
    ]);
    expect(subtotal).toBe(14500);
    expect(calculateOrderTotal(subtotal, 2500)).toBe(17000);
    expect(calculateOrderTotal(subtotal, null)).toBe(subtotal);
  });

  it("generates a 4-digit numeric order reference", () => {
    for (let i = 0; i < 30; i++) {
      const code = generateOrderCode();
      expect(code).toMatch(/^\d{4}$/);
      expect(Number(code)).toBeGreaterThanOrEqual(1000);
      expect(Number(code)).toBeLessThanOrEqual(9999);
    }
  });

  it("validates Iraqi customer phone numbers and normalizes them", () => {
    expect(isValidWhatsappNumber("+964 750 793 2851")).toBe(true);
    expect(normalizeWhatsappNumber("00964 750 793 2851")).toBe("9647507932851");
    expect(isValidWhatsappNumber("12345")).toBe(false);
  });

  it("creates an encoded WhatsApp message with order details and COD", () => {
    const order = {
      code: "4812",
      customer: {
        customerName: "Karwan Ali",
        phoneNumber: "0750 123 4567",
        deliveryAddress: "KRO Road, Building 4, Duhok",
      },
      items: [{ product, quantity: 2 }],
      subtotalIqd: 3000,
      deliveryFeeIqd: 2500,
      totalIqd: 5500,
    };
    const message = buildOrderMessage(order);
    expect(message).toContain("Order code: #4812");
    expect(message).toContain("Cash on delivery");
    expect(message).toContain("Duhok Mountain Tomatoes");
    expect(message).toContain("Total: 5,500");
    const url = buildWhatsAppUrl("+964 750 793 2851", message);
    expect(url).toContain("https://wa.me/9647507932851?text=");
    expect(decodeURIComponent(url.split("?text=")[1]!)).toBe(message);
  });

  it("refreshes cart prices and requires review when the catalog price changes", () => {
    const currentProduct = { ...product, priceIqd: 1800 };
    const result = reconcileCheckoutCart([{ product, quantity: 2 }], [currentProduct]);
    expect(result.hasChanges).toBe(true);
    expect(result.priceChangedProductNames).toEqual([product.name]);
    expect(result.items[0]?.product.priceIqd).toBe(1800);
    expect(result.items[0]?.quantity).toBe(2);
  });

  it("removes unavailable or deleted products and caps quantities to current stock", () => {
    const unavailable = { ...product, id: "unavailable", name: "Unavailable", available: false };
    const lowStock = { ...product, id: "low-stock", name: "Low Stock", stockQuantity: 2 };
    const deleted = { ...product, id: "deleted", name: "Deleted" };
    const result = reconcileCheckoutCart(
      [
        { product: unavailable, quantity: 1 },
        { product: lowStock, quantity: 5 },
        { product: deleted, quantity: 1 },
      ],
      [unavailable, lowStock],
    );
    expect(result.hasChanges).toBe(true);
    expect(result.unavailableProductNames).toEqual(["Unavailable"]);
    expect(result.missingProductNames).toEqual(["Deleted"]);
    expect(result.quantityAdjustedProductNames).toEqual(["Low Stock"]);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.quantity).toBe(2);
  });

  it("uses current catalog records when checkout-relevant values are unchanged", () => {
    const currentProduct = { ...product, name: "Updated product description" };
    const result = reconcileCheckoutCart([{ product, quantity: 2 }], [currentProduct]);
    expect(result.hasChanges).toBe(false);
    expect(result.items[0]?.product).toBe(currentProduct);
  });

  it("validates required checkout fields for COD", () => {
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
