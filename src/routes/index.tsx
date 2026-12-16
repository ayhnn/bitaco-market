import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Flame, Headphones, Leaf, ShieldCheck, Truck } from "lucide-react";
import heroBasketImg from "@/assets/images/hero_basket_green_1797437956636.jpg";
import heroMarketImg from "@/assets/hero-market.jpg";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import {
  formatIqd,
  getDiscountPercentage,
  isProductOrderable,
  resolveProductImage,
  type Product,
} from "@/data/products";
import { useStorefront } from "@/lib/catalog";
import { localizeCategoryName, localizeProductName, useI18n } from "@/lib/i18n";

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
  const { locale, t } = useI18n();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [heroSlide, setHeroSlide] = useState(0);

  const heroSlides = [
    {
      titleTop: t("heroSlide1Top"),
      titleAccent: t("heroSlide1Accent"),
      lead: t("heroSlide1Lead"),
      image: heroBasketImg,
    },
    {
      titleTop: t("heroSlide2Top"),
      titleAccent: t("heroSlide2Accent"),
      lead: t("heroSlide2Lead"),
      image: heroMarketImg,
    },
    {
      titleTop: t("heroSlide3Top"),
      titleAccent: t("heroSlide3Accent"),
      lead: t("heroSlide3Lead"),
      image: heroBasketImg,
    },
  ] as const;

  const activeSlide = heroSlides[heroSlide] ?? heroSlides[0];
  const orderableProducts = data.products.filter(isProductOrderable);
  const featuredProducts = orderableProducts.filter((product) => product.featured);
  const popularProducts = (featuredProducts.length ? featuredProducts : orderableProducts).slice(
    0,
    8,
  );
  const discountedProducts = orderableProducts.filter(
    (product) => getDiscountPercentage(product) !== null,
  );
  const offerProducts = (discountedProducts.length ? discountedProducts : orderableProducts).slice(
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
        <section className="px-3 pt-3 sm:px-6 sm:pt-5">
          <div className="botanical-banner relative mx-auto flex min-h-[310px] max-w-7xl items-center overflow-hidden rounded-[1.75rem] text-white shadow-xl sm:min-h-[380px] lg:min-h-[430px]">
            <img
              src={activeSlide.image}
              alt={t("heroImageAlt")}
              width={1600}
              height={900}
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-300"
            />
            <div className="hero-overlay absolute inset-0" aria-hidden="true" />
            <div className="relative z-10 max-w-xl px-6 pb-12 pt-8 sm:px-12 sm:py-10 lg:px-14">
              <h1 className="text-3xl font-extrabold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
                {activeSlide.titleTop}
                <span className="mt-1 block italic text-lime-400">{activeSlide.titleAccent}</span>
              </h1>
              <p className="mt-3 max-w-md text-sm font-medium leading-relaxed text-white/90 sm:text-base">
                {activeSlide.lead}
                <span className="mt-0.5 block text-white/75">{t("homeDescription")}</span>
              </p>
              <Button
                asChild
                size="lg"
                className="mt-5 h-11 rounded-full bg-lime-400 px-6 font-extrabold text-green-950 shadow-md transition-transform hover:scale-[1.02] hover:bg-lime-300"
              >
                <Link to="/shop" search={{ category: undefined, q: undefined }}>
                  {t("shopNow")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
            </div>
            <div
              className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center"
              role="tablist"
              aria-label={t("heroHighlights")}
            >
              <div className="pointer-events-auto flex items-center gap-2">
                {heroSlides.map((slide, index) => (
                  <button
                    key={slide.titleAccent}
                    type="button"
                    role="tab"
                    aria-selected={heroSlide === index}
                    aria-label={`${t("heroSlideLabel")} ${index + 1}`}
                    onClick={() => setHeroSlide(index)}
                    className={`h-2.5 rounded-full transition-all ${
                      heroSlide === index
                        ? "w-7 bg-lime-400"
                        : "w-2.5 bg-white/55 hover:bg-white/80"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-foreground sm:text-2xl">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-primary">
                <Leaf className="h-4 w-4 fill-current" />
              </span>
              {t("categories")}
            </h2>
            <Link
              to="/shop"
              search={{ category: undefined, q: undefined }}
              className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline"
            >
              {t("viewAll")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </div>

          {data.categories.length === 0 ? (
            <p className="rounded-2xl bg-surface p-5 text-sm text-muted-foreground">
              {t("categoriesAvailable")}
            </p>
          ) : (
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 sm:pb-0 lg:grid-cols-5">
              {data.categories.map((category) => {
                const categoryName = localizeCategoryName(category.id, category.name, locale);
                return (
                  <Link
                    key={category.id}
                    to="/shop"
                    search={{ category: category.id, q: undefined }}
                    className="group flex w-28 shrink-0 flex-col items-center overflow-hidden rounded-2xl border border-border/60 bg-surface text-center transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white hover:shadow-md sm:w-auto"
                  >
                    <div className="aspect-square w-full overflow-hidden bg-muted/40">
                      <ProductImage
                        src={resolveProductImage(category.image)}
                        alt={categoryName}
                        width={240}
                        height={240}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <span className="line-clamp-2 px-2.5 py-2.5 text-xs font-bold leading-tight text-foreground group-hover:text-primary sm:text-sm">
                      {categoryName}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {offerProducts.length > 0 && (
          <section className="mx-auto grid max-w-7xl gap-4 px-4 pb-8 sm:grid-cols-2 sm:px-6 sm:pb-10">
            {offerProducts.map((product, index) => {
              const discount = getDiscountPercentage(product);
              const productName = localizeProductName(product.id, product.name, locale);
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => setSelectedProduct(product)}
                  className="botanical-banner promo-card group relative grid min-h-40 grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-4 overflow-hidden rounded-2xl p-4 text-start text-white shadow-md transition-transform duration-200 hover:-translate-y-0.5 sm:min-h-44 sm:grid-cols-[minmax(0,1fr)_8.75rem] sm:p-6"
                >
                  <div className="relative z-10 min-w-0">
                    <p className="text-xs font-semibold text-lime-300">
                      {index === 0 ? t("freshPicks") : t("marketFavorite")}
                    </p>
                    <h3 className="mt-0.5 line-clamp-2 text-lg font-extrabold leading-tight sm:text-2xl">
                      {productName}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <p className="text-xl font-black tabular-nums text-lime-400 sm:text-2xl">
                        {formatIqd(product.priceIqd, locale)}{" "}
                        <span className="text-xs font-bold text-lime-200">{t("currencyIqd")}</span>
                      </p>
                      {discount !== null && (
                        <span className="rounded-md bg-lime-400 px-2 py-0.5 text-xs font-extrabold text-green-950">
                          -{discount}%
                        </span>
                      )}
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-lime-400 px-3.5 py-1.5 text-xs font-extrabold text-green-950 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5">
                      {t("shopNow")} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </span>
                  </div>
                  <div className="relative z-10 aspect-square w-full overflow-hidden rounded-xl shadow-lg">
                    <ProductImage
                      src={resolveProductImage(product.image)}
                      alt={productName}
                      width={240}
                      height={240}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {popularProducts.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 sm:pb-10">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-foreground sm:text-2xl">
                <Flame className="h-5 w-5 fill-orange-500 text-orange-500" />
                {t("popularProducts")}
              </h2>
              <Link
                to="/shop"
                search={{ category: undefined, q: undefined }}
                className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline"
              >
                {t("viewAll")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 min-[540px]:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {popularProducts.map((product) => (
                <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
              ))}
            </div>
          </section>
        )}

        <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-primary/15 bg-secondary/70 px-4 py-4 sm:grid-cols-4 sm:px-8">
            {benefits.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3 text-foreground">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-xs">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold leading-snug sm:text-sm">{label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ProductDetailDialog
        product={selectedProduct}
        relatedProducts={data.products}
        onSelectProduct={setSelectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </>
  );
}
