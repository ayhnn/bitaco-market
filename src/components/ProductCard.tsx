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
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
      <div className="relative aspect-square w-full overflow-hidden bg-surface sm:aspect-[5/4]">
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
          <span className="absolute start-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-xs sm:start-1.5 sm:top-1.5 sm:text-[10px]">
            -{discountPercentage}%
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleFavorite(product.id)}
          aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
          aria-pressed={favorite}
          className="absolute end-1 top-1 z-10 flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white/90 text-muted-foreground shadow-sm backdrop-blur-xs transition-colors hover:text-primary sm:end-1.5 sm:top-1.5 sm:h-7.5 sm:w-7.5"
        >
          <Heart
            className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${favorite ? "fill-primary text-primary" : ""}`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-1.5 sm:p-2.5">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="line-clamp-2 min-h-[1.7rem] text-start text-[11px] font-semibold leading-tight text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline sm:min-h-8 sm:text-xs"
        >
          {displayName}
        </button>
        <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-[11px]">
          {displayUnit}
        </p>

        <div className="mt-auto flex items-end justify-between gap-1 pt-1.5 sm:pt-2">
          <div className="min-w-0 leading-none">
            <div className="flex flex-wrap items-baseline gap-0.5 sm:gap-1">
              <span className="text-xs font-extrabold tabular-nums text-foreground sm:text-sm">
                {formatIqd(product.priceIqd, locale)}
              </span>
              <span className="text-[9px] font-semibold text-muted-foreground sm:text-[10px]">
                {t("currencyIqd")}
              </span>
            </div>
            {discountPercentage !== null && (
              <del className="mt-0.5 block text-[9px] font-medium tabular-nums text-muted-foreground sm:text-[10px]">
                {formatIqd(product.originalPriceIqd ?? product.priceIqd, locale)} {t("currencyIqd")}
              </del>
            )}
          </div>

          {orderable ? (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-xs transition-transform hover:scale-105 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
              aria-label={`${t("addItemToCart")}: ${displayName}`}
            >
              <ShoppingCart className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </button>
          ) : (
            <span className="text-[9px] font-semibold text-muted-foreground sm:text-[10px]">
              {t("unavailable")}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
