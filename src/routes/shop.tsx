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
  head: () => ({ meta: [
    { title: "Shop Groceries & Essentials — Bitaco Market" },
    { name: "description", content: "Search and filter Bitaco Market's grocery and household catalog in Iraqi Dinar (IQD)." },
    { property: "og:title", content: "Shop Groceries & Essentials — Bitaco Market" },
    { property: "og:description", content: "Search and filter Bitaco Market's grocery and household catalog in Iraqi Dinar (IQD)." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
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
      return product.name.toLowerCase().includes(normalized) || product.description.toLowerCase().includes(normalized) || product.category.toLowerCase().includes(normalized);
    });
  }, [activeCategory, data.products, searchQuery]);
  const setCategory = (nextCategory: string | undefined) => void navigate({ search: { category: nextCategory, q: searchQuery || undefined }, replace: true });
  const setQuery = (nextQuery: string) => void navigate({ search: { category: activeCategory, q: nextQuery || undefined }, replace: true });

  return <div className="bg-background py-8 sm:py-12"><div className="mx-auto max-w-6xl px-4 sm:px-6">
    <div className="flex flex-col gap-5 border-b border-border pb-6 md:flex-row md:items-end md:justify-between"><div><h1 className="text-3xl font-bold text-foreground sm:text-4xl">Market Catalog</h1><p className="mt-2 text-sm text-muted-foreground" aria-live="polite">Showing {filteredProducts.length} of {data.products.length} products in IQD.</p></div><div className="relative w-full md:max-w-sm"><Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input type="search" value={searchQuery} onChange={(event) => setQuery(event.target.value)} placeholder="Search tomatoes, rice, tea..." aria-label="Search products" className="pl-9 pr-9" />{searchQuery && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}</div></div>
    <div aria-label="Product categories" className="mt-5 flex flex-wrap gap-2"><Button type="button" size="sm" variant={!activeCategory ? "default" : "outline"} onClick={() => setCategory(undefined)}>All ({data.products.length})</Button>{data.categories.map((item) => <Button key={item.id} type="button" size="sm" variant={activeCategory === item.id ? "default" : "outline"} onClick={() => setCategory(item.id)}>{item.name}</Button>)}</div>
    {filteredProducts.length === 0 ? <div className="mt-10 rounded-xl border border-border bg-surface px-6 py-12 text-center"><h2 className="text-lg font-semibold text-foreground">No matching products found</h2><p className="mt-1 text-sm text-muted-foreground">Try a different keyword or reset the category filter.</p><Button type="button" variant="outline" className="mt-5" onClick={() => void navigate({ search: { category: undefined, q: undefined }, replace: true })}>Reset filters</Button></div> : <div className="mt-6 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:gap-5 lg:grid-cols-4">{filteredProducts.map((product) => <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />)}</div>}
  </div><ProductDetailDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} /></div>;
}
