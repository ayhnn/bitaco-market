import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Flame, Headphones, Leaf, ShieldCheck, Truck } from "lucide-react";
import heroMarketImg from "@/assets/hero-market.jpg";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import {
  formatIqd,
  getDiscountPercentage,
  resolveProductImage,
  type Product,
} from "@/data/products";
import { useStorefront } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n";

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
  const { t } = useI18n();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const availableProducts = data.products.filter((product) => product.available);
  const featuredProducts = availableProducts.filter((product) => product.featured);
  const popularProducts = (featuredProducts.length ? featuredProducts : availableProducts).slice(
    0,
    6,
  );
  const discountedProducts = availableProducts.filter(
    (product) => getDiscountPercentage(product) !== null,
  );
  const offerProducts = (discountedProducts.length ? discountedProducts : availableProducts).slice(
    0,
    2,
  );
  const benefits = [
    { icon: Truck, label: t("fastDelivery") },
    { icon: ShieldCheck, label: t("securePayment") },
    { icon: Headphones, label: t("support247") },
    { icon: Leaf, label: t("freshPromise") },
  ];

  return (
    <>
      <div className="bg-background">
        <section className="px-3 pt-3 sm:px-6 sm:pt-6">
          <div className="hero-panel relative mx-auto flex min-h-[330px] max-w-7xl items-center overflow-hidden rounded-[1.75rem] bg-ink text-white shadow-xl sm:min-h-[410px] lg:min-h-[470px]">
            <img
              src={heroMarketImg}
              alt=""
              aria-hidden="true"
              width={1600}
              height={912}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="hero-overlay absolute inset-0" aria-hidden="true" />
            <div className="relative z-10 max-w-2xl px-6 py-10 sm:px-12 lg:px-16">
              <p className="inline-flex items-center gap-2 rounded-full border border-lime-300/30 bg-lime-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.17em] text-lime-300 sm:text-xs">
                <Leaf className="h-3.5 w-3.5" />
                {t("homeTagline")}
              </p>
              <h1 className="mt-5 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                Fresh Products
                <span className="mt-1 block italic text-lime-400">Better Life</span>
              </h1>
              <p className="mt-4 max-w-md text-sm font-medium leading-relaxed text-white/85 sm:text-base">
                Good Food. Good Mood.
                <span className="mt-1 block text-white/70">{t("homeDescription")}</span>
              </p>
              <Button
                asChild
                size="lg"
                className="mt-6 h-12 rounded-full bg-lime-400 px-6 font-extrabold text-green-950 hover:bg-lime-300"
              >
                <Link to="/shop" search={{ category: undefined, q: undefined }}>
                  {t("browse")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
            </div>
            <div className="absolute bottom-4 end-6 z-10 hidden gap-1.5 sm:flex" aria-hidden="true">
              <span className="h-2 w-7 rounded-full bg-lime-400" />
              <span className="h-2 w-2 rounded-full bg-white/70" />
              <span className="h-2 w-2 rounded-full bg-white/70" />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="section-eyebrow">{t("shopByCategory")}</p>
              <h2 className="mt-1 text-xl font-extrabold text-foreground sm:text-2xl">
                {t("categories")}
              </h2>
            </div>
            <Link
              to="/shop"
              search={{ category: undefined, q: undefined }}
              className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline"
            >
              {t("allProducts")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </div>

          {data.categories.length === 0 ? (
            <p className="rounded-2xl bg-surface p-5 text-sm text-muted-foreground">
              {t("categoriesAvailable")}
            </p>
          ) : (
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 sm:pb-0 lg:grid-cols-8">
              {data.categories.map((category) => (
                <Link
                  key={category.id}
                  to="/shop"
                  search={{ category: category.id, q: undefined }}
                  className="category-tile group flex w-[94px] shrink-0 flex-col items-center rounded-2xl border border-border/70 bg-white p-2.5 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md sm:w-auto"
                >
                  <img
                    src={resolveProductImage(category.image)}
                    alt=""
                    aria-hidden="true"
                    width={96}
                    height={96}
                    loading="lazy"
                    className="h-16 w-16 rounded-xl object-cover sm:h-20 sm:w-20"
                  />
                  <span className="mt-2 line-clamp-2 text-xs font-bold leading-tight text-foreground group-hover:text-primary sm:text-sm">
                    {category.name}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {offerProducts.length > 0 && (
          <section className="mx-auto grid max-w-7xl gap-3 px-4 pb-8 sm:grid-cols-2 sm:px-6 sm:pb-10">
            {offerProducts.map((product, index) => (
              <Link
                key={product.id}
                to="/shop"
                search={{ category: product.categoryId, q: undefined }}
                className="promo-card group relative flex min-h-36 items-center overflow-hidden rounded-2xl bg-brand-deep px-5 py-5 text-white shadow-md sm:min-h-40 sm:px-7"
              >
                <div className="relative z-10 max-w-[65%]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-lime-300">
                    {index === 0 ? t("freshPicks") : t("marketFavorite")}
                  </p>
                  <h3 className="mt-1 line-clamp-2 text-lg font-extrabold leading-tight sm:text-xl">
                    {product.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <p className="text-lg font-black text-lime-300">
                      {formatIqd(product.priceIqd)}
                    </p>
                    {getDiscountPercentage(product) !== null && (
                      <>
                        <span className="rounded-full bg-lime-400 px-2 py-0.5 text-[10px] font-extrabold text-green-950">
                          -{getDiscountPercentage(product)}%
                        </span>
                        <del className="text-xs text-white/70">
                          {formatIqd(product.originalPriceIqd ?? product.priceIqd)}
                        </del>
                      </>
                    )}
                  </div>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-lime-400 px-3 py-1.5 text-xs font-extrabold text-green-950 transition-transform group-hover:translate-x-1">
                    {t("shopNow")} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </span>
                </div>
                <img
                  src={resolveProductImage(product.image)}
                  alt=""
                  aria-hidden="true"
                  width={240}
                  height={240}
                  loading="lazy"
                  className="absolute -end-3 bottom-0 h-36 w-36 object-contain drop-shadow-xl transition-transform group-hover:scale-105 sm:h-44 sm:w-44"
                />
              </Link>
            ))}
          </section>
        )}

        {popularProducts.length > 0 && (
          <section className="bg-surface py-8 sm:py-11">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <div className="mb-5 flex items-end justify-between gap-3">
                <div>
                  <p className="section-eyebrow">{t("favorites")}</p>
                  <h2 className="mt-1 flex items-center gap-2 text-xl font-extrabold text-foreground sm:text-2xl">
                    <Flame className="h-5 w-5 fill-orange-500 text-orange-500" />
                    {t("popularProducts")}
                  </h2>
                </div>
                <Link
                  to="/shop"
                  search={{ category: undefined, q: undefined }}
                  className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline"
                >
                  {t("viewAll")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 min-[540px]:grid-cols-3 sm:gap-4 lg:grid-cols-6">
                {popularProducts.map((product) => (
                  <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-lime-50 p-4 sm:grid-cols-4 sm:gap-4 sm:px-6">
            {benefits.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2.5 text-green-950">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lime-200 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold sm:text-sm">{label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ProductDetailDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}
