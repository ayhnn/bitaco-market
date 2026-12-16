import { useEffect, useState } from "react";
import { Heart, Minus, Plus, ShoppingBag } from "lucide-react";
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
import { useI18n } from "@/lib/i18n";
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

  const discountPercentage = getDiscountPercentage(product);
  const handleAdd = () => {
    if (!isProductOrderable(product)) return;
    addItem(product, quantity);
    toast.success(`${quantity} × ${product.name} · ${t("addToCart")}`);
    onClose();
    setIsOpen(true);
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[min(90dvh,48rem)] w-[calc(100%-1.5rem)] max-w-sm gap-0 overflow-y-auto rounded-3xl border-border/70 p-0 shadow-2xl sm:max-w-3xl sm:grid sm:grid-cols-[1fr_1.1fr] sm:overflow-hidden">
        <div className="flex h-52 items-center justify-center bg-surface sm:h-full sm:min-h-[28rem]">
          <ProductImage
            src={resolveProductImage(product.image)}
            alt={product.name}
            loading="eager"
            className="studio-product-image h-44 w-44 rounded-2xl bg-white object-contain p-3 sm:h-[75%] sm:w-[75%]"
          />
        </div>

        <div className="flex min-h-0 flex-col p-5 sm:p-7">
          <DialogHeader className="text-left">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                {product.category}
              </p>
              <button
                type="button"
                onClick={() => toggleFavorite(product.id)}
                aria-label={`${isFavorite(product.id) ? t("removeFavorite") : t("addFavorite")} ${product.name}`}
                aria-pressed={isFavorite(product.id)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary hover:bg-accent"
              >
                <Heart className={`h-5 w-5 ${isFavorite(product.id) ? "fill-current" : ""}`} />
              </button>
            </div>
            <DialogTitle className="mt-1 pr-6 text-lg leading-tight sm:text-2xl">
              {product.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {product.unit}
            </DialogDescription>
          </DialogHeader>

          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:mt-5">
            {product.description}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 sm:mt-6">
            <p className="text-2xl font-extrabold tabular-nums text-primary sm:text-3xl">
              {formatIqd(product.priceIqd, locale)}
            </p>
            {discountPercentage !== null && (
              <>
                <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-extrabold text-white">
                  -{discountPercentage}%
                </span>
                <del className="text-sm font-semibold tabular-nums text-muted-foreground">
                  {formatIqd(product.originalPriceIqd ?? product.priceIqd, locale)}
                </del>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{product.unit}</p>

          <div className="mt-5 flex flex-col gap-3 sm:mt-auto sm:pt-8">
            <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-3 py-1">
              <span className="text-xs font-medium text-muted-foreground">{t("quantity")}</span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums">
                  {quantity}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10"
                  onClick={() => setQuantity((q) => Math.min(maxProductQuantity(product), q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <Button
              onClick={handleAdd}
              disabled={!isProductOrderable(product)}
              className="h-12 w-full rounded-full text-sm font-bold"
            >
              <ShoppingBag className="h-4 w-4" />
              {isProductOrderable(product)
                ? `${t("addToCart")} · ${formatIqd(product.priceIqd * quantity, locale)}`
                : t("unavailable")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
