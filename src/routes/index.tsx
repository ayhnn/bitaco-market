import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Flame,
  FolderPlus,
  Headphones,
  Leaf,
  Pencil,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { HeroCarousel } from "@/components/HeroCarousel";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { ProductImage } from "@/components/ProductImage";
import { PromoOfferCard } from "@/components/PromoOfferCard";
import {
  isProductOrderable,
  resolveProductImage,
  type Product,
  type PromoOffer,
} from "@/data/products";
import { useAdminEdit } from "@/lib/admin-edit";
import { useAdminI18n } from "@/lib/admin-i18n";
import { useStorefront } from "@/lib/catalog";
import { SEED_HERO_SLIDES, SEED_PROMO_OFFERS } from "@/lib/catalog-seed";
import { localizeCategoryName, useI18n } from "@/lib/i18n";
import { useHorizontalDragScroll } from "@/lib/use-horizontal-drag-scroll";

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

const DEFAULT_HOME_CATEGORIES_LIMIT = 10;

function HomePage() {
  const { data } = useStorefront();
  const { locale, t } = useI18n();
  const { ta } = useAdminI18n();
  const { editMode, openCategoryEditor, openNewCategoryEditor } = useAdminEdit();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const { containerRef: homeCategoryScrollRef, scrollProps: homeCategoryScrollProps } =
    useHorizontalDragScroll(true);

  const heroSlides = data.heroSlides?.length ? data.heroSlides : SEED_HERO_SLIDES;

  const { popularProducts, newArrivals, resolvedPromoCards } = useMemo(() => {
    const orderable = data.products.filter(isProductOrderable);
    const featured = orderable.filter((product) => product.featured);
    const popular = (featured.length ? featured : orderable).slice(0, 12);
    const arrivals = [...orderable]
      .sort((a, b) => {
        const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
        const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
        if (Number.isFinite(bTime) && Number.isFinite(aTime) && bTime !== aTime) {
          return bTime - aTime;
        }
        return b.sortOrder - a.sortOrder;
      })
      .slice(0, 6);

    const byId = new Map(orderable.map((product) => [product.id, product]));
    const rawOffers: PromoOffer[] = data.promoOffers ?? SEED_PROMO_OFFERS;
    const promos = rawOffers
      .filter((offer) => offer.isActive)
      .map((offer) => {
        const product = byId.get(offer.productId);
        return product ? { offer, product } : null;
      })
      .filter((entry): entry is { offer: PromoOffer; product: Product } => entry !== null);

    return {
      popularProducts: popular,
      newArrivals: arrivals,
      resolvedPromoCards: promos,
    };
  }, [data.products, data.promoOffers]);

  const hasExtraCategories = data.categories.length > DEFAULT_HOME_CATEGORIES_LIMIT;

  const benefits = [
    { icon: Truck, label: t("fastDelivery") },
    { icon: ShieldCheck, label: t("securePayment") },
    { icon: Headphones, label: t("support247") },
    { icon: Leaf, label: t("freshPromise") },
  ];

  return (
    <>
      <div className="bg-background">
        <HeroCarousel slides={heroSlides} />

        <section className="mx-auto max-w-7xl px-3.5 py-4 sm:px-6 sm:py-6">
          <div className="mb-2.5 flex items-center justify-between gap-3 sm:mb-3.5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-foreground sm:text-xl">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-primary sm:h-7 sm:w-7">
                <Leaf className="h-3.5 w-3.5 fill-current sm:h-4 sm:w-4" />
              </span>
              {t("categories")}
            </h2>
            <Link
              to="/categories"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-primary hover:underline sm:text-sm"
            >
              {t("viewAll")} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180 sm:h-4 sm:w-4" />
            </Link>
          </div>

          {data.categories.length === 0 ? (
            <p className="rounded-2xl bg-surface p-5 text-sm text-muted-foreground">
              {t("categoriesAvailable")}
            </p>
          ) : (
            <>
              <div
                ref={homeCategoryScrollRef}
                {...homeCategoryScrollProps}
                className="category-scroll-shelf -mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1.5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3 sm:px-0 sm:pb-0 lg:grid-cols-5"
              >
                {data.categories.map((category, index) => {
                  const categoryName = localizeCategoryName(category.id, category.name, locale);
                  const hiddenOnDesktopCollapsed =
                    !showAllCategories && index >= DEFAULT_HOME_CATEGORIES_LIMIT;
                  return (
                    <div
                      key={category.id}
                      className={`category-scroll-item relative w-20 shrink-0 sm:w-auto ${
                        hiddenOnDesktopCollapsed ? "sm:hidden" : ""
                      }`}
                    >
                      <Link
                        to="/shop"
                        search={{ category: category.id, q: undefined }}
                        draggable={false}
                        className={`category-scroll-item group flex h-full w-full flex-col items-center overflow-hidden rounded-xl border bg-surface text-center transition-colors hover:bg-white hover:shadow-md sm:rounded-2xl ${
                          editMode
                            ? "border-primary/45 ring-1 ring-primary/25"
                            : "border-border/60 hover:border-primary/40"
                        }`}
                      >
                        <div className="pointer-events-none aspect-[5/4] w-full overflow-hidden bg-gradient-to-br from-emerald-50/75 to-lime-50/65 p-1.5 sm:p-2">
                          <ProductImage
                            src={resolveProductImage(category.image)}
                            alt={categoryName}
                            width={200}
                            height={160}
                            loading="lazy"
                            className="h-full w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <span className="pointer-events-none line-clamp-2 px-1.5 py-1.5 text-[10px] font-bold leading-tight text-foreground group-hover:text-primary sm:px-2.5 sm:py-2 sm:text-xs">
                          {categoryName}
                        </span>
                      </Link>
                      {editMode && (
                        <button
                          type="button"
                          data-no-drag="true"
                          onClick={() => openCategoryEditor(category)}
                          aria-label={`${ta("editCategory")}: ${categoryName}`}
                          title={ta("editCategory")}
                          className="absolute end-1 top-1 z-10 flex h-6.5 w-6.5 items-center justify-center rounded-full bg-primary text-white shadow-sm ring-2 ring-white transition-transform hover:scale-105 sm:end-1.5 sm:top-1.5 sm:h-7 sm:w-7"
                        >
                          <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {editMode && (
                  <button
                    type="button"
                    draggable={false}
                    onClick={openNewCategoryEditor}
                    className="category-scroll-item flex w-20 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary/45 bg-emerald-50/40 p-2 text-center text-primary transition-colors hover:border-primary hover:bg-emerald-50 sm:w-auto sm:rounded-2xl"
                  >
                    <FolderPlus className="pointer-events-none h-5 w-5 sm:h-6 sm:w-6" />
                    <span className="pointer-events-none line-clamp-2 text-[10px] font-extrabold leading-tight sm:text-xs">
                      {ta("addCategory")}
                    </span>
                  </button>
                )}
              </div>

              {hasExtraCategories && (
                <div className="mt-3 hidden justify-center sm:flex">
                  <button
                    type="button"
                    onClick={() => setShowAllCategories((prev) => !prev)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-white px-4 text-xs font-bold text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    {showAllCategories ? (
                      <>
                        {t("showFewerCategories")}
                        <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        {t("showAllCategories").replace("{count}", String(data.categories.length))}
                        <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {resolvedPromoCards.length > 0 && (
          <section className="mx-auto grid max-w-7xl gap-2.5 px-3.5 pb-5 sm:grid-cols-2 sm:gap-3.5 sm:px-6 sm:pb-7">
            {resolvedPromoCards.map(({ offer, product }) => (
              <PromoOfferCard
                key={offer.id}
                offer={offer}
                product={product}
                onSelect={setSelectedProduct}
              />
            ))}
          </section>
        )}

        {popularProducts.length > 0 && (
          <section className="mx-auto max-w-7xl px-3.5 pb-6 sm:px-6 sm:pb-8">
            <div className="mb-2.5 flex items-center justify-between gap-3 sm:mb-3.5">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-foreground sm:text-xl">
                <Flame className="h-4 w-4 fill-orange-500 text-orange-500 sm:h-5 sm:w-5" />
                {t("popularProducts")}
              </h2>
              <Link
                to="/shop"
                search={{ category: undefined, q: undefined }}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-primary hover:underline sm:text-sm"
              >
                {t("viewAll")} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180 sm:h-4 sm:w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
              {popularProducts.map((product) => (
                <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
              ))}
            </div>
          </section>
        )}

        {newArrivals.length > 0 && (
          <section className="mx-auto max-w-7xl px-3.5 pb-6 sm:px-6 sm:pb-8">
            <div className="mb-2.5 flex items-center justify-between gap-3 sm:mb-3.5">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-foreground sm:text-xl">
                <Sparkles className="h-4 w-4 text-primary sm:h-5 sm:w-5" />
                {t("newArrivals")}
              </h2>
              <Link
                to="/shop"
                search={{ category: undefined, q: undefined }}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-primary hover:underline sm:text-sm"
              >
                {t("viewAll")} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180 sm:h-4 sm:w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
              {newArrivals.map((product) => (
                <ProductCard
                  key={`new-${product.id}`}
                  product={product}
                  onSelect={setSelectedProduct}
                />
              ))}
            </div>
          </section>
        )}

        <section className="mx-auto max-w-7xl px-3.5 pb-8 sm:px-6">
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-primary/15 bg-secondary/70 px-3.5 py-3.5 sm:grid-cols-4 sm:px-6">
            {benefits.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2.5 text-foreground">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-xs">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-bold leading-snug sm:text-xs">{label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ProductDetailDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}
