import { useEffect, useState } from "react";
import { Heart, Minus, Plus, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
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
  relatedProducts?: readonly Product[];
  onSelectProduct?: (product: Product) => void;
  onClose: () => void;
}

export function ProductDetailDialog({
  product,
  relatedProducts = [],
  onSelectProduct,
  onClose,
}: ProductDetailDialogProps) {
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
  const sameCategory = relatedProducts.filter(
    (item) =>
      item.id !== product.id && item.categoryId === product.categoryId && isProductOrderable(item),
  );
  const otherCategory = relatedProducts.filter(
    (item) =>
      item.id !== product.id && item.categoryId !== product.categoryId && isProductOrderable(item),
  );
  const related = [...sameCategory, ...otherCategory].slice(0, 3);

  const handleAdd = () => {
    if (!orderable) return;
    addItem(product, quantity);
    toast.success(`${quantity} × ${displayName} · ${t("addToCart")}`);
    onClose();
    setIsOpen(true);
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[min(92dvh,48rem)] w-[calc(100%-1.5rem)] max-w-md gap-0 overflow-y-auto rounded-3xl border-border/70 p-0 shadow-2xl sm:grid sm:max-w-2xl sm:grid-cols-[1fr_1.1fr] sm:overflow-hidden">
        <div className="relative aspect-square w-full overflow-hidden bg-surface sm:aspect-auto sm:h-full sm:min-h-[26rem]">
          <ProductImage
            src={resolveProductImage(product.image)}
            alt={displayName}
            loading="eager"
            className="h-full w-full object-cover"
          />
          {discountPercentage !== null && (
            <span className="absolute start-3.5 top-3.5 rounded-md bg-primary px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
              -{discountPercentage}%
            </span>
          )}
          <button
            type="button"
            onClick={() => toggleFavorite(product.id)}
            aria-label={`${isFavorite(product.id) ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
            aria-pressed={isFavorite(product.id)}
            className="absolute bottom-3.5 end-3.5 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-muted-foreground shadow-md backdrop-blur-xs transition-colors hover:text-primary"
          >
            <Heart
              className={`h-4 w-4 ${isFavorite(product.id) ? "fill-primary text-primary" : ""}`}
            />
          </button>
        </div>

        <div className="flex min-h-0 flex-col p-5 sm:p-6">
          <DialogHeader className="text-start">
            <p className="text-xs font-semibold text-primary">
              {displayCategory} · {displayUnit}
            </p>
            <DialogTitle className="mt-1 pe-6 text-xl leading-tight sm:text-2xl">
              {displayName}
            </DialogTitle>
            <DialogDescription className="sr-only">{displayUnit}</DialogDescription>
          </DialogHeader>

          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <p className="text-2xl font-extrabold tabular-nums text-primary sm:text-3xl">
              {formatIqd(product.priceIqd, locale)}{" "}
              <span className="text-sm font-bold text-primary/80">{t("currencyIqd")}</span>
            </p>
            {discountPercentage !== null && (
              <del className="text-sm font-semibold tabular-nums text-muted-foreground">
                {formatIqd(product.originalPriceIqd ?? product.priceIqd, locale)} {t("currencyIqd")}
              </del>
            )}
          </div>

          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            {displayDescription}
          </p>

          <p className="mt-2 text-xs font-medium text-muted-foreground">
            {!orderable
              ? t("unavailable")
              : product.stockQuantity !== null && product.stockQuantity <= 10
                ? `${product.stockQuantity} ${t("leftInStock")}`
                : t("inStock")}
          </p>

          <div className="mt-4 flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-full border border-border bg-surface px-4 py-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-full bg-white shadow-2xs"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label={t("decreaseQuantity")}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="text-base font-bold tabular-nums">{quantity}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-full bg-white shadow-2xs"
                onClick={() => setQuantity((q) => Math.min(maxProductQuantity(product), q + 1))}
                aria-label={t("increaseQuantity")}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Button
              onClick={handleAdd}
              disabled={!orderable}
              className="h-12 w-full rounded-full text-sm font-bold shadow-sm"
            >
              <ShoppingCart className="h-4 w-4" />
              {orderable
                ? `${t("addToCart")} · ${formatIqd(product.priceIqd * quantity, locale)} ${t("currencyIqd")}`
                : t("unavailable")}
            </Button>
          </div>

          {related.length > 0 && onSelectProduct && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="mb-2.5 text-xs font-bold text-foreground">{t("relatedProducts")}</p>
              <div className="grid grid-cols-3 gap-2.5">
                {related.map((item) => {
                  const relatedName = localizeProductName(item.id, item.name, locale);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectProduct(item)}
                      className="group flex flex-col items-center overflow-hidden rounded-xl border border-border/60 bg-surface text-center transition-colors hover:border-primary/40 hover:bg-white"
                    >
                      <div className="aspect-square w-full overflow-hidden bg-surface">
                        <ProductImage
                          src={resolveProductImage(item.image)}
                          alt={relatedName}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      <span className="line-clamp-1 w-full px-1.5 py-1.5 text-[11px] font-semibold text-foreground group-hover:text-primary">
                        {relatedName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
