import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpToLine, Flame, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatIqd, isProductOrderable, resolveProductImage, type Product } from "@/data/products";
import { quickUpdateProductFlags, reorderFeaturedProducts } from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";
import { localizeProductName, useI18n } from "@/lib/i18n";

interface PopularProductsManagerProps {
  products: Product[];
  disabled?: boolean;
  previewReadOnly?: boolean;
  onRefresh: () => Promise<void>;
}

export function PopularProductsManager({
  products,
  disabled = false,
  previewReadOnly = false,
  onRefresh,
}: PopularProductsManagerProps) {
  const { locale, ta } = useAdminI18n();
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);

  const serverFeatured = useMemo(
    () =>
      products
        .filter((p) => p.featured)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [products],
  );

  const [orderedIds, setOrderedIds] = useState<string[]>(() => serverFeatured.map((p) => p.id));

  useEffect(() => {
    setOrderedIds(serverFeatured.map((p) => p.id));
  }, [serverFeatured]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const orderedProducts = useMemo(
    () => orderedIds.map((id) => productById.get(id)).filter((p): p is Product => p !== undefined),
    [orderedIds, productById],
  );

  const activeHomepageIds = useMemo(() => {
    const active = orderedProducts.filter(isProductOrderable).slice(0, 12);
    return new Map(active.map((p, idx) => [p.id, idx + 1]));
  }, [orderedProducts]);

  const featuredSet = useMemo(() => new Set(orderedIds), [orderedIds]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const matches: Product[] = [];
    for (const p of products) {
      if (featuredSet.has(p.id)) continue;
      const localized = localizeProductName(p.id, p.name, locale).toLowerCase();
      if (
        p.name.toLowerCase().includes(q) ||
        localized.includes(q) ||
        p.id.toLowerCase().includes(q)
      ) {
        matches.push(p);
        if (matches.length >= 12) break;
      }
    }
    return matches;
  }, [products, featuredSet, searchQuery, locale]);

  const commitOrder = async (nextIds: string[]) => {
    if (saving || disabled || previewReadOnly) return;
    const prevIds = orderedIds;
    setOrderedIds(nextIds);
    setSaving(true);
    try {
      await reorderFeaturedProducts({ data: { orderedIds: nextIds } });
      await onRefresh();
      toast.success(ta("popularSavedOrder"));
    } catch (error) {
      setOrderedIds(prevIds);
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setSaving(false);
    }
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= orderedIds.length) return;
    const copy = [...orderedIds];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    void commitOrder(copy);
  };

  const handlePinTop = (index: number) => {
    if (index <= 0 || index >= orderedIds.length) return;
    const copy = [...orderedIds];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.unshift(item);
    void commitOrder(copy);
  };

  const handleRemove = async (id: string) => {
    if (saving || disabled || previewReadOnly) return;
    setSaving(true);
    try {
      await quickUpdateProductFlags({ data: { id, featured: false } });
      setOrderedIds((prev) => prev.filter((item) => item !== id));
      await onRefresh();
      toast.success(ta("popularSavedOrder"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (id: string) => {
    if (saving || disabled || previewReadOnly) return;
    const nextIds = [id, ...orderedIds.filter((item) => item !== id)];
    setSearchQuery("");
    await commitOrder(nextIds);
  };

  const busy = disabled || saving;

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
              <Flame className="h-4 w-4 shrink-0 fill-orange-500 text-orange-500" />
              {ta("popularTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{ta("popularSubtitle")}</p>
          </div>
          <span className="inline-flex shrink-0 self-start rounded-lg bg-secondary px-3 py-1.5 text-xs font-bold text-primary sm:self-center">
            {ta("popularSlotsSummary", {
              active: activeHomepageIds.size,
              total: orderedProducts.length,
            })}
          </span>
        </div>

        {/* Add product search box */}
        <div className="mt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={ta("popularSearchAdd")}
              aria-label={ta("popularSearchAdd")}
              className="h-11 ps-9"
            />
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-background">
              {searchResults.map((product) => {
                const name = localizeProductName(product.id, product.name, locale);
                return (
                  <div key={product.id} className="flex items-center gap-3 px-3 py-2.5">
                    <ProductImage
                      src={resolveProductImage(product.image)}
                      alt={name}
                      width={40}
                      height={40}
                      className="h-10 w-10 shrink-0 rounded-lg border border-border/60 bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        {formatIqd(product.priceIqd, locale)} {t("currencyIqd")} · {product.unit}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy || previewReadOnly}
                      onClick={() => void handleAdd(product.id)}
                      className="min-h-10 shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      {ta("popularAddButton")}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Ordered Featured List */}
      <section className="rounded-xl border border-border bg-white p-3 sm:p-5">
        {orderedProducts.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{ta("popularEmpty")}</p>
        ) : (
          <div className="divide-y divide-border">
            {orderedProducts.map((product, index) => {
              const name = localizeProductName(product.id, product.name, locale);
              const homepageRank = activeHomepageIds.get(product.id);
              const orderable = isProductOrderable(product);

              return (
                <div
                  key={product.id}
                  className="flex flex-col gap-2.5 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                        homepageRank ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <ProductImage
                      src={resolveProductImage(product.image)}
                      alt={name}
                      width={48}
                      height={48}
                      className="h-12 w-12 shrink-0 rounded-lg border border-border/60 bg-surface object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-foreground">{name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {formatIqd(product.priceIqd, locale)} {t("currencyIqd")} · {product.unit}
                        {" · "}
                        <span
                          className={
                            homepageRank
                              ? "font-semibold text-primary"
                              : !orderable
                                ? "font-semibold text-amber-700"
                                : ""
                          }
                        >
                          {homepageRank
                            ? ta("popularHomepageTag", { rank: homepageRank })
                            : !orderable
                              ? ta("hiddenStatus")
                              : ta("popularOverflowTag", { rank: index + 1 })}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 sm:shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={busy || previewReadOnly || index === 0}
                      aria-label={`${name} — ${ta("popularPinTop")}`}
                      title={ta("popularPinTop")}
                      onClick={() => handlePinTop(index)}
                      className="h-11 w-11"
                    >
                      <ArrowUpToLine className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={busy || previewReadOnly || index === 0}
                      aria-label={`${name} — ${ta("popularMoveUp")}`}
                      title={ta("popularMoveUp")}
                      onClick={() => handleMove(index, -1)}
                      className="h-11 w-11"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={busy || previewReadOnly || index === orderedProducts.length - 1}
                      aria-label={`${name} — ${ta("popularMoveDown")}`}
                      title={ta("popularMoveDown")}
                      onClick={() => handleMove(index, 1)}
                      className="h-11 w-11"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={busy || previewReadOnly}
                      aria-label={`${name} — ${ta("popularRemove")}`}
                      title={ta("popularRemove")}
                      onClick={() => void handleRemove(product.id)}
                      className="h-11 w-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
