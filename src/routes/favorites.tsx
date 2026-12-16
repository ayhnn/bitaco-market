import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import type { Product } from "@/data/products";
import { useStorefront } from "@/lib/catalog";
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
  const { data } = useStorefront();
  const { favoriteIds } = useFavorites();
  const { t } = useI18n();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const products = data.products.filter((product) => favoriteIds.includes(product.id));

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
          <div className="grid grid-cols-2 gap-3 min-[540px]:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((product) => (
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
