import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { z } from "zod";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Product } from "@/data/products";
import { useStorefront } from "@/lib/catalog";

const shopSearchSchema = z.object({ category: z.string().optional(), q: z.string().optional() });

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>) => shopSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Shop Groceries & Essentials — Bitaco Market" },
      {
        name: "description",
        content: "Browse groceries and household essentials from Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:title", content: "Shop Groceries & Essentials — Bitaco Market" },
      {
        property: "og:description",
        content: "Browse groceries and household essentials from Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const { category, q } = Route.useSearch();
  const navigate = useNavigate({ from: "/shop" });
  const { data } = useStorefront();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const activeCategory = data.categories.some((item) => item.id === category) ? category : undefined;
  const searchQuery = q ?? "";

  const filteredProducts = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return data.products.filter((product) => {
      if (activeCategory && product.categoryId !== activeCategory) return false;
      if (!normalized) return true;
      return (
        product.name.toLowerCase().includes(normalized) ||
        product.description.toLowerCase().includes(normalized) ||
        product.category.toLowerCase().includes(normalized)
      );
    });
  }, [activeCategory, data.products, searchQuery]);

  const setCategory = (nextCategory: string | undefined) =>
    void navigate({
      search: { category: nextCategory, q: searchQuery || undefined },
      replace: true,
    });

  const setQuery = (nextQuery: string) =>
    void navigate({
      search: { category: activeCategory, q: nextQuery || undefined },
      replace: true,
    });

  return (
    <div className="bg-background py-5 sm:py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Shop</h1>
            <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
              {filteredProducts.length} products
            </p>
          </div>

          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="h-11 pl-9 pr-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div
          aria-label="Product categories"
          className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
        >
          <Button
            type="button"
            size="sm"
            variant={!activeCategory ? "default" : "outline"}
            className="shrink-0 rounded-full"
            onClick={() => setCategory(undefined)}
          >
            All
          </Button>
          {data.categories.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={activeCategory === item.id ? "default" : "outline"}
              className="shrink-0 rounded-full"
              onClick={() => setCategory(item.id)}
            >
              {item.name}
            </Button>
          ))}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="mt-6 rounded-xl border border-border px-5 py-10 text-center">
            <h2 className="text-base font-semibold text-foreground">No products found</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search or clear the category filter.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() =>
                void navigate({ search: { category: undefined, q: undefined }, replace: true })
              }
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 min-[540px]:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={setSelectedProduct}
              />
            ))}
          </div>
        )}
      </div>

      <ProductDetailDialog
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}
