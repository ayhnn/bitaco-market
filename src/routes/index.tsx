import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import heroMarketImg from "@/assets/hero-market.jpg";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import { resolveProductImage, type Product } from "@/data/products";
import { useStorefront } from "@/lib/catalog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bitaco Market — Fresh Groceries & Essentials in Duhok" },
      {
        name: "description",
        content: "Shop groceries and household essentials from Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:title", content: "Bitaco Market — Fresh Groceries & Essentials in Duhok" },
      {
        property: "og:description",
        content: "Shop groceries and household essentials from Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { data } = useStorefront();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const popularProducts = data.products.filter((product) => product.featured).slice(0, 6);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink text-ink-foreground">
        <img
          src={heroMarketImg}
          alt=""
          aria-hidden="true"
          width={1600}
          height={912}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="hero-overlay absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto flex min-h-[320px] max-w-6xl flex-col justify-center px-4 py-12 sm:min-h-[380px] sm:px-6 lg:min-h-[420px]">
          <p className="text-xs font-semibold tracking-wide text-ink-foreground/80">
            DUHOK · IRAQI DINAR · CASH ON DELIVERY
          </p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            Everyday shopping, made easy.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-foreground/85 sm:text-base">
            Groceries and home essentials, delivered to your door in Duhok.
          </p>
          <div className="mt-6">
            <Button asChild size="lg" className="h-11 px-6">
              <Link to="/shop" search={{ category: undefined, q: undefined }}>
                Browse products
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-background py-8 sm:py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-foreground sm:text-2xl">Shop by category</h2>
            <Link
              to="/shop"
              search={{ category: undefined, q: undefined }}
              className="shrink-0 text-sm font-semibold text-primary hover:underline"
            >
              All products
            </Link>
          </div>

          {data.categories.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Categories will appear here when available.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
              {data.categories.map((category) => (
                <Link
                  key={category.id}
                  to="/shop"
                  search={{ category: category.id, q: undefined }}
                  className="group flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-card p-2 transition-colors hover:border-primary/40 hover:bg-surface sm:gap-3 sm:p-3"
                >
                  <img
                    src={resolveProductImage(category.image)}
                    alt=""
                    aria-hidden="true"
                    width={96}
                    height={96}
                    loading="lazy"
                    className="h-11 w-11 shrink-0 rounded-md bg-surface object-cover sm:h-12 sm:w-12"
                  />
                  <span className="line-clamp-2 text-sm font-semibold text-foreground group-hover:text-primary">
                    {category.name}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {popularProducts.length > 0 && (
        <section className="bg-surface py-8 sm:py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground sm:text-2xl">Popular products</h2>
                <p className="mt-1 text-sm text-muted-foreground">Customer favorites</p>
              </div>
              <Link
                to="/shop"
                search={{ category: undefined, q: undefined }}
                className="shrink-0 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                View all
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {popularProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={setSelectedProduct}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <ProductDetailDialog
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </>
  );
}
