import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { CartDeliveryProgress } from "@/components/CartDeliveryProgress";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  formatIqd,
  getEffectiveDeliveryFee,
  maxProductQuantity,
  resolveProductImage,
} from "@/data/products";
import { getCartLineKey, useCart } from "@/lib/cart";
import { storefrontQueryOptions } from "@/lib/catalog";
import { localizeProductName, localizeUnit, useI18n } from "@/lib/i18n";

export function CartDrawer() {
  const {
    items,
    itemCount,
    subtotalIqd,
    isOpen,
    setIsOpen,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const { locale, direction, t } = useI18n();
  const { data: storefront } = useQuery(storefrontQueryOptions);
  const settings = storefront?.settings;
  const deliveryStatus = settings
    ? getEffectiveDeliveryFee(subtotalIqd, settings)
    : { feeIqd: null, isFreeByThreshold: false };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent
        side={direction === "rtl" ? "left" : "right"}
        className="flex w-full flex-col bg-white p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border/60 px-5 py-3.5 pe-12 text-start">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="text-base font-extrabold text-foreground sm:text-lg">
              {t("yourCart")}{" "}
              {itemCount > 0 && (
                <span className="font-semibold tabular-nums text-muted-foreground">
                  ({itemCount})
                </span>
              )}
            </SheetTitle>
            {items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("clearCart")}
              </button>
            )}
          </div>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-foreground">{t("emptyCart")}</h3>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              {t("emptyCartDescription")}
            </p>
            <Button asChild className="mt-5 rounded-full px-6" onClick={() => setIsOpen(false)}>
              <Link to="/shop" search={{ category: undefined, q: undefined }}>
                {t("browse")}
              </Link>
            </Button>
          </div>
        ) : (
          <>
            {settings && (
              <div className="border-b border-border/50 px-5 py-2.5">
                <CartDeliveryProgress subtotalIqd={subtotalIqd} settings={settings} compact />
              </div>
            )}

            <ul className="min-w-0 flex-1 divide-y divide-border/60 overflow-x-hidden overflow-y-auto px-5">
              {items.map((item) => {
                const { product, quantity } = item;
                const cartKey = getCartLineKey(item);
                const displayName = localizeProductName(product.id, product.name, locale);
                const displayUnit = localizeUnit(product.unit, locale);
                return (
                  <li key={cartKey} className="flex min-w-0 items-center gap-3.5 py-3.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-inset ring-black/[0.06]">
                      <ProductImage
                        src={resolveProductImage(product.image)}
                        alt={displayName}
                        width={160}
                        height={160}
                        loading="lazy"
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground">{displayUnit}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(cartKey)}
                          aria-label={`${t("removeItem")} ${displayName}`}
                          className="-me-1.5 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-destructive"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-border/80 bg-surface p-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(cartKey, quantity - 1)}
                            aria-label={`${t("decreaseQuantity")}: ${displayName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-white"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(cartKey, quantity + 1)}
                            disabled={quantity >= maxProductQuantity(product)}
                            aria-label={`${t("increaseQuantity")}: ${displayName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-white disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="text-sm font-bold tabular-nums text-foreground">
                          {formatIqd(product.priceIqd * quantity, locale)} {t("currencyIqd")}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-border/60 bg-surface/60 px-5 py-4">
              <div className="flex items-center justify-between text-base font-extrabold text-foreground">
                <span>{t("subtotal")}</span>
                <span className="tabular-nums">
                  {formatIqd(subtotalIqd, locale)} {t("currencyIqd")}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {deliveryStatus.isFreeByThreshold
                  ? `${t("deliveryFee")}: ${t("free")}`
                  : deliveryStatus.feeIqd !== null
                    ? `${t("deliveryFee")}: ${formatIqd(deliveryStatus.feeIqd, locale)} ${t("currencyIqd")}`
                    : t("deliveryToConfirm")}{" "}
                · {t("cashOnDelivery")}
              </p>
              <Button
                asChild
                className="mt-3.5 h-12 w-full rounded-full bg-brand-deep text-sm font-bold text-white hover:bg-brand-deep/90"
                size="lg"
                onClick={() => setIsOpen(false)}
              >
                <Link to="/checkout">
                  {t("checkout")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
