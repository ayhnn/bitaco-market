import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, History, Minus, Plus, RotateCcw, ShoppingBag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CartDeliveryProgress } from "@/components/CartDeliveryProgress";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import {
  formatIqd,
  getEffectiveDeliveryFee,
  isProductOrderable,
  maxProductQuantity,
  resolveProductImage,
  resolveProductVariant,
} from "@/data/products";
import { calculateOrderTotal, getCartLineKey, useCart } from "@/lib/cart";
import { useStorefront } from "@/lib/catalog";
import { getCheckoutProducts } from "@/lib/catalog.functions";
import { localizeProductName, localizeUnit, useI18n } from "@/lib/i18n";
import { clearOrderHistory, loadOrderHistory, type SavedOrderRecord } from "@/lib/order-history";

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
    isHydrated,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const { locale, t } = useI18n();
  const [recentOrders, setRecentOrders] = useState<SavedOrderRecord[]>([]);

  useEffect(() => {
    setRecentOrders(loadOrderHistory());
  }, []);

  const { feeIqd: deliveryFee, isFreeByThreshold } = getEffectiveDeliveryFee(
    subtotalIqd,
    data.settings,
  );
  const totalIqd = calculateOrderTotal(subtotalIqd, deliveryFee);

  const handleReorder = async (order: SavedOrderRecord) => {
    const productIds = [...new Set(order.items.map((item) => item.productId))];
    const liveProducts: Array<Awaited<ReturnType<typeof getCheckoutProducts>>[number]> = [];
    for (let index = 0; index < productIds.length; index += 100) {
      const page = productIds.slice(index, index + 100);
      if (page.length > 0) {
        liveProducts.push(...(await getCheckoutProducts({ data: { ids: page } })));
      }
    }
    const productById = new Map(liveProducts.map((product) => [product.id, product]));
    let addedCount = 0;
    let adjustedOrSkipped = false;

    for (const savedItem of order.items) {
      const liveProduct = productById.get(savedItem.productId);
      if (!liveProduct) {
        adjustedOrSkipped = true;
        continue;
      }
      const resolved = savedItem.variantId
        ? resolveProductVariant(liveProduct, savedItem.variantId)
        : liveProduct;
      if (!isProductOrderable(resolved)) {
        adjustedOrSkipped = true;
        continue;
      }
      if (resolved.priceIqd !== savedItem.priceIqd) {
        adjustedOrSkipped = true;
      }
      addItem(liveProduct, savedItem.quantity, savedItem.variantId);
      addedCount += 1;
    }

    if (addedCount === 0) {
      toast.error(t("noAvailableProducts"));
      return;
    }
    if (adjustedOrSkipped) {
      toast.warning(t("reorderPartialWarning"));
    } else {
      toast.success(t("reorderSuccess"));
    }
  };

  return (
    <div className="min-h-[65vh] bg-background py-5 sm:py-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              {t("yourCart")}
            </h1>
            {itemCount > 0 && (
              <span className="text-sm font-medium tabular-nums text-muted-foreground">
                · {itemCount} {t("itemsLabel")}
              </span>
            )}
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-white hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("clearCart")}
            </button>
          )}
        </div>

        <div className="mt-3">
          <CartDeliveryProgress subtotalIqd={subtotalIqd} settings={data.settings} compact />
        </div>

        {!isHydrated ? (
          <div className="mt-4 h-48 animate-pulse rounded-2xl border border-border/50 bg-white/70" />
        ) : items.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-border/70 bg-white px-5 py-12 text-center sm:py-16">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <h2 className="mt-3 text-base font-bold text-foreground sm:text-lg">
              {t("emptyCart")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("emptyCartDescription")}</p>
            <Button asChild size="sm" className="mt-5 h-10 rounded-full px-6">
              <Link to="/shop" search={{ category: undefined, q: undefined }}>
                {t("browse")}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="mt-4 grid items-start gap-4 sm:gap-6 lg:grid-cols-12">
            <ul className="min-w-0 divide-y divide-border/60 rounded-2xl border border-border/70 bg-white px-4 sm:px-5 lg:col-span-7">
              {items.map((item) => {
                const { product, quantity } = item;
                const cartKey = getCartLineKey(item);
                const displayName = localizeProductName(product.id, product.name, locale);
                const displayUnit = localizeUnit(product.unit, locale);
                return (
                  <li key={cartKey} className="flex min-w-0 items-center gap-3.5 py-3.5 sm:py-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-inset ring-black/[0.06] sm:h-20 sm:w-20">
                      <ProductImage
                        src={resolveProductImage(product.image)}
                        alt={displayName}
                        width={96}
                        height={96}
                        loading="lazy"
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground sm:text-base">
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {displayUnit} · {formatIqd(product.priceIqd, locale)} {t("currencyIqd")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(cartKey)}
                          aria-label={`${t("removeItem")} ${displayName}`}
                          className="-me-1.5 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-destructive"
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
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold tabular-nums sm:text-sm">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(cartKey, quantity + 1)}
                            disabled={quantity >= maxProductQuantity(product)}
                            aria-label={`${t("increaseQuantity")}: ${displayName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-white disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-bold tabular-nums text-foreground sm:text-base">
                          {formatIqd(product.priceIqd * quantity, locale)} {t("currencyIqd")}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <aside className="min-w-0 rounded-2xl border border-border/70 bg-white p-4 sm:p-5 lg:sticky lg:top-24 lg:col-span-5">
              <div className="space-y-2 border-b border-border/60 pb-3 text-sm">
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <span>{t("subtotal")}</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatIqd(subtotalIqd, locale)} {t("currencyIqd")}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <span>{t("deliveryFee")}</span>
                  <span className="text-end font-semibold text-foreground">
                    {isFreeByThreshold
                      ? t("free")
                      : deliveryFee === null
                        ? t("toBeConfirmed")
                        : `${formatIqd(deliveryFee, locale)} ${t("currencyIqd")}`}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-3 pt-3">
                <span className="text-base font-bold text-foreground">{t("total")}</span>
                <span className="text-lg font-extrabold tabular-nums text-foreground">
                  {formatIqd(totalIqd, locale)} {t("currencyIqd")}
                </span>
              </div>

              <Button
                asChild
                size="lg"
                className="mt-4 h-12 w-full rounded-full bg-brand-deep text-sm font-bold text-white hover:bg-brand-deep/90"
              >
                <Link to="/checkout">
                  {t("checkout")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>

              <Link
                to="/shop"
                search={{ category: undefined, q: undefined }}
                className="mt-3 block text-center text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {t("continueShopping")}
              </Link>
            </aside>
          </div>
        )}

        {recentOrders.length > 0 && (
          <section className="mt-8 rounded-2xl border border-border/70 bg-white px-4 py-4 sm:px-5 sm:py-5">
            <div className="flex items-center justify-between gap-2 pb-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                <History className="h-4 w-4 text-primary" />
                {t("recentOrders")}
              </h2>
              <button
                type="button"
                onClick={() => {
                  clearOrderHistory();
                  setRecentOrders([]);
                }}
                className="min-h-9 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-surface hover:text-destructive"
              >
                {t("clearHistory")}
              </button>
            </div>

            <ul className="divide-y divide-border/60">
              {recentOrders.slice(0, 4).map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-bold text-foreground">#{order.code}</span>
                      <span>·</span>
                      <span>{new Date(order.createdAt).toLocaleDateString()}</span>
                      <span>·</span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatIqd(order.subtotalIqd, locale)} {t("currencyIqd")}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {order.items
                        .map(
                          (it) =>
                            `${it.quantity}× ${localizeProductName(it.productId, it.name, locale)}`,
                        )
                        .join(", ")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleReorder(order)}
                    className="h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("reorder")}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
