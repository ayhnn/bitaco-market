import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { formatIqd } from "@/data/products";
import { useStorefront } from "@/lib/catalog";

export const Route = createFileRoute("/delivery")({
  head: () => ({
    meta: [
      { title: "Delivery Information — Bitaco Market" },
      {
        name: "description",
        content:
          "Cash on delivery, WhatsApp ordering, and delivery information for Bitaco Market in Duhok.",
      },
      { property: "og:title", content: "Delivery Information — Bitaco Market" },
      {
        property: "og:description",
        content:
          "Cash on delivery, WhatsApp ordering, and delivery information for Bitaco Market in Duhok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeliveryPage,
});

function DeliveryPage() {
  const { data } = useStorefront();
  const { settings } = data;
  return (
    <div className="bg-background py-12 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Duhok Delivery
        </p>
        <h1 className="mt-3 text-4xl font-bold text-foreground sm:text-5xl">
          Simple cash-on-delivery ordering.
        </h1>
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">
          Send your order request through WhatsApp and pay cash when your items arrive.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">Delivery zones</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {settings.deliveryZones ||
                "Ask the market to confirm delivery to your Duhok neighborhood."}
            </p>
          </section>
          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">Delivery fee</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {settings.deliveryFeeIqd === null
                ? "Confirm any delivery fee with the market before sending."
                : formatIqd(settings.deliveryFeeIqd)}
            </p>
          </section>
          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">Delivery window</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {settings.deliveryWindow || "The market will confirm the delivery timeframe."}
            </p>
          </section>
        </div>
        {settings.minimumOrderIqd > 0 && (
          <p className="mt-5 rounded-md border border-border bg-card p-4 text-sm text-foreground">
            Minimum order: <strong>{formatIqd(settings.minimumOrderIqd)}</strong> before delivery
            fees.
          </p>
        )}
        <div className="mt-10 rounded-lg border border-border p-6">
          <h2 className="text-lg font-bold text-foreground">How ordering works</h2>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-sm text-muted-foreground">
            <li>Browse the catalog and add groceries or household items to your cart.</li>
            <li>Adjust quantities and review your subtotal.</li>
            <li>Enter your full name, Iraqi mobile number, and Duhok delivery address.</li>
            <li>
              Open the prepared WhatsApp message and press Send inside WhatsApp. Your order is not
              sent until you do.
            </li>
            <li>Pay cash when your order arrives.</li>
          </ol>
        </div>
        <div className="mt-8">
          <Button asChild>
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              Start shopping
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
