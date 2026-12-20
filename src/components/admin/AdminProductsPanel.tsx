import {
  lazy,
  memo,
  Suspense,
  useEffect,
  useMemo,
  useRef,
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
  Plus,
  Search,
  Star,
  Table2,
  Trash2,
  Wrench,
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
  locale: Locale;
  currencyLabel: string;
  busy: boolean;
  previewReadOnly: boolean;
  lowStockThreshold: number;
  onToggleSelect: (id: string, checked: boolean) => void;
  onQuickToggleProductFlag: (product: Product, field: "available" | "featured") => Promise<void>;
  onDuplicateProduct: (draft: ProductDraft) => void;
  onOpenEditProduct: (product: Product) => void;
  onRequestDeleteProduct: (product: Product) => void;
}

const AdminProductRow = memo(function AdminProductRow({
  product,
  isSelected,
  locale,
  currencyLabel,
  busy,
  previewReadOnly,
  lowStockThreshold,
  onToggleSelect,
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

  return (
    <div className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <input
          type="checkbox"
          checked={isSelected}
          aria-label={ta("selectProductLabel", { name: product.name })}
          onChange={(event) => onToggleSelect(product.id, event.target.checked)}
          className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary"
        />
        <ProductImage
          src={product.image ? resolveProductImage(product.image) : ""}
          alt={product.name}
          width={52}
          height={52}
          className="h-12 w-12 shrink-0 rounded-lg border border-border/60 object-cover sm:h-13 sm:w-13"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-bold text-foreground">
              {localizeProductName(product.id, product.name, locale)}
            </p>
            {discountPct !== null && (
              <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                -{discountPct}%
              </span>
            )}
            {product.featured && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                {ta("featuredBadge")}
              </span>
            )}
            {isOutOfStock ? (
              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-900">
                {ta("outOfStockBadge")}
              </span>
            ) : isLowStock ? (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-900">
                {ta("lowStockBadge", { count: product.stockQuantity ?? 0 })}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">
              {formatIqd(product.priceIqd, locale)} {currencyLabel}
            </span>
            {product.originalPriceIqd && product.originalPriceIqd > product.priceIqd && (
              <del className="ms-1.5">
                {formatIqd(product.originalPriceIqd, locale)} {currencyLabel}
              </del>
            )}{" "}
            · {product.unit} ·{" "}
            {product.stockQuantity === null
              ? ta("stockUnlimited")
              : ta("stockCount", { count: product.stockQuantity })}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1 ps-7 sm:ps-0">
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
              product.featured ? "fill-amber-400 text-amber-500" : "text-muted-foreground"
            }`}
          />
        </Button>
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
          onClick={() =>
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
            })
          }
          disabled={busy}
          className="h-9 w-9 rounded-lg hover:bg-surface"
        >
          <Copy className="h-4 w-4 text-muted-foreground" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onOpenEditProduct(product)}
          className="h-9 rounded-lg border-border/80 px-3"
        >
          {ta("edit")}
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

  const selectedIdSet = useMemo(() => new Set(selectedProductIds), [selectedProductIds]);
  const currencyLabel = t("currencyIqd");
  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, adminVisibleCount),
    [filteredProducts, adminVisibleCount],
  );
  const hasMoreAdminItems = adminVisibleCount < filteredProducts.length;
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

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

  const handleToggleSelect = useMemo(
    () => (id: string, checked: boolean) => {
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

  return (
    <div className="mt-4 space-y-4">
      <section className="overflow-hidden rounded-xl border border-border/80 bg-card p-3.5 shadow-2xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">{ta("tabProducts")}</h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {filteredProducts.length !== products.length
                ? ta("productsFilteredCount", {
                    shown: filteredProducts.length,
                    total: products.length,
                  })
                : ta("productsCount", { count: products.length })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label={ta("tabProducts")}
              className="inline-flex rounded-lg bg-surface p-0.5"
            >
              <button
                type="button"
                onClick={() => setProductViewMode("list")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                  productViewMode === "list"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                {ta("viewModeList")}
              </button>
              <button
                type="button"
                onClick={() => setProductViewMode("spreadsheet")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                  productViewMode === "spreadsheet"
                    ? "bg-card text-primary shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                {ta("viewModeSpreadsheet")}
              </button>
            </div>
            <Button
              type="button"
              size="sm"
              className="h-10 flex-1 rounded-lg px-3.5 sm:flex-initial"
              onClick={onOpenNewProduct}
              disabled={busy || imageUploading || categories.length === 0}
            >
              <Plus className="h-4 w-4" />
              {ta("addProduct")}
            </Button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={productQuery}
              onChange={(event) => setProductQuery(event.target.value)}
              placeholder={ta("searchPlaceholder")}
              aria-label={ta("searchLabel")}
              className="h-10 rounded-lg border-border/80 bg-surface/40 ps-9 focus-visible:bg-card"
            />
          </div>
          <select
            value={productCategoryFilter}
            onChange={(event) => setProductCategoryFilter(event.target.value)}
            aria-label={ta("filterByCategory")}
            className="h-10 rounded-lg border border-border/80 bg-surface/40 px-3 text-sm text-foreground focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">
              {ta("allCategoriesFilter")} ({products.length})
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {localizeCategoryName(category.id, category.name, locale)} (
                {categoryProductCounts.get(category.id) ?? 0})
              </option>
            ))}
          </select>
        </div>

        <div className="scroll-fade-x mt-3 flex gap-1 overflow-x-auto pb-1 pe-8 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
              className={`h-9 shrink-0 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                productStatusFilter === chip.id
                  ? "bg-primary text-white shadow-2xs"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {productViewMode === "list" && filteredProducts.length > 0 && (
          <div className="-mx-3.5 mt-2 flex flex-wrap items-center gap-2 border-y border-border/60 bg-surface/55 px-3.5 py-2.5 sm:-mx-5 sm:px-5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 text-xs"
              onClick={() => {
                const visibleIds = filteredProducts
                  .slice(0, adminVisibleCount)
                  .slice(0, 200)
                  .map((item) => item.id);
                setSelectedProductIds(visibleIds);
              }}
            >
              {ta("bulkSelectVisible", {
                count: Math.min(200, Math.min(adminVisibleCount, filteredProducts.length)),
              })}
            </Button>
            {selectedProductIds.length > 0 && (
              <>
                <span className="text-xs font-bold tabular-nums text-primary">
                  {ta("bulkSelectedCount", { count: selectedProductIds.length })}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label={ta("bulkMoveCategory")}
                    value={bulkTargetCategoryId}
                    onChange={(event) => setBulkTargetCategoryId(event.target.value)}
                    className="h-9 rounded-md border border-input bg-white px-2.5 text-xs text-foreground"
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
                    className="h-9 text-xs"
                  >
                    {ta("bulkMoveApply")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || previewReadOnly}
                    onClick={() => void onBulkAction("set-available")}
                    className="h-9 text-xs"
                  >
                    {ta("bulkSetAvailable")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || previewReadOnly}
                    onClick={() => void onBulkAction("set-hidden")}
                    className="h-9 text-xs"
                  >
                    {ta("bulkSetHidden")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || previewReadOnly}
                    onClick={() => void onBulkAction("set-featured")}
                    className="h-9 text-xs"
                  >
                    {ta("bulkSetFeatured")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || previewReadOnly}
                    onClick={() => void onBulkAction("clear-featured")}
                    className="h-9 text-xs"
                  >
                    {ta("bulkClearFeatured")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || previewReadOnly}
                    onClick={onBulkDeleteSelected}
                    className="h-9 gap-1 border-rose-300 bg-rose-50 text-xs font-semibold text-destructive hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {ta("bulkDeleteSelected", { count: selectedProductIds.length })}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedProductIds([])}
                    className="h-9 text-xs"
                  >
                    {ta("bulkClearSelection")}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {productViewMode === "spreadsheet" ? (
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
        ) : (
          <div className="mt-3 divide-y divide-border">
            {visibleProducts.map((product) => (
              <AdminProductRow
                key={product.id}
                product={product}
                isSelected={selectedIdSet.has(product.id)}
                locale={locale}
                currencyLabel={currencyLabel}
                busy={busy}
                previewReadOnly={previewReadOnly}
                lowStockThreshold={lowStockThreshold}
                onToggleSelect={handleToggleSelect}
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
                  {ta("allItemsShown", { count: filteredProducts.length })}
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
    </div>
  );
}
