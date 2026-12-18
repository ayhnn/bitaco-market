import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { slugify, type ProductDraft } from "@/components/admin/admin-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { Category } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";

interface AdminProductDrawerProps {
  productDraft: ProductDraft | null;
  setProductDraft: Dispatch<SetStateAction<ProductDraft | null>>;
  productIsNew: boolean;
  productIdManual: boolean;
  setProductIdManual: (value: boolean) => void;
  categories: Category[];
  busy: boolean;
  imageUploading: boolean;
  setImageUploading: (uploading: boolean) => void;
  previewReadOnly: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AdminProductDrawer({
  productDraft,
  setProductDraft,
  productIsNew,
  productIdManual,
  setProductIdManual,
  categories,
  busy,
  imageUploading,
  setImageUploading,
  previewReadOnly,
  onSubmit,
}: AdminProductDrawerProps) {
  const { ta } = useAdminI18n();

  const draftDiscountPercent =
    productDraft &&
    productDraft.originalPriceIqd !== null &&
    productDraft.originalPriceIqd > productDraft.priceIqd
      ? Math.max(
          1,
          Math.round(
            ((productDraft.originalPriceIqd - productDraft.priceIqd) /
              productDraft.originalPriceIqd) *
              100,
          ),
        )
      : null;

  return (
    <Sheet
      open={Boolean(productDraft)}
      onOpenChange={(open) => {
        if (!open) setProductDraft(null);
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="text-start">
          <SheetTitle>
            {productDraft
              ? productIsNew
                ? ta("newProduct")
                : ta("editProduct")
              : ta("productDetails")}
          </SheetTitle>
          <SheetDescription>{ta("selectProductHint")}</SheetDescription>
        </SheetHeader>

        {productDraft && (
          <form onSubmit={onSubmit} className="mt-5 space-y-3.5 pb-6">
            <div className="space-y-1">
              <Label htmlFor="product-name">{ta("productName")}</Label>
              <Input
                id="product-name"
                required
                minLength={2}
                value={productDraft.name}
                onChange={(event) => {
                  const nextName = event.target.value;
                  setProductDraft((draft) =>
                    draft
                      ? {
                          ...draft,
                          name: nextName,
                          id: productIsNew && !productIdManual ? slugify(nextName) : draft.id,
                        }
                      : draft,
                  );
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="product-id">{ta("productId")}</Label>
              <Input
                id="product-id"
                required
                dir="ltr"
                readOnly={!productIsNew}
                disabled={!productIsNew}
                value={productDraft.id}
                onChange={(event) => {
                  setProductIdManual(true);
                  setProductDraft((draft) =>
                    draft ? { ...draft, id: slugify(event.target.value) } : draft,
                  );
                }}
              />
              {!productIsNew && (
                <p className="text-xs text-muted-foreground">{ta("idLockedHint")}</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="product-price">{ta("priceIqd")}</Label>
                <Input
                  id="product-price"
                  type="number"
                  min="0"
                  step="1"
                  required
                  dir="ltr"
                  value={productDraft.priceIqd}
                  onChange={(event) =>
                    setProductDraft((draft) =>
                      draft ? { ...draft, priceIqd: Number(event.target.value) } : draft,
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="product-unit">{ta("unit")}</Label>
                <Input
                  id="product-unit"
                  required
                  value={productDraft.unit}
                  onChange={(event) =>
                    setProductDraft((draft) =>
                      draft ? { ...draft, unit: event.target.value } : draft,
                    )
                  }
                  placeholder={ta("unitPlaceholder")}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-original-price">{ta("originalPrice")}</Label>
                {draftDiscountPercent !== null && (
                  <span className="rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
                    -{draftDiscountPercent}%
                  </span>
                )}
              </div>
              <Input
                id="product-original-price"
                type="number"
                min={productDraft.priceIqd}
                step="1"
                dir="ltr"
                value={productDraft.originalPriceIqd ?? ""}
                onChange={(event) =>
                  setProductDraft((draft) =>
                    draft
                      ? {
                          ...draft,
                          originalPriceIqd:
                            event.target.value === "" ? null : Number(event.target.value),
                        }
                      : draft,
                  )
                }
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-muted-foreground">
                  {ta("quickDiscountPresets")}:
                </span>
                {[10, 15, 20, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() =>
                      setProductDraft((draft) => {
                        if (!draft) return draft;
                        const basePrice = Math.max(
                          draft.priceIqd,
                          draft.originalPriceIqd ?? draft.priceIqd,
                        );
                        if (basePrice <= 0) return draft;
                        const nextSale = Math.max(
                          0,
                          Math.round((basePrice * (100 - pct)) / 100 / 50) * 50,
                        );
                        return {
                          ...draft,
                          originalPriceIqd: basePrice,
                          priceIqd: nextSale < basePrice ? nextSale : Math.max(0, basePrice - 50),
                        };
                      })
                    }
                    className="h-8 rounded-full border border-border bg-surface px-3 text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    -{pct}%
                  </button>
                ))}
                {productDraft.originalPriceIqd !== null && (
                  <button
                    type="button"
                    onClick={() =>
                      setProductDraft((draft) =>
                        draft
                          ? {
                              ...draft,
                              priceIqd: Math.max(
                                draft.priceIqd,
                                draft.originalPriceIqd ?? draft.priceIqd,
                              ),
                              originalPriceIqd: null,
                            }
                          : draft,
                      )
                    }
                    className="h-8 rounded-full border border-destructive/30 px-3 text-xs font-semibold text-destructive hover:bg-destructive/10"
                  >
                    {ta("clearDiscount")}
                  </button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{ta("originalPriceHint")}</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="product-category">{ta("category")}</Label>
              <select
                id="product-category"
                className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground"
                value={productDraft.categoryId}
                onChange={(event) =>
                  setProductDraft((draft) =>
                    draft ? { ...draft, categoryId: event.target.value } : draft,
                  )
                }
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="product-description">{ta("description")}</Label>
              <Textarea
                id="product-description"
                value={productDraft.description}
                onChange={(event) =>
                  setProductDraft((draft) =>
                    draft ? { ...draft, description: event.target.value } : draft,
                  )
                }
                rows={3}
              />
            </div>
            <ImageUpload
              value={productDraft.image}
              onChange={(image) =>
                setProductDraft((draft) => (draft ? { ...draft, image } : draft))
              }
              folder="products"
              label={ta("productImage")}
              disabled={busy}
              onUploadingChange={setImageUploading}
            />
            <div className="space-y-1">
              <Label htmlFor="product-stock">{ta("stockQuantity")}</Label>
              <Input
                id="product-stock"
                type="number"
                min="0"
                step="1"
                dir="ltr"
                value={productDraft.stockQuantity ?? ""}
                onChange={(event) =>
                  setProductDraft((draft) =>
                    draft
                      ? {
                          ...draft,
                          stockQuantity:
                            event.target.value === "" ? null : Number(event.target.value),
                        }
                      : draft,
                  )
                }
              />
            </div>
            <div className="space-y-2 rounded-lg border border-border/80 bg-surface/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-foreground">{ta("variantsTitle")}</p>
                  <p className="text-[11px] text-muted-foreground">{ta("variantsHint")}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={productDraft.variants.length >= 12}
                  onClick={() =>
                    setProductDraft((draft) =>
                      draft
                        ? {
                            ...draft,
                            variants: [
                              ...draft.variants,
                              {
                                id: `opt-${draft.variants.length + 1}`,
                                unit: "",
                                priceIqd: draft.priceIqd,
                                originalPriceIqd: draft.originalPriceIqd ?? null,
                                stockQuantity: null,
                              },
                            ],
                          }
                        : draft,
                    )
                  }
                  className="h-9 shrink-0 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {ta("addVariant")}
                </Button>
              </div>

              {productDraft.variants.length > 0 && (
                <div className="space-y-2 pt-1">
                  {productDraft.variants.map((variant, index) => (
                    <div
                      key={`${index}-${variant.id}`}
                      className="grid grid-cols-2 gap-2 rounded-md border border-border bg-white p-2 sm:grid-cols-[1.1fr_1fr_1fr_0.8fr_auto]"
                    >
                      <Input
                        value={variant.unit}
                        placeholder={ta("variantUnitPlaceholder")}
                        aria-label={`${ta("unit")} ${index + 1}`}
                        onChange={(event) => {
                          const nextUnit = event.target.value;
                          setProductDraft((draft) =>
                            draft
                              ? {
                                  ...draft,
                                  variants: draft.variants.map((item, i) =>
                                    i === index
                                      ? {
                                          ...item,
                                          unit: nextUnit,
                                          id: slugify(nextUnit) || `option-${index + 1}`,
                                        }
                                      : item,
                                  ),
                                }
                              : draft,
                          );
                        }}
                        className="h-9 text-xs"
                      />
                      <Input
                        type="number"
                        min={0}
                        step={50}
                        dir="ltr"
                        placeholder={ta("priceIqd")}
                        aria-label={`${ta("priceIqd")} ${index + 1}`}
                        value={variant.priceIqd}
                        onChange={(event) => {
                          const val = Math.max(0, Number(event.target.value) || 0);
                          setProductDraft((draft) =>
                            draft
                              ? {
                                  ...draft,
                                  variants: draft.variants.map((item, i) =>
                                    i === index ? { ...item, priceIqd: val } : item,
                                  ),
                                }
                              : draft,
                          );
                        }}
                        className="h-9 text-xs"
                      />
                      <Input
                        type="number"
                        min={0}
                        step={50}
                        dir="ltr"
                        placeholder={ta("spreadsheetOriginalPrice")}
                        aria-label={`${ta("originalPrice")} ${index + 1}`}
                        value={variant.originalPriceIqd ?? ""}
                        onChange={(event) => {
                          const raw = event.target.value.trim();
                          const val = raw === "" ? null : Math.max(0, Number(raw) || 0);
                          setProductDraft((draft) =>
                            draft
                              ? {
                                  ...draft,
                                  variants: draft.variants.map((item, i) =>
                                    i === index ? { ...item, originalPriceIqd: val } : item,
                                  ),
                                }
                              : draft,
                          );
                        }}
                        className="h-9 text-xs"
                      />
                      <Input
                        type="number"
                        min={0}
                        step={1}
                        dir="ltr"
                        placeholder={ta("spreadsheetStock")}
                        aria-label={`${ta("spreadsheetStock")} ${index + 1}`}
                        value={variant.stockQuantity ?? ""}
                        onChange={(event) => {
                          const raw = event.target.value.trim();
                          const val = raw === "" ? null : Math.max(0, Number(raw) || 0);
                          setProductDraft((draft) =>
                            draft
                              ? {
                                  ...draft,
                                  variants: draft.variants.map((item, i) =>
                                    i === index ? { ...item, stockQuantity: val } : item,
                                  ),
                                }
                              : draft,
                          );
                        }}
                        className="h-9 text-xs"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={ta("variantRemove")}
                        onClick={() =>
                          setProductDraft((draft) =>
                            draft
                              ? {
                                  ...draft,
                                  variants: draft.variants.filter((_, i) => i !== index),
                                }
                              : draft,
                          )
                        }
                        className="h-9 w-9 justify-self-end text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={productDraft.available}
                onChange={(event) =>
                  setProductDraft((draft) =>
                    draft ? { ...draft, available: event.target.checked } : draft,
                  )
                }
                className="h-4 w-4 accent-primary"
              />
              {ta("availableForOrder")}
            </label>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={productDraft.featured}
                onChange={(event) =>
                  setProductDraft((draft) =>
                    draft ? { ...draft, featured: event.target.checked } : draft,
                  )
                }
                className="h-4 w-4 accent-primary"
              />
              {ta("featuredProduct")}
            </label>
            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                className="h-11 flex-1"
                disabled={busy || imageUploading || previewReadOnly}
              >
                <Save className="h-4 w-4" />
                {ta("saveProduct")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setProductDraft(null)}
              >
                {ta("closeEditor")}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
