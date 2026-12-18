import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, PackagePlus } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import { formatIqd, resolveProductImage, type Product } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import { localizeProductName, useI18n } from "@/lib/i18n";
import { getLowStockProducts, LOW_STOCK_THRESHOLD_OPTIONS } from "@/lib/low-stock";

interface LowStockAlertPanelProps {
  products: Product[];
  threshold: number;
  busy?: boolean;
  previewReadOnly?: boolean;
  onThresholdChange: (nextThreshold: number) => void;
  onQuickRestock: (product: Product, delta: number) => Promise<void>;
  onEditProduct: (product: Product) => void;
  onViewAllLowStock: () => void;
}

export function LowStockAlertPanel({
  products,
  threshold,
  busy = false,
  previewReadOnly = false,
  onThresholdChange,
  onQuickRestock,
  onEditProduct,
  onViewAllLowStock,
}: LowStockAlertPanelProps) {
  const { locale, ta } = useAdminI18n();
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [restockingId, setRestockingId] = useState<string | null>(null);

  const criticalProducts = useMemo(
    () => getLowStockProducts(products, threshold),
    [products, threshold],
  );

  const visibleItems = showAll ? criticalProducts : criticalProducts.slice(0, 6);

  const handlePlusFive = async (product: Product) => {
    if (busy || previewReadOnly || restockingId) return;
    setRestockingId(product.id);
    try {
      await onQuickRestock(product, 5);
    } finally {
      setRestockingId(null);
    }
  };

  return (
    <section
      aria-label={ta("lowStockPanelTitle")}
      className={`mt-3.5 rounded-2xl border p-3.5 shadow-2xs sm:p-4 ${
        criticalProducts.length > 0
          ? "border-amber-300 bg-amber-50/75"
          : "border-emerald-200 bg-emerald-50/60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-start"
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              criticalProducts.length > 0
                ? "bg-amber-200/80 text-amber-950"
                : "bg-emerald-200/70 text-emerald-900"
            }`}
          >
            {criticalProducts.length > 0 ? (
              <AlertTriangle className="h-4.5 w-4.5" />
            ) : (
              <CheckCircle2 className="h-4.5 w-4.5" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-foreground sm:text-base">
                {ta("lowStockPanelTitle")}
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                  criticalProducts.length > 0
                    ? "bg-amber-600 text-white"
                    : "bg-emerald-700 text-white"
                }`}
              >
                {criticalProducts.length}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {criticalProducts.length > 0
                ? ta("lowStockPanelSubtitle", {
                    count: criticalProducts.length,
                    threshold,
                  })
                : ta("lowStockEmpty", { threshold })}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-white px-2.5 py-1 text-xs font-medium text-foreground">
            <span className="text-muted-foreground">{ta("lowStockThresholdLabel")}:</span>
            <select
              aria-label={ta("lowStockThresholdLabel")}
              value={threshold}
              onChange={(event) => onThresholdChange(Number(event.target.value))}
              className="bg-transparent font-bold text-foreground focus:outline-none"
            >
              {LOW_STOCK_THRESHOLD_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  ≤ {opt}
                </option>
              ))}
            </select>
          </label>
          {criticalProducts.length > 0 && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onViewAllLowStock}
                className="h-9 bg-white text-xs"
              >
                {ta("lowStockViewAllButton")}
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={ta("lowStockPanelTitle")}
                onClick={() => setExpanded((open) => !open)}
                className="h-9 w-9"
              >
                {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </>
          )}
        </div>
      </div>

      {expanded && criticalProducts.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-amber-200/80 pt-3">
          <div className="grid gap-2 md:grid-cols-2">
            {visibleItems.map((product) => {
              const qty = product.stockQuantity ?? 0;
              const isOut = qty === 0;
              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white p-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <ProductImage
                      src={product.image ? resolveProductImage(product.image) : ""}
                      alt={product.name}
                      width={40}
                      height={40}
                      className="h-10 w-10 shrink-0 rounded-lg border border-border/60 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-foreground sm:text-sm">
                        {localizeProductName(product.id, product.name, locale)}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold ${
                            isOut ? "bg-rose-100 text-rose-900" : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {isOut ? ta("outOfStockBadge") : ta("lowStockBadge", { count: qty })}
                        </span>
                        <span className="text-muted-foreground">
                          {formatIqd(product.priceIqd, locale)} {t("currencyIqd")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy || previewReadOnly || restockingId === product.id}
                      onClick={() => void handlePlusFive(product)}
                      className="h-9 gap-1 border-emerald-300 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      <PackagePlus className="h-3.5 w-3.5" />
                      {ta("lowStockRestockPlus5")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onEditProduct(product)}
                      className="h-9 px-2.5 text-xs font-semibold"
                    >
                      {ta("edit")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {criticalProducts.length > 6 && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowAll((prev) => !prev)}
                className="h-9 text-xs font-semibold text-amber-950 hover:bg-amber-100/70"
              >
                {showAll
                  ? ta("lowStockShowLess")
                  : ta("lowStockShowAll", { count: criticalProducts.length })}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
