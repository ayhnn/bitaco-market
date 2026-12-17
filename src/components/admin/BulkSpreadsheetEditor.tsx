import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Save, Table2 } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getDiscountPercentage,
  resolveProductImage,
  type Category,
  type Product,
} from "@/data/products";
import { bulkQuickUpdateProducts } from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";

interface BulkSpreadsheetEditorProps {
  products: Product[];
  categories: Category[];
  disabled?: boolean;
  previewReadOnly?: boolean;
  onRefresh: () => Promise<void>;
}

interface SpreadsheetRowDraft {
  categoryId: string;
  priceIqd: number;
  originalPriceIqd: number | null;
  stockQuantity: number | null;
  sortOrder: number;
  available: boolean;
  featured: boolean;
}

function toRowDraft(product: Product): SpreadsheetRowDraft {
  return {
    categoryId: product.categoryId,
    priceIqd: product.priceIqd,
    originalPriceIqd: product.originalPriceIqd ?? null,
    stockQuantity: product.stockQuantity ?? null,
    sortOrder: product.sortOrder,
    available: product.available,
    featured: product.featured,
  };
}

function isRowDirty(product: Product, draft: SpreadsheetRowDraft): boolean {
  const origOriginal = product.originalPriceIqd ?? null;
  return (
    draft.categoryId !== product.categoryId ||
    draft.priceIqd !== product.priceIqd ||
    draft.originalPriceIqd !== origOriginal ||
    draft.stockQuantity !== (product.stockQuantity ?? null) ||
    draft.sortOrder !== product.sortOrder ||
    draft.available !== product.available ||
    draft.featured !== product.featured
  );
}

const PAGE_SIZE = 80;

