import { useEffect, useState } from "react";
import { Check, Compass, LayoutPanelTop, Percent, Save, ShoppingBasket, Tag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_HOME_SECTIONS,
  formatIqd,
  type Category,
  type HomeSectionsConfig,
} from "@/data/products";
import { saveHomeSections } from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";
import { localizeCategoryName, useI18n } from "@/lib/i18n";

interface HomeSectionsManagerProps {
  value: HomeSectionsConfig | undefined;
  categories: Category[];
  disabled: boolean;
  previewReadOnly: boolean;
  onSaved: (next: HomeSectionsConfig) => void;
}

const BUDGET_PRESETS = [1000, 2000, 3000, 5000] as const;

export function HomeSectionsManager({
  value,
  categories,
  disabled,
  previewReadOnly,
  onSaved,
}: HomeSectionsManagerProps) {
  const { ta } = useAdminI18n();
  const { locale, t } = useI18n();
  const [draft, setDraft] = useState<HomeSectionsConfig>(() => ({
    ...DEFAULT_HOME_SECTIONS,
    ...(value ?? {}),
    categoryShelfIds: [...(value?.categoryShelfIds ?? [])],
  }));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft({
      ...DEFAULT_HOME_SECTIONS,
      ...(value ?? {}),
      categoryShelfIds: [...(value?.categoryShelfIds ?? [])],
    });
  }, [value]);

  const activeCategories = categories.filter((category) => category.isActive);
  const maxShelfCount = Math.max(16, activeCategories.length || 16);

  const toggleCategoryId = (categoryId: string) => {
    setDraft((prev) => {
      const exists = prev.categoryShelfIds.includes(categoryId);
      const nextIds = exists
        ? prev.categoryShelfIds.filter((id) => id !== categoryId)
        : prev.categoryShelfIds.length < 20
          ? [...prev.categoryShelfIds, categoryId]
          : prev.categoryShelfIds;
      return {
        ...prev,
        categoryShelfIds: nextIds,
        categoryShelfLimit:
          !exists && nextIds.length > prev.categoryShelfLimit
            ? nextIds.length
            : prev.categoryShelfLimit,
      };
    });
  };

  const handleSave = async () => {
    if (saving || disabled || previewReadOnly) return;
    setSaving(true);
    try {
      const result = await saveHomeSections({
        data: {
          ...draft,
          budgetMaxIqd: Math.min(100_000, Math.max(250, Math.round(draft.budgetMaxIqd || 1000))),
          categoryShelfLimit: Math.min(20, Math.max(1, Math.round(draft.categoryShelfLimit || 10))),
          productsPerShelf: Math.min(16, Math.max(4, Math.round(draft.productsPerShelf || 10))),
        },
      });
      setDraft(result.homeSections);
      onSaved(result.homeSections);
      toast.success(ta("homeSectionsSaved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setSaving(false);
    }
  };

  const busy = disabled || saving || previewReadOnly;

  return (
    <section className="mt-4 rounded-xl border border-border/80 bg-card p-3.5 shadow-2xs sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
            <LayoutPanelTop className="h-4.5 w-4.5 text-primary" />
            {ta("homeSectionsTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            {ta("homeSectionsSubtitle")}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => void handleSave()}
          disabled={busy}
          className="h-9.5 shrink-0 rounded-lg px-4 text-xs font-semibold sm:text-sm"
        >
          <Save className="h-4 w-4" />
          {saving ? ta("saving") : ta("saveHomeSections")}
        </Button>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {/* Deals Shelf */}
        <div className="rounded-xl border border-border/70 bg-surface/40 p-3">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Percent className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-foreground">
                  {ta("homeDealsToggle")}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {ta("homeDealsHint")}
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              checked={draft.showDeals}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, showDeals: event.target.checked }))
              }
              className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary"
            />
          </label>
        </div>

        {/* Budget Picks Shelf */}
        <div className="rounded-xl border border-border/70 bg-surface/40 p-3">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Tag className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-foreground">
                  {ta("homeBudgetToggle")}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {ta("homeBudgetHint")}
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              checked={draft.showBudget}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, showBudget: event.target.checked }))
              }
              className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary"
            />
          </label>

          {draft.showBudget && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
              <Label htmlFor="home-budget-max" className="text-[11px] font-semibold">
                {ta("homeBudgetMaxLabel")}
              </Label>
              <Input
                id="home-budget-max"
                type="number"
                min={250}
                max={100000}
                step={250}
                dir="ltr"
                value={draft.budgetMaxIqd}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    budgetMaxIqd: Math.max(0, Number(event.target.value) || 0),
                  }))
                }
                className="h-8 w-24 rounded-lg bg-white px-2 text-xs font-semibold tabular-nums"
              />
              {BUDGET_PRESETS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, budgetMaxIqd: amount }))}
                  className={`h-8 rounded-lg px-2 text-xs font-semibold tabular-nums transition-colors ${
                    draft.budgetMaxIqd === amount
                      ? "bg-secondary text-primary ring-1 ring-primary/35"
                      : "bg-white text-muted-foreground ring-1 ring-border/70 hover:text-foreground"
                  }`}
                >
                  {formatIqd(amount, locale)} {t("currencyIqd")}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Shelves */}
        <div className="rounded-xl border border-border/70 bg-surface/40 p-3 lg:col-span-2">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <ShoppingBasket className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-foreground">
                  {ta("homeCategoryShelvesToggle")}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {ta("homeCategoryShelvesHint")}
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              checked={draft.showCategoryShelves}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, showCategoryShelves: event.target.checked }))
              }
              className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary"
            />
          </label>

          {draft.showCategoryShelves && (
            <div className="mt-3 space-y-3 border-t border-border/60 pt-3">
              <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                <div className="space-y-1">
                  <Label htmlFor="home-shelf-count" className="text-xs font-semibold">
                    {ta("homeShelfCountLabel")}
                  </Label>
                  <Input
                    id="home-shelf-count"
                    type="number"
                    min={1}
                    max={maxShelfCount}
                    step={1}
                    dir="ltr"
                    value={draft.categoryShelfLimit}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        categoryShelfLimit: Math.min(
                          20,
                          Math.max(1, Number(event.target.value) || 1),
                        ),
                      }))
                    }
                    className="h-9 rounded-lg bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="home-shelf-items" className="text-xs font-semibold">
                    {ta("homeProductsPerShelfLabel")}
                  </Label>
                  <Input
                    id="home-shelf-items"
                    type="number"
                    min={4}
                    max={16}
                    step={1}
                    dir="ltr"
                    value={draft.productsPerShelf}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        productsPerShelf: Math.min(
                          16,
                          Math.max(4, Number(event.target.value) || 4),
                        ),
                      }))
                    }
                    className="h-9 rounded-lg bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">
                    {ta("homePickCategoriesLabel")}
                  </p>
                  {draft.categoryShelfIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, categoryShelfIds: [] }))}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      {ta("homeResetCategoriesAuto")}
                    </button>
                  )}
                </div>
                <p className="mb-2 text-[11px] text-muted-foreground">
                  {draft.categoryShelfIds.length === 0
                    ? ta("homeCategoriesAutoHint", { count: draft.categoryShelfLimit })
                    : ta("homeCategoriesSelectedHint", { count: draft.categoryShelfIds.length })}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeCategories.map((category) => {
                    const orderIdx = draft.categoryShelfIds.indexOf(category.id);
                    const selected = orderIdx !== -1;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => toggleCategoryId(category.id)}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          selected
                            ? "border-primary/45 bg-secondary text-primary"
                            : "border-border/75 bg-white text-muted-foreground hover:border-primary/35 hover:text-foreground"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate max-w-[14rem]">
                          {localizeCategoryName(category.id, category.name, locale)}
                        </span>
                        {selected && (
                          <span className="rounded bg-primary/15 px-1 text-[10px] font-bold tabular-nums">
                            {orderIdx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Explore Stream + Tab Toggles */}
        <div className="rounded-xl border border-border/70 bg-surface/40 p-3 lg:col-span-2">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Compass className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-foreground">
                  {ta("homeExploreToggle")}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {ta("homeExploreHint")}
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              checked={draft.showExplore}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, showExplore: event.target.checked }))
              }
              className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary"
            />
          </label>

          {draft.showExplore && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
              {(
                [
                  { key: "showPopularTab", label: ta("tabPopular") },
                  { key: "showDealsTab", label: ta("filterDiscounted") },
                  { key: "showNewTab", label: ta("homeTabNewLabel") },
                  { key: "showBudgetTab", label: ta("homeTabBudgetLabel") },
                ] as const
              ).map(({ key, label }) => {
                const active = draft[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft((prev) => ({ ...prev, [key]: !prev[key] }))}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-primary/40 bg-secondary text-primary"
                        : "border-border/75 bg-white text-muted-foreground"
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
