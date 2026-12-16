import { useEffect, useState } from "react";
import { Heart, Minus, Plus, ShoppingCart, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatIqd,
  getDiscountPercentage,
  isProductOrderable,
  maxProductQuantity,
  resolveProductImage,
  type Product,
} from "@/data/products";
import { useCartActions } from "@/lib/cart";
import { ProductImage } from "@/components/ProductImage";
import {
  localizeCategoryName,
  localizeProductDescription,
  localizeProductName,
  localizeUnit,
  useI18n,
} from "@/lib/i18n";
import { useFavorites } from "@/lib/favorites";

interface ProductDetailDialogProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailDialog({ product, onClose }: ProductDetailDialogProps) {
  const { addItem, setIsOpen } = useCartActions();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { locale, t } = useI18n();
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) setQuantity(1);
  }, [product]);

  if (!product) return null;

  const orderable = isProductOrderable(product);
  const discountPercentage = getDiscountPercentage(product);
  const displayName = localizeProductName(product.id, product.name, locale);
  const displayCategory = localizeCategoryName(product.categoryId, product.category, locale);
  const displayUnit = localizeUnit(product.unit, locale);
  const displayDescription = localizeProductDescription(product.id, product.description, locale);
  const favorite = isFavorite(product.id);

  const handleAdd = () => {
    if (!orderable) return;
    addItem(product, quantity);
    toast.success(`${quantity} × ${displayName} · ${t("addToCart")}`);
    onClose();
    setIsOpen(true);
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideCloseButton
        className="w-[calc(100%-1.5rem)] max-w-sm gap-0 overflow-hidden rounded-3xl border-border/70 p-0 shadow-2xl sm:grid sm:max-w-xl sm:grid-cols-[0.95fr_1.05fr]"
      >
        <div className="relative h-48 w-full overflow-hidden bg-surface min-[400px]:h-52 sm:h-full sm:min-h-[21rem]">
          <ProductImage
            src={resolveProductImage(product.image)}
            alt={displayName}
            loading="eager"
            className="h-full w-full object-cover"
          />
          {discountPercentage !== null && (
            <span className="absolute start-3 top-3 rounded-md bg-primary px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
              -{discountPercentage}%
            </span>
          )}

          <div className="absolute end-3 top-3 z-20 flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
              aria-pressed={favorite}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-foreground shadow-md ring-1 ring-black/10 backdrop-blur-xs transition-transform hover:scale-105 hover:text-primary"
            >
              <Heart className={`h-4 w-4 ${favorite ? "fill-primary text-primary" : ""}`} />
            </button>
            <DialogClose
              aria-label="Close"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/95 text-foreground shadow-md ring-1 ring-black/10 backdrop-blur-xs transition-transform hover:scale-105 hover:bg-white"
            >
              <X className="h-5 w-5 stroke-[2.25]" />
            </DialogClose>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-col justify-between p-4 sm:p-5">
          <div className="hidden items-center gap-2 self-end sm:flex">
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
              aria-pressed={favorite}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Heart className={`h-4 w-4 ${favorite ? "fill-primary text-primary" : ""}`} />
            </button>
            <DialogClose
              aria-label="Close"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-2xs transition-colors hover:bg-muted"
            >
              <X className="h-4 w-4 stroke-[2.25]" />
            </DialogClose>
          </div>

          <div>
            <DialogHeader className="text-start">
              <p className="text-xs font-semibold text-primary">
                {displayCategory} · {displayUnit}
              </p>
              <DialogTitle className="mt-0.5 line-clamp-2 text-lg font-extrabold leading-snug sm:text-xl">
                {displayName}
              </DialogTitle>
              <DialogDescription className="sr-only">{displayUnit}</DialogDescription>
            </DialogHeader>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-xl font-extrabold tabular-nums text-primary sm:text-2xl">
                  {formatIqd(product.priceIqd, locale)}{" "}
                  <span className="text-xs font-bold text-primary/80 sm:text-sm">
                    {t("currencyIqd")}
                  </span>
                </p>
                {discountPercentage !== null && (
                  <del className="text-xs font-semibold tabular-nums text-muted-foreground sm:text-sm">
                    {formatIqd(product.originalPriceIqd ?? product.priceIqd, locale)}{" "}
                    {t("currencyIqd")}
                  </del>
                )}
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {!orderable
                  ? t("unavailable")
                  : product.stockQuantity !== null && product.stockQuantity <= 10
                    ? `${product.stockQuantity} ${t("leftInStock")}`
                    : t("inStock")}
              </span>
            </div>

            {displayDescription && (
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {displayDescription}
              </p>
            )}
          </div>

          <div className="mt-3.5 flex flex-col gap-2.5 sm:mt-4">
            <div className="flex items-center justify-between rounded-full border border-border bg-surface px-3 py-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full bg-white shadow-2xs"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label={t("decreaseQuantity")}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="text-sm font-bold tabular-nums sm:text-base">{quantity}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full bg-white shadow-2xs"
                onClick={() => setQuantity((q) => Math.min(maxProductQuantity(product), q + 1))}
                aria-label={t("increaseQuantity")}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Button
              onClick={handleAdd}
              disabled={!orderable}
              className="h-11 w-full rounded-full text-sm font-bold shadow-sm"
            >
              <ShoppingCart className="h-4 w-4" />
              {orderable
                ? `${t("addToCart")} · ${formatIqd(product.priceIqd * quantity, locale)} ${t("currencyIqd")}`
                : t("unavailable")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
