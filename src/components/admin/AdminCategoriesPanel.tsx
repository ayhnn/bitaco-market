import { ArrowDown, ArrowUp, ArrowUpToLine, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { Button } from "@/components/ui/button";
import { resolveProductImage, type Category } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import { localizeCategoryName, useI18n } from "@/lib/i18n";

interface AdminCategoriesPanelProps {
  categories: Category[];
  categoryProductCounts: Map<string, number>;
  busy: boolean;
  previewReadOnly: boolean;
  onAddCategory: () => void;
  onEditCategory: (category: Category) => void;
  onMoveCategory: (index: number, targetIndex: number) => void;
  onToggleCategoryActive: (category: Category) => void;
  onViewCategoryProducts: (categoryId: string) => void;
  onRequestDeleteCategory: (category: Category) => void;
}

export function AdminCategoriesPanel({
  categories,
  categoryProductCounts,
  busy,
  previewReadOnly,
  onAddCategory,
  onEditCategory,
  onMoveCategory,
  onToggleCategoryActive,
  onViewCategoryProducts,
  onRequestDeleteCategory,
}: AdminCategoriesPanelProps) {
  const { ta } = useAdminI18n();
  const { locale } = useI18n();

  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-3.5 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">{ta("tabCategories")}</h2>
          <p className="text-xs text-muted-foreground">
            {ta("categoriesCount", { count: categories.length })}
          </p>
        </div>
        <Button type="button" size="sm" className="h-10 rounded-xl px-3.5" onClick={onAddCategory}>
          <Plus className="h-4 w-4" />
          {ta("addCategory")}
        </Button>
      </div>

      <div className="mt-4 divide-y divide-border">
        {categories.map((category, index) => (
          <div
            key={category.id}
            className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-extrabold text-muted-foreground">
                #{index + 1}
              </span>
              <ProductImage
                src={category.image ? resolveProductImage(category.image) : ""}
                alt={category.name}
                width={44}
                height={44}
                className="h-11 w-11 shrink-0 rounded-lg border border-border/60 object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-sm font-bold text-foreground">
                    {localizeCategoryName(category.id, category.name, locale)}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      category.isActive
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {category.isActive ? ta("categoryActiveLabel") : ta("categoryHiddenLabel")}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {ta("categoryProductsCount", {
                    count: categoryProductCounts.get(category.id) ?? 0,
                  })}{" "}
                  · {category.id}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <Button
                type="button"
                size="icon"
                variant="outline"
                title={ta("categoryPinTop")}
                aria-label={`${ta("categoryPinTop")}: ${category.name}`}
                disabled={busy || previewReadOnly || index === 0}
                onClick={() => onMoveCategory(index, 0)}
                className="h-10 w-10 rounded-xl"
              >
                <ArrowUpToLine className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                title={ta("categoryMoveUp")}
                aria-label={`${ta("categoryMoveUp")}: ${category.name}`}
                disabled={busy || previewReadOnly || index === 0}
                onClick={() => onMoveCategory(index, index - 1)}
                className="h-10 w-10 rounded-xl"
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                title={ta("categoryMoveDown")}
                aria-label={`${ta("categoryMoveDown")}: ${category.name}`}
                disabled={busy || previewReadOnly || index === categories.length - 1}
                onClick={() => onMoveCategory(index, index + 1)}
                className="h-10 w-10 rounded-xl"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                title={ta("categoryToggleActive")}
                aria-label={`${ta("categoryToggleActive")}: ${category.name}`}
                aria-pressed={category.isActive}
                disabled={busy || previewReadOnly}
                onClick={() => onToggleCategoryActive(category)}
                className="h-10 w-10 rounded-xl"
              >
                {category.isActive ? (
                  <Eye className="h-4 w-4 text-primary" />
                ) : (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-10 rounded-xl px-3"
                onClick={() => onViewCategoryProducts(category.id)}
              >
                {ta("viewCategoryProducts")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-10 rounded-xl px-3"
                onClick={() => onEditCategory(category)}
              >
                {ta("edit")}
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label={ta("deleteTargetLabel", { name: category.name })}
                onClick={() => onRequestDeleteCategory(category)}
                disabled={busy || previewReadOnly}
                className="h-10 w-10 rounded-xl"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
