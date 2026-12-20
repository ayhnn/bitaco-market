import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronDown,
  ChevronUp,
  Flame,
  FolderPlus,
  LayoutGrid,
  Pencil,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDialog } from "@/components/ProductDetailDialog";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import { resolveProductImage, type Product } from "@/data/products";
import { useAdminEdit } from "@/lib/admin-edit";
import { useStorefront } from "@/lib/catalog";
import { getShopProducts } from "@/lib/catalog.functions";
import { localizeCategoryName, useI18n } from "@/lib/i18n";
import { useHorizontalDragScroll } from "@/lib/use-horizontal-drag-scroll";

type SortOption = "featured" | "price-asc" | "price-desc";
const PAGE_SIZE = 36;
const PREFETCH_HOVER_DELAY_MS = 140;

const CATEGORY_BACKDROPS = [
  "from-emerald-50/95 to-lime-50/85 border-emerald-200/70",
  "from-amber-50/95 to-orange-50/80 border-amber-200/70",
  "from-sky-50/95 to-cyan-50/80 border-sky-200/70",
  "from-rose-50/95 to-orange-50/75 border-rose-200/70",
  "from-lime-50/95 to-emerald-50/85 border-lime-200/70",
  "from-teal-50/95 to-emerald-50/80 border-teal-200/70",
] as const;

interface CatalogBrowserProps {
  activeCategoryId?: string;
  searchQuery?: string;
  onSelectCategory: (categoryId: string | undefined) => void;
  onClearSearch?: () => void;
  onResetFilters: () => void;
}

