import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  List,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Star,
  Table2,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatIqd,
  getDiscountPercentage,
  resolveProductImage,
  type Category,
  type Product,
} from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import { localizeCategoryName, localizeProductName, useI18n, type Locale } from "@/lib/i18n";
import {
  slugify,
  type ProductDraft,
  type ProductStatusFilter,
} from "@/components/admin/admin-types";

const BulkSpreadsheetEditor = lazy(() =>
  import("@/components/admin/BulkSpreadsheetEditor").then((m) => ({
    default: m.BulkSpreadsheetEditor,
  })),
);
const AdminPhotoStudioCard = lazy(() =>
  import("@/components/admin/AdminPhotoStudioCard").then((m) => ({
    default: m.AdminPhotoStudioCard,
  })),
);
const BulkProductImport = lazy(() =>
  import("@/components/admin/BulkProductImport").then((m) => ({ default: m.BulkProductImport })),
);
const PromoPosterGenerator = lazy(() =>
  import("@/components/admin/PromoPosterGenerator").then((m) => ({
    default: m.PromoPosterGenerator,
  })),
);

interface AdminProductRowProps {
  product: Product;
  isSelected: boolean;
  isMenuOpen: boolean;
  locale: Locale;
  currencyLabel: string;
  busy: boolean;
  previewReadOnly: boolean;
  lowStockThreshold: number;
  onToggleSelect: (id: string, checked: boolean) => void;
  onToggleMenu: (id: string) => void;
  onCloseMenu: () => void;
  onQuickToggleProductFlag: (product: Product, field: "available" | "featured") => Promise<void>;
  onDuplicateProduct: (draft: ProductDraft) => void;
  onOpenEditProduct: (product: Product) => void;
  onRequestDeleteProduct: (product: Product) => void;
}

