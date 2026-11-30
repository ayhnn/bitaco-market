import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Info, MessageCircle, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatIqd, STORE_PLACEHOLDERS } from "@/data/products";
import { generateDemoOrderCode, useCart, type CartItem } from "@/lib/cart";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/checkout-schema";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout (Cash on Delivery) — Bitaco Market" },
      {
        name: "description",
        content: "Complete your Bitaco Market demo order with cash on delivery in Duhok, Iraq.",
      },
      { property: "og:title", content: "Checkout (Cash on Delivery) — Bitaco Market" },
      {
        property: "og:description",
        content: "Complete your Bitaco Market demo order with cash on delivery in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckoutPage,
});

interface ConfirmedOrder {
  code: string;
  customer: CheckoutFormValues;
  items: readonly CartItem[];
  subtotalIqd: number;
}

type FormErrors = Partial<Record<keyof CheckoutFormValues, string>>;

function CheckoutPage() {
  const { items, subtotalIqd, clearCart } = useCart();
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = checkoutSchema.safeParse({
      customerName,
      phoneNumber,
      deliveryAddress,
    });

    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof CheckoutFormValues | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const snapshot: ConfirmedOrder = {
      code: generateDemoOrderCode(),
      customer: parsed.data,
      items: [...items],
      subtotalIqd,
    };
    setConfirmedOrder(snapshot);
    clearCart();
  };

  if (confirmedOrder) {
    return (
      <div className="bg-surface py-12 sm:py-16">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="rounded-lg border border-border bg-card p-6 sm:p-8">
            <div className="flex items-center gap-3 text-primary">
              <CheckCircle2 className="h-7 w-7 shrink-0" />
              <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                Demo order created
              </h1>
            </div>

            <div className="mt-6 rounded-md border border-primary/25 bg-secondary p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Demo Order Code
              </p>
              <p className="mt-1 font-display text-4xl font-bold tracking-widest tabular-nums text-foreground">
                #{confirmedOrder.code}
              </p>
              <p className="mt-2 text-sm text-foreground/85">
                <strong>Demo notice:</strong> This is a demonstration order only. No order was
                transmitted to Bitaco Market, no message was sent, and no payment was collected.
              </p>
            </div>

            <div className="mt-6 space-y-4 border-t border-border pt-6 text-sm">
              <h2 className="font-semibold text-foreground">Order summary</h2>
              <ul className="divide-y divide-border">
                {confirmedOrder.items.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-center justify-between py-2.5">
                    <span className="text-foreground">
                      {quantity} × {product.name}{" "}
                      <span className="text-muted-foreground">({product.unit})</span>
                    </span>
                    <span className="font-medium tabular-nums text-foreground">
                      {formatIqd(product.priceIqd * quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between border-t border-border pt-3 text-base font-bold text-foreground">
                <span>Subtotal (Cash on delivery)</span>
                <span className="tabular-nums">{formatIqd(confirmedOrder.subtotalIqd)}</span>
              </div>

              <dl className="grid gap-2 rounded-md bg-surface p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Customer</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Phone</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.phoneNumber}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Delivery address</dt>
                  <dd className="font-medium text-foreground">
                    {confirmedOrder.customer.deliveryAddress}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 rounded-md border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">
                WhatsApp confirmation (Placeholder)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Store WhatsApp: <strong>{STORE_PLACEHOLDERS.whatsappDisplay}</strong> — Replace
                this placeholder number before going live. Clicking below will not send a real
                message.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button
                  type="button"
                  onClick={() =>
                    toast.info(
                      `Demo CTA only: replace ${STORE_PLACEHOLDERS.whatsappPlaceholderDigits} with Bitaco Market's real WhatsApp number to enable order messaging for #${confirmedOrder.code}.`,
                    )
                  }
                >
                  <MessageCircle className="h-4 w-4" />
                  Contact on WhatsApp (Placeholder)
                </Button>
                <Button asChild variant="outline">
                  <Link to="/shop" search={{ category: undefined, q: undefined }}>
                    Back to catalog
                  </Link>
                </Button>
              </div>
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
          <h1 className="mt-4 text-2xl font-bold text-foreground">Your cart is empty</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Add at least one item to your cart before proceeding to demo checkout.
          </p>
          <Button asChild className="mt-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              Browse products
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">Checkout</h1>
        <p className="mt-2 text-muted-foreground">
          Cash on delivery only — no bank card or online payment required.
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-6 rounded-lg border border-border bg-card p-6 sm:p-8 lg:col-span-7"
          >
            <div className="flex items-start gap-2.5 rounded-md bg-secondary p-3.5 text-xs text-secondary-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>
                Demo storefront checkout: submitting generates a 4-digit demo order code on screen
                and does not transmit an actual order.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customerName">Customer name</Label>
              <Input
                id="customerName"
                name="customerName"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Karwan Ali"
                aria-invalid={Boolean(errors.customerName)}
              />
              {errors.customerName && (
                <p className="text-xs font-medium text-destructive">{errors.customerName}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone number</Label>
              <Input
                id="phoneNumber"
                name="phoneNumber"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Your phone number for delivery coordination"
                aria-invalid={Boolean(errors.phoneNumber)}
              />
              {errors.phoneNumber && (
                <p className="text-xs font-medium text-destructive">{errors.phoneNumber}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="deliveryAddress">Delivery address (Duhok)</Label>
              <Textarea
                id="deliveryAddress"
                name="deliveryAddress"
                rows={3}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Neighborhood, street, house/apartment number, and nearest landmark"
                aria-invalid={Boolean(errors.deliveryAddress)}
              />
              {errors.deliveryAddress && (
                <p className="text-xs font-medium text-destructive">{errors.deliveryAddress}</p>
              )}
            </div>

            <div className="rounded-md border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">Payment method</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Cash on Delivery (Iraqi Dinar). Pay in person when your groceries arrive.
              </p>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Place demo order · {formatIqd(subtotalIqd)}
            </Button>
          </form>

          <aside className="rounded-lg border border-border bg-card p-6 lg:col-span-5 lg:self-start">
            <h2 className="text-lg font-bold text-foreground">Order summary</h2>
            <ul className="mt-4 divide-y divide-border text-sm">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{product.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {quantity} × {formatIqd(product.priceIqd)}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {formatIqd(product.priceIqd * quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Delivery fee</span>
                <span className="text-right text-xs">{STORE_PLACEHOLDERS.deliveryFee}</span>
              </div>
              <div className="flex items-center justify-between text-base font-bold text-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatIqd(subtotalIqd)}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}