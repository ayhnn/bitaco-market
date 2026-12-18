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
  const { items, itemCount, subtotalIqd, addItem, updateQuantity, removeItem, clearCart } =
    useCart();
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
    <div className="min-h-[65vh] bg-background py-4 sm:py-8">
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
          <div>
            <p className="section-eyebrow text-[10px]">{t("cart")}</p>
            <h1 className="text-xl font-extrabold text-foreground sm:text-3xl">{t("yourCart")}</h1>
          </div>
          {items.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearCart}
              className="h-8 rounded-full px-2.5 text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("clearCart")}
            </Button>
          )}
        </div>

        <div className="mb-3 sm:mb-4">
          <CartDeliveryProgress subtotalIqd={subtotalIqd} settings={data.settings} compact />
        </div>

        {items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-white px-5 py-10 text-center shadow-sm sm:py-14">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <h2 className="mt-3 text-base font-bold text-foreground sm:text-lg">
              {t("emptyCart")}
            </h2>
            <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">
              {t("emptyCartDescription")}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button asChild size="sm" className="rounded-full px-6">
                <Link to="/shop" search={{ category: undefined, q: undefined }}>
                  {t("browse")}
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid items-start gap-3.5 sm:gap-5 lg:grid-cols-3">
            <ul className="space-y-2.5 lg:col-span-2">
              {items.map((item) => {
                const { product, quantity } = item;
                const cartKey = getCartLineKey(item);
                const displayName = localizeProductName(product.id, product.name, locale);
                const displayUnit = localizeUnit(product.unit, locale);
                return (
                  <li
                    key={cartKey}
                    className="flex items-center gap-3 rounded-2xl border border-border/70 bg-white p-2.5 shadow-xs sm:gap-4 sm:rounded-3xl sm:p-3.5"
                  >
                    <ProductImage
                      src={resolveProductImage(product.image)}
                      alt={displayName}
                      width={96}
                      height={96}
                      loading="lazy"
                      className="h-16 w-16 shrink-0 rounded-xl bg-surface object-cover sm:h-24 sm:w-24 sm:rounded-2xl"
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-foreground sm:text-base">
                            {displayName}
                          </p>
                          <p className="text-[11px] text-muted-foreground sm:text-xs">
                            {displayUnit} · {formatIqd(product.priceIqd, locale)} {t("currencyIqd")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(cartKey)}
                          aria-label={`${t("removeItem")} ${displayName}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface hover:text-destructive"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-border bg-surface p-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(cartKey, quantity - 1)}
                            aria-label={`${t("decreaseQuantity")}: ${displayName}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white sm:h-8 sm:w-8"
                          >
                            <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold tabular-nums sm:w-8 sm:text-sm">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(cartKey, quantity + 1)}
                            disabled={quantity >= maxProductQuantity(product)}
                            aria-label={`${t("increaseQuantity")}: ${displayName}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white disabled:opacity-40 sm:h-8 sm:w-8"
                          >
                            <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-extrabold tabular-nums text-foreground sm:text-base">
                          {formatIqd(product.priceIqd * quantity, locale)} {t("currencyIqd")}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <aside className="rounded-2xl border border-border/70 bg-white p-3.5 shadow-sm sm:rounded-3xl sm:p-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-foreground sm:text-lg">
                  {t("orderSummary")}
                </h2>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {t("cashOnDelivery")}
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5 border-b border-border/70 pb-2.5 text-xs sm:text-sm">
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <span>
                    {t("subtotal")} ({itemCount})
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatIqd(subtotalIqd, locale)} {t("currencyIqd")}
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <span>{t("deliveryFee")}</span>
                  <span className="text-end text-xs font-semibold text-foreground">
                    {isFreeByThreshold
                      ? t("free")
                      : deliveryFee === null
                        ? t("deliveryToConfirm")
                        : `${formatIqd(deliveryFee, locale)} ${t("currencyIqd")}`}
                  </span>
                </div>
              </div>
              <div className="flex justify-between gap-3 pt-2.5 text-sm font-extrabold sm:text-base">
                <span>{deliveryFee === null ? t("subtotal") : t("total")}</span>
                <span className="tabular-nums">
                  {formatIqd(totalIqd, locale)} {t("currencyIqd")}
                </span>
              </div>
              <Button
                asChild
                size="lg"
                className="mt-3 h-11 w-full rounded-full bg-brand-deep text-sm font-bold text-white hover:bg-brand-deep/90 sm:h-12"
              >
                <Link to="/checkout">
                  {t("checkout")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="mt-1.5 h-8 w-full rounded-full text-xs"
              >
                <Link to="/shop" search={{ category: undefined, q: undefined }}>
                  {t("continueShopping")}
                </Link>
              </Button>
            </aside>
          </div>
        )}

        {items.length > 2 && (
          <div className="fixed inset-x-3 bottom-[4.35rem] z-30 lg:hidden">
            <Button
              asChild
              size="lg"
              className="h-11 w-full justify-between rounded-full bg-brand-deep px-5 text-sm font-bold text-white shadow-lg hover:bg-brand-deep/95"
            >
              <Link to="/checkout">
                <span>{t("checkout")}</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  {formatIqd(totalIqd, locale)} {t("currencyIqd")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </span>
              </Link>
            </Button>
          </div>
        )}

        {recentOrders.length > 0 && (
          <section className="mt-10 rounded-3xl border border-border/70 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-foreground">
                  <History className="h-4 w-4 text-primary" />
                  {t("recentOrders")}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{t("recentOrdersSubtitle")}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearOrderHistory();
                  setRecentOrders([]);
                }}
                className="rounded-full text-xs text-muted-foreground hover:text-destructive"
              >
                {t("clearHistory")}
              </Button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentOrders.slice(0, 6).map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between rounded-2xl border border-border/70 bg-surface/60 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-foreground">
                        #{order.code}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                      {order.items
                        .map(
                          (it) =>
                            `${it.quantity}× ${localizeProductName(it.productId, it.name, locale)}`,
                        )
                        .join(", ")}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <span className="text-sm font-extrabold tabular-nums text-foreground">
                      {formatIqd(order.subtotalIqd, locale)} {t("currencyIqd")}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleReorder(order)}
                      className="h-8 rounded-full px-3 text-xs font-bold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t("reorder")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
