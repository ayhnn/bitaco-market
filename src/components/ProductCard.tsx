import { Heart, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import {
  formatIqd,
  getDiscountPercentage,
  isProductOrderable,
  resolveProductImage,
  type Product,
} from "@/data/products";
import { useCartActions } from "@/lib/cart";
import { ProductImage } from "@/components/ProductImage";
import { localizeProductName, localizeUnit, useI18n } from "@/lib/i18n";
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
  const displayName = localizeProductName(product.id, product.name, locale);
  const displayUnit = localizeUnit(product.unit, locale);

  const handleQuickAdd = () => {
    addItem(product, 1);
    toast.success(`${displayName} · ${t("addToCart")}`);
  };

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
      <div className="relative aspect-square w-full overflow-hidden bg-surface">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`${t("viewDetailsFor")} ${displayName}`}
        >
          <ProductImage
            src={resolveProductImage(product.image)}
            alt={`${displayName} (${displayUnit})`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </button>

        {discountPercentage !== null && (
          <span className="absolute start-2 top-2 rounded-md bg-primary px-2 py-0.5 text-[11px] font-extrabold text-white shadow-xs">
            -{discountPercentage}%
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleFavorite(product.id)}
          aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
          aria-pressed={favorite}
          className="absolute end-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-muted-foreground shadow-sm backdrop-blur-xs transition-colors hover:text-primary"
        >
          <Heart className={`h-4 w-4 ${favorite ? "fill-primary text-primary" : ""}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-3">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="line-clamp-2 min-h-10 text-start text-sm font-semibold leading-snug text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline"
        >
          {displayName}
        </button>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{displayUnit}</p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-1">
            <span className="text-base font-extrabold tabular-nums text-foreground">
              {formatIqd(product.priceIqd, locale)}
            </span>
            <span className="text-[11px] font-semibold text-muted-foreground">
              {t("currencyIqd")}
            </span>
            {discountPercentage !== null && (
              <del className="w-full text-[11px] font-medium tabular-nums text-muted-foreground">
                {formatIqd(product.originalPriceIqd ?? product.priceIqd, locale)} {t("currencyIqd")}
              </del>
            )}
          </div>

          {orderable ? (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-xs transition-transform hover:scale-105 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`${t("addItemToCart")}: ${displayName}`}
            >
              <ShoppingCart className="h-4 w-4" />
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-muted-foreground">
              {t("unavailable")}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
