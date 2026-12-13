import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProductCard } from "@/components/ProductCard";
import { CartProvider } from "@/lib/cart";
import { resolveProductImage, type Product } from "@/data/products";

const product: Product = {
  id: "tomatoes",
  name: "Tomatoes",
  unit: "1 kg",
  categoryId: "produce",
  category: "Produce",
  priceIqd: 1500,
  description: "Fresh tomatoes.",
  image: "local:prod-tomatoes.jpg",
  available: true,
  stockQuantity: 20,
  featured: false,
  sortOrder: 0,
};

describe("product images", () => {
  it("resolves bundled image keys before rendering product cards", () => {
    render(
      <CartProvider>
        <ProductCard product={product} onSelect={() => undefined} />
      </CartProvider>,
    );

    expect(screen.getByAltText("Tomatoes (1 kg)")).toHaveAttribute(
      "src",
      resolveProductImage(product.image),
    );
    expect(screen.getByAltText("Tomatoes (1 kg)")).not.toHaveAttribute("src", product.image);
  });
});
