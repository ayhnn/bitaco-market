import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { STORE_PLACEHOLDERS } from "@/data/products";

export const Route = createFileRoute("/delivery")({
  head: () => ({
    meta: [
      { title: "Delivery Information — Bitaco Market" },
      {
        name: "description",
        content: "Cash on delivery and Duhok delivery information for Bitaco Market (demo).",
      },
      { property: "og:title", content: "Delivery Information — Bitaco Market" },
      {
        property: "og:description",
        content: "Cash on delivery and Duhok delivery information for Bitaco Market (demo).",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeliveryPage,
});

function DeliveryPage() {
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
          Orders placed on Bitaco Market are paid in Iraqi Dinar (IQD) in cash when your items
          arrive. Replace the placeholder details below with your confirmed store delivery terms.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">Delivery zones</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {STORE_PLACEHOLDERS.deliveryZones}
            </p>
          </section>

          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">Delivery fee</h2>
            <p className="mt-2 text-sm text-muted-foreground">{STORE_PLACEHOLDERS.deliveryFee}</p>
          </section>

          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">Delivery window</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {STORE_PLACEHOLDERS.deliveryWindow}
            </p>
          </section>
        </div>

        <div className="mt-10 rounded-lg border border-border p-6">
          <h2 className="text-lg font-bold text-foreground">How ordering works in this demo</h2>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-sm text-muted-foreground">
            <li>Browse the catalog and add groceries or household items to your cart.</li>
            <li>Open your cart to adjust quantities and review your subtotal in IQD.</li>
            <li>Enter your name, phone number, and Duhok delivery address at checkout.</li>
            <li>
              Receive a 4-digit demo order code on screen. No real delivery is dispatched from this
              demo site.
            </li>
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