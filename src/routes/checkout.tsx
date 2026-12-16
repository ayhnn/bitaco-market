import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, Info, MessageCircle, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_STORE_WHATSAPP, formatIqd } from "@/data/products";
import { calculateOrderTotal, calculateSubtotal, generateOrderCode, useCart, type CartItem } from "@/lib/cart";
import { getCheckoutProducts } from "@/lib/catalog.functions";
import { reconcileCheckoutCart } from "@/lib/checkout-reconciliation";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/checkout-schema";
import { useStorefront } from "@/lib/catalog";
import {
  buildOrderMessage,
  buildWhatsAppUrl,
  isValidWhatsappNumber,
  type OrderSnapshot,
} from "@/lib/whatsapp";
import { useI18n } from "@/lib/i18n";
import { readCustomerDetails, saveCustomerDetails } from "@/lib/customer-profile";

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
  const { items, subtotalIqd, clearCart, saveLastOrder, replaceItems } = useCart();
  const { locale, t } = useI18n();
  const [customerDetailsHydrated, setCustomerDetailsHydrated] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [minimumOrderError, setMinimumOrderError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<OrderSnapshot | null>(null);
  const [whatsappOpened, setWhatsappOpened] = useState(false);
  const [isCheckingCatalog, setIsCheckingCatalog] = useState(false);

  useEffect(() => {
    const details = readCustomerDetails();
    if (details.customerName) setCustomerName(details.customerName);
    if (details.phoneNumber) setPhoneNumber(details.phoneNumber);
    if (details.deliveryAddress) setDeliveryAddress(details.deliveryAddress);
    setCustomerDetailsHydrated(true);
  }, []);

  useEffect(() => {
    if (!customerDetailsHydrated) return;
    saveCustomerDetails({ customerName, phoneNumber, deliveryAddress });
  }, [customerName, phoneNumber, deliveryAddress, customerDetailsHydrated]);

  const isDemoCatalog = data.catalogMode === "demo";
  const settings = data.settings;
  const whatsappNumber = settings.whatsappNumber || DEFAULT_STORE_WHATSAPP;
  const deliveryFeeIqd = settings.deliveryFeeIqd;
  const minimumOrderIqd = settings.minimumOrderIqd || 0;
  const whatsappUrl =
    confirmedOrder && isValidWhatsappNumber(whatsappNumber)
      ? buildWhatsAppUrl(whatsappNumber, buildOrderMessage(confirmedOrder, locale))
      : null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCheckingCatalog) return;
    if (isDemoCatalog) {
      toast.error("Checkout is disabled while the sample catalog is displayed.");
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
    setIsCheckingCatalog(true);
    try {
      // Never trust product prices or stock saved in localStorage at checkout.
      const latestProducts = await getCheckoutProducts({
        data: { ids: items.map(({ product }) => product.id) },
      });
      const reconciliation = reconcileCheckoutCart(items, latestProducts);

      if (reconciliation.hasChanges) {
        replaceItems(reconciliation.items);
        toast.warning(
          "Your cart was updated because product availability, stock, or prices changed. Review it and submit again.",
        );
        return;
      }

      if (reconciliation.items.length === 0) {
        toast.error("Your cart no longer contains available products.");
        return;
      }

      const currentSubtotalIqd = calculateSubtotal(reconciliation.items);
      if (minimumOrderIqd > 0 && currentSubtotalIqd < minimumOrderIqd) {
        setMinimumOrderError(
          `${t("minimumOrder")}: ${formatIqd(minimumOrderIqd, locale)}.`,
        );
        return;
      }

      setConfirmedOrder({
        code: generateOrderCode(),
        customer: parsed.data,
        items: reconciliation.items,
        subtotalIqd: currentSubtotalIqd,
        deliveryFeeIqd,
        totalIqd: calculateOrderTotal(currentSubtotalIqd, deliveryFeeIqd),
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Current product details could not be checked. Please try again.",
      );
    } finally {
      setIsCheckingCatalog(false);
    }
  };

  const copyOrderDetails = async () => {
    if (!confirmedOrder) return;
    const message = buildOrderMessage(confirmedOrder, locale);
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Order details copied.");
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
      if (copied) toast.success("Order details copied.");
      else toast.error("Could not copy automatically. Please select and copy the order text.");
    }
  };

  if (confirmedOrder) {
    const deliveryFeeLabel =
      confirmedOrder.deliveryFeeIqd === null
        ? t("deliveryToConfirm")
        : formatIqd(confirmedOrder.deliveryFeeIqd, locale);
    const totalLabel =
      confirmedOrder.deliveryFeeIqd === null
        ? `${formatIqd(confirmedOrder.subtotalIqd, locale)} ${t("deliveryNotIncluded")}`
        : formatIqd(confirmedOrder.totalIqd, locale);

    return (
      <div className="bg-background py-10 sm:py-12">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-3 text-primary">
              <CheckCircle2 className="h-7 w-7 shrink-0" />
              <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                {t("orderPrepared")}
              </h1>
            </div>

            <div className="mt-6 rounded-md border border-primary/25 bg-secondary p-4">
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
                {confirmedOrder.items.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 text-foreground">
                      {quantity} × {product.name}{" "}
                      <span className="text-muted-foreground">({product.unit})</span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-foreground">
                      {formatIqd(product.priceIqd * quantity, locale)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">{t("subtotal")}</dt>
                  <dd className="font-medium tabular-nums">
                    {formatIqd(confirmedOrder.subtotalIqd, locale)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">{t("deliveryFee")}</dt>
                  <dd className="font-medium text-end">{deliveryFeeLabel}</dd>
                </div>
                <div className="flex items-center justify-between text-base font-bold">
                  <dt>{t("total")}</dt>
                  <dd className="tabular-nums">{totalLabel}</dd>
                </div>
              </dl>

              <dl className="grid gap-2 rounded-md bg-surface p-4 text-sm sm:grid-cols-2">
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

            <div className="mt-6 rounded-md border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold text-foreground">{t("sendOrderTitle")}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t("sendOrderNotice")}
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {whatsappUrl ? (
                  <Button asChild className="w-full sm:w-auto">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        saveLastOrder([...confirmedOrder.items]);
                        setWhatsappOpened(true);
                      }}
                    >
                      <MessageCircle className="h-4 w-4" /> {t("openWhatsapp")}
                    </a>
                  </Button>
                ) : (
                  <p className="text-sm text-destructive">
                    The store WhatsApp number is not configured. Copy the order details and contact
                    the market directly.
                  </p>
                )}
                <Button type="button" variant="outline" onClick={copyOrderDetails}>
                  <Copy className="h-4 w-4" /> {t("copyOrder")}
                </Button>
              </div>
              {whatsappOpened && (
                <p className="mt-3 text-xs font-medium text-primary">
                  WhatsApp was opened. Return here after pressing Send there.
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  clearCart();
                  setConfirmedOrder(null);
                }}
              >
                {t("clearCart")}
              </Button>
              <Button asChild className="sm:ml-auto">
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
          <h1 className="mt-4 text-2xl font-bold text-foreground">{t("emptyCart")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Add at least one item to your cart before checkout.
          </p>
          <Button asChild className="mt-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              {t("browse")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface py-8 sm:py-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">{t("checkoutTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{t("noOnlinePayment")}</p>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-7"
          >
            {isDemoCatalog && (
              <div
                role="status"
                className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"
              >
                This is a sample catalog for preview only. Orders cannot be prepared until the live Supabase catalog is connected.
              </div>
            )}
            <div className="flex items-start gap-2.5 rounded-md bg-secondary p-3.5 text-xs text-secondary-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>{t("confirmWhatsapp")}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customerName">{t("fullName")}</Label>
              <Input
                id="customerName"
                name="customerName"
                autoComplete="name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your first and last name"
                aria-invalid={Boolean(errors.customerName)}
              />
              {errors.customerName && (
                <p className="text-xs font-medium text-destructive">{errors.customerName}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">{t("phone")}</Label>
              <Input
                id="phoneNumber"
                name="phoneNumber"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0750 123 4567"
                aria-invalid={Boolean(errors.phoneNumber)}
              />
              {errors.phoneNumber && (
                <p className="text-xs font-medium text-destructive">{errors.phoneNumber}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="deliveryAddress">{t("address")}</Label>
              <Textarea
                id="deliveryAddress"
                name="deliveryAddress"
                rows={3}
                autoComplete="street-address"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Neighborhood, street, building and nearest landmark"
                aria-invalid={Boolean(errors.deliveryAddress)}
              />
              {errors.deliveryAddress && (
                <p className="text-xs font-medium text-destructive">{errors.deliveryAddress}</p>
              )}
            </div>

            <div className="rounded-md border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">{t("paymentMethod")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("cashOnDelivery")}. {t("payWhenArrives")}
              </p>
            </div>

            <p className="text-xs text-muted-foreground">{t("customerDetailsSaved")}</p>
            {minimumOrderIqd > 0 && (
              <p className="text-sm text-muted-foreground">
                {t("minimumOrder")}: {formatIqd(minimumOrderIqd, locale)}.
              </p>
            )}
            {minimumOrderError && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {minimumOrderError}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={isCheckingCatalog || isDemoCatalog}>
              {isCheckingCatalog ? "Checking products..." : `${t("prepareOrder")} · ${formatIqd(subtotalIqd, locale)}`}
            </Button>
          </form>

          <aside className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-5 lg:self-start">
            <h2 className="text-lg font-bold text-foreground">{t("orderSummary")}</h2>
            <ul className="mt-4 divide-y divide-border text-sm">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{product.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {quantity} × {formatIqd(product.priceIqd, locale)}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {formatIqd(product.priceIqd * quantity, locale)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{t("deliveryFee")}</span>
                <span className="text-end text-xs">
                  {deliveryFeeIqd === null ? "To be confirmed" : formatIqd(deliveryFeeIqd, locale)}
                </span>
              </div>
              <div className="flex items-center justify-between text-base font-bold text-foreground">
                <span>{deliveryFeeIqd === null ? t("subtotal") : t("total")}</span>
                <span className="tabular-nums">
                  {formatIqd(calculateOrderTotal(subtotalIqd, deliveryFeeIqd), locale)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
