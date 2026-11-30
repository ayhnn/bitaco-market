import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import heroMarketImg from "@/assets/hero-market.jpg";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import { CATEGORIES, PRODUCTS, type Product } from "@/data/products";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bitaco Market — Fresh Groceries & Essentials in Duhok" },
      {
        name: "description",
        content:
          "Browse fresh produce, pantry staples, dairy, beverages, and household essentials in IQD at the Bitaco Market demo storefront in Duhok, Iraq.",
      },
      { property: "og:title", content: "Bitaco Market — Fresh Groceries & Essentials in Duhok" },
      {
        property: "og:description",
        content:
          "Browse fresh produce, pantry staples, dairy, beverages, and household essentials in IQD at the Bitaco Market demo storefront in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const POPULAR_PRODUCTS = PRODUCTS.filter((p) => p.popular);

function HomePage() {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-ink-foreground">
        <img
          src={heroMarketImg}
          alt="Bitaco Market fresh produce and pantry shelves"
          width={1600}
          height={912}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="hero-overlay absolute inset-0" aria-hidden />

        <div className="relative mx-auto flex min-h-[540px] max-w-6xl flex-col justify-center px-4 py-20 sm:px-6 lg:min-h-[600px]">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-foreground/85">
            Duhok Local Market · Cash on Delivery
          </p>
          <h1 className="mt-4 max-w-2xl text-5xl font-bold leading-[1.05] sm:text-6xl lg:text-7xl">
            Fresh groceries, delivered across Duhok.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-foreground/85 sm:text-lg">
            Everyday produce, pantry staples, bakery favorites, and household essentials priced
            clearly in Iraqi Dinar.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-12 px-7 text-base">
              <Link to="/shop" search={{ category: undefined, q: undefined }}>
                Shop now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 border-ink-foreground/35 bg-ink/40 px-6 text-base text-ink-foreground hover:bg-ink/70 hover:text-ink-foreground"
            >
              <Link to="/delivery">Delivery info</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-background py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold text-foreground sm:text-4xl">
                Featured categories
              </h2>
              <p className="mt-2 text-muted-foreground">
                Jump straight to the aisle you need.
              </p>
            </div>
            <Link
              to="/shop"
              search={{ category: undefined, q: undefined }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              View all products
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORIES.map((category) => (
              <Link
                key={category.id}
                to="/shop"
                search={{ category: category.id, q: undefined }}
                className="group overflow-hidden rounded-lg border border-border bg-card transition-shadow hover:shadow-md"
              >
                <div className="aspect-square overflow-hidden bg-surface">
                  <img
                    src={category.image}
                    alt={category.id}
                    width={816}
                    height={816}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-3.5">
                  <h3 className="font-semibold text-foreground group-hover:text-primary">
                    {category.id}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {category.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold text-foreground sm:text-4xl">Popular products</h2>
              <p className="mt-2 text-muted-foreground">
                Everyday customer favorites in Iraqi Dinar (IQD).
              </p>
            </div>
            <Link
              to="/shop"
              search={{ category: undefined, q: undefined }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              Browse all {PRODUCTS.length} items
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_PRODUCTS.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={setSelectedProduct}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand-deep py-16 text-brand-deep-foreground sm:py-20">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold sm:text-4xl">
              Order online, pay cash at your door.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-brand-deep-foreground/80">
              No credit card or online payment account required. Build your basket in minutes and
              confirm your demo order with a 4-digit reference code.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="h-12 shrink-0 px-7 text-base font-semibold"
          >
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              Start shopping
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      <section className="bg-background py-14">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 border-t border-border pt-10 px-4 sm:px-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              Built as an easy-to-expand demo catalog
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              All {PRODUCTS.length} sample products live in one structured catalog list, making it
              straightforward to swap prices, add new items, or connect real inventory later.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/contact">Store setup info</Link>
          </Button>
        </div>
      </section>

      <ProductDetailDialog
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </>
  );
}