export function BulkSpreadsheetEditor({
  products,
  categories,
  disabled = false,
  previewReadOnly = false,
  onRefresh,
}: BulkSpreadsheetEditorProps) {
  const { ta } = useAdminI18n();
  const [drafts, setDrafts] = useState<Record<string, SpreadsheetRowDraft>>({});
  const [saving, setSaving] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Drop stale drafts whose product was deleted or unchanged after refresh
  useEffect(() => {
    setDrafts((prev) => {
      const productMap = new Map(products.map((p) => [p.id, p]));
      let changed = false;
      const next: Record<string, SpreadsheetRowDraft> = {};
      for (const [id, draft] of Object.entries(prev)) {
        const prod = productMap.get(id);
        if (prod && isRowDirty(prod, draft)) {
          next[id] = draft;
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [products]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [products.length]);

  const dirtyRows = useMemo(() => {
    return products
      .map((product) => {
        const draft = drafts[product.id];
        if (!draft || !isRowDirty(product, draft)) return null;
        return { product, draft };
      })
      .filter((entry): entry is { product: Product; draft: SpreadsheetRowDraft } => entry !== null);
  }, [products, drafts]);

  const updateRow = (product: Product, patch: Partial<SpreadsheetRowDraft>) => {
    setDrafts((prev) => {
      const current = prev[product.id] ?? toRowDraft(product);
      const nextDraft = { ...current, ...patch };
      if (!isRowDirty(product, nextDraft)) {
        if (!(product.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      }
      return { ...prev, [product.id]: nextDraft };
    });
  };

  const resetAll = () => {
    setDrafts({});
  };

  const handleSaveAll = async () => {
    if (saving || disabled || previewReadOnly) return;
    if (dirtyRows.length === 0) {
      toast.info(ta("spreadsheetNoChanges"));
      return;
    }

    for (const { product, draft } of dirtyRows) {
      if (draft.originalPriceIqd !== null && draft.originalPriceIqd < draft.priceIqd) {
        toast.error(ta("spreadsheetInvalidOriginal", { name: product.name }));
        return;
      }
    }

    setSaving(true);
    try {
      const items = dirtyRows.map(({ product, draft }) => ({
        id: product.id,
        categoryId: draft.categoryId,
        priceIqd: Math.max(0, Math.round(draft.priceIqd)),
        originalPriceIqd:
          draft.originalPriceIqd === null ? null : Math.max(0, Math.round(draft.originalPriceIqd)),
        stockQuantity:
          draft.stockQuantity === null ? null : Math.max(0, Math.floor(draft.stockQuantity)),
        sortOrder: Math.max(0, Math.floor(draft.sortOrder)),
        available: draft.available,
        featured: draft.featured,
      }));

      const res = await bulkQuickUpdateProducts({ data: { items } });
      setDrafts({});
      await onRefresh();
      toast.success(ta("spreadsheetSaved", { count: res.updatedCount }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setSaving(false);
    }
  };

  const isBusy = disabled || saving;
  const visibleProducts = products.slice(0, visibleCount);

  return (
    <div className="mt-4 min-w-0 space-y-3">
      <div className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-secondary/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
            <Table2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-foreground">{ta("spreadsheetTitle")}</h3>
              {dirtyRows.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                  {ta("spreadsheetDirtyCount", { count: dirtyRows.length })}
                </span>
              )}
              {products.length > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  {ta("spreadsheetShowingRows", {
                    shown: visibleProducts.length,
                    total: products.length,
                  })}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{ta("spreadsheetSubtitle")}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {dirtyRows.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={resetAll}
              className="h-9"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {ta("cancel")}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            disabled={isBusy || previewReadOnly || dirtyRows.length === 0}
            onClick={() => void handleSaveAll()}
            className="h-9"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? ta("spreadsheetSaving") : ta("spreadsheetSaveAll")}
          </Button>
        </div>
      </div>

      {products.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{ta("noMatchingProducts")}</p>
      ) : (
        <>
          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain touch-pan-x rounded-xl border border-border bg-white [-webkit-overflow-scrolling:touch]">
            <table className="w-full min-w-[820px] border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
                  <th className="sticky start-0 z-10 bg-muted/95 px-3 py-2.5 text-start shadow-[1px_0_0_0_rgba(0,0,0,0.06)] backdrop-blur-xs">
                    {ta("productName")}
                  </th>
                  <th className="w-44 px-2 py-2.5 text-start">{ta("category")}</th>
                  <th className="w-28 px-2 py-2.5 text-start">{ta("priceIqd")}</th>
                  <th className="w-28 px-2 py-2.5 text-start">{ta("spreadsheetOriginalPrice")}</th>
                  <th className="w-24 px-2 py-2.5 text-start">{ta("spreadsheetStock")}</th>
                  <th className="w-20 px-2 py-2.5 text-start">{ta("spreadsheetSortOrder")}</th>
                  <th className="w-20 px-2 py-2.5 text-center">{ta("available")}</th>
                  <th className="w-20 px-2 py-2.5 text-center">{ta("featuredBadge")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleProducts.map((product) => {
                  const draft = drafts[product.id] ?? toRowDraft(product);
                  const dirty = isRowDirty(product, draft);
                  const invalidOriginal =
                    draft.originalPriceIqd !== null && draft.originalPriceIqd < draft.priceIqd;
                  const discountPct = getDiscountPercentage({
                    priceIqd: draft.priceIqd,
                    originalPriceIqd: draft.originalPriceIqd,
                  });

                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors ${
                        invalidOriginal
                          ? "bg-rose-50/70"
                          : dirty
                            ? "bg-amber-50/60"
                            : "hover:bg-muted/20"
                      }`}
                    >
                      <td
                        className={`sticky start-0 z-10 px-3 py-2 shadow-[1px_0_0_0_rgba(0,0,0,0.06)] ${
                          invalidOriginal ? "bg-rose-50" : dirty ? "bg-amber-50" : "bg-white"
                        }`}
                      >
                        <div className="flex min-w-[155px] max-w-[190px] items-center gap-2">
                          <ProductImage
                            src={product.image ? resolveProductImage(product.image) : ""}
                            alt={product.name}
                            width={36}
                            height={36}
                            className="h-9 w-9 shrink-0 rounded-md border border-border/60 object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-semibold text-foreground">
                                {product.name}
                              </p>
                              {discountPct !== null && (
                                <span className="shrink-0 rounded bg-primary px-1 py-0.5 text-[10px] font-bold text-white">
                                  -{discountPct}%
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {product.unit}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <select
                          aria-label={`${product.name} — ${ta("category")}`}
                          value={draft.categoryId}
                          onChange={(event) =>
                            updateRow(product, { categoryId: event.target.value })
                          }
                          className="h-8 w-full min-w-[140px] rounded-md border border-input bg-white px-2 text-xs text-foreground"
                        >
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          step={50}
                          dir="ltr"
                          aria-label={`${product.name} — ${ta("priceIqd")}`}
                          value={draft.priceIqd}
                          onChange={(event) => {
                            const parsed = Number(event.target.value);
                            updateRow(product, {
                              priceIqd: Number.isFinite(parsed) ? Math.max(0, parsed) : 0,
                            });
                          }}
                          className="h-8 px-2 text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          step={50}
                          dir="ltr"
                          placeholder="—"
                          aria-label={`${product.name} — ${ta("spreadsheetOriginalPrice")}`}
                          value={draft.originalPriceIqd ?? ""}
                          onChange={(event) => {
                            const raw = event.target.value.trim();
                            if (raw === "") {
                              updateRow(product, { originalPriceIqd: null });
                              return;
                            }
                            const parsed = Number(raw);
                            updateRow(product, {
                              originalPriceIqd: Number.isFinite(parsed)
                                ? Math.max(0, parsed)
                                : null,
                            });
                          }}
                          className={`h-8 px-2 text-xs tabular-nums ${
                            invalidOriginal ? "border-destructive ring-1 ring-destructive" : ""
                          }`}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          step={1}
                          dir="ltr"
                          placeholder="∞"
                          aria-label={`${product.name} — ${ta("spreadsheetStock")}`}
                          value={draft.stockQuantity ?? ""}
                          onChange={(event) => {
                            const raw = event.target.value.trim();
                            if (raw === "") {
                              updateRow(product, { stockQuantity: null });
                              return;
                            }
                            const parsed = Number(raw);
                            updateRow(product, {
                              stockQuantity: Number.isFinite(parsed) ? Math.max(0, parsed) : null,
                            });
                          }}
                          className="h-8 px-2 text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          min={0}
                          step={1}
                          dir="ltr"
                          aria-label={`${product.name} — ${ta("spreadsheetSortOrder")}`}
                          value={draft.sortOrder}
                          onChange={(event) => {
                            const parsed = Number(event.target.value);
                            updateRow(product, {
                              sortOrder: Number.isFinite(parsed) ? Math.max(0, parsed) : 0,
                            });
                          }}
                          className="h-8 px-2 text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={draft.available}
                          aria-label={`${product.name} — ${ta("available")}`}
                          onChange={(event) =>
                            updateRow(product, { available: event.target.checked })
                          }
                          className="h-4 w-4 accent-primary"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={draft.featured}
                          aria-label={`${product.name} — ${ta("featuredBadge")}`}
                          onChange={(event) =>
                            updateRow(product, { featured: event.target.checked })
                          }
                          className="h-4 w-4 accent-primary"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {visibleCount < products.length && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                {ta("spreadsheetShowMore", { count: products.length - visibleCount })}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
