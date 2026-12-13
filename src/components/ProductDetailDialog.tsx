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

interface ProductDetailDialogProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailDialog({ product, onClose }: ProductDetailDialogProps) {
  const { addItem, setIsOpen } = useCartActions();
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) setQuantity(1);
  }, [product]);

  if (!product) return null;

  const handleAdd = () => {
    addItem(product, quantity);
    toast.success(\`Added \${quantity} × \${product.name} to cart\`);
    onClose();
    setIsOpen(true);
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[86dvh] w-[calc(100%-2rem)] max-w-lg gap-0 overflow-y-auto p-0 sm:grid sm:grid-cols-[0.9fr_1.1fr] sm:overflow-hidden">
        <div className="h-36 bg-surface sm:h-full sm:min-h-0">
          <img
            src={resolveProductImage(product.image)}
            alt={product.name}
            width={816}
            height={816}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="flex min-h-0 flex-col p-4 sm:p-5">
          <DialogHeader className="text-left">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              {product.category}
            </p>
            <DialogTitle className="mt-1 pr-6 text-xl leading-tight">{product.name}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Pack size: {product.unit}
            </DialogDescription>
          </DialogHeader>

          <p className="mt-3 text-sm leading-relaxed text-foreground/85">{product.description}</p>

          <p className="mt-4 text-xl font-bold tabular-nums text-foreground">
            {formatIqd(product.priceIqd)}
          </p>

          <div className="mt-auto flex flex-col gap-2.5 pt-4">
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-1">
              <span className="text-sm font-medium text-muted-foreground">Quantity</span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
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
                  className="h-7 w-7"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <Button onClick={handleAdd} className="h-10 w-full">
              <ShoppingBag className="h-4 w-4" />
              Add to cart · {formatIqd(product.priceIqd * quantity)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
