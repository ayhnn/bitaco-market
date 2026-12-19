import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import type { Product } from "@/data/products";
import { getCheckoutProducts } from "@/lib/catalog.functions";
import { useFavorites } from "@/lib/favorites";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/favorites")({
  head: () => ({
    meta: [
      { title: "Favorites — Bitaco Market" },
      { name: "description", content: "Your saved products from Bitaco Market." },
    ],
  }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { favoriteIds } = useFavorites();
  const { t } = useI18n();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const productsQuery = useQuery({
    queryKey: ["favorite-products", favoriteIds],
    queryFn: async () => {
      const products: Product[] = [];
      for (let index = 0; index < favoriteIds.length; index += 100) {
        const ids = favoriteIds.slice(index, index + 100);
        if (ids.length > 0) {
          products.push(...(await getCheckoutProducts({ data: { ids } })));
        }
      }
      const byId = new Map(products.map((product) => [product.id, product]));
      return favoriteIds
        .map((id) => byId.get(id))
        .filter((product): product is Product => Boolean(product));
    },
    enabled: favoriteIds.length > 0,
    staleTime: 10 * 60_000,
  });
  const products = productsQuery.data ?? [];

  return (
    <div className="min-h-[65vh] bg-background py-7 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <p className="section-eyebrow">{t("savedItems")}</p>
            <h1 className="mt-1 text-2xl font-extrabold text-foreground sm:text-3xl">
              {t("favoritesPage")}
            </h1>
          </div>
          <span className="text-sm font-semibold tabular-nums text-muted-foreground">
            {products.length} {t("products")}
          </span>
        </div>

        {products.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-white px-5 py-14 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
              <Heart className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-foreground">{t("emptyFavorites")}</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {t("emptyFavoritesDescription")}
            </p>
            <Button asChild className="mt-5 rounded-full">
              <Link to="/shop" search={{ category: undefined, q: undefined }}>
                {t("browse")}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
            ))}
          </div>
        )}
      </div>
      <ProductDetailDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
}