export function CatalogBrowser({
  activeCategoryId,
  searchQuery = "",
  onSelectCategory,
  onClearSearch,
  onResetFilters,
}: CatalogBrowserProps) {
  const { data } = useStorefront();
  const { locale, t } = useI18n();
  const { editMode, ta, openCategoryEditor, openNewCategoryEditor, openNewProductEditor } =
    useAdminEdit();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [expanded, setExpanded] = useState(false);
  const { containerRef: categoryScrollRef, scrollProps: categoryScrollProps } =
    useHorizontalDragScroll(!expanded);

  const queryClient = useQueryClient();
  const activeCategoryObj = data.categories.find((item) => item.id === activeCategoryId);
  const activeCategory = activeCategoryObj?.id;

  const productsQuery = useInfiniteQuery({
    queryKey: ["catalog-browser-products", activeCategory ?? "", searchQuery, sortBy],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      getShopProducts({
        data: {
          categoryId: activeCategory,
          query: searchQuery,
          sortBy,
          limit: PAGE_SIZE,
          offset: pageParam,
        },
      }),
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
  });

  const hoverPrefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hoverPrefetchTimerRef.current) {
        clearTimeout(hoverPrefetchTimerRef.current);
      }
    };
  }, []);

  const scrollStorageKey = `bitaco-shop-scroll:${activeCategory ?? "all"}:${searchQuery}:${sortBy}`;
  const restoredForKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saveScroll = () => {
      try {
        window.sessionStorage.setItem(scrollStorageKey, String(Math.round(window.scrollY)));
      } catch {
        // Ignore storage quota errors.
      }
    };
    window.addEventListener("scroll", saveScroll, { passive: true });
    window.addEventListener("pagehide", saveScroll);
    return () => {
      saveScroll();
      window.removeEventListener("scroll", saveScroll);
      window.removeEventListener("pagehide", saveScroll);
    };
  }, [scrollStorageKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (productsQuery.isPending) return;
    if (restoredForKeyRef.current === scrollStorageKey) return;
    restoredForKeyRef.current = scrollStorageKey;

    try {
      const saved = window.sessionStorage.getItem(scrollStorageKey);
      const targetY = saved ? Number(saved) : 0;
      if (Number.isFinite(targetY) && targetY > 0) {
        requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: "auto" });
        });
      }
    } catch {
      // Ignore storage read errors.
    }
  }, [productsQuery.isPending, scrollStorageKey]);

  const prefetchCategoryTab = (categoryId: string | undefined) => {
    void queryClient.prefetchInfiniteQuery({
      queryKey: ["catalog-browser-products", categoryId ?? "", searchQuery, sortBy],
      initialPageParam: 0,
      queryFn: ({ pageParam }) =>
        getShopProducts({
          data: {
            categoryId,
            query: searchQuery,
            sortBy,
            limit: PAGE_SIZE,
            offset: pageParam,
          },
        }),
      staleTime: 10 * 60_000,
      gcTime: 30 * 60_000,
    });
  };

  const scheduleCategoryPrefetch = (categoryId: string | undefined) => {
    if (hoverPrefetchTimerRef.current) {
      clearTimeout(hoverPrefetchTimerRef.current);
    }
    hoverPrefetchTimerRef.current = setTimeout(() => {
      prefetchCategoryTab(categoryId);
    }, PREFETCH_HOVER_DELAY_MS);
  };

  const cancelCategoryPrefetch = () => {
    if (hoverPrefetchTimerRef.current) {
      clearTimeout(hoverPrefetchTimerRef.current);
      hoverPrefetchTimerRef.current = null;
    }
  };

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = productsQuery;

  useEffect(() => {
    if (!hasNextPage) return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "420px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const queryProducts = productsQuery.data?.pages.flatMap((page) => page.products);
  const fallbackProducts =
    !activeCategory && !searchQuery && sortBy === "featured"
      ? data.products
      : activeCategory && !searchQuery
        ? data.products.filter((product) => product.categoryId === activeCategory)
        : [];
  const filteredProducts = queryProducts ?? fallbackProducts;
  const totalProducts =
    productsQuery.data?.pages[0]?.total ??
    (activeCategory && activeCategoryObj?.productCount != null
      ? activeCategoryObj.productCount
      : data.products.length);

  const activeHeading = activeCategoryObj
    ? localizeCategoryName(activeCategoryObj.id, activeCategoryObj.name, locale)
    : t("freshPicks");

  const handleSelect = (nextId: string | undefined) => {
    onSelectCategory(nextId);
    if (expanded) {
      setExpanded(false);
    }
  };

  return (
    <div className="min-h-[65vh] bg-background py-3 sm:py-5">
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6">
        <section aria-label={t("productCategories")}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h1 className="flex items-center gap-1.5 text-sm font-extrabold text-foreground sm:text-lg">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-secondary text-primary sm:h-7 sm:w-7">
                <LayoutGrid className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
              {t("categories")}
            </h1>

            {data.categories.length > 0 && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-white px-2.5 text-[11px] font-bold text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:text-primary sm:h-8 sm:px-3 sm:text-xs"
              >
                {expanded ? (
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
            )}
          </div>

          <div
            ref={categoryScrollRef}
            {...categoryScrollProps}
            role="tablist"
            aria-label={t("productCategories")}
            className={
              expanded
                ? "grid grid-cols-3 gap-2 min-[420px]:grid-cols-4 sm:grid-cols-6 sm:gap-2.5 lg:grid-cols-8"
                : "category-scroll-shelf -mx-3.5 grid grid-flow-col grid-rows-2 auto-cols-[84px] gap-1.5 overflow-x-auto px-3.5 pb-1.5 sm:mx-0 sm:auto-cols-[106px] sm:gap-2.5 sm:px-0 sm:pb-2"
            }
          >
            <button
              type="button"
              role="tab"
              draggable={false}
              aria-selected={!activeCategory}
              onMouseEnter={() => scheduleCategoryPrefetch(undefined)}
              onMouseLeave={cancelCategoryPrefetch}
              onFocus={() => prefetchCategoryTab(undefined)}
              onClick={() => handleSelect(undefined)}
              className={`category-scroll-item group flex flex-col items-center rounded-xl border p-1 text-center transition-colors sm:rounded-2xl sm:p-1.5 ${
                !activeCategory
                  ? "border-primary bg-emerald-50/80 ring-2 ring-primary/30 shadow-xs"
                  : "border-border/70 bg-card hover:border-primary/40 hover:shadow-xs"
              }`}
            >
              <div
                className={`pointer-events-none flex h-13 w-full items-center justify-center rounded-lg border transition-colors sm:h-16 sm:rounded-xl ${
                  !activeCategory
                    ? "border-primary/20 bg-gradient-to-br from-emerald-600 to-green-700 text-white"
                    : "border-emerald-200/70 bg-gradient-to-br from-emerald-50 to-lime-50 text-primary"
                }`}
              >
                <LayoutGrid className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <span
                className={`pointer-events-none mt-1 line-clamp-2 flex min-h-6 items-center justify-center px-0.5 text-[10px] font-bold leading-tight sm:min-h-7 sm:text-[11px] ${
                  !activeCategory ? "text-primary" : "text-foreground group-hover:text-primary"
                }`}
              >
                {t("all")}
              </span>
            </button>

            {data.categories.map((category, index) => {
              const name = localizeCategoryName(category.id, category.name, locale);
              const isSelected = activeCategory === category.id;
              const backdrop = CATEGORY_BACKDROPS[index % CATEGORY_BACKDROPS.length];

              return (
                <div key={category.id} className="category-scroll-item relative flex flex-col">
                  <button
                    type="button"
                    role="tab"
                    draggable={false}
                    aria-selected={isSelected}
                    onMouseEnter={() =>
                      scheduleCategoryPrefetch(isSelected ? undefined : category.id)
                    }
                    onMouseLeave={cancelCategoryPrefetch}
                    onFocus={() => prefetchCategoryTab(isSelected ? undefined : category.id)}
                    onClick={() => handleSelect(isSelected ? undefined : category.id)}
                    className={`category-scroll-item group flex h-full w-full flex-col items-center rounded-xl border p-1 text-center transition-colors sm:rounded-2xl sm:p-1.5 ${
                      isSelected
                        ? "border-primary bg-emerald-50/80 ring-2 ring-primary/30 shadow-xs"
                        : editMode
                          ? "border-primary/40 bg-card hover:border-primary hover:shadow-xs"
                          : "border-border/70 bg-card hover:border-primary/40 hover:shadow-xs"
                    }`}
                  >
                    <div
                      className={`pointer-events-none flex h-13 w-full items-center justify-center overflow-hidden rounded-lg border bg-gradient-to-br p-1 sm:h-16 sm:rounded-xl sm:p-1.5 ${backdrop}`}
                    >
                      <ProductImage
                        src={resolveProductImage(category.image)}
                        alt={name}
                        width={160}
                        height={160}
                        loading="lazy"
                        className="h-full w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <span
                      className={`pointer-events-none mt-1 line-clamp-2 flex min-h-6 items-center justify-center px-0.5 text-[10px] font-bold leading-tight sm:min-h-7 sm:text-[11px] ${
                        isSelected ? "text-primary" : "text-foreground group-hover:text-primary"
                      }`}
                    >
                      {name}
                    </span>
                  </button>

                  {editMode && (
                    <button
                      type="button"
                      data-no-drag="true"
                      onClick={() => openCategoryEditor(category)}
                      aria-label={`${ta("editCategory")}: ${name}`}
                      title={ta("editCategory")}
                      className="absolute end-0.5 top-0.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow-sm ring-2 ring-white transition-transform hover:scale-105 sm:end-1 sm:top-1 sm:h-6.5 sm:w-6.5"
                    >
                      <Pencil className="h-3 w-3" />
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
                className="category-scroll-item group flex flex-col items-center rounded-xl border-2 border-dashed border-primary/40 bg-emerald-50/40 p-1 text-center transition-colors hover:border-primary hover:bg-emerald-50 sm:rounded-2xl sm:p-1.5"
              >
                <div className="pointer-events-none flex h-13 w-full items-center justify-center rounded-lg bg-white/80 text-primary sm:h-16 sm:rounded-xl">
                  <FolderPlus className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <span className="pointer-events-none mt-1 line-clamp-2 flex min-h-6 items-center justify-center px-0.5 text-[10px] font-bold leading-tight text-primary sm:min-h-7 sm:text-[11px]">
                  {ta("addCategory")}
                </span>
              </button>
            )}
          </div>
        </section>

        <section className="mt-3 border-t border-border/70 pt-3 sm:mt-4 sm:pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {activeCategoryObj ? (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-emerald-50/70 p-0.5">
                  <ProductImage
                    src={resolveProductImage(activeCategoryObj.image)}
                    alt=""
                    width={48}
                    height={48}
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                </span>
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
              )}
              <h2 className="truncate text-sm font-extrabold text-foreground sm:text-base">
                {activeHeading}
              </h2>
              {searchQuery && onClearSearch && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  aria-label={t("clearSearch")}
                  className="inline-flex h-6 items-center gap-1 rounded-full bg-secondary px-2 text-[11px] font-semibold text-primary hover:bg-secondary/80"
                >
                  &ldquo;{searchQuery}&rdquo;
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label={t("sortLabel")}
              className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-border/80 bg-surface p-0.5 shadow-2xs"
            >
              <button
                type="button"
                onClick={() => setSortBy("featured")}
                aria-pressed={sortBy === "featured"}
                aria-label={t("sortFeatured")}
                title={t("sortFeatured")}
                className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors sm:h-8 sm:px-2.5 ${
                  sortBy === "featured"
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-white hover:text-foreground"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSortBy("price-asc")}
                aria-pressed={sortBy === "price-asc"}
                aria-label={t("sortPriceLow")}
                title={t("sortPriceLow")}
                className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors sm:h-8 sm:px-2.5 ${
                  sortBy === "price-asc"
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-white hover:text-foreground"
                }`}
              >
                <ArrowUpNarrowWide className="h-3.5 w-3.5" />
                <span>{t("currencyIqd")}</span>
              </button>
              <button
                type="button"
                onClick={() => setSortBy("price-desc")}
                aria-pressed={sortBy === "price-desc"}
                aria-label={t("sortPriceHigh")}
                title={t("sortPriceHigh")}
                className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors sm:h-8 sm:px-2.5 ${
                  sortBy === "price-desc"
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-white hover:text-foreground"
                }`}
              >
                <ArrowDownWideNarrow className="h-3.5 w-3.5" />
                <span>{t("currencyIqd")}</span>
              </button>
            </div>
          </div>

          {productsQuery.isPending && filteredProducts.length === 0 ? (
            <div
              aria-hidden="true"
              className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6"
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[3/4] animate-pulse rounded-2xl border border-border/50 bg-muted/40"
                />
              ))}
            </div>
          ) : !productsQuery.isPending && filteredProducts.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border bg-card px-5 py-10 text-center">
              <h3 className="text-base font-semibold text-foreground">{t("noProducts")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t("trySearch")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4 rounded-full"
                onClick={onResetFilters}
              >
                {t("clearFilters")}
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
                {editMode && (
                  <button
                    type="button"
                    onClick={() => openNewProductEditor(activeCategory)}
                    className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/45 bg-emerald-50/40 p-3 text-center text-primary transition-colors hover:border-primary hover:bg-emerald-50"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white shadow-xs">
                      <Plus className="h-5 w-5" />
                    </span>
                    <span className="text-xs font-extrabold">{ta("addProductHere")}</span>
                  </button>
                )}
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
                ))}
              </div>
              {hasNextPage ? (
                <div ref={loadMoreRef} className="mt-5 space-y-3">
                  {isFetchingNextPage ? (
                    <div
                      aria-live="polite"
                      aria-label={t("loadingMoreProducts")}
                      className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6"
                    >
                      {Array.from({ length: 6 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="aspect-[3/4] animate-pulse rounded-2xl border border-border/50 bg-muted/40"
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="py-2 text-center text-xs font-medium text-muted-foreground">
                      {t("loadingMoreProducts")}
                    </p>
                  )}
                </div>
              ) : (
                filteredProducts.length > PAGE_SIZE && (
                  <p className="mt-6 text-center text-xs font-medium text-muted-foreground tabular-nums">
                    {t("allProductsLoaded").replace("{count}", String(totalProducts))}
                  </p>
                )
              )}
            </>
          )}
        </section>
      </div>

      <ProductDetailDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
}
