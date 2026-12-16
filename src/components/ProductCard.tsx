import { Heart, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  formatIqd,
  getDiscountPercentage,
  isProductOrderable,
  resolveProductImage,
  type Product,
} from "@/data/products";
import { useCartActions } from "@/lib/cart";
import { ProductImage } from "@/components/ProductImage";
import { useI18n } from "@/lib/i18n";
import { useFavorites } from "@/lib/favorites";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { addItem } = useCartActions();
  const { locale, t } = useI18n();
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorite = isFavorite(product.id);
  const orderable = isProductOrderable(product);
  const discountPercentage = getDiscountPercentage(product);

  const handleQuickAdd = () => {
    addItem(product, 1);
    toast.success(`${product.name} · ${t("addToCart")}`);
  };

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-square w-full overflow-hidden bg-white text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={"View details for " + product.name}
      >
        <ProductImage
          src={resolveProductImage(product.image)}
          alt={product.name + " (" + product.unit + ")"}
          loading="lazy"
          className="studio-product-image h-full w-full object-contain p-3 sm:p-4"
        />
      </button>
      {discountPercentage !== null && (
        <span className="absolute start-2 top-2 rounded-full bg-primary px-2.5 py-1 text-[10px] font-extrabold text-white shadow-sm">
          -{discountPercentage}%
        </span>
      )}
      <button
        type="button"
        onClick={() => toggleFavorite(product.id)}
        aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")} ${product.name}`}
        aria-pressed={favorite}
        className="absolute end-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-white/95 text-primary shadow-sm transition-colors hover:bg-white"
      >
        <Heart className={`h-5 w-5 ${favorite ? "fill-current" : ""}`} />
      </button>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
          {product.category}
        </p>
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1 line-clamp-2 min-h-10 text-start text-sm font-semibold leading-snug text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline sm:text-base"
        >
          {product.name}
        </button>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{product.unit}</p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <div className="min-w-0">
            <span className="block text-sm font-extrabold tabular-nums text-primary sm:text-base">
              {formatIqd(product.priceIqd, locale)}
            </span>
            {discountPercentage !== null && (
              <del className="mt-0.5 block text-[11px] font-medium tabular-nums text-muted-foreground">
                {formatIqd(product.originalPriceIqd ?? product.priceIqd, locale)}
              </del>
            )}
          </div>
          {orderable ? (
            <Button
              type="button"
              size="sm"
              onClick={handleQuickAdd}
              className="h-10 gap-1.5 rounded-full px-3"
              aria-label={"Add " + product.name + " to cart"}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("add")}
            </Button>
          ) : (
            <span className="rounded-full bg-muted px-2.5 py-2 text-[10px] font-bold text-muted-foreground">
              {t("unavailable")}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
