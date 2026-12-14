import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag, Trash2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatIqd, resolveProductImage } from "@/data/products";
import { useCart } from "@/lib/cart";
import { useI18n } from "@/lib/i18n";

export function CartDrawer() {
  const {
    items,
    itemCount,
    subtotalIqd,
    isOpen,
    setIsOpen,
    updateQuantity,
    removeItem,
    hasLastOrder,
    repeatLastOrder,
  } = useCart();
  const { locale, t } = useI18n();

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent className="flex w-full flex-col p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle className="text-lg">
            {t("yourCart")} ({itemCount})
          </SheetTitle>
          <SheetDescription>Cash on delivery in Duhok</SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-foreground">{t("emptyCart")}</h3>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              Add fresh produce, pantry staples, or household essentials to start your order.
            </p>
            <Button asChild className="mt-6" onClick={() => setIsOpen(false)}>
              <Link to="/shop" search={{ category: undefined, q: undefined }}>
                {t("browse")}
              </Link>
            </Button>
            {hasLastOrder && (
              <Button type="button" variant="outline" className="mt-2" onClick={repeatLastOrder}>
                <RotateCcw className="h-4 w-4" />
                {t("repeatOrder")}
              </Button>
            )}
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="flex gap-4 py-4">
                  <img
                    src={resolveProductImage(product.image)}
                    alt={product.name}
                    width={816}
                    height={816}
                    loading="lazy"
                    className="studio-product-image h-20 w-20 shrink-0 rounded-md border border-border bg-white object-contain p-1"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{product.name}</p>
                        <p className="text-xs text-muted-foreground">{product.unit}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="inline-flex items-center rounded-md border border-border">
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity - 1)}
                          aria-label={`Decrease quantity of ${product.name}`}
                          className="flex h-10 w-10 items-center justify-center text-foreground hover:bg-muted"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                          aria-label={`Increase quantity of ${product.name}`}
                          className="flex h-10 w-10 items-center justify-center text-foreground hover:bg-muted"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {formatIqd(product.priceIqd * quantity, locale)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="border-t border-border bg-surface px-5 py-4">
              <div className="flex items-center justify-between text-base font-semibold text-foreground">
                <span>{t("subtotal")}</span>
                <span className="tabular-nums">{formatIqd(subtotalIqd, locale)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Delivery fee to be confirmed · Cash on delivery only
              </p>
              {hasLastOrder && (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 w-full"
                  onClick={repeatLastOrder}
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("repeatOrder")}
                </Button>
              )}
              <Button asChild className="mt-4 w-full" size="lg" onClick={() => setIsOpen(false)}>
                <Link to="/checkout">{t("checkout")}</Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
