import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Copy,
  Eraser,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_STORE_WHATSAPP, formatIqd, getEffectiveDeliveryFee } from "@/data/products";
import {
  calculateOrderTotal,
  calculateSubtotal,
  generateOrderCode,
  getCartLineKey,
  useCart,
} from "@/lib/cart";
import { getCheckoutProducts } from "@/lib/catalog.functions";
import { useStorefront } from "@/lib/catalog";
import { reconcileCheckoutCart } from "@/lib/checkout-reconciliation";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/checkout-schema";
import { localizeProductName, localizeUnit, useI18n } from "@/lib/i18n";
import {
  clearSavedCustomerProfile,
  loadSavedCustomerProfile,
  saveCustomerProfile,
  saveOrderToHistory,
} from "@/lib/order-history";
import {
  buildOrderMessage,
  buildWhatsAppUrl,
  isValidWhatsappNumber,
  type OrderSnapshot,
} from "@/lib/whatsapp";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — Bitaco Market" },
      {
        name: "description",
        content:
          "Send your Bitaco Market grocery order through WhatsApp and pay cash on delivery in Duhok.",
      },
      { property: "og:title", content: "Checkout — Bitaco Market" },
      {
        property: "og:description",
        content:
          "Send your Bitaco Market grocery order through WhatsApp and pay cash on delivery in Duhok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckoutPage,
});

type FormErrors = Partial<Record<keyof CheckoutFormValues, string>>;

interface LaunchedOrderFallback {
  code: string;
  whatsappUrl: string;
  message: string;
}

function openWhatsAppDirectly(url: string) {
  if (typeof window === "undefined") return;
  const isEmbedded = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  if (isEmbedded) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return;
  }

  window.location.assign(url);
}

