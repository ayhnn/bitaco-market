import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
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

function CheckoutPage() {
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
  const [whatsappOpened, setWhatsappOpened] = useState(false);
  const [isCheckingCatalog, setIsCheckingCatalog] = useState(false);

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
      setConfirmedOrder(snapshot);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("checkoutCheckFailed"));
    } finally {
      setIsCheckingCatalog(false);
    }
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
      className={`mt-5 flex items-start gap-3 rounded-2xl border p-4 shadow-2xs ${
        deliveryOpen
          ? "border-emerald-200 bg-emerald-50 text-emerald-950"
          : "border-amber-300 bg-amber-50 text-amber-950"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          deliveryOpen ? "bg-emerald-600 text-white" : "bg-amber-600 text-white"
        }`}
      >
        {deliveryOpen ? <Truck className="h-4.5 w-4.5" /> : <PauseCircle className="h-4.5 w-4.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              deliveryOpen ? "bg-emerald-600 animate-pulse" : "bg-amber-600"
            }`}
          />
          <p className="text-sm font-extrabold">
            {deliveryOpen ? t("deliveryOpenNow") : t("deliveryClosedNow")}
          </p>
        </div>
        <p className="mt-1 text-xs leading-relaxed opacity-90">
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
      <div className="bg-background py-8 sm:py-12">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="rounded-3xl border border-border/70 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3 text-primary">
              <CheckCircle2 className="h-7 w-7 shrink-0" />
              <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">
                {t("orderPrepared")}
              </h1>
            </div>

            <div className="mt-6 rounded-2xl border border-primary/25 bg-secondary p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {t("orderReference")}
              </p>
              <p className="mt-1 font-display text-4xl font-bold tracking-widest tabular-nums text-foreground">
                #{confirmedOrder.code}
              </p>
              <p className="mt-2 text-sm text-foreground/85">{t("submittedNotice")}</p>
            </div>

            <div className="mt-6 space-y-4 border-t border-border pt-6 text-sm">
              <h2 className="font-semibold text-foreground">{t("orderSummary")}</h2>
              <ul className="divide-y divide-border">
                {confirmedOrder.items.map((item) => {
                  const { product, quantity } = item;
                  return (
                    <li
                      key={getCartLineKey(item)}
                      className="flex items-center justify-between gap-3 py-2.5"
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

              <dl className="space-y-2 border-t border-border pt-3">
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
                <div className="flex items-center justify-between text-base font-bold">
                  <dt>{t("total")}</dt>
                  <dd className="tabular-nums">{totalLabel}</dd>
                </div>
              </dl>

              <dl className="grid gap-2 rounded-2xl bg-surface p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">{t("customer")}</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("phone")}</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.phoneNumber}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">{t("address")}</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.deliveryAddress}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 rounded-2xl border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold text-foreground">{t("sendOrderTitle")}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t("sendOrderNotice")}
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {whatsappUrl ? (
                  <Button asChild className="w-full rounded-full sm:w-auto">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setWhatsappOpened(true)}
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
                  onClick={copyOrderDetails}
                  className="rounded-full"
                >
                  <Copy className="h-4 w-4" /> {t("copyOrder")}
                </Button>
              </div>
              {whatsappOpened && (
                <p className="mt-3 text-xs font-medium text-primary">{t("whatsappOpenedNotice")}</p>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => {
                  clearCart();
                  setConfirmedOrder(null);
                }}
              >
                {t("clearCart")}
              </Button>
              <Button asChild className="rounded-full sm:ms-auto">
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
      <div className="bg-background py-16">
        <div className="mx-auto max-w-lg px-4 text-center sm:px-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-foreground">{t("emptyCart")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("addItemsBeforeCheckout")}</p>
          <Button asChild className="mt-6 rounded-full px-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              {t("browse")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background py-8 sm:py-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h1 className="text-3xl font-extrabold text-foreground sm:text-4xl">
          {t("checkoutTitle")}
        </h1>
        <p className="mt-2 text-muted-foreground">{t("noOnlinePayment")}</p>

        {deliveryStatusBanner}

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 rounded-3xl border border-border/70 bg-white p-5 shadow-sm sm:p-7 lg:col-span-7"
          >
            <div className="flex items-start gap-2.5 rounded-2xl bg-secondary p-3.5 text-xs text-secondary-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>{t("confirmWhatsapp")}</p>
            </div>

            {hasSavedProfile && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-surface px-3.5 py-2 text-xs">
                <span className="font-semibold text-primary">{t("savedDetailsApplied")}</span>
                <button
                  type="button"
                  onClick={handleClearSavedDetails}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-muted-foreground transition-colors hover:bg-white hover:text-destructive"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  {t("clearSavedDetails")}
                </button>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="customerName">{t("fullName")}</Label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="customerName"
                  name="customerName"
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t("fullNamePlaceholder")}
                  aria-invalid={Boolean(errors.customerName)}
                  className="ps-10"
                />
              </div>
              {errors.customerName && (
                <p className="text-xs font-medium text-destructive">{errors.customerName}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">{t("phone")}</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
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
                  className="ps-10"
                />
              </div>
              {errors.phoneNumber && (
                <p className="text-xs font-medium text-destructive">{errors.phoneNumber}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="deliveryAddress">{t("address")}</Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute start-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <Textarea
                  id="deliveryAddress"
                  name="deliveryAddress"
                  rows={3}
                  autoComplete="street-address"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder={t("addressPlaceholder")}
                  aria-invalid={Boolean(errors.deliveryAddress)}
                  className="ps-10"
                />
              </div>
              {errors.deliveryAddress && (
                <p className="text-xs font-medium text-destructive">{errors.deliveryAddress}</p>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={rememberDetails}
                onChange={(e) => setRememberDetails(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>{t("rememberDeliveryDetails")}</span>
            </label>

            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">{t("paymentMethod")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("cashOnDelivery")}. {t("payWhenArrives")}
              </p>
            </div>

            {minimumOrderIqd > 0 && (
              <p className="text-sm text-muted-foreground">
                {t("minimumOrder")}: {formatIqd(minimumOrderIqd, locale)} {t("currencyIqd")}.
              </p>
            )}
            {minimumOrderError && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {minimumOrderError}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={isCheckingCatalog}
              className="h-12 w-full rounded-full bg-brand-deep font-bold text-white hover:bg-brand-deep/90"
            >
              {isCheckingCatalog
                ? t("checkingProducts")
                : `${t("prepareOrder")} · ${formatIqd(subtotalIqd, locale)} ${t("currencyIqd")}`}
            </Button>
          </form>

          <aside className="rounded-3xl border border-border/70 bg-white p-5 shadow-sm sm:p-7 lg:col-span-5 lg:self-start">
            <h2 className="text-lg font-extrabold text-foreground">{t("orderSummary")}</h2>
            <ul className="mt-4 divide-y divide-border text-sm">
              {items.map((item) => {
                const { product, quantity } = item;
                return (
                  <li
                    key={getCartLineKey(item)}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {localizeProductName(product.id, product.name, locale)}
                      </p>
                      <p className="text-xs text-muted-foreground">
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
            <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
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
              <div className="flex items-center justify-between text-base font-bold text-foreground">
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