const AdminProductRow = memo(function AdminProductRow({
  product,
  isSelected,
  isMenuOpen,
  locale,
  currencyLabel,
  busy,
  previewReadOnly,
  lowStockThreshold,
  onToggleSelect,
  onToggleMenu,
  onCloseMenu,
  onQuickToggleProductFlag,
  onDuplicateProduct,
  onOpenEditProduct,
  onRequestDeleteProduct,
}: AdminProductRowProps) {
  const { ta } = useAdminI18n();
  const discountPct = getDiscountPercentage(product);
  const isLowStock =
    product.stockQuantity !== null &&
    product.stockQuantity > 0 &&
    product.stockQuantity <= lowStockThreshold;
  const isOutOfStock = !product.available || product.stockQuantity === 0;
  const displayName = localizeProductName(product.id, product.name, locale);

  const handleDuplicate = () => {
    onCloseMenu();
    onDuplicateProduct({
      id: slugify(`${product.id}-copy`),
      categoryId: product.categoryId,
      name: `${product.name} (Copy)`,
      unit: product.unit,
      priceIqd: product.priceIqd,
      originalPriceIqd: product.originalPriceIqd ?? null,
      description: product.description,
      image: product.image,
      available: product.available,
      stockQuantity: product.stockQuantity,
      featured: false,
      sortOrder: product.sortOrder + 1,
      variants: [],
    });
  };

  return (
    <div
      className={`relative -mx-3 flex items-center gap-2 px-3 py-2 transition-colors sm:-mx-5 sm:gap-3 sm:px-5 sm:py-2.5 ${
        isSelected ? "bg-secondary/45" : "hover:bg-surface/40"
      }`}
    >
      <input
        type="checkbox"
        checked={isSelected}
        aria-label={ta("selectProductLabel", { name: product.name })}
        onChange={(event) => onToggleSelect(product.id, event.target.checked)}
        className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary"
      />

      <button
        type="button"
        onClick={() => onOpenEditProduct(product)}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3"
      >
        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-white p-0.5 sm:h-12 sm:w-12">
          <ProductImage
            src={product.image ? resolveProductImage(product.image) : ""}
            alt={product.name}
            width={48}
            height={48}
            className="h-full w-full object-contain mix-blend-multiply"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`truncate text-[13px] font-semibold leading-snug sm:text-sm ${
              product.available ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            {displayName}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 overflow-hidden text-[11px] leading-tight text-muted-foreground tabular-nums sm:text-xs">
            <span className="min-w-0 truncate">
              <span className="font-semibold text-foreground">
                {formatIqd(product.priceIqd, locale)} {currencyLabel}
              </span>
              {product.originalPriceIqd && product.originalPriceIqd > product.priceIqd && (
                <del className="ms-1 hidden sm:inline">
                  {formatIqd(product.originalPriceIqd, locale)}
                </del>
              )}{" "}
              · {product.unit} ·{" "}
              {product.stockQuantity === null
                ? ta("stockUnlimited")
                : ta("stockCount", { count: product.stockQuantity })}
            </span>
            {discountPct !== null && (
              <span className="shrink-0 rounded bg-secondary px-1 py-px text-[11px] font-bold text-primary">
                -{discountPct}%
              </span>
            )}
            {isOutOfStock ? (
              <span className="shrink-0 rounded bg-rose-100 px-1 py-px text-[11px] font-semibold text-rose-800">
                {ta("outOfStockBadge")}
              </span>
            ) : isLowStock ? (
              <span className="shrink-0 rounded bg-amber-100 px-1 py-px text-[11px] font-semibold text-amber-900">
                {ta("lowStockBadge", { count: product.stockQuantity ?? 0 })}
              </span>
            ) : null}
          </div>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={ta("toggleFeaturedLabel", { name: product.name })}
          aria-pressed={product.featured}
          disabled={busy || previewReadOnly}
          onClick={() => void onQuickToggleProductFlag(product, "featured")}
          className="h-9 w-9 rounded-lg hover:bg-surface"
        >
          <Star
            className={`h-4 w-4 ${
              product.featured ? "fill-amber-400 text-amber-500" : "text-muted-foreground/70"
            }`}
          />
        </Button>

        {/* Desktop inline ghost actions */}
        <div className="hidden items-center gap-0.5 sm:flex">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={ta("toggleAvailableLabel", { name: product.name })}
            aria-pressed={product.available}
            disabled={busy || previewReadOnly}
            onClick={() => void onQuickToggleProductFlag(product, "available")}
            className="h-9 w-9 rounded-lg hover:bg-surface"
          >
            {product.available ? (
              <Eye className="h-4 w-4 text-primary" />
            ) : (
              <EyeOff className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            title={ta("duplicateProduct")}
            aria-label={`${ta("duplicateProduct")}: ${product.name}`}
            onClick={handleDuplicate}
            disabled={busy}
            className="h-9 w-9 rounded-lg hover:bg-surface"
          >
            <Copy className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={ta("deleteTargetLabel", { name: product.name })}
            onClick={() => onRequestDeleteProduct(product)}
            disabled={busy || previewReadOnly}
            className="h-9 w-9 rounded-lg hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>

        {/* Mobile overflow menu */}
        <div className="relative sm:hidden" data-row-menu>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={ta("moreActions")}
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
            onClick={() => onToggleMenu(product.id)}
            className="h-9 w-9 rounded-lg hover:bg-surface"
          >
            <MoreVertical className="h-4 w-4 text-muted-foreground" />
          </Button>

          {isMenuOpen && (
            <div
              role="menu"
              className="absolute end-0 top-full z-30 mt-1 min-w-[172px] rounded-xl border border-border/80 bg-card p-1 shadow-[0_12px_32px_rgba(12,45,19,0.16)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onCloseMenu();
                  onOpenEditProduct(product);
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-start text-xs font-semibold text-foreground hover:bg-surface"
              >
                <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                {ta("edit")}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={busy || previewReadOnly}
                onClick={() => {
                  onCloseMenu();
                  void onQuickToggleProductFlag(product, "available");
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-start text-xs font-semibold text-foreground hover:bg-surface disabled:opacity-50"
              >
                {product.available ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                    {ta("bulkSetHidden")}
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 text-primary" />
                    {ta("bulkSetAvailable")}
                  </>
                )}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={busy}
                onClick={handleDuplicate}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-start text-xs font-semibold text-foreground hover:bg-surface disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                {ta("duplicateProduct")}
              </button>
              <div className="my-1 border-t border-border/70" />
              <button
                type="button"
                role="menuitem"
                disabled={busy || previewReadOnly}
                onClick={() => {
                  onCloseMenu();
                  onRequestDeleteProduct(product);
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-start text-xs font-semibold text-destructive hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {ta("confirmDelete")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

interface AdminProductsPanelProps {
  products: Product[];
  filteredProducts: Product[];
  categories: Category[];
  categoryProductCounts: Map<string, number>;
  productViewMode: "list" | "spreadsheet";
  setProductViewMode: (mode: "list" | "spreadsheet") => void;
  productQuery: string;
  setProductQuery: (q: string) => void;
  productCategoryFilter: string;
  setProductCategoryFilter: (catId: string) => void;
  productStatusFilter: ProductStatusFilter;
  setProductStatusFilter: (status: ProductStatusFilter) => void;
  lowStockThreshold: number;
  adminVisibleCount: number;
  setAdminVisibleCount: Dispatch<SetStateAction<number>>;
  selectedProductIds: string[];
  setSelectedProductIds: Dispatch<SetStateAction<string[]>>;
  bulkTargetCategoryId: string;
  setBulkTargetCategoryId: (catId: string) => void;
  toolsExpanded: boolean;
  setToolsExpanded: Dispatch<SetStateAction<boolean>>;
  busy: boolean;
  imageUploading: boolean;
  previewReadOnly: boolean;
  onStudioBusyChange: (busy: boolean) => void;
  onOpenNewProduct: () => void;
  onOpenEditProduct: (product: Product) => void;
  onDuplicateProduct: (draft: ProductDraft) => void;
  onRequestDeleteProduct: (product: Product) => void;
  onBulkDeleteSelected: () => void;
  onQuickToggleProductFlag: (product: Product, field: "available" | "featured") => Promise<void>;
  onBulkAction: (
    action: "set-category" | "set-available" | "set-hidden" | "set-featured" | "clear-featured",
  ) => Promise<void>;
  onRefreshAdminData: () => Promise<void>;
}

export function AdminProductsPanel({
  products,
  filteredProducts,
  categories,
  categoryProductCounts,
  productViewMode,
  setProductViewMode,
  productQuery,
  setProductQuery,
  productCategoryFilter,
  setProductCategoryFilter,
  productStatusFilter,
  setProductStatusFilter,
  lowStockThreshold,
  adminVisibleCount,
  setAdminVisibleCount,
  selectedProductIds,
  setSelectedProductIds,
  bulkTargetCategoryId,
  setBulkTargetCategoryId,
  toolsExpanded,
  setToolsExpanded,
  busy,
  imageUploading,
  previewReadOnly,
  onStudioBusyChange,
  onOpenNewProduct,
  onOpenEditProduct,
  onDuplicateProduct,
  onRequestDeleteProduct,
  onBulkDeleteSelected,
  onQuickToggleProductFlag,
  onBulkAction,
  onRefreshAdminData,
}: AdminProductsPanelProps) {
  const { ta } = useAdminI18n();
  const { locale, t } = useI18n();
  const [openMenuProductId, setOpenMenuProductId] = useState<string | null>(null);

  const selectedIdSet = useMemo(() => new Set(selectedProductIds), [selectedProductIds]);
  const currencyLabel = t("currencyIqd");
  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, adminVisibleCount),
    [filteredProducts, adminVisibleCount],
  );
  const selectableVisibleIds = useMemo(
    () => filteredProducts.slice(0, Math.min(200, adminVisibleCount)).map((item) => item.id),
    [filteredProducts, adminVisibleCount],
  );
  const selectedVisibleCount = useMemo(
    () => selectableVisibleIds.filter((id) => selectedIdSet.has(id)).length,
    [selectableVisibleIds, selectedIdSet],
  );
  const allVisibleSelected =
    selectableVisibleIds.length > 0 && selectedVisibleCount === selectableVisibleIds.length;
  const someVisibleSelected = selectedVisibleCount > 0 && !allVisibleSelected;

  const hasMoreAdminItems = adminVisibleCount < filteredProducts.length;
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const showBulkBar = productViewMode === "list" && selectedProductIds.length > 0;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  useEffect(() => {
    if (!openMenuProductId) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest("[data-row-menu]")) {
        setOpenMenuProductId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenuProductId(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuProductId]);

  useEffect(() => {
    if (!hasMoreAdminItems || productViewMode !== "list") return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setAdminVisibleCount((count) => Math.min(filteredProducts.length, count + 60));
        }
      },
      { rootMargin: "420px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMoreAdminItems, productViewMode, filteredProducts.length, setAdminVisibleCount]);

  const handleToggleSelect = useCallback(
    (id: string, checked: boolean) => {
      setSelectedProductIds((prev) => {
        if (checked) {
          if (prev.includes(id) || prev.length >= 200) return prev;
          return [...prev, id];
        }
        return prev.filter((itemId) => itemId !== id);
      });
    },
    [setSelectedProductIds],
  );

  const handleToggleMenu = useCallback((id: string) => {
    setOpenMenuProductId((current) => (current === id ? null : id));
  }, []);

  const handleCloseMenu = useCallback(() => {
    setOpenMenuProductId(null);
  }, []);

  const handleToggleSelectVisible = () => {
    if (allVisibleSelected || someVisibleSelected) {
      setSelectedProductIds([]);
    } else {
      setSelectedProductIds(selectableVisibleIds);
    }
  };

  const formattedTotal = products.length.toLocaleString(locale);
  const formattedFiltered = filteredProducts.length.toLocaleString(locale);

  return (
    <div className={`mt-2.5 space-y-3 sm:mt-4 sm:space-y-4 ${showBulkBar ? "pb-28 sm:pb-24" : ""}`}>
      <section className="rounded-xl border border-border/80 bg-card px-3 py-3 shadow-2xs sm:p-5">
        {/* Compact single-line top bar: select-all + count on start, view switch + Add on end */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {productViewMode === "list" && filteredProducts.length > 0 && (
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allVisibleSelected}
                onChange={handleToggleSelectVisible}
                aria-label={ta("bulkSelectVisible", { count: selectableVisibleIds.length })}
                className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary"
              />
            )}
            <span className="truncate text-xs font-semibold tabular-nums text-muted-foreground sm:text-sm">
              {selectedProductIds.length > 0 ? (
                <span className="font-bold text-primary">
                  {ta("bulkSelectedCount", {
                    count: selectedProductIds.length.toLocaleString(locale),
                  })}
                </span>
              ) : filteredProducts.length !== products.length ? (
                `${formattedFiltered} / ${formattedTotal}`
              ) : (
                formattedTotal
              )}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div
              role="group"
              aria-label={ta("tabProducts")}
              className="inline-flex rounded-lg bg-surface p-0.5"
            >
              <button
                type="button"
                onClick={() => setProductViewMode("list")}
                aria-label={ta("viewModeList")}
                title={ta("viewModeList")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                  productViewMode === "list"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{ta("viewModeList")}</span>
              </button>
              <button
                type="button"
                onClick={() => setProductViewMode("spreadsheet")}
                aria-label={ta("viewModeSpreadsheet")}
                title={ta("viewModeSpreadsheet")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                  productViewMode === "spreadsheet"
                    ? "bg-card text-primary shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{ta("viewModeSpreadsheet")}</span>
              </button>
            </div>

            <Button
              type="button"
              size="sm"
              className="h-9 whitespace-nowrap rounded-lg px-3 text-xs font-semibold"
              onClick={onOpenNewProduct}
              disabled={busy || imageUploading || categories.length === 0}
            >
              <Plus className="h-4 w-4" />
              {ta("addProduct")}
            </Button>
          </div>
        </div>

        {/* Single-row Search + Category */}
        <div className="mt-2.5 flex gap-1.5 sm:mt-3 sm:gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={productQuery}
              onChange={(event) => setProductQuery(event.target.value)}
              placeholder={ta("searchPlaceholder")}
              aria-label={ta("searchLabel")}
              className="h-9.5 rounded-lg border-border/80 bg-surface/40 ps-8.5 text-xs focus-visible:bg-card sm:h-10 sm:ps-9 sm:text-sm"
            />
          </div>
          <select
            value={productCategoryFilter}
            onChange={(event) => setProductCategoryFilter(event.target.value)}
            aria-label={ta("filterByCategory")}
            className="h-9.5 w-[42%] max-w-[13.5rem] shrink-0 truncate rounded-lg border border-border/80 bg-surface/40 px-2.5 text-xs font-medium text-foreground focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:w-56 sm:px-3 sm:text-sm"
          >
            <option value="">
              {ta("allCategoriesFilter")} ({formattedTotal})
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {localizeCategoryName(category.id, category.name, locale)} (
                {(categoryProductCounts.get(category.id) ?? 0).toLocaleString(locale)})
              </option>
            ))}
          </select>
        </div>

        {/* Harmonized soft-tint filter chips */}
        <div className="scroll-fade-x mt-2 flex gap-1 overflow-x-auto pb-0.5 pe-8 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              { id: "all", label: ta("filterAll") },
              { id: "discounted", label: ta("filterDiscounted") },
              { id: "featured", label: ta("filterFeatured") },
              { id: "low-stock", label: ta("filterLowStock") },
              { id: "unavailable", label: ta("filterUnavailable") },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setProductStatusFilter(chip.id)}
              className={`h-8 shrink-0 rounded-lg px-3 text-xs transition-colors sm:h-8.5 ${
                productStatusFilter === chip.id
                  ? "bg-secondary font-bold text-primary"
                  : "font-medium text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {productViewMode === "spreadsheet" ? (
          <div className="mt-2.5 border-t border-border/70 pt-2.5">
            <Suspense
              fallback={<div className="py-10 text-center text-sm text-muted-foreground">…</div>}
            >
              <BulkSpreadsheetEditor
                products={filteredProducts}
                categories={categories}
                disabled={busy || imageUploading}
                previewReadOnly={previewReadOnly}
                onRefresh={onRefreshAdminData}
              />
            </Suspense>
          </div>
        ) : (
          <div className="mt-2 divide-y divide-border/70 border-t border-border/70">
            {visibleProducts.map((product) => (
              <AdminProductRow
                key={product.id}
                product={product}
                isSelected={selectedIdSet.has(product.id)}
                isMenuOpen={openMenuProductId === product.id}
                locale={locale}
                currencyLabel={currencyLabel}
                busy={busy}
                previewReadOnly={previewReadOnly}
                lowStockThreshold={lowStockThreshold}
                onToggleSelect={handleToggleSelect}
                onToggleMenu={handleToggleMenu}
                onCloseMenu={handleCloseMenu}
                onQuickToggleProductFlag={onQuickToggleProductFlag}
                onDuplicateProduct={onDuplicateProduct}
                onOpenEditProduct={onOpenEditProduct}
                onRequestDeleteProduct={onRequestDeleteProduct}
              />
            ))}
            {filteredProducts.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {products.length === 0 ? ta("noProductsYet") : ta("noMatchingProducts")}
              </p>
            )}
            {hasMoreAdminItems ? (
              <div
                ref={loadMoreRef}
                className="py-4 text-center text-xs font-medium text-muted-foreground"
              >
                {ta("loadingMore")}
              </div>
            ) : (
              filteredProducts.length > 60 && (
                <p className="py-4 text-center text-xs font-medium tabular-nums text-muted-foreground">
                  {ta("allItemsShown", { count: formattedFiltered })}
                </p>
              )
            )}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border/80 bg-card shadow-2xs">
        <button
          type="button"
          onClick={() => setToolsExpanded((open) => !open)}
          aria-expanded={toolsExpanded}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-start sm:px-5"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Wrench className="h-4 w-4 text-primary" />
            {ta("toolsDrawerLabel")}
          </span>
          {toolsExpanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </button>

        {toolsExpanded && (
          <div className="space-y-4 border-t border-border p-3.5 sm:p-5">
            <Suspense
              fallback={<div className="py-6 text-center text-sm text-muted-foreground">…</div>}
            >
              <AdminPhotoStudioCard
                products={products}
                disabled={busy || imageUploading}
                previewReadOnly={previewReadOnly}
                onRefresh={onRefreshAdminData}
                onBusyChange={onStudioBusyChange}
              />
              <BulkProductImport onImported={onRefreshAdminData} disabled={busy} />
              <PromoPosterGenerator products={products} />
            </Suspense>
          </div>
        )}
      </section>

      {/* Floating bottom bulk action bar in thumb zone */}
      {showBulkBar && (
        <div
          role="region"
          aria-label={ta("bulkSelectedCount", {
            count: selectedProductIds.length.toLocaleString(locale),
          })}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-8px_28px_rgba(12,45,19,0.14)] backdrop-blur-xl"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-3 pt-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center justify-between gap-2 sm:justify-start">
              <span className="rounded-md bg-secondary px-2 py-1 text-xs font-bold tabular-nums text-primary">
                {ta("bulkSelectedCount", {
                  count: selectedProductIds.length.toLocaleString(locale),
                })}
              </span>
              <button
                type="button"
                onClick={() => setSelectedProductIds([])}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                {ta("bulkClearSelection")}
              </button>
            </div>

            <div className="scroll-fade-x flex items-center gap-1.5 overflow-x-auto pb-0.5 pe-6 [-ms-overflow-style:none] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 sm:pe-0 [&::-webkit-scrollbar]:hidden">
              <select
                aria-label={ta("bulkMoveCategory")}
                value={bulkTargetCategoryId}
                onChange={(event) => setBulkTargetCategoryId(event.target.value)}
                className="h-9 max-w-[10.5rem] shrink-0 rounded-lg border border-input bg-white px-2 text-xs font-medium text-foreground"
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {localizeCategoryName(category.id, category.name, locale)}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || previewReadOnly || !bulkTargetCategoryId}
                onClick={() => void onBulkAction("set-category")}
                className="h-9 shrink-0 rounded-lg text-xs"
              >
                {ta("bulkMoveApply")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || previewReadOnly}
                onClick={() => void onBulkAction("set-available")}
                className="h-9 shrink-0 rounded-lg text-xs"
              >
                {ta("bulkSetAvailable")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || previewReadOnly}
                onClick={() => void onBulkAction("set-hidden")}
                className="h-9 shrink-0 rounded-lg text-xs"
              >
                {ta("bulkSetHidden")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || previewReadOnly}
                onClick={() => void onBulkAction("set-featured")}
                className="h-9 shrink-0 rounded-lg text-xs"
              >
                {ta("bulkSetFeatured")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || previewReadOnly}
                onClick={() => void onBulkAction("clear-featured")}
                className="h-9 shrink-0 rounded-lg text-xs"
              >
                {ta("bulkClearFeatured")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || previewReadOnly}
                onClick={onBulkDeleteSelected}
                className="h-9 shrink-0 gap-1 rounded-lg border-rose-300 bg-rose-50 text-xs font-semibold text-destructive hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {ta("bulkDeleteSelected", {
                  count: selectedProductIds.length.toLocaleString(locale),
                })}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