function CheckoutPage() {
  const queryClient = useQueryClient();
  const { data } = useStorefront();
  const { items, itemCount, subtotalIqd, isHydrated, clearCart, replaceItems } = useCart();
  const { locale, t } = useI18n();
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [rememberDetails, setRememberDetails] = useState(true);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [minimumOrderError, setMinimumOrderError] = useState("");
  const [launchedOrder, setLaunchedOrder] = useState<LaunchedOrderFallback | null>(null);
  const reconciledSignatureRef = useRef<string>("");

  useEffect(() => {
    const saved = loadSavedCustomerProfile();
    if (saved) {
      setCustomerName((prev) => prev || saved.customerName);
      setPhoneNumber((prev) => prev || saved.phoneNumber);
      setDeliveryAddress((prev) => prev || saved.deliveryAddress);
      setHasSavedProfile(Boolean(saved.customerName || saved.phoneNumber || saved.deliveryAddress));
    }
  }, []);

  // Reconcile live catalog prices and stock in the background on entry so clicking WhatsApp is instant.
  const cartSignature = items
    .map((item) => `${getCartLineKey(item)}:${item.product.priceIqd}:${item.quantity}`)
    .join("|");

  useEffect(() => {
    if (!isHydrated || items.length === 0) return;
    if (reconciledSignatureRef.current === cartSignature) return;
    reconciledSignatureRef.current = cartSignature;

    let cancelled = false;
    void getCheckoutProducts({
      data: { ids: Array.from(new Set(items.map(({ product }) => product.id))) },
    })
      .then((latestProducts) => {
        if (cancelled) return;
        const reconciliation = reconcileCheckoutCart(items, latestProducts);
        if (reconciliation.hasChanges) {
          reconciledSignatureRef.current = reconciliation.items
            .map((item) => `${getCartLineKey(item)}:${item.product.priceIqd}:${item.quantity}`)
            .join("|");
          replaceItems(reconciliation.items);
          toast.warning(t("cartUpdatedReview"));
        }
      })
      .catch(() => {
        // Silent fallback: cached cart items remain orderable without blocking the button.
      });

    return () => {
      cancelled = true;
    };
  }, [isHydrated, cartSignature, items, replaceItems, t]);

  const settings = data.settings;
  const deliveryOpen = settings.deliveryOpen !== false;
  const whatsappNumber = settings.whatsappNumber || DEFAULT_STORE_WHATSAPP;
  const { feeIqd: deliveryFeeIqd, isFreeByThreshold } = getEffectiveDeliveryFee(
    subtotalIqd,
    settings,
  );
  const totalIqd = calculateOrderTotal(subtotalIqd, deliveryFeeIqd);
  const minimumOrderIqd = settings.minimumOrderIqd || 0;

  const handleClearSavedDetails = () => {
    clearSavedCustomerProfile();
    setCustomerName("");
    setPhoneNumber("");
    setDeliveryAddress("");
    setHasSavedProfile(false);
  };

  const copyOrderMessage = async (message: string) => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success(t("orderCopied"));
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = message;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      if (copied) toast.success(t("orderCopied"));
      else toast.error(t("orderCopyFailed"));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!deliveryOpen) {
      toast.error(t("deliveryClosedNow"));
      return;
    }

    const parsed = checkoutSchema.safeParse({ customerName, phoneNumber, deliveryAddress });
    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof CheckoutFormValues | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] =
            key === "customerName"
              ? t("validationName")
              : key === "phoneNumber"
                ? t("validationPhone")
                : key === "deliveryAddress"
                  ? t("validationAddress")
                  : issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setMinimumOrderError("");

    if (items.length === 0) {
      toast.error(t("noAvailableProducts"));
      return;
    }

    const currentSubtotalIqd = calculateSubtotal(items);
    if (minimumOrderIqd > 0 && currentSubtotalIqd < minimumOrderIqd) {
      setMinimumOrderError(
        `${t("minimumOrder")}: ${formatIqd(minimumOrderIqd, locale)} ${t("currencyIqd")}.`,
      );
      return;
    }

    const { feeIqd: finalDeliveryFee } = getEffectiveDeliveryFee(currentSubtotalIqd, settings);
    const snapshot: OrderSnapshot = {
      code: generateOrderCode(),
      customer: parsed.data,
      items,
      subtotalIqd: currentSubtotalIqd,
      deliveryFeeIqd: finalDeliveryFee,
      totalIqd: calculateOrderTotal(currentSubtotalIqd, finalDeliveryFee),
    };

    const message = buildOrderMessage(snapshot, locale);
    if (!isValidWhatsappNumber(whatsappNumber)) {
      toast.error(t("storeWhatsappNotConfigured"));
      void copyOrderMessage(message);
      return;
    }

    const whatsappUrl = buildWhatsAppUrl(whatsappNumber, message);

    if (rememberDetails) {
      saveCustomerProfile(parsed.data);
      setHasSavedProfile(true);
    }
    saveOrderToHistory(snapshot);

    const uniqueSuffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const orderId = `${snapshot.code}-${uniqueSuffix}`;
    const payloadJson = JSON.stringify({
      id: orderId,
      orderCode: snapshot.code,
      customerName: snapshot.customer.customerName,
      phoneNumber: snapshot.customer.phoneNumber,
      deliveryAddress: snapshot.customer.deliveryAddress,
      items: snapshot.items.map((item) => ({
        productId: item.product.id,
        ...(item.variantId ? { variantId: item.variantId } : {}),
        quantity: item.quantity,
      })),
    });

    // Fire-and-forget with keepalive so WhatsApp opens at 0ms while D1 saves reliably across navigation.
    void fetch("/api/orders/whatsapp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payloadJson,
      keepalive: payloadJson.length < 60_000,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const result = (await response.json().catch(() => null)) as { deducted?: boolean } | null;
        if (result?.deducted) {
          void queryClient.invalidateQueries({ queryKey: ["storefront"] });
        }
      })
      .catch(() => undefined);

    setLaunchedOrder({ code: snapshot.code, whatsappUrl, message });
    openWhatsAppDirectly(whatsappUrl);
  };

  if (!isHydrated) {
    return (
      <div className="bg-background py-5 sm:py-8">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="h-8 w-40 animate-pulse rounded-lg bg-white/70" />
          <div className="mt-5 grid gap-4 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-2xl border border-border/50 bg-white/70 lg:col-span-7" />
            <div className="h-56 animate-pulse rounded-2xl border border-border/50 bg-white/70 lg:col-span-5" />
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-background py-14">
        <div className="mx-auto max-w-lg px-4 text-center sm:px-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-foreground sm:text-2xl">
            {t("emptyCart")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("addItemsBeforeCheckout")}</p>
          <Button asChild className="mt-5 h-10 rounded-full px-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              {t("browse")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background py-5 sm:py-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {t("checkoutTitle")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {t("cashOnDelivery")} · {settings.deliveryWindow || t("deliveryWindowSameDayValue")}
          </p>
        </div>

        {!deliveryOpen && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
          >
            <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="min-w-0">
              <p className="font-semibold">{t("deliveryClosedNow")}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-amber-900/85">
                {settings.deliveryClosedNote?.trim() || t("deliveryClosedDefaultNote")}
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 grid items-start gap-4 sm:mt-5 sm:gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="min-w-0 space-y-4 rounded-2xl border border-border/70 bg-white p-4 sm:p-6 lg:col-span-7"
          >
            {hasSavedProfile && (
              <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5 text-xs">
                <span className="font-medium text-primary">{t("savedDetailsApplied")}</span>
                <button
                  type="button"
                  onClick={handleClearSavedDetails}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-destructive"
                >
                  <Eraser className="h-3 w-3" />
                  {t("clearSavedDetails")}
                </button>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="customerName" className="text-xs font-semibold sm:text-sm">
                  {t("fullName")}
                </Label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="customerName"
                    name="customerName"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (errors.customerName) {
                        setErrors((prev) => ({ ...prev, customerName: undefined }));
                      }
                    }}
                    placeholder={t("fullNamePlaceholder")}
                    aria-invalid={Boolean(errors.customerName)}
                    className="h-11 ps-9 text-sm"
                  />
                </div>
                {errors.customerName && (
                  <p className="text-xs font-medium text-destructive">{errors.customerName}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phoneNumber" className="text-xs font-semibold sm:text-sm">
                  {t("phone")}
                </Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="phoneNumber"
                    name="phoneNumber"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      if (errors.phoneNumber) {
                        setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
                      }
                    }}
                    placeholder={t("phonePlaceholder")}
                    aria-invalid={Boolean(errors.phoneNumber)}
                    className="h-11 ps-9 text-sm"
                  />
                </div>
                {errors.phoneNumber && (
                  <p className="text-xs font-medium text-destructive">{errors.phoneNumber}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deliveryAddress" className="text-xs font-semibold sm:text-sm">
                {t("address")}
              </Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                <Textarea
                  id="deliveryAddress"
                  name="deliveryAddress"
                  rows={2}
                  autoComplete="street-address"
                  value={deliveryAddress}
                  onChange={(e) => {
                    setDeliveryAddress(e.target.value);
                    if (errors.deliveryAddress) {
                      setErrors((prev) => ({ ...prev, deliveryAddress: undefined }));
                    }
                  }}
                  placeholder={t("addressPlaceholder")}
                  aria-invalid={Boolean(errors.deliveryAddress)}
                  className="min-h-14 ps-9 text-sm"
                />
              </div>
              {errors.deliveryAddress && (
                <p className="text-xs font-medium text-destructive">{errors.deliveryAddress}</p>
              )}
            </div>

            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={rememberDetails}
                onChange={(e) => setRememberDetails(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>{t("rememberDeliveryDetails")}</span>
            </label>

            {minimumOrderIqd > 0 && subtotalIqd < minimumOrderIqd && !minimumOrderError && (
              <p className="text-xs text-muted-foreground">
                {t("minimumOrder")}: {formatIqd(minimumOrderIqd, locale)} {t("currencyIqd")}
              </p>
            )}
            {minimumOrderError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {minimumOrderError}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={!deliveryOpen}
              className={`h-12 w-full rounded-full text-sm font-bold ${
                deliveryOpen
                  ? "bg-brand-deep text-white hover:bg-brand-deep/90"
                  : "cursor-not-allowed bg-muted text-muted-foreground opacity-100 hover:bg-muted"
              }`}
            >
              {deliveryOpen ? (
                <>
                  <MessageCircle className="h-4 w-4" />
                  {`${t("prepareOrder")} · ${formatIqd(totalIqd, locale)} ${t("currencyIqd")}`}
                </>
              ) : (
                <>
                  <PauseCircle className="h-4 w-4" />
                  {t("deliveryClosedNow")}
                </>
              )}
            </Button>

            {launchedOrder && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-surface px-3.5 py-2.5 text-xs"
              >
                <span className="font-bold tabular-nums text-foreground">
                  #{launchedOrder.code}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    asChild
                    size="sm"
                    className="h-8 rounded-full bg-brand-deep px-3.5 text-xs font-semibold text-white hover:bg-brand-deep/90"
                  >
                    <a href={launchedOrder.whatsappUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-3.5 w-3.5" />
                      {t("openWhatsapp")}
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void copyOrderMessage(launchedOrder.message)}
                    className="h-8 rounded-full px-3 text-xs"
                  >
                    <Copy className="h-3 w-3" />
                    {t("copyOrder")}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      clearCart();
                      setLaunchedOrder(null);
                    }}
                    className="min-h-8 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-white hover:text-foreground"
                  >
                    {t("clearCart")}
                  </button>
                </div>
              </div>
            )}
          </form>

          <aside className="min-w-0 rounded-2xl border border-border/70 bg-white p-4 sm:p-5 lg:col-span-5 lg:self-start">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">{t("orderSummary")}</h2>
              <span className="text-xs tabular-nums text-muted-foreground">
                {itemCount} {t("itemsLabel")}
              </span>
            </div>

            <ul className="mt-3 divide-y divide-border/60 text-xs sm:text-sm">
              {items.map((item) => {
                const { product, quantity } = item;
                const displayName = localizeProductName(product.id, product.name, locale);
                const displayUnit = localizeUnit(product.unit, locale);
                const showUnit =
                  displayUnit.length > 0 &&
                  !displayName.toLowerCase().includes(displayUnit.toLowerCase());
                return (
                  <li
                    key={getCartLineKey(item)}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <span className="min-w-0 truncate text-foreground">
                      <span className="font-semibold tabular-nums">{quantity}×</span> {displayName}
                      {showUnit && <span className="text-muted-foreground"> ({displayUnit})</span>}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-foreground">
                      {formatIqd(product.priceIqd * quantity, locale)} {t("currencyIqd")}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-3 space-y-1.5 border-t border-border/60 pt-3 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{t("subtotal")}</span>
                <span className="font-semibold tabular-nums text-foreground">
                  {formatIqd(subtotalIqd, locale)} {t("currencyIqd")}
                </span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{t("deliveryFee")}</span>
                <span className="text-end font-semibold text-foreground">
                  {isFreeByThreshold
                    ? t("free")
                    : deliveryFeeIqd === null
                      ? t("toBeConfirmed")
                      : `${formatIqd(deliveryFeeIqd, locale)} ${t("currencyIqd")}`}
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1 text-sm font-extrabold text-foreground sm:text-base">
                <span>{t("total")}</span>
                <span className="tabular-nums">
                  {formatIqd(totalIqd, locale)} {t("currencyIqd")}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
