import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { z } from "zod";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES, PRODUCTS, type Product } from "@/data/products";

const shopSearchSchema = z.object({
  category: z.string().optional(),
  q: z.string().optional(),
});

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>) => shopSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Shop All Products — Bitaco Market" },
      {
        name: "description",
        content:
          "Search and filter Bitaco Market's sample grocery and household catalog in Iraqi Dinar (IQD).",
      },
      { property: "og:title", content: "Shop All Products — Bitaco Market" },
      {
        property: "og:description",
        content:
          "Search and filter Bitaco Market's sample grocery and household catalog in Iraqi Dinar (IQD).",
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
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const activeCategory = CATEGORIES.some((c) => c.id === category) ? category : undefined;
  const searchQuery = q ?? "";

  const filteredProducts = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return PRODUCTS.filter((product) => {
      if (activeCategory && product.category !== activeCategory) return false;
      if (!normalized) return true;
      return (
        product.name.toLowerCase().includes(normalized) ||
        product.description.toLowerCase().includes(normalized) ||
        product.category.toLowerCase().includes(normalized)
      );
    });
  }, [activeCategory, searchQuery]);

  const setCategory = (nextCategory: string | undefined) => {
    void navigate({
      search: { category: nextCategory, q: searchQuery || undefined },
      replace: true,
    });
  };

  const setQuery = (nextQuery: string) => {
    void navigate({
      search: { category: activeCategory, q: nextQuery || undefined },
      replace: true,
    });
  };

  return (
    <div className="bg-background py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 border-b border-border pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground sm:text-4xl">Market Catalog</h1>
            <p className="mt-2 text-muted-foreground">
              Showing {filteredProducts.length} of {PRODUCTS.length} sample products in IQD.
            </p>
          </div>

          <div className="relative w-full md:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tomatoes, rice, tea..."
              aria-label="Search products"
              className="pl-9 pr-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Product categories"
          className="mt-6 flex flex-wrap gap-2"
        >
          <Button
            type="button"
            size="sm"
            variant={!activeCategory ? "default" : "outline"}
            onClick={() => setCategory(undefined)}
          >
            All ({PRODUCTS.length})
          </Button>
          {CATEGORIES.map((cat) => (
            <Button
              key={cat.id}
              type="button"
              size="sm"
              variant={activeCategory === cat.id ? "default" : "outline"}
              onClick={() => setCategory(cat.id)}
            >
              {cat.id}
            </Button>
          ))}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="mt-14 rounded-lg border border-border bg-surface px-6 py-14 text-center">
            <h2 className="text-lg font-semibold text-foreground">No matching products found</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a different keyword or reset the category filter.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() =>
                void navigate({
                  search: { category: undefined, q: undefined },
                  replace: true,
                })
              }
            >
              Reset filters
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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