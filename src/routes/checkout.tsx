import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, Info, MessageCircle, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_STORE_WHATSAPP, formatIqd } from "@/data/products";
import { calculateOrderTotal, generateOrderCode, useCart, type CartItem } from "@/lib/cart";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/checkout-schema";
import { useStorefront } from "@/lib/catalog";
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
      { name: "description", content: "Send your Bitaco Market grocery order through WhatsApp and pay cash on delivery in Duhok." },
      { property: "og:title", content: "Checkout — Bitaco Market" },
      { property: "og:description", content: "Send your Bitaco Market grocery order through WhatsApp and pay cash on delivery in Duhok." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckoutPage,
});

type FormErrors = Partial<Record<keyof CheckoutFormValues, string>>;

function CheckoutPage() {
  const { data } = useStorefront();
  const { items, subtotalIqd, clearCart } = useCart();
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [minimumOrderError, setMinimumOrderError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<OrderSnapshot | null>(null);
  const [whatsappOpened, setWhatsappOpened] = useState(false);

  const settings = data.settings;
  const whatsappNumber = settings.whatsappNumber || DEFAULT_STORE_WHATSAPP;
  const deliveryFeeIqd = settings.deliveryFeeIqd;
  const minimumOrderIqd = settings.minimumOrderIqd || 0;
  const whatsappUrl = confirmedOrder && isValidWhatsappNumber(whatsappNumber)
    ? buildWhatsAppUrl(whatsappNumber, buildOrderMessage(confirmedOrder))
    : null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = checkoutSchema.safeParse({ customerName, phoneNumber, deliveryAddress });

    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof CheckoutFormValues | undefined;
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    if (minimumOrderIqd > 0 && subtotalIqd < minimumOrderIqd) {
      setMinimumOrderError(`The minimum order is ${formatIqd(minimumOrderIqd)}.`);
      return;
    }

    setErrors({});
    setMinimumOrderError("");
    setConfirmedOrder({
      code: generateOrderCode(),
      customer: parsed.data,
      items: [...items] as readonly CartItem[],
      subtotalIqd,
      deliveryFeeIqd,
      totalIqd: calculateOrderTotal(subtotalIqd, deliveryFeeIqd),
    });
  };

  const copyOrderDetails = async () => {
    if (!confirmedOrder) return;
    const message = buildOrderMessage(confirmedOrder);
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
    const deliveryFeeLabel = confirmedOrder.deliveryFeeIqd === null
      ? "To be confirmed by the market"
      : formatIqd(confirmedOrder.deliveryFeeIqd);
    const totalLabel = confirmedOrder.deliveryFeeIqd === null
      ? `${formatIqd(confirmedOrder.subtotalIqd)} (delivery fee not included)`
      : formatIqd(confirmedOrder.totalIqd);

    return (
      <div className="bg-background py-10 sm:py-12">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-3 text-primary">
              <CheckCircle2 className="h-7 w-7 shrink-0" />
              <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Order request prepared</h1>
            </div>

            <div className="mt-6 rounded-md border border-primary/25 bg-secondary p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Order reference</p>
              <p className="mt-1 font-display text-4xl font-bold tracking-widest tabular-nums text-foreground">
                #{confirmedOrder.code}
              </p>
              <p className="mt-2 text-sm text-foreground/85">
                This order has not reached the market yet. WhatsApp opens a prepared message; you must press <strong>Send</strong> inside WhatsApp to submit it.
              </p>
            </div>

            <div className="mt-6 space-y-4 border-t border-border pt-6 text-sm">
              <h2 className="font-semibold text-foreground">Order summary</h2>
              <ul className="divide-y divide-border">
                {confirmedOrder.items.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 text-foreground">{quantity} × {product.name} <span className="text-muted-foreground">({product.unit})</span></span>
                    <span className="shrink-0 font-medium tabular-nums text-foreground">{formatIqd(product.priceIqd * quantity)}</span>
                  </li>
                ))}
              </ul>

              <dl className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="font-medium tabular-nums">{formatIqd(confirmedOrder.subtotalIqd)}</dd></div>
                <div className="flex items-center justify-between"><dt className="text-muted-foreground">Delivery fee</dt><dd className="font-medium text-right">{deliveryFeeLabel}</dd></div>
                <div className="flex items-center justify-between text-base font-bold"><dt>Total</dt><dd className="tabular-nums">{totalLabel}</dd></div>
              </dl>

              <dl className="grid gap-2 rounded-md bg-surface p-4 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-muted-foreground">Customer</dt><dd className="font-medium text-foreground">{confirmedOrder.customer.customerName}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Phone</dt><dd className="font-medium text-foreground">{confirmedOrder.customer.phoneNumber}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Delivery address</dt><dd className="font-medium text-foreground">{confirmedOrder.customer.deliveryAddress}</dd></div>
              </dl>
            </div>

            <div className="mt-6 rounded-md border border-border bg-surface p-4">
              <h2 className="text-sm font-semibold text-foreground">Send your order with WhatsApp</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Review the prepared message in WhatsApp, then press Send. The market only receives your request after you send it.
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {whatsappUrl ? (
                  <Button asChild className="w-full sm:w-auto">
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => setWhatsappOpened(true)}>
                      <MessageCircle className="h-4 w-4" /> Open WhatsApp
                    </a>
                  </Button>
                ) : (
                  <p className="text-sm text-destructive">The store WhatsApp number is not configured. Copy the order details and contact the market directly.</p>
                )}
                <Button type="button" variant="outline" onClick={copyOrderDetails}>
                  <Copy className="h-4 w-4" /> Copy order details
                </Button>
              </div>
              {whatsappOpened && <p className="mt-3 text-xs font-medium text-primary">WhatsApp was opened. Return here after pressing Send there.</p>}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => { clearCart(); setConfirmedOrder(null); }}>
                Clear cart
              </Button>
              <Button asChild className="sm:ml-auto">
                <Link to="/shop" search={{ category: undefined, q: undefined }}>Continue shopping</Link>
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
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary"><ShoppingBag className="h-6 w-6" /></div>
          <h1 className="mt-4 text-2xl font-bold text-foreground">Your cart is empty</h1>
          <p className="mt-2 text-sm text-muted-foreground">Add at least one item to your cart before checkout.</p>
          <Button asChild className="mt-6"><Link to="/shop" search={{ category: undefined, q: undefined }}>Browse products</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface py-8 sm:py-12">
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">Checkout</h1>
        <p className="mt-2 text-muted-foreground">Cash on delivery only. No card or online payment is required.</p>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-7">
            <div className="flex items-start gap-2.5 rounded-md bg-secondary p-3.5 text-xs text-secondary-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>Your order message will be prepared for WhatsApp. The order is submitted only when you press Send in WhatsApp.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customerName">Full name</Label>
              <Input id="customerName" name="customerName" autoComplete="name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Your first and last name" aria-invalid={Boolean(errors.customerName)} />
              {errors.customerName && <p className="text-xs font-medium text-destructive">{errors.customerName}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Mobile phone number</Label>
              <Input id="phoneNumber" name="phoneNumber" type="tel" inputMode="tel" autoComplete="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="0750 123 4567" aria-invalid={Boolean(errors.phoneNumber)} />
              {errors.phoneNumber && <p className="text-xs font-medium text-destructive">{errors.phoneNumber}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="deliveryAddress">Delivery address in Duhok</Label>
              <Textarea id="deliveryAddress" name="deliveryAddress" rows={3} autoComplete="street-address" value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder="Neighborhood, street, building and nearest landmark" aria-invalid={Boolean(errors.deliveryAddress)} />
              {errors.deliveryAddress && <p className="text-xs font-medium text-destructive">{errors.deliveryAddress}</p>}
            </div>

            <div className="rounded-md border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">Payment method</p>
              <p className="mt-1 text-xs text-muted-foreground">Cash on Delivery (IQD). Pay when your groceries arrive.</p>
            </div>

            {minimumOrderIqd > 0 && <p className="text-sm text-muted-foreground">Minimum order: {formatIqd(minimumOrderIqd)}.</p>}
            {minimumOrderError && <p role="alert" className="text-sm font-medium text-destructive">{minimumOrderError}</p>}

            <Button type="submit" size="lg" className="w-full">Prepare WhatsApp order · {formatIqd(subtotalIqd)}</Button>
          </form>

          <aside className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-5 lg:self-start">
            <h2 className="text-lg font-bold text-foreground">Order summary</h2>
            <ul className="mt-4 divide-y divide-border text-sm">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0"><p className="truncate font-medium text-foreground">{product.name}</p><p className="text-xs text-muted-foreground">{quantity} × {formatIqd(product.priceIqd)}</p></div>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatIqd(product.priceIqd * quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between text-muted-foreground"><span>Delivery fee</span><span className="text-right text-xs">{deliveryFeeIqd === null ? "To be confirmed" : formatIqd(deliveryFeeIqd)}</span></div>
              <div className="flex items-center justify-between text-base font-bold text-foreground"><span>{deliveryFeeIqd === null ? "Subtotal" : "Estimated total"}</span><span className="tabular-nums">{formatIqd(calculateOrderTotal(subtotalIqd, deliveryFeeIqd))}</span></div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
