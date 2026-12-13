import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Product } from "@/data/products";
import { CartProvider, useCart, useCartActions } from "@/lib/cart";

const product: Product = {
  id: "tomatoes",
  name: "Tomatoes",
  unit: "1 kg",
  categoryId: "produce",
  category: "Produce",
  priceIqd: 1500,
  description: "Fresh tomatoes.",
  image: "",
  available: true,
  stockQuantity: 20,
  featured: false,
  sortOrder: 0,
};

function ProductActions({ onRender }: { onRender: () => void }) {
  const { addItem } = useCartActions();
  onRender();
  return <button onClick={() => addItem(product)}>Add tomatoes</button>;
}

function CartItemCount() {
  const { itemCount } = useCart();
  return <output>Items: {itemCount}</output>;
}

describe("cart contexts", () => {
  it("does not rerender action-only consumers when cart contents change", () => {
    window.localStorage.removeItem("bitaco-market-cart-v2");
    const onRender = vi.fn();

    render(
      <CartProvider>
        <ProductActions onRender={onRender} />
        <CartItemCount />
      </CartProvider>,
    );

    expect(onRender).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Add tomatoes" }));

    expect(screen.getByText("Items: 1")).toBeInTheDocument();
    expect(onRender).toHaveBeenCalledTimes(1);
  });
});
