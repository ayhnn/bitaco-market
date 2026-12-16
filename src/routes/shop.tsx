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
import { matchesCatalogSearch } from "@/lib/catalog-search";
import { localizeCategoryName, useI18n } from "@/lib/i18n";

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
  const { locale, t } = useI18n();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const activeCategory = data.categories.some((item) => item.id === category)
    ? category
    : undefined;
  const searchQuery = q ?? "";

  const filteredProducts = useMemo(() => {
    return data.products.filter((product) => {
      if (activeCategory && product.categoryId !== activeCategory) return false;
      return matchesCatalogSearch(product, searchQuery);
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
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{t("shop")}</h1>
            <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
              {filteredProducts.length} {t("products")}
            </p>
          </div>

          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
              className="h-11 ps-9 pe-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("clearSearch")}
                className="absolute end-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label={t("productCategories")}
          className="sticky top-[7.75rem] z-30 -mx-4 mt-4 flex gap-2 overflow-x-auto border-y border-border bg-background/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-full sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 md:top-[4.25rem]"
        >
          <Button
            type="button"
            role="tab"
            aria-selected={!activeCategory}
            size="sm"
            variant={!activeCategory ? "default" : "outline"}
            className="min-h-10 shrink-0 rounded-full"
            onClick={() => setCategory(undefined)}
          >
            {t("all")}
          </Button>
          {data.categories.map((item) => (
            <Button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === item.id}
              size="sm"
              variant={activeCategory === item.id ? "default" : "outline"}
              className="min-h-10 shrink-0 rounded-full"
              onClick={() => setCategory(item.id)}
            >
              {localizeCategoryName(item.id, item.name, locale)}
            </Button>
          ))}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="mt-6 rounded-xl border border-border px-5 py-10 text-center">
            <h2 className="text-base font-semibold text-foreground">{t("noProducts")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("trySearch")}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() =>
                void navigate({ search: { category: undefined, q: undefined }, replace: true })
              }
            >
              {t("clearFilters")}
            </Button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3.5 min-[540px]:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
            ))}
          </div>
        )}
      </div>

      <ProductDetailDialog
        product={selectedProduct}
        relatedProducts={data.products}
        onSelectProduct={setSelectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}
