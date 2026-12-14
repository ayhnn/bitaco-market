import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatIqd, resolveProductImage, type Product } from "@/data/products";
import { useCartActions } from "@/lib/cart";
import { ProductImage } from "@/components/ProductImage";
import { useI18n } from "@/lib/i18n";

interface ProductDetailDialogProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailDialog({ product, onClose }: ProductDetailDialogProps) {
  const { addItem, setIsOpen } = useCartActions();
  const { locale, t } = useI18n();
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) setQuantity(1);
  }, [product]);

  if (!product) return null;

  const handleAdd = () => {
    addItem(product, quantity);
    toast.success(`${quantity} × ${product.name} · ${t("addToCart")}`);
    onClose();
    setIsOpen(true);
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[76dvh] w-[calc(100%-2rem)] max-w-sm gap-0 overflow-y-auto rounded-xl p-0 sm:max-h-[82dvh] sm:max-w-2xl sm:grid sm:grid-cols-[0.85fr_1.15fr] sm:overflow-hidden">
        <div className="flex h-40 items-center justify-center bg-surface sm:h-full sm:min-h-[22rem]">
          <ProductImage
            src={resolveProductImage(product.image)}
            alt={product.name}
            loading="eager"
            className="studio-product-image h-36 w-36 rounded-lg bg-white object-contain p-2 sm:h-full sm:w-full sm:rounded-none"
          />
        </div>

        <div className="flex min-h-0 flex-col p-3.5 sm:p-6">
          <DialogHeader className="text-left">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
              {product.category}
            </p>
            <DialogTitle className="mt-1 pr-6 text-lg leading-tight sm:text-2xl">
              {product.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {product.unit}
            </DialogDescription>
          </DialogHeader>

          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:mt-4 sm:text-sm">
            {product.description}
          </p>

          <p className="mt-3 text-lg font-bold tabular-nums text-foreground sm:mt-5 sm:text-2xl">
            {formatIqd(product.priceIqd, locale)}
          </p>

          <div className="mt-3 flex flex-col gap-2.5 sm:mt-auto sm:pt-6">
            <div className="flex items-center justify-between rounded-md border border-border px-2.5 py-0.5">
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
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <Button onClick={handleAdd} className="h-10 w-full text-sm">
              <ShoppingBag className="h-4 w-4" />
              Add to cart · {formatIqd(product.priceIqd * quantity, locale)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
