import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useStorefront } from "@/lib/catalog";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Bitaco Market — Duhok, Iraq" },
      {
        name: "description",
        content: "Learn about Bitaco Market's online grocery ordering service in Duhok, Iraq.",
      },
      { property: "og:title", content: "About Bitaco Market — Duhok, Iraq" },
      {
        property: "og:description",
        content: "Learn about Bitaco Market's online grocery ordering service in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  const { data } = useStorefront();
  const { settings } = data;
  return (
    <div className="bg-background py-12 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          About Bitaco Market
        </p>
        <h1 className="mt-3 text-4xl font-bold text-foreground sm:text-5xl">
          A neighborhood market experience designed for Duhok.
        </h1>
        <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
          Bitaco Market brings fresh produce, pantry staples, bakery items, beverages, and household
          essentials into a mobile-friendly catalog with clear, simple pricing.
        </p>
        <div className="mt-10 grid gap-6 border-t border-border pt-10 sm:grid-cols-2">
          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-lg font-bold text-foreground">Easy local ordering</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Choose your items, enter your Duhok delivery details, and send the order request
              through WhatsApp. Payment is cash on delivery.
            </p>
          </section>
          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-lg font-bold text-foreground">Current market catalog</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Browse {data.products.length} products across {data.categories.length} categories,
              with prices and availability managed by the market.
            </p>
          </section>
        </div>
        <div className="mt-8 rounded-lg border border-border p-6">
          <h2 className="text-lg font-bold text-foreground">Store details</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">City</dt>
              <dd className="mt-0.5 font-medium text-foreground">Duhok, Iraq</dd>
            </div>
            {settings.storeAddress && (
              <div>
                <dt className="text-xs text-muted-foreground">Street address</dt>
                <dd className="mt-0.5 text-foreground">{settings.storeAddress}</dd>
              </div>
            )}
            {settings.openingHours && (
              <div>
                <dt className="text-xs text-muted-foreground">Opening hours</dt>
                <dd className="mt-0.5 text-foreground">{settings.openingHours}</dd>
              </div>
            )}
            {settings.storePhone && (
              <div>
                <dt className="text-xs text-muted-foreground">Contact phone</dt>
                <dd className="mt-0.5 text-foreground">{settings.storePhone}</dd>
              </div>
            )}
          </dl>
        </div>
        <div className="mt-8">
          <Button asChild>
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              Explore the catalog
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
