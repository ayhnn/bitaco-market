import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatIqd, maxProductQuantity, resolveProductImage } from "@/data/products";
import { useCart } from "@/lib/cart";
import { useStorefront } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your Cart — Bitaco Market" },
      { name: "description", content: "Review your Bitaco Market grocery order." },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { data } = useStorefront();
  const {
    items,
    itemCount,
    subtotalIqd,
    updateQuantity,
    removeItem,
    clearCart,
    hasLastOrder,
    repeatLastOrder,
  } = useCart();
  const { locale, t } = useI18n();
  const deliveryFee = data.settings.deliveryFeeIqd;

  return (
    <div className="min-h-[65vh] bg-background py-7 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <p className="section-eyebrow">{t("cart")}</p>
            <h1 className="mt-1 text-2xl font-extrabold text-foreground sm:text-3xl">
              {t("yourCart")}
            </h1>
          </div>
          {items.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              onClick={clearCart}
              className="text-muted-foreground"
            >
              <Trash2 className="h-4 w-4" />
              {t("clearCart")}
            </Button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-white px-5 py-14 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
              <ShoppingBag className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-foreground">{t("emptyCart")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Add fresh groceries and daily essentials to get started.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button asChild className="rounded-full">
                <Link to="/shop" search={{ category: undefined, q: undefined }}>
                  {t("browse")}
                </Link>
              </Button>
              {hasLastOrder && (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  onClick={repeatLastOrder}
                >
                  {t("repeatOrder")}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-3">
            <ul className="space-y-3 lg:col-span-2">
              {items.map(({ product, quantity }) => (
                <li
                  key={product.id}
                  className="flex gap-3 rounded-2xl border border-border/80 bg-white p-3 shadow-sm sm:gap-4 sm:p-4"
                >
                  <img
                    src={resolveProductImage(product.image)}
                    alt={product.name}
                    width={128}
                    height={128}
                    loading="lazy"
                    className="h-24 w-24 shrink-0 rounded-xl bg-surface object-contain p-2 sm:h-28 sm:w-28"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground sm:text-base">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {product.unit} · {formatIqd(product.priceIqd, locale)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                      <div className="inline-flex items-center rounded-full border border-border bg-surface p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity - 1)}
                          aria-label={`Decrease quantity of ${product.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-bold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                          disabled={quantity >= maxProductQuantity(product)}
                          aria-label={`Increase quantity of ${product.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-extrabold tabular-nums text-foreground sm:text-base">
                        {formatIqd(product.priceIqd * quantity, locale)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <aside className="rounded-3xl border border-border/80 bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-24">
              <h2 className="text-lg font-extrabold text-foreground">{t("orderSummary")}</h2>
              <div className="mt-5 space-y-3 border-b border-border pb-4 text-sm">
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <span>
                    {t("subtotal")} ({itemCount})
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatIqd(subtotalIqd, locale)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <span>{t("deliveryFee")}</span>
                  <span className="text-end text-xs">
                    {deliveryFee === null ? t("deliveryToConfirm") : formatIqd(deliveryFee, locale)}
                  </span>
                </div>
              </div>
              <div className="flex justify-between gap-3 pt-4 text-base font-extrabold">
                <span>{deliveryFee === null ? t("subtotal") : t("total")}</span>
                <span className="tabular-nums">
                  {formatIqd(subtotalIqd + (deliveryFee ?? 0), locale)}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{t("cashOnDelivery")}</p>
              <Button asChild size="lg" className="mt-5 h-12 w-full rounded-full font-bold">
                <Link to="/checkout">{t("checkout")}</Link>
              </Button>
              <Button asChild variant="ghost" className="mt-2 w-full rounded-full">
                <Link to="/shop" search={{ category: undefined, q: undefined }}>
                  {t("continueShopping")}
                </Link>
              </Button>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
