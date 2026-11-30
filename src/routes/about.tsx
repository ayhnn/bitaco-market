import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PRODUCTS, STORE_PLACEHOLDERS } from "@/data/products";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Bitaco Market — Duhok, Iraq" },
      {
        name: "description",
        content: "Learn about Bitaco Market, a local neighborhood grocery market demo in Duhok.",
      },
      { property: "og:title", content: "About Bitaco Market — Duhok, Iraq" },
      {
        property: "og:description",
        content: "Learn about Bitaco Market, a local neighborhood grocery market demo in Duhok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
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
          Bitaco Market brings everyday fresh produce, pantry staples, bakery items, beverages, and
          household essentials into a clean, mobile-friendly online catalog priced in Iraqi Dinar
          (IQD).
        </p>

        <div className="mt-10 grid gap-6 border-t border-border pt-10 sm:grid-cols-2">
          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-lg font-bold text-foreground">Store story (Placeholder)</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              [Replace this section with Bitaco Market's actual founding story, local sourcing
              approach, and what sets your Duhok store apart for neighborhood families.]
            </p>
          </section>

          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-lg font-bold text-foreground">Demo & easy catalog updates</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This storefront is a working visual demo featuring {PRODUCTS.length} sample products.
              All items are stored in a single structured catalog file so new products, categories,
              and updated IQD prices can be added easily later.
            </p>
          </section>
        </div>

        <div className="mt-8 rounded-lg border border-border p-6">
          <h2 className="text-lg font-bold text-foreground">Store details to fill in</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-muted-foreground">City</dt>
              <dd className="mt-0.5 font-medium text-foreground">{STORE_PLACEHOLDERS.city}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Street address</dt>
              <dd className="mt-0.5 text-muted-foreground">{STORE_PLACEHOLDERS.address}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Opening hours</dt>
              <dd className="mt-0.5 text-muted-foreground">{STORE_PLACEHOLDERS.hours}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Contact phone</dt>
              <dd className="mt-0.5 text-muted-foreground">{STORE_PLACEHOLDERS.phoneDisplay}</dd>
            </div>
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