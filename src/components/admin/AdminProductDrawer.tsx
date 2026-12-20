import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Save,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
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
import { formatIqd, resolveProductImage, type Category } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import { localizeCategoryName, useI18n } from "@/lib/i18n";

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
  const { locale, direction, t } = useI18n();
  const [photoExpanded, setPhotoExpanded] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  const sessionKey = !productDraft ? null : productIsNew ? "__new__" : productDraft.id;
  const hasImage = Boolean(productDraft?.image);

  useEffect(() => {
    if (!sessionKey) return;
    setPhotoExpanded(sessionKey === "__new__" || !hasImage);
    setDetailsExpanded(false);
    // Reset only when opening a different product editor session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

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

  const currencyLabel = t("currencyIqd");
  const sheetSide = direction === "rtl" ? "left" : "right";

  return (
    <Sheet
      open={Boolean(productDraft)}
      onOpenChange={(open) => {
        if (!open) setProductDraft(null);
      }}
    >
      <SheetContent
        side={sheetSide}
        className="flex h-full w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <SheetHeader className="flex-none border-b border-border/70 bg-card px-4 py-3 pe-12 text-start sm:px-5">
          {productDraft ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-white p-0.5">
                {productDraft.image ? (
                  <ProductImage
                    src={resolveProductImage(productDraft.image)}
                    alt={productDraft.name || ta("selectedImageAlt")}
                    width={40}
                    height={40}
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                ) : (
                  <ImagePlus className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="truncate text-[15px] font-bold leading-snug">
                  {productIsNew ? ta("newProduct") : productDraft.name || ta("editProduct")}
                </SheetTitle>
                <div className="flex items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {formatIqd(productDraft.priceIqd || 0, locale)} {currencyLabel}
                  </span>
                  {productDraft.unit && <span>· {productDraft.unit}</span>}
                  {draftDiscountPercent !== null && (
                    <span className="rounded bg-secondary px-1 py-px text-[11px] font-bold text-primary">
                      -{draftDiscountPercent}%
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <SheetTitle>{ta("productDetails")}</SheetTitle>
          )}
          <SheetDescription className="sr-only">{ta("selectProductHint")}</SheetDescription>
        </SheetHeader>

        {productDraft && (
          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:px-5 sm:py-4">
              {/* Quick 1-tap visibility & featured toggles */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={productDraft.available}
                  onClick={() =>
                    setProductDraft((draft) =>
                      draft ? { ...draft, available: !draft.available } : draft,
                    )
                  }
                  className={`flex h-9.5 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    productDraft.available
                      ? "border-primary/35 bg-secondary text-primary"
                      : "border-border/80 bg-surface/60 text-muted-foreground"
                  }`}
                >
                  {productDraft.available ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  {productDraft.available ? ta("available") : ta("hidden")}
                </button>
                <button
                  type="button"
                  aria-pressed={productDraft.featured}
                  onClick={() =>
                    setProductDraft((draft) =>
                      draft ? { ...draft, featured: !draft.featured } : draft,
                    )
                  }
                  className={`flex h-9.5 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    productDraft.featured
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-border/80 bg-surface/60 text-muted-foreground"
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      productDraft.featured ? "fill-amber-400 text-amber-500" : ""
                    }`}
                  />
                  {ta("featuredBadge")}
                </button>
              </div>

              {/* Product Name */}
              <div className="space-y-1">
                <Label htmlFor="product-name" className="text-xs font-semibold">
                  {ta("productName")}
                </Label>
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
                  className="h-9.5 rounded-lg text-sm"
                />
              </div>

              {/* Price · Unit · Stock on one row */}
              <div className="grid grid-cols-[1.1fr_0.9fr_0.75fr] gap-2">
                <div className="space-y-1">
                  <Label htmlFor="product-price" className="truncate text-xs font-semibold">
                    {ta("priceIqd")}
                  </Label>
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
                    className="h-9.5 rounded-lg px-2.5 text-sm font-semibold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="product-unit" className="truncate text-xs font-semibold">
                    {ta("unit")}
                  </Label>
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
                    className="h-9.5 rounded-lg px-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="product-stock" className="truncate text-xs font-semibold">
                    {ta("spreadsheetStock")}
                  </Label>
                  <Input
                    id="product-stock"
                    type="number"
                    min="0"
                    step="1"
                    dir="ltr"
                    placeholder="∞"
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
                    className="h-9.5 rounded-lg px-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Category */}
              <div className="space-y-1">
                <Label htmlFor="product-category" className="text-xs font-semibold">
                  {ta("category")}
                </Label>
                <select
                  id="product-category"
                  className="h-9.5 w-full rounded-lg border border-input bg-white px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={productDraft.categoryId}
                  onChange={(event) =>
                    setProductDraft((draft) =>
                      draft ? { ...draft, categoryId: event.target.value } : draft,
                    )
                  }
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {localizeCategoryName(category.id, category.name, locale)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Compact inline Discount & Original Price strip */}
              <div className="rounded-xl border border-border/70 bg-surface/45 p-2.5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <Label
                    htmlFor="product-original-price"
                    className="text-xs font-semibold text-foreground"
                  >
                    {ta("originalPrice")}
                  </Label>
                  <div className="flex items-center gap-1.5">
                    {draftDiscountPercent !== null && (
                      <span className="rounded bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-white">
                        -{draftDiscountPercent}%
                      </span>
                    )}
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
                        className="inline-flex h-6 items-center gap-0.5 rounded px-1.5 text-[11px] font-semibold text-destructive hover:bg-rose-50"
                      >
                        <X className="h-3 w-3" />
                        {ta("clearDiscount")}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="product-original-price"
                    type="number"
                    min={productDraft.priceIqd}
                    step="1"
                    dir="ltr"
                    placeholder="—"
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
                    className="h-8.5 min-w-0 flex-1 rounded-lg bg-white px-2.5 text-xs tabular-nums"
                  />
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
                      className="h-8.5 shrink-0 rounded-lg border border-border/80 bg-white px-2 text-xs font-bold tabular-nums text-foreground transition-colors hover:border-primary/50 hover:bg-secondary hover:text-primary"
                    >
                      -{pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Collapsible Photo Upload */}
              <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
                <button
                  type="button"
                  aria-expanded={photoExpanded}
                  onClick={() => setPhotoExpanded((open) => !open)}
                  className="flex h-11 w-full items-center justify-between gap-2 px-3 text-start hover:bg-surface/40"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <ImagePlus className="h-4 w-4 text-primary" />
                    {ta("productImage")}
                  </span>
                  {photoExpanded ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
                {photoExpanded && (
                  <div className="border-t border-border/60 p-3">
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
                  </div>
                )}
              </div>

              {/* Collapsible Description, Variants & Slug */}
              <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
                <button
                  type="button"
                  aria-expanded={detailsExpanded}
                  onClick={() => setDetailsExpanded((open) => !open)}
                  className="flex h-11 w-full items-center justify-between gap-2 px-3 text-start hover:bg-surface/40"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <SlidersHorizontal className="h-4 w-4 text-primary" />
                    {ta("moreOptions")}
                    {productDraft.variants.length > 0 && (
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-primary">
                        {productDraft.variants.length}
                      </span>
                    )}
                  </span>
                  {detailsExpanded ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>

                {detailsExpanded && (
                  <div className="space-y-3 border-t border-border/60 p-3">
                    <div className="space-y-1">
                      <Label htmlFor="product-description" className="text-xs font-semibold">
                        {ta("description")}
                      </Label>
                      <Textarea
                        id="product-description"
                        value={productDraft.description}
                        onChange={(event) =>
                          setProductDraft((draft) =>
                            draft ? { ...draft, description: event.target.value } : draft,
                          )
                        }
                        rows={2}
                        className="rounded-lg text-sm"
                      />
                    </div>

                    <div className="space-y-2 rounded-lg border border-border/70 bg-surface/40 p-2.5">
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
                          className="h-8 shrink-0 rounded-lg text-xs"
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
                              className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-white p-2 sm:grid-cols-[1.1fr_1fr_1fr_0.8fr_auto]"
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
                                className="h-8.5 text-xs"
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
                                className="h-8.5 text-xs"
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
                                className="h-8.5 text-xs"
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
                                className="h-8.5 text-xs"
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
                                className="h-8.5 w-8.5 justify-self-end text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="product-id" className="text-xs font-semibold">
                        {ta("productId")}
                      </Label>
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
                        className="h-9 rounded-lg font-mono text-xs"
                      />
                      {!productIsNew && (
                        <p className="text-[11px] text-muted-foreground">{ta("idLockedHint")}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sticky bottom Save footer — always in thumb reach */}
            <div className="flex flex-none items-center gap-2 border-t border-border/80 bg-card/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
              <Button
                type="submit"
                className="h-10.5 flex-1 rounded-lg text-sm font-semibold"
                disabled={busy || imageUploading || previewReadOnly}
              >
                <Save className="h-4 w-4" />
                {ta("saveProduct")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10.5 rounded-lg px-4 text-sm"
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
