import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  FolderPlus,
  Headphones,
  Leaf,
  Loader2,
  Pencil,
  Percent,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Tag,
  Truck,
} from "lucide-react";
import { HeroCarousel } from "@/components/HeroCarousel";
import { HomeProductShelf } from "@/components/HomeProductShelf";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { ProductImage } from "@/components/ProductImage";
import { PromoOfferCard } from "@/components/PromoOfferCard";
import {
  DEFAULT_HOME_SECTIONS,
  formatIqd,
  isProductOrderable,
  resolveProductImage,
  type Product,
  type PromoOffer,
} from "@/data/products";
import { useAdminEdit } from "@/lib/admin-edit";
import { useStorefront } from "@/lib/catalog";
import { getExploreProducts } from "@/lib/catalog.functions";
import { SEED_HERO_SLIDES, SEED_PROMO_OFFERS } from "@/data/storefront-defaults";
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
const EXPLORE_PAGE_SIZE = 20;

type ExploreTabId = "all" | "popular" | "deals" | "new" | "budget";

function HomePage() {
  const { data } = useStorefront();
  const { locale, t } = useI18n();
  const { editMode, ta, openCategoryEditor, openNewCategoryEditor } = useAdminEdit();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const { containerRef: homeCategoryScrollRef, scrollProps: homeCategoryScrollProps } =
    useHorizontalDragScroll(true);

  const heroSlides = data.heroSlides?.length ? data.heroSlides : SEED_HERO_SLIDES;
  const homeConfig = data.settings.homeSections ?? DEFAULT_HOME_SECTIONS;

  const {
    dealsProducts,
    budgetProducts,
    popularProducts,
    newArrivals,
    resolvedCategoryShelves,
    resolvedPromoCards,
  } = useMemo(() => {
    const orderable = data.products.filter(isProductOrderable);
    const shelves = data.homeShelves;

    const popular =
      shelves?.popular ??
      (orderable.some((p) => p.featured) ? orderable.filter((p) => p.featured) : orderable).slice(
        0,
        20,
      );

    const arrivals =
      shelves?.newArrivals ??
      [...orderable]
        .sort((a, b) => {
          const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
          const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
          if (Number.isFinite(bTime) && Number.isFinite(aTime) && bTime !== aTime) {
            return bTime - aTime;
          }
          return b.sortOrder - a.sortOrder;
        })
        .slice(0, 12);

    const deals =
      shelves?.deals ??
      orderable
        .filter((p) => p.originalPriceIqd != null && p.originalPriceIqd > p.priceIqd)
        .slice(0, 12);

    const budget =
      shelves?.budget ??
      orderable.filter((p) => p.priceIqd > 0 && p.priceIqd <= homeConfig.budgetMaxIqd).slice(0, 12);

    const categoryById = new Map(data.categories.map((cat) => [cat.id, cat]));
    const catShelves = (shelves?.categoryShelves ?? [])
      .map((entry) => {
        const category = categoryById.get(entry.categoryId);
        return category && entry.products.length > 0
          ? { category, products: entry.products }
          : null;
      })
      .filter(
        (entry): entry is { category: (typeof data.categories)[number]; products: Product[] } =>
          entry !== null,
      );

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
      dealsProducts: deals,
      budgetProducts: budget,
      popularProducts: popular,
      newArrivals: arrivals,
      resolvedCategoryShelves: catShelves,
      resolvedPromoCards: promos,
    };
  }, [data, homeConfig.budgetMaxIqd]);

  // Available tabs in the bottom Explore / All Products section
  const exploreTabs = useMemo(() => {
    const list: Array<{ id: ExploreTabId; label: string }> = [
      { id: "all", label: t("exploreTabAll") },
    ];
    if (homeConfig.showPopularTab) list.push({ id: "popular", label: t("exploreTabPopular") });
    if (homeConfig.showDealsTab) list.push({ id: "deals", label: t("exploreTabDeals") });
    if (homeConfig.showNewTab) list.push({ id: "new", label: t("exploreTabNew") });
    if (homeConfig.showBudgetTab) list.push({ id: "budget", label: t("exploreTabBudget") });
    return list;
  }, [
    t,
    homeConfig.showPopularTab,
    homeConfig.showDealsTab,
    homeConfig.showNewTab,
    homeConfig.showBudgetTab,
  ]);

  const [exploreTab, setExploreTab] = useState<ExploreTabId>("all");
  const [exploreItems, setExploreItems] = useState<Product[]>([]);
  const [exploreNextOffset, setExploreNextOffset] = useState<number | null>(0);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreInitializedTab, setExploreInitializedTab] = useState<string>("");

  const activeExploreTab: ExploreTabId = exploreTabs.some((tab) => tab.id === exploreTab)
    ? exploreTab
    : "all";

  // Seed initial tab items immediately from SSR/storefront cache so there is zero spinner flash.
  const tabKey = `${activeExploreTab}:${homeConfig.budgetMaxIqd}`;
  const seededExploreItems = useMemo(() => {
    if (activeExploreTab === "popular") return popularProducts;
    if (activeExploreTab === "deals") return dealsProducts;
    if (activeExploreTab === "new") return newArrivals;
    if (activeExploreTab === "budget") return budgetProducts;
    // "all" tab starts with a diverse mix across category shelves + popular items.
    const mixed: Product[] = [];
    const seen = new Set<string>();
    const addUnique = (product: Product) => {
      if (!seen.has(product.id)) {
        seen.add(product.id);
        mixed.push(product);
      }
    };
    const maxLen = Math.max(0, ...resolvedCategoryShelves.map((shelf) => shelf.products.length));
    for (let i = 0; i < Math.min(3, maxLen); i += 1) {
      for (const shelf of resolvedCategoryShelves) {
        const item = shelf.products[i];
        if (item) addUnique(item);
        if (mixed.length >= EXPLORE_PAGE_SIZE) break;
      }
      if (mixed.length >= EXPLORE_PAGE_SIZE) break;
    }
    for (const item of popularProducts) {
      addUnique(item);
      if (mixed.length >= EXPLORE_PAGE_SIZE) break;
    }
    return mixed;
  }, [
    activeExploreTab,
    popularProducts,
    dealsProducts,
    newArrivals,
    budgetProducts,
    resolvedCategoryShelves,
  ]);

  useEffect(() => {
    if (!homeConfig.showExplore) return;
    if (exploreInitializedTab === tabKey) return;
    setExploreItems(seededExploreItems);
    const hasMoreSeed =
      activeExploreTab === "all"
        ? seededExploreItems.length >= 6
        : activeExploreTab === "popular"
          ? seededExploreItems.length >= 20
          : seededExploreItems.length >= 12;
    setExploreNextOffset(
      !hasMoreSeed ? null : activeExploreTab === "all" ? 0 : seededExploreItems.length,
    );
    setExploreInitializedTab(tabKey);
  }, [homeConfig.showExplore, tabKey, exploreInitializedTab, seededExploreItems, activeExploreTab]);

  const handleSelectExploreTab = async (nextTab: ExploreTabId) => {
    if (nextTab === activeExploreTab) return;
    setExploreTab(nextTab);
    setExploreLoading(true);
    try {
      const response = await getExploreProducts({
        data: {
          tab: nextTab,
          budgetMaxIqd: homeConfig.budgetMaxIqd,
          limit: EXPLORE_PAGE_SIZE,
          offset: 0,
        },
      });
      setExploreItems(response.products);
      setExploreNextOffset(response.nextOffset);
      setExploreInitializedTab(`${nextTab}:${homeConfig.budgetMaxIqd}`);
    } catch {
      setExploreInitializedTab("");
    } finally {
      setExploreLoading(false);
    }
  };

  const handleLoadMoreExplore = async () => {
    if (exploreLoading || exploreNextOffset === null) return;
    setExploreLoading(true);
    try {
      const response = await getExploreProducts({
        data: {
          tab: activeExploreTab,
          budgetMaxIqd: homeConfig.budgetMaxIqd,
          limit: EXPLORE_PAGE_SIZE,
          offset: exploreNextOffset,
        },
      });
      setExploreItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const item of response.products) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            merged.push(item);
          }
        }
        return merged;
      });
      setExploreNextOffset(response.nextOffset);
    } finally {
      setExploreLoading(false);
    }
  };

  const displayedExploreItems =
    exploreInitializedTab === tabKey ? exploreItems : seededExploreItems;
  const hasExtraCategories = data.categories.length > DEFAULT_HOME_CATEGORIES_LIMIT;
  const budgetLabel = t("budgetPicksTitle").replace(
    "{amount}",
    formatIqd(homeConfig.budgetMaxIqd, locale),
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
        <HeroCarousel slides={heroSlides} />

        {/* Categories */}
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
                className="category-scroll-shelf scroll-fade-x-mobile -mx-3.5 flex gap-2.5 overflow-x-auto pe-8 ps-3.5 pb-1.5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3 sm:px-0 sm:pb-0 lg:grid-cols-5"
              >
                {data.categories.map((category, index) => {
                  const categoryName = localizeCategoryName(category.id, category.name, locale);
                  const hiddenOnDesktopCollapsed =
                    !showAllCategories && index >= DEFAULT_HOME_CATEGORIES_LIMIT;
                  return (
                    <div
                      key={category.id}
                      className={`category-scroll-item relative w-24 shrink-0 sm:w-auto ${
                        hiddenOnDesktopCollapsed ? "sm:hidden" : ""
                      }`}
                    >
                      <Link
                        to="/shop"
                        search={{ category: category.id, q: undefined }}
                        draggable={false}
                        className={`category-scroll-item group flex h-full w-full flex-col items-center overflow-hidden rounded-xl border bg-surface/65 text-center transition-colors hover:bg-card hover:shadow-sm ${
                          editMode
                            ? "border-primary/45 ring-1 ring-primary/25"
                            : "border-transparent hover:border-border/80"
                        }`}
                      >
                        <div className="pointer-events-none aspect-[5/4] w-full overflow-hidden bg-surface p-2 sm:p-2.5">
                          <ProductImage
                            src={resolveProductImage(category.image)}
                            alt={categoryName}
                            width={200}
                            height={160}
                            loading="lazy"
                            className="h-full w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <span className="pointer-events-none line-clamp-2 px-1.5 py-2 text-[11px] font-semibold leading-tight text-foreground group-hover:text-primary sm:px-2.5 sm:text-xs">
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
                    className="category-scroll-item flex w-24 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary/45 bg-emerald-50/40 p-2 text-center text-primary transition-colors hover:border-primary hover:bg-emerald-50 sm:w-auto"
                  >
                    <FolderPlus className="pointer-events-none h-5 w-5 sm:h-6 sm:w-6" />
                    <span className="pointer-events-none line-clamp-2 text-[11px] font-bold leading-tight sm:text-xs">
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

        {/* Promo Offer Cards */}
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

        {/* Deals / Discounts Shelf */}
        {homeConfig.showDeals && dealsProducts.length > 0 && (
          <HomeProductShelf
            title={t("dealsTitle")}
            icon={<Percent className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            badge={`${dealsProducts.length}`}
            viewAllLabel={t("viewAll")}
            products={dealsProducts}
            onSelect={setSelectedProduct}
            keyPrefix="deals"
          />
        )}

        {/* Budget Picks Shelf (Under X IQD) */}
        {homeConfig.showBudget && budgetProducts.length > 0 && (
          <HomeProductShelf
            title={budgetLabel}
            icon={<Tag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            viewAllLabel={t("viewAll")}
            products={budgetProducts}
            onSelect={setSelectedProduct}
            keyPrefix="budget"
          />
        )}

        {/* Configurable Category Shelves (default 10, up to 16!) */}
        {homeConfig.showCategoryShelves &&
          resolvedCategoryShelves.map(({ category, products }) => (
            <HomeProductShelf
              key={category.id}
              title={localizeCategoryName(category.id, category.name, locale)}
              icon={<ShoppingBasket className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
              badge={
                typeof category.productCount === "number" && category.productCount > 0
                  ? `${category.productCount}`
                  : undefined
              }
              viewAllTo="/shop"
              viewAllCategory={category.id}
              viewAllLabel={t("viewAll")}
              products={products}
              onSelect={setSelectedProduct}
              keyPrefix={`shelf-${category.id}`}
            />
          ))}

        {/* Tabbed Explore / All Products Infinite Stream */}
        {homeConfig.showExplore && (
          <section className="mx-auto max-w-7xl px-3.5 pb-6 sm:px-6 sm:pb-8">
            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-foreground sm:text-xl">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-primary sm:h-7 sm:w-7">
                  <Compass className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                {t("exploreTitle")}
              </h2>

              <div className="scroll-fade-x flex items-center gap-1 overflow-x-auto pb-0.5 pe-6 [-ms-overflow-style:none] [scrollbar-width:none] sm:pe-0 [&::-webkit-scrollbar]:hidden">
                {exploreTabs.map((tab) => {
                  const active = tab.id === activeExploreTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => void handleSelectExploreTab(tab.id)}
                      className={`inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs transition-colors ${
                        active
                          ? "bg-secondary font-bold text-primary"
                          : "font-medium text-muted-foreground hover:bg-surface hover:text-foreground"
                      }`}
                    >
                      {tab.id === "popular" && <Flame className="h-3.5 w-3.5" />}
                      {tab.id === "deals" && <Percent className="h-3.5 w-3.5" />}
                      {tab.id === "new" && <Sparkles className="h-3.5 w-3.5" />}
                      {tab.id === "budget" && <Tag className="h-3.5 w-3.5" />}
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {displayedExploreItems.length > 0 ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {displayedExploreItems.map((product) => (
                  <ProductCard
                    key={`explore-${activeExploreTab}-${product.id}`}
                    product={product}
                    onSelect={setSelectedProduct}
                  />
                ))}
              </div>
            ) : exploreLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : (
              <p className="rounded-xl bg-surface/70 py-8 text-center text-sm text-muted-foreground">
                {t("exploreEmpty")}
              </p>
            )}

            {exploreNextOffset !== null && displayedExploreItems.length > 0 && (
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  disabled={exploreLoading}
                  onClick={() => void handleLoadMoreExplore()}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-primary/25 bg-white px-6 text-sm font-bold text-primary shadow-2xs transition-colors hover:border-primary hover:bg-secondary disabled:opacity-60"
                >
                  {exploreLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("loadingMoreProducts")}
                    </>
                  ) : (
                    t("showMoreProducts")
                  )}
                </button>
              </div>
            )}
          </section>
        )}

        {/* Store Benefits Strip */}
        <section className="mx-auto max-w-7xl px-3.5 pb-8 sm:px-6">
          <div className="grid grid-cols-2 gap-3.5 rounded-xl border border-border/60 bg-surface/70 px-4 py-4 sm:grid-cols-4 sm:px-6">
            {benefits.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2.5 text-foreground">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-2xs">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-semibold leading-snug">{label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ProductDetailDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}
