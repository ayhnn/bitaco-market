import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  Eraser,
  Info,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  ShoppingBag,
  Truck,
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
import {
  deductOrderStock,
  getCheckoutProducts,
  recordCustomerOrder,
} from "@/lib/catalog.functions";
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

function CheckoutPage() {
  const queryClient = useQueryClient();
  const { data } = useStorefront();
  const { items, subtotalIqd, clearCart, replaceItems } = useCart();
  const { locale, t } = useI18n();
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [rememberDetails, setRememberDetails] = useState(true);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [minimumOrderError, setMinimumOrderError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<OrderSnapshot | null>(null);
  const [confirmedOrderKey, setConfirmedOrderKey] = useState<string | null>(null);
  const [whatsappOpened, setWhatsappOpened] = useState(false);
  const [isCheckingCatalog, setIsCheckingCatalog] = useState(false);
  const deductedOrderKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const saved = loadSavedCustomerProfile();
    if (saved) {
      setCustomerName((prev) => prev || saved.customerName);
      setPhoneNumber((prev) => prev || saved.phoneNumber);
      setDeliveryAddress((prev) => prev || saved.deliveryAddress);
      setHasSavedProfile(Boolean(saved.customerName || saved.phoneNumber || saved.deliveryAddress));
    }
  }, []);

  const settings = data.settings;
  const deliveryOpen = settings.deliveryOpen !== false;
  const whatsappNumber = settings.whatsappNumber || DEFAULT_STORE_WHATSAPP;
  const { feeIqd: deliveryFeeIqd, isFreeByThreshold } = getEffectiveDeliveryFee(
    subtotalIqd,
    settings,
  );
  const minimumOrderIqd = settings.minimumOrderIqd || 0;
  const whatsappUrl =
    confirmedOrder && isValidWhatsappNumber(whatsappNumber)
      ? buildWhatsAppUrl(whatsappNumber, buildOrderMessage(confirmedOrder, locale))
      : null;

  const handleClearSavedDetails = () => {
    clearSavedCustomerProfile();
    setCustomerName("");
    setPhoneNumber("");
    setDeliveryAddress("");
    setHasSavedProfile(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCheckingCatalog) return;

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
    setIsCheckingCatalog(true);
    try {
      // Never trust product prices or stock saved in localStorage at checkout.
      const latestProducts = await getCheckoutProducts({
        data: { ids: Array.from(new Set(items.map(({ product }) => product.id))) },
      });
      const reconciliation = reconcileCheckoutCart(items, latestProducts);

      if (reconciliation.hasChanges) {
        replaceItems(reconciliation.items);
        toast.warning(t("cartUpdatedReview"));
        return;
      }

      if (reconciliation.items.length === 0) {
        toast.error(t("noAvailableProducts"));
        return;
      }

      const currentSubtotalIqd = calculateSubtotal(reconciliation.items);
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
        items: reconciliation.items,
        subtotalIqd: currentSubtotalIqd,
        deliveryFeeIqd: finalDeliveryFee,
        totalIqd: calculateOrderTotal(currentSubtotalIqd, finalDeliveryFee),
      };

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
      setConfirmedOrderKey(orderId);
      setWhatsappOpened(false);
      setConfirmedOrder(snapshot);

      void recordCustomerOrder({
        data: {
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
        },
      }).catch(() => undefined);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("checkoutCheckFailed"));
    } finally {
      setIsCheckingCatalog(false);
    }
  };

  const handleOpenWhatsapp = () => {
    setWhatsappOpened(true);
    if (!confirmedOrder || !confirmedOrderKey) return;
    if (deductedOrderKeysRef.current.has(confirmedOrderKey)) return;

    const orderKey = confirmedOrderKey;
    deductedOrderKeysRef.current.add(orderKey);

    void deductOrderStock({
      data: {
        orderKey,
        orderCode: confirmedOrder.code,
        items: confirmedOrder.items.map((item) => ({
          productId: item.product.id,
          ...(item.variantId ? { variantId: item.variantId } : {}),
          quantity: item.quantity,
        })),
      },
    })
      .then((result) => {
        if (result.deducted) {
          void queryClient.invalidateQueries({ queryKey: ["storefront"] });
        }
      })
      .catch(() => {
        deductedOrderKeysRef.current.delete(orderKey);
      });
  };

  const copyOrderDetails = async () => {
    if (!confirmedOrder) return;
    const message = buildOrderMessage(confirmedOrder, locale);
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

  const deliveryStatusBanner = (
    <div
      role="status"
      className={`mt-2.5 flex items-center gap-2.5 rounded-2xl border px-3 py-2 shadow-2xs ${
        deliveryOpen
          ? "border-emerald-200 bg-emerald-50 text-emerald-950"
          : "border-amber-300 bg-amber-50 text-amber-950"
      }`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
          deliveryOpen ? "bg-emerald-600 text-white" : "bg-amber-600 text-white"
        }`}
      >
        {deliveryOpen ? <Truck className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              deliveryOpen ? "bg-emerald-600 animate-pulse" : "bg-amber-600"
            }`}
          />
          <p className="text-xs font-extrabold sm:text-sm">
            {deliveryOpen ? t("deliveryOpenNow") : t("deliveryClosedNow")}
          </p>
        </div>
        <p className="truncate text-[11px] leading-snug opacity-90">
          {deliveryOpen
            ? t("deliveryOpenSub").replace(
                "{window}",
                settings.deliveryWindow || t("deliveryWindowSameDayValue"),
              )
            : settings.deliveryClosedNote?.trim() || t("deliveryClosedDefaultNote")}
        </p>
      </div>
    </div>
  );

  if (confirmedOrder) {
    const deliveryFeeLabel =
      confirmedOrder.deliveryFeeIqd === 0
        ? t("free")
        : confirmedOrder.deliveryFeeIqd === null
          ? t("deliveryToConfirm")
          : `${formatIqd(confirmedOrder.deliveryFeeIqd, locale)} ${t("currencyIqd")}`;
    const totalLabel =
      confirmedOrder.deliveryFeeIqd === null
        ? `${formatIqd(confirmedOrder.subtotalIqd, locale)} ${t("currencyIqd")} ${t("deliveryNotIncluded")}`
        : `${formatIqd(confirmedOrder.totalIqd, locale)} ${t("currencyIqd")}`;

    return (
      <div className="bg-background py-3 sm:py-8">
        <div className="mx-auto max-w-2xl px-3.5 sm:px-6">
          <div className="rounded-2xl border border-border/70 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
            <div className="flex items-center gap-2.5 text-primary">
              <CheckCircle2 className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
              <h1 className="text-lg font-extrabold text-foreground sm:text-2xl">
                {t("orderPrepared")}
              </h1>
            </div>

            <div className="mt-3 rounded-2xl border border-primary/25 bg-secondary/75 p-3.5">
              <h2 className="text-xs font-bold text-foreground sm:text-sm">
                {t("sendOrderTitle")}
              </h2>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {t("sendOrderNotice")}
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                {whatsappUrl ? (
                  <Button
                    asChild
                    size="lg"
                    className="h-11 w-full rounded-full bg-brand-deep font-bold text-white hover:bg-brand-deep/90 sm:w-auto sm:px-6"
                  >
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleOpenWhatsapp}
                    >
                      <MessageCircle className="h-4 w-4" /> {t("openWhatsapp")}
                    </a>
                  </Button>
                ) : (
                  <p className="text-sm text-destructive">{t("storeWhatsappNotConfigured")}</p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={copyOrderDetails}
                  className="h-10 rounded-full"
                >
                  <Copy className="h-3.5 w-3.5" /> {t("copyOrder")}
                </Button>
              </div>
              {whatsappOpened && (
                <p className="mt-2 text-xs font-semibold text-primary">
                  {t("whatsappOpenedNotice")}
                </p>
              )}
            </div>

            <div className="mt-3.5 space-y-3 border-t border-border pt-3.5 text-xs sm:text-sm">
              <h2 className="font-semibold text-foreground">{t("orderSummary")}</h2>
              <ul className="divide-y divide-border">
                {confirmedOrder.items.map((item) => {
                  const { product, quantity } = item;
                  return (
                    <li
                      key={getCartLineKey(item)}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <span className="min-w-0 text-foreground">
                        {quantity} × {localizeProductName(product.id, product.name, locale)}{" "}
                        <span className="text-muted-foreground">
                          ({localizeUnit(product.unit, locale)})
                        </span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums text-foreground">
                        {formatIqd(product.priceIqd * quantity, locale)} {t("currencyIqd")}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <dl className="space-y-1.5 border-t border-border pt-2.5">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">{t("subtotal")}</dt>
                  <dd className="font-medium tabular-nums">
                    {formatIqd(confirmedOrder.subtotalIqd, locale)} {t("currencyIqd")}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">{t("deliveryFee")}</dt>
                  <dd className="text-end font-medium">{deliveryFeeLabel}</dd>
                </div>
                <div className="flex items-center justify-between text-sm font-bold sm:text-base">
                  <dt>{t("total")}</dt>
                  <dd className="tabular-nums">{totalLabel}</dd>
                </div>
              </dl>

              <dl className="grid gap-1.5 rounded-xl bg-surface p-3 text-xs sm:grid-cols-2 sm:text-sm">
                <div>
                  <dt className="text-[11px] text-muted-foreground">{t("customer")}</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">{t("phone")}</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.phoneNumber}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[11px] text-muted-foreground">{t("address")}</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.deliveryAddress}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-secondary/50 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  {t("orderReference")}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-foreground/80">
                  {t("submittedNotice")}
                </p>
              </div>
              <p className="shrink-0 font-display text-2xl font-extrabold tracking-widest tabular-nums text-foreground">
                #{confirmedOrder.code}
              </p>
            </div>

            <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-full"
                onClick={() => {
                  clearCart();
                  setConfirmedOrder(null);
                  setConfirmedOrderKey(null);
                  setWhatsappOpened(false);
                }}
              >
                {t("clearCart")}
              </Button>
              <Button asChild size="sm" variant="ghost" className="h-9 rounded-full sm:ms-auto">
                <Link to="/shop" search={{ category: undefined, q: undefined }}>
                  {t("continueShopping")}
                </Link>
              </Button>
            </div>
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
          <Button asChild className="mt-5 rounded-full px-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              {t("browse")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background py-3.5 sm:py-8">
      <div className="mx-auto max-w-5xl px-3.5 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-extrabold text-foreground sm:text-3xl">
            {t("checkoutTitle")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">{t("noOnlinePayment")}</p>
        </div>

        {deliveryStatusBanner}

        <div className="mt-3.5 grid gap-4 sm:mt-5 sm:gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-3 rounded-2xl border border-border/70 bg-white p-3.5 shadow-sm sm:rounded-3xl sm:p-6 lg:col-span-7"
          >
            {hasSavedProfile && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-surface px-3 py-1.5 text-xs">
                <span className="font-semibold text-primary">{t("savedDetailsApplied")}</span>
                <button
                  type="button"
                  onClick={handleClearSavedDetails}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold text-muted-foreground transition-colors hover:bg-white hover:text-destructive"
                >
                  <Eraser className="h-3 w-3" />
                  {t("clearSavedDetails")}
                </button>
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="customerName" className="text-xs sm:text-sm">
                  {t("fullName")}
                </Label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="customerName"
                    name="customerName"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t("fullNamePlaceholder")}
                    aria-invalid={Boolean(errors.customerName)}
                    className="h-9 ps-9 text-sm sm:h-10"
                  />
                </div>
                {errors.customerName && (
                  <p className="text-[11px] font-medium text-destructive">{errors.customerName}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="phoneNumber" className="text-xs sm:text-sm">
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
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder={t("phonePlaceholder")}
                    aria-invalid={Boolean(errors.phoneNumber)}
                    className="h-9 ps-9 text-sm sm:h-10"
                  />
                </div>
                {errors.phoneNumber && (
                  <p className="text-[11px] font-medium text-destructive">{errors.phoneNumber}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="deliveryAddress" className="text-xs sm:text-sm">
                {t("address")}
              </Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Textarea
                  id="deliveryAddress"
                  name="deliveryAddress"
                  rows={2}
                  autoComplete="street-address"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder={t("addressPlaceholder")}
                  aria-invalid={Boolean(errors.deliveryAddress)}
                  className="min-h-15 ps-9 text-sm"
                />
              </div>
              {errors.deliveryAddress && (
                <p className="text-[11px] font-medium text-destructive">{errors.deliveryAddress}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={rememberDetails}
                  onChange={(e) => setRememberDetails(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-primary"
                />
                <span>{t("rememberDeliveryDetails")}</span>
              </label>
              <span className="font-medium text-muted-foreground">{t("cashOnDelivery")}</span>
            </div>

            {minimumOrderIqd > 0 && (
              <p className="text-xs text-muted-foreground">
                {t("minimumOrder")}: {formatIqd(minimumOrderIqd, locale)} {t("currencyIqd")}.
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
              disabled={isCheckingCatalog}
              className="h-11 w-full rounded-full bg-brand-deep text-sm font-bold text-white hover:bg-brand-deep/90 sm:h-12"
            >
              {isCheckingCatalog
                ? t("checkingProducts")
                : `${t("prepareOrder")} · ${formatIqd(subtotalIqd, locale)} ${t("currencyIqd")}`}
            </Button>

            <div className="flex items-start gap-2 rounded-xl bg-secondary/70 px-3 py-2 text-[11px] leading-snug text-secondary-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <p>{t("confirmWhatsapp")}</p>
            </div>
          </form>

          <aside className="rounded-2xl border border-border/70 bg-white p-3.5 shadow-sm sm:rounded-3xl sm:p-6 lg:col-span-5 lg:self-start">
            <h2 className="text-base font-extrabold text-foreground sm:text-lg">
              {t("orderSummary")}
            </h2>
            <ul className="mt-3 divide-y divide-border text-xs sm:text-sm">
              {items.map((item) => {
                const { product, quantity } = item;
                return (
                  <li
                    key={getCartLineKey(item)}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {localizeProductName(product.id, product.name, locale)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {quantity} × {formatIqd(product.priceIqd, locale)} {t("currencyIqd")} (
                        {localizeUnit(product.unit, locale)})
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-foreground">
                      {formatIqd(product.priceIqd * quantity, locale)} {t("currencyIqd")}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{t("deliveryFee")}</span>
                <span className="text-end text-xs font-semibold text-foreground">
                  {isFreeByThreshold
                    ? t("free")
                    : deliveryFeeIqd === null
                      ? t("toBeConfirmed")
                      : `${formatIqd(deliveryFeeIqd, locale)} ${t("currencyIqd")}`}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-foreground sm:text-base">
                <span>{deliveryFeeIqd === null ? t("subtotal") : t("total")}</span>
                <span className="tabular-nums">
                  {formatIqd(calculateOrderTotal(subtotalIqd, deliveryFeeIqd), locale)}{" "}
                  {t("currencyIqd")}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
