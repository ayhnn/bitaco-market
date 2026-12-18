import { useEffect, useMemo, useState } from "react";
import { Percent, RotateCcw, Save, Search, Sparkles, Tag } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/ProductImage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatIqd,
  getDiscountPercentage,
  resolveProductImage,
  type Category,
  type Product,
} from "@/data/products";
import {
  applyBulkDiscount,
  clearBulkDiscounts,
  updateProductDiscount,
} from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";

interface DiscountManagerProps {
  products: Product[];
  categories: Category[];
  disabled?: boolean;
  previewReadOnly?: boolean;
  onRefresh: () => Promise<void>;
}

const QUICK_PERCENTS = [10, 15, 20, 25, 30, 50] as const;
const ROW_QUICK_PERCENTS = [10, 15, 20, 25, 30] as const;

function computeSalePrice(basePrice: number, percent: number, step = 250): number {
  if (basePrice <= 0) return 0;
  const raw = (basePrice * (100 - percent)) / 100;
  let rounded = step > 1 ? Math.round(raw / step) * step : Math.round(raw);
  if (rounded >= basePrice) {
    rounded = Math.max(0, Math.floor(raw));
  }
  return Math.max(0, rounded);
}

function DiscountRow({
  product,
  busy,
  previewReadOnly,
  onSaveDiscount,
}: {
  product: Product;
  busy: boolean;
  previewReadOnly: boolean;
  onSaveDiscount: (
    product: Product,
    nextPriceIqd: number,
    nextOriginalPriceIqd: number | null,
    isClear?: boolean,
  ) => Promise<void>;
}) {
  const { locale, ta } = useAdminI18n();
  const baseDefault = Math.max(product.priceIqd, product.originalPriceIqd ?? product.priceIqd);
  const [regularPrice, setRegularPrice] = useState(baseDefault);
  const [salePrice, setSalePrice] = useState(product.priceIqd);

  useEffect(() => {
    const nextBase = Math.max(product.priceIqd, product.originalPriceIqd ?? product.priceIqd);
    setRegularPrice(nextBase);
    setSalePrice(product.priceIqd);
  }, [product.id, product.priceIqd, product.originalPriceIqd]);

  const savedPercent = getDiscountPercentage(product);
  const draftPercent =
    regularPrice > salePrice && regularPrice > 0
      ? Math.max(1, Math.round(((regularPrice - salePrice) / regularPrice) * 100))
      : 0;
  const hasUnsavedChanges =
    salePrice !== product.priceIqd ||
    (regularPrice > salePrice ? regularPrice : null) !==
      (product.originalPriceIqd && product.originalPriceIqd > product.priceIqd
        ? product.originalPriceIqd
        : null);

  const handlePercentInput = (pct: number) => {
    const clamped = Math.max(0, Math.min(95, Math.round(pct)));
    const base = Math.max(regularPrice, salePrice);
    setRegularPrice(base);
    if (clamped === 0) {
      setSalePrice(base);
      return;
    }
    setSalePrice(computeSalePrice(base, clamped, 50));
  };

  return (
    <div className="rounded-xl border border-border bg-white p-3.5 shadow-2xs transition-colors sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <ProductImage
            src={product.image ? resolveProductImage(product.image) : ""}
            alt={product.name}
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-lg border border-border/60 object-cover"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-bold text-foreground">{product.name}</p>
              {savedPercent !== null && (
                <span className="rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-extrabold text-white">
                  -{savedPercent}%
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {product.category} · {product.unit} ·{" "}
              <span className="font-semibold text-foreground">
                {formatIqd(product.priceIqd, locale)} IQD
              </span>
              {product.originalPriceIqd && product.originalPriceIqd > product.priceIqd && (
                <del className="ms-1.5 text-muted-foreground">
                  {formatIqd(product.originalPriceIqd, locale)} IQD
                </del>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {ROW_QUICK_PERCENTS.map((pct) => {
            const isCurrent = savedPercent === pct;
            return (
              <button
                key={pct}
                type="button"
                disabled={busy || previewReadOnly || baseDefault <= 0}
                onClick={() => {
                  const nextSale = computeSalePrice(baseDefault, pct, 250);
                  void onSaveDiscount(
                    product,
                    nextSale,
                    nextSale < baseDefault ? baseDefault : null,
                  );
                }}
                className={`h-8 rounded-full border px-2.5 text-xs font-bold transition-colors disabled:opacity-45 ${
                  isCurrent
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-foreground hover:border-primary/50 hover:text-primary"
                }`}
              >
                -{pct}%
              </button>
            );
          })}
          {savedPercent !== null && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy || previewReadOnly}
              onClick={() => void onSaveDiscount(product, baseDefault, null, true)}
              className="h-8 rounded-full px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {ta("endDiscount")}
            </Button>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/60 pt-3 sm:grid-cols-[1fr_1fr_0.75fr_auto] sm:items-end">
        <div className="space-y-1">
          <Label htmlFor={`reg-${product.id}`} className="text-[11px] text-muted-foreground">
            {ta("regularPriceLabel")}
          </Label>
          <Input
            id={`reg-${product.id}`}
            type="number"
            min={0}
            step={1}
            dir="ltr"
            value={regularPrice}
            onChange={(event) => {
              const val = Math.max(0, Number(event.target.value) || 0);
              setRegularPrice(val);
              if (salePrice > val) setSalePrice(val);
            }}
            className="h-9 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`sale-${product.id}`} className="text-[11px] text-muted-foreground">
            {ta("salePriceLabel")}
          </Label>
          <Input
            id={`sale-${product.id}`}
            type="number"
            min={0}
            max={regularPrice}
            step={1}
            dir="ltr"
            value={salePrice}
            onChange={(event) => {
              const val = Math.max(0, Number(event.target.value) || 0);
              setSalePrice(val);
              if (val > regularPrice) setRegularPrice(val);
            }}
            className="h-9 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`pct-${product.id}`} className="text-[11px] text-muted-foreground">
            {ta("discountPercentLabel")}
          </Label>
          <Input
            id={`pct-${product.id}`}
            type="number"
            min={0}
            max={95}
            step={1}
            dir="ltr"
            value={draftPercent}
            onChange={(event) => handlePercentInput(Number(event.target.value) || 0)}
            className="h-9 text-sm"
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={busy || previewReadOnly || !hasUnsavedChanges}
          onClick={() =>
            void onSaveDiscount(
              product,
              salePrice,
              regularPrice > salePrice ? regularPrice : null,
              regularPrice <= salePrice && savedPercent !== null,
            )
          }
          className="h-9 w-full sm:w-auto"
        >
          <Save className="h-3.5 w-3.5" />
          {ta("saveDiscount")}
        </Button>
      </div>
    </div>
  );
}

export function DiscountManager({
  products,
  categories,
  disabled = false,
  previewReadOnly = false,
  onRefresh,
}: DiscountManagerProps) {
  const { locale, ta } = useAdminI18n();
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "discounted" | "regular">("all");

  const [campaignScope, setCampaignScope] = useState<"all" | "category" | "non-discounted">(
    "category",
  );
  const [campaignCategoryId, setCampaignCategoryId] = useState(categories[0]?.id ?? "");
  const [campaignPercent, setCampaignPercent] = useState(15);
  const [campaignStep, setCampaignStep] = useState<"250" | "50" | "1">("250");
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const PAGE_SIZE = 50;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, categoryFilter, statusFilter]);

  useEffect(() => {
    if (!campaignCategoryId && categories[0]?.id) {
      setCampaignCategoryId(categories[0].id);
    }
  }, [categories, campaignCategoryId]);

  const discountedProducts = useMemo(
    () => products.filter((p) => getDiscountPercentage(p) !== null),
    [products],
  );
  const avgPercent =
    discountedProducts.length > 0
      ? Math.round(
          discountedProducts.reduce((sum, p) => sum + (getDiscountPercentage(p) ?? 0), 0) /
            discountedProducts.length,
        )
      : 0;
  const maxSavingsIqd = discountedProducts.reduce(
    (max, p) => Math.max(max, Math.max(0, (p.originalPriceIqd ?? p.priceIqd) - p.priceIqd)),
    0,
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filteredProducts = useMemo(
    () =>
      [...products]
        .filter((product) => {
          if (categoryFilter && product.categoryId !== categoryFilter) return false;
          const pct = getDiscountPercentage(product);
          if (statusFilter === "discounted" && pct === null) return false;
          if (statusFilter === "regular" && pct !== null) return false;
          if (!normalizedQuery) return true;
          return (
            product.name.toLowerCase().includes(normalizedQuery) ||
            product.category.toLowerCase().includes(normalizedQuery) ||
            product.id.toLowerCase().includes(normalizedQuery)
          );
        })
        .sort((a, b) => {
          const aPct = getDiscountPercentage(a) ?? -1;
          const bPct = getDiscountPercentage(b) ?? -1;
          if (statusFilter === "all" && aPct >= 0 !== bPct >= 0) {
            return aPct >= 0 ? -1 : 1;
          }
          return a.sortOrder - b.sortOrder;
        }),
    [products, categoryFilter, statusFilter, normalizedQuery],
  );
  const visibleProducts = filteredProducts.slice(0, visibleCount);

  const isBusy = disabled || busy;
  const messageOf = (error: unknown) =>
    error instanceof Error ? error.message : ta("genericError");

  const handleSaveRow = async (
    product: Product,
    priceIqd: number,
    originalPriceIqd: number | null,
    isClear = false,
  ) => {
    if (isBusy || previewReadOnly) return;
    setBusy(true);
    try {
      await updateProductDiscount({
        data: { id: product.id, priceIqd, originalPriceIqd },
      });
      await onRefresh();
      toast.success(isClear ? ta("discountCleared") : ta("discountSaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleApplyCampaign = async () => {
    if (isBusy || previewReadOnly) return;
    setBusy(true);
    try {
      const res = await applyBulkDiscount({
        data: {
          scope: campaignScope,
          categoryId: campaignScope === "category" ? campaignCategoryId : undefined,
          discountPercent: campaignPercent,
          roundStepIqd: campaignStep,
        },
      });
      await onRefresh();
      toast.success(ta("bulkDiscountApplied", { count: res.updatedCount }));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleClearCampaign = async () => {
    setConfirmClearOpen(false);
    if (isBusy || previewReadOnly) return;
    setBusy(true);
    try {
      await clearBulkDiscounts({
        data: {
          scope: campaignScope === "category" ? "category" : "all",
          categoryId: campaignScope === "category" ? campaignCategoryId : undefined,
          restoreOriginalPrice: true,
        },
      });
      await onRefresh();
      toast.success(ta("bulkDiscountCleared"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
          <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
            {ta("discountsActiveCount")}
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-primary sm:text-2xl">
            {discountedProducts.length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
          <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
            {ta("discountsAvgPercent")}
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">
            {avgPercent > 0 ? `-${avgPercent}%` : "0%"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
          <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
            {ta("discountsMaxSavings")}
          </p>
          <p className="mt-1 truncate text-lg font-extrabold tabular-nums text-foreground sm:text-2xl">
            {formatIqd(maxSavingsIqd, locale)}{" "}
            <span className="text-[10px] font-semibold text-muted-foreground sm:text-xs">IQD</span>
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground">{ta("bulkDiscountTitle")}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              {ta("discountsSubtitle")}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="bulk-scope">{ta("bulkDiscountScope")}</Label>
            <select
              id="bulk-scope"
              value={campaignScope}
              onChange={(event) =>
                setCampaignScope(event.target.value as "all" | "category" | "non-discounted")
              }
              className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground"
            >
              <option value="category">{ta("bulkScopeCategory")}</option>
              <option value="all">{ta("bulkScopeAll")}</option>
              <option value="non-discounted">{ta("bulkScopeNonDiscounted")}</option>
            </select>
          </div>

          {campaignScope === "category" && (
            <div className="space-y-1">
              <Label htmlFor="bulk-category">{ta("category")}</Label>
              <select
                id="bulk-category"
                value={campaignCategoryId}
                onChange={(event) => setCampaignCategoryId(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="bulk-percent">{ta("bulkDiscountPercent")}</Label>
            <Input
              id="bulk-percent"
              type="number"
              min={1}
              max={90}
              dir="ltr"
              value={campaignPercent}
              onChange={(event) =>
                setCampaignPercent(Math.max(1, Math.min(90, Number(event.target.value) || 1)))
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="bulk-round">{ta("bulkRoundStep")}</Label>
            <select
              id="bulk-round"
              value={campaignStep}
              onChange={(event) => setCampaignStep(event.target.value as "250" | "50" | "1")}
              className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground"
            >
              <option value="250">{ta("bulkRound250")}</option>
              <option value="50">{ta("bulkRound50")}</option>
              <option value="1">{ta("bulkRoundExact")}</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PERCENTS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setCampaignPercent(pct)}
                className={`h-8 rounded-full border px-3 text-xs font-bold transition-colors ${
                  campaignPercent === pct
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                -{pct}%
              </button>
            ))}
          </div>

          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button
              type="button"
              onClick={() => void handleApplyCampaign()}
              disabled={isBusy || previewReadOnly || products.length === 0}
              className="flex-1 sm:flex-initial"
            >
              <Percent className="h-4 w-4" />
              {ta("applyBulkDiscountButton")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmClearOpen(true)}
              disabled={isBusy || previewReadOnly || discountedProducts.length === 0}
              className="flex-1 text-destructive hover:text-destructive sm:flex-initial"
            >
              <RotateCcw className="h-4 w-4" />
              {ta("clearBulkDiscountButton")}
            </Button>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">{ta("discountsTitle")}</h2>
            <p className="text-xs text-muted-foreground">
              {ta("discountFilterOnSale", { count: discountedProducts.length })}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: ta("discountFilterAll") },
                {
                  id: "discounted",
                  label: ta("discountFilterOnSale", { count: discountedProducts.length }),
                },
                { id: "regular", label: ta("discountFilterRegular") },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`h-8 rounded-full border px-3 text-xs font-semibold transition-colors ${
                  statusFilter === pill.id
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={ta("searchPlaceholder")}
              aria-label={ta("searchLabel")}
              className="ps-9"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label={ta("filterByCategory")}
            className="h-10 rounded-md border border-input bg-white px-3 text-sm text-foreground"
          >
            <option value="">{ta("allCategoriesFilter")}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 space-y-3">
          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <Tag className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">{ta("noDiscountProducts")}</p>
            </div>
          ) : (
            <>
              {visibleProducts.map((product) => (
                <DiscountRow
                  key={product.id}
                  product={product}
                  busy={isBusy}
                  previewReadOnly={previewReadOnly}
                  onSaveDiscount={handleSaveRow}
                />
              ))}
              {visibleCount < filteredProducts.length && (
                <div className="flex flex-col items-center gap-2 pt-2">
                  <p className="text-xs text-muted-foreground">
                    {ta("spreadsheetShowingRows", {
                      shown: visibleProducts.length,
                      total: filteredProducts.length,
                    })}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  >
                    {ta("spreadsheetShowMore", {
                      count: Math.min(PAGE_SIZE, filteredProducts.length - visibleCount),
                    })}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <AlertDialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ta("clearDiscountsConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{ta("clearDiscountsConfirmDesc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>{ta("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleClearCampaign()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {ta("clearBulkDiscountButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
