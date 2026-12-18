import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FolderPlus,
  LayoutDashboard,
  Minus,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ImageUpload } from "@/components/admin/ImageUpload";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  formatIqd,
  getDiscountPercentage,
  resolveProductImage,
  type Category,
  type Product,
  type ProductVariant,
} from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import {
  deleteCategory,
  deleteProduct,
  quickToggleCategoryActive,
  quickUpdateProductFlags,
  saveCategory,
  saveProduct,
} from "@/lib/admin.functions";
import {
  getAdminToken,
  getStoredAdminEditMode,
  setAdminToken,
  setStoredAdminEditMode,
  subscribeAdminSession,
} from "@/lib/admin-session";
import { storefrontQueryOptions } from "@/lib/catalog";
import { localizeCategoryName, localizeProductName, useI18n } from "@/lib/i18n";

type ProductDraft = Pick<
  Product,
  | "id"
  | "categoryId"
  | "name"
  | "unit"
  | "priceIqd"
  | "originalPriceIqd"
  | "description"
  | "image"
  | "available"
  | "stockQuantity"
  | "featured"
  | "sortOrder"
> & {
  variants: ProductVariant[];
};

interface PendingDelete {
  type: "product" | "category";
  id: string;
  name: string;
}

interface AdminEditContextValue {
  isAdmin: boolean;
  editMode: boolean;
  busyId: string | null;
  setEditMode: (enabled: boolean) => void;
  toggleEditMode: () => void;
  openProductEditor: (product: Product) => void;
  openNewProductEditor: (defaultCategoryId?: string) => void;
  openCategoryEditor: (category: Category) => void;
  openNewCategoryEditor: () => void;
  requestDeleteProduct: (product: Product) => void;
  requestDeleteCategory: (category: Category) => void;
  quickToggleProductFlag: (product: Product, field: "featured" | "available") => Promise<void>;
  quickToggleCategoryFlag: (category: Category) => Promise<void>;
}

const DEFAULT_CONTEXT: AdminEditContextValue = {
  isAdmin: false,
  editMode: false,
  busyId: null,
  setEditMode: () => {},
  toggleEditMode: () => {},
  openProductEditor: () => {},
  openNewProductEditor: () => {},
  openCategoryEditor: () => {},
  openNewCategoryEditor: () => {},
  requestDeleteProduct: () => {},
  requestDeleteCategory: () => {},
  quickToggleProductFlag: async () => {},
  quickToggleCategoryFlag: async () => {},
};

const AdminEditContext = createContext<AdminEditContextValue>(DEFAULT_CONTEXT);

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 110);
}

function makeUniqueSlug(base: string, existingIds: Set<string>): string {
  const clean = slugify(base) || `item-${Date.now().toString(36).slice(-4)}`;
  if (!existingIds.has(clean)) return clean;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${clean}-${i}`.slice(0, 120);
    if (!existingIds.has(candidate)) return candidate;
  }
  return `${clean}-${Date.now().toString(36).slice(-4)}`.slice(0, 120);
}

function isAuthErrorMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("sign in") ||
    normalized.includes("session") ||
    normalized.includes("unauthorized") ||
    normalized.includes("administrator")
  );
}

export function AdminEditProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { ta } = useAdminI18n();
  const { locale, direction, t } = useI18n();
  const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";

  const routeInfo = useRouterState({
    select: (state) => {
      const searchCategory = (state.location.search as { category?: unknown } | undefined)
        ?.category;
      return {
        pathname: state.location.pathname,
        activeCategoryFromUrl:
          typeof searchCategory === "string" && searchCategory.trim() ? searchCategory : undefined,
      };
    },
  });

  const [isAdmin, setIsAdmin] = useState(false);
  const [editMode, setEditModeState] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [moreProductOptions, setMoreProductOptions] = useState(false);

  const [productDraft, setProductDraft] = useState<ProductDraft | null>(null);
  const [productIsNew, setProductIsNew] = useState(false);
  const [productIdManual, setProductIdManual] = useState(false);

  const [categoryDraft, setCategoryDraft] = useState<Category | null>(null);
  const [categoryIsNew, setCategoryIsNew] = useState(false);
  const [categoryIdManual, setCategoryIdManual] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  useEffect(() => {
    const sync = () => {
      const hasToken = Boolean(getAdminToken());
      setIsAdmin(hasToken);
      setEditModeState(hasToken ? getStoredAdminEditMode() : false);
      if (!hasToken) {
        setProductDraft(null);
        setCategoryDraft(null);
        setPendingDelete(null);
      }
    };
    sync();
    return subscribeAdminSession(sync);
  }, []);

  const storefrontQuery = useQuery({
    ...storefrontQueryOptions,
    enabled: isAdmin,
  });

  const categories = useMemo(
    () => storefrontQuery.data?.categories ?? [],
    [storefrontQuery.data?.categories],
  );
  const products = useMemo(
    () => storefrontQuery.data?.products ?? [],
    [storefrontQuery.data?.products],
  );

  const setEditMode = useCallback(
    (enabled: boolean) => {
      if (!getAdminToken()) {
        setEditModeState(false);
        setStoredAdminEditMode(false);
        return;
      }
      setEditModeState(enabled);
      setStoredAdminEditMode(enabled);
      toast.success(enabled ? ta("storefrontEditOn") : ta("storefrontEditOff"));
    },
    [ta],
  );

  const toggleEditMode = useCallback(() => {
    setEditMode(!editMode);
  }, [editMode, setEditMode]);

  const invalidateCatalog = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["storefront"] }),
      queryClient.invalidateQueries({ queryKey: ["catalog-browser-products"] }),
      queryClient.invalidateQueries({ queryKey: ["favorite-products"] }),
      queryClient.invalidateQueries({ queryKey: ["header-search-suggestions"] }),
    ]);
  }, [queryClient]);

  const handleActionError = useCallback(
    (error: unknown) => {
      const message = error instanceof Error ? error.message : ta("genericError");
      if (isAuthErrorMessage(message)) {
        setAdminToken(null);
        toast.error(ta("sessionExpired"));
        return;
      }
      toast.error(message);
    },
    [ta],
  );

  const openProductEditor = useCallback((product: Product) => {
    setProductIsNew(false);
    setProductIdManual(true);
    setMoreProductOptions(false);
    setProductDraft({
      id: product.id,
      categoryId: product.categoryId,
      name: product.name,
      unit: product.unit,
      priceIqd: product.priceIqd,
      originalPriceIqd: product.originalPriceIqd ?? null,
      description: product.description,
      image: product.image,
      available: product.available,
      stockQuantity: product.stockQuantity,
      featured: product.featured,
      sortOrder: product.sortOrder,
      variants: product.variants ? [...product.variants] : [],
    });
  }, []);

  const openNewProductEditor = useCallback(
    (defaultCategoryId?: string) => {
      const fallbackCategoryId =
        defaultCategoryId ||
        routeInfo.activeCategoryFromUrl ||
        categories[0]?.id ||
        "fresh-produce";
      setProductIsNew(true);
      setProductIdManual(false);
      setMoreProductOptions(false);
      setProductDraft({
        id: "",
        categoryId: fallbackCategoryId,
        name: "",
        unit: "1 pcs",
        priceIqd: 1000,
        originalPriceIqd: null,
        description: "",
        image: "",
        available: true,
        stockQuantity: null,
        featured: false,
        sortOrder: (products.length + 1) * 10,
        variants: [],
      });
    },
    [categories, products.length, routeInfo.activeCategoryFromUrl],
  );

  const openCategoryEditor = useCallback((category: Category) => {
    setCategoryIsNew(false);
    setCategoryIdManual(true);
    setCategoryDraft({ ...category });
  }, []);

  const openNewCategoryEditor = useCallback(() => {
    setCategoryIsNew(true);
    setCategoryIdManual(false);
    setCategoryDraft({
      id: "",
      name: "",
      description: "",
      image: "",
      sortOrder: (categories.length + 1) * 10,
      isActive: true,
    });
  }, [categories.length]);

  const requestDeleteProduct = useCallback(
    (product: Product) => {
      setPendingDelete({
        type: "product",
        id: product.id,
        name: localizeProductName(product.id, product.name, locale),
      });
    },
    [locale],
  );

  const requestDeleteCategory = useCallback(
    (category: Category) => {
      setPendingDelete({
        type: "category",
        id: category.id,
        name: localizeCategoryName(category.id, category.name, locale),
      });
    },
    [locale],
  );

  const quickToggleProductFlag = useCallback(
    async (product: Product, field: "featured" | "available") => {
      if (previewReadOnly) {
        toast.info(ta("previewNoticeTitle"));
        return;
      }
      setBusyId(product.id);
      try {
        await quickUpdateProductFlags({
          data: {
            id: product.id,
            [field]: !product[field],
          },
        });
        await invalidateCatalog();
        toast.success(ta("quickUpdated"));
      } catch (error) {
        handleActionError(error);
      } finally {
        setBusyId(null);
      }
    },
    [handleActionError, invalidateCatalog, previewReadOnly, ta],
  );

  const quickToggleCategoryFlag = useCallback(
    async (category: Category) => {
      if (previewReadOnly) {
        toast.info(ta("previewNoticeTitle"));
        return;
      }
      setBusyId(category.id);
      try {
        const nextActive = !category.isActive;
        await quickToggleCategoryActive({
          data: {
            id: category.id,
            isActive: nextActive,
          },
        });
        await invalidateCatalog();
        toast.success(nextActive ? ta("categorySaved") : ta("categoryHiddenNotice"));
      } catch (error) {
        handleActionError(error);
      } finally {
        setBusyId(null);
      }
    },
    [handleActionError, invalidateCatalog, previewReadOnly, ta],
  );

  const handleSaveProductDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!productDraft) return;
    if (previewReadOnly) {
      toast.info(ta("previewNoticeTitle"));
      return;
    }

    const existingIds = new Set(products.map((item) => item.id));
    const resolvedId = productIsNew
      ? productIdManual && productDraft.id
        ? slugify(productDraft.id)
        : makeUniqueSlug(productDraft.name, existingIds)
      : productDraft.id;

    setSaving(true);
    try {
      await saveProduct({
        data: {
          ...productDraft,
          id: resolvedId,
          priceIqd: Math.max(0, Math.round(Number(productDraft.priceIqd) || 0)),
          originalPriceIqd:
            productDraft.originalPriceIqd === null || productDraft.originalPriceIqd === undefined
              ? null
              : Math.max(0, Math.round(Number(productDraft.originalPriceIqd) || 0)),
          stockQuantity:
            productDraft.stockQuantity === null || productDraft.stockQuantity === undefined
              ? null
              : Math.max(0, Math.round(Number(productDraft.stockQuantity) || 0)),
          sortOrder: Math.max(0, Math.round(Number(productDraft.sortOrder) || 0)),
          variants: productDraft.variants
            .filter((v) => v.unit.trim().length > 0)
            .map((v, index) => ({
              id: slugify(v.id || v.unit) || `opt-${index + 1}`,
              unit: v.unit.trim(),
              priceIqd: Math.max(0, Math.round(Number(v.priceIqd) || 0)),
              originalPriceIqd:
                v.originalPriceIqd === null || v.originalPriceIqd === undefined
                  ? null
                  : Math.max(0, Math.round(Number(v.originalPriceIqd) || 0)),
              stockQuantity:
                v.stockQuantity === null || v.stockQuantity === undefined
                  ? null
                  : Math.max(0, Math.round(Number(v.stockQuantity) || 0)),
            })),
        },
      });
      setProductDraft(null);
      await invalidateCatalog();
      toast.success(ta("productSaved"));
    } catch (error) {
      handleActionError(error);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategoryDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!categoryDraft) return;
    if (previewReadOnly) {
      toast.info(ta("previewNoticeTitle"));
      return;
    }

    const existingIds = new Set(categories.map((item) => item.id));
    const resolvedId = categoryIsNew
      ? categoryIdManual && categoryDraft.id
        ? slugify(categoryDraft.id)
        : makeUniqueSlug(categoryDraft.name, existingIds)
      : categoryDraft.id;

    setSaving(true);
    try {
      await saveCategory({
        data: {
          ...categoryDraft,
          id: resolvedId,
          sortOrder: Math.max(0, Math.round(Number(categoryDraft.sortOrder) || 0)),
        },
      });
      const wasActive = categoryDraft.isActive;
      setCategoryDraft(null);
      await invalidateCatalog();
      toast.success(wasActive ? ta("categorySaved") : ta("categoryHiddenNotice"));
    } catch (error) {
      handleActionError(error);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    if (previewReadOnly) {
      toast.info(ta("previewNoticeTitle"));
      setPendingDelete(null);
      return;
    }

    setSaving(true);
    try {
      if (pendingDelete.type === "product") {
        await deleteProduct({ data: { id: pendingDelete.id } });
        if (productDraft?.id === pendingDelete.id) {
          setProductDraft(null);
        }
        toast.success(ta("productDeleted"));
      } else {
        await deleteCategory({ data: { id: pendingDelete.id } });
        if (categoryDraft?.id === pendingDelete.id) {
          setCategoryDraft(null);
        }
        toast.success(ta("categoryDeleted"));
      }
      setPendingDelete(null);
      await invalidateCatalog();
    } catch (error) {
      handleActionError(error);
    } finally {
      setSaving(false);
    }
  };

  const showFloatingBar = isAdmin && routeInfo.pathname !== "/admin";
  const draftDiscountPercent =
    productDraft &&
    productDraft.originalPriceIqd !== null &&
    productDraft.originalPriceIqd > productDraft.priceIqd
      ? getDiscountPercentage({
          priceIqd: productDraft.priceIqd,
          originalPriceIqd: productDraft.originalPriceIqd,
        })
      : null;

  const sheetSide = direction === "rtl" ? "left" : "right";

  return (
    <AdminEditContext.Provider
      value={{
        isAdmin,
        editMode,
        busyId,
        setEditMode,
        toggleEditMode,
        openProductEditor,
        openNewProductEditor,
        openCategoryEditor,
        openNewCategoryEditor,
        requestDeleteProduct,
        requestDeleteCategory,
        quickToggleProductFlag,
        quickToggleCategoryFlag,
      }}
    >
      {children}

      {showFloatingBar && (
        <aside
          aria-label={ta("storefrontEditMode")}
          className="fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-3 pointer-events-none lg:inset-x-auto lg:end-4 lg:bottom-4 lg:justify-end lg:px-0"
        >
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-primary/25 bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(12,45,19,0.18)] backdrop-blur-xl">
            <button
              type="button"
              onClick={toggleEditMode}
              aria-pressed={editMode}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition-all sm:px-3.5 ${
                editMode
                  ? "bg-primary text-white shadow-xs"
                  : "bg-secondary text-primary hover:bg-primary/15"
              }`}
            >
              {editMode ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
              <span>{editMode ? ta("storefrontEditOn") : ta("storefrontEditOff")}</span>
            </button>

            <button
              type="button"
              onClick={() => openNewProductEditor(routeInfo.activeCategoryFromUrl)}
              className="inline-flex h-9 items-center gap-1 rounded-full border border-border/80 bg-surface px-2.5 text-xs font-bold text-foreground transition-colors hover:border-primary/40 hover:text-primary sm:px-3"
            >
              <Plus className="h-3.5 w-3.5 text-primary" />
              <span>{ta("addProduct")}</span>
            </button>

            {editMode && (
              <button
                type="button"
                onClick={openNewCategoryEditor}
                className="hidden h-9 items-center gap-1 rounded-full border border-border/80 bg-surface px-3 text-xs font-bold text-foreground transition-colors hover:border-primary/40 hover:text-primary sm:inline-flex"
              >
                <FolderPlus className="h-3.5 w-3.5 text-primary" />
                <span>{ta("addCategory")}</span>
              </button>
            )}

            <Link
              to="/admin"
              title={ta("title")}
              aria-label={ta("title")}
              className="inline-flex h-9 items-center gap-1 rounded-full border border-border/80 bg-white px-2.5 text-xs font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{ta("storefrontAdminPanel")}</span>
            </Link>
          </div>
        </aside>
      )}

      <Sheet
        open={Boolean(productDraft)}
        onOpenChange={(open) => {
          if (!open) setProductDraft(null);
        }}
      >
        <SheetContent side={sheetSide} className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="text-start">
            <SheetTitle>
              {productDraft
                ? productIsNew
                  ? ta("newProduct")
                  : ta("editProduct")
                : ta("productDetails")}
            </SheetTitle>
            <SheetDescription className="sr-only">{ta("selectProductHint")}</SheetDescription>
          </SheetHeader>

          {productDraft && (
            <form onSubmit={handleSaveProductDraft} className="mt-4 space-y-3.5 pb-6">
              {productDraft.image && (
                <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-surface p-2.5">
                  <ProductImage
                    src={resolveProductImage(productDraft.image)}
                    alt={productDraft.name || ta("selectedImageAlt")}
                    width={64}
                    height={64}
                    className="h-14 w-14 shrink-0 rounded-xl bg-white object-cover shadow-2xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-foreground">
                      {productDraft.name || ta("newProduct")}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-extrabold tabular-nums text-primary">
                        {formatIqd(productDraft.priceIqd || 0, locale)} {t("currencyIqd")}
                      </span>
                      <span className="text-muted-foreground">
                        · {productDraft.unit || "1 pcs"}
                      </span>
                      {draftDiscountPercent !== null && (
                        <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                          -{draftDiscountPercent}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <ImageUpload
                value={productDraft.image}
                onChange={(image) =>
                  setProductDraft((draft) => (draft ? { ...draft, image } : draft))
                }
                folder="products"
                label={ta("productImage")}
                disabled={saving}
                onUploadingChange={setImageUploading}
              />

              <div className="space-y-1">
                <Label htmlFor="sf-product-name">{ta("productName")}</Label>
                <Input
                  id="sf-product-name"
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

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="sf-product-price">{ta("priceIqd")}</Label>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="-250 IQD"
                      onClick={() =>
                        setProductDraft((draft) =>
                          draft
                            ? { ...draft, priceIqd: Math.max(0, (draft.priceIqd || 0) - 250) }
                            : draft,
                        )
                      }
                      className="h-10 w-9 shrink-0"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <Input
                      id="sf-product-price"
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
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="+250 IQD"
                      onClick={() =>
                        setProductDraft((draft) =>
                          draft ? { ...draft, priceIqd: (draft.priceIqd || 0) + 250 } : draft,
                        )
                      }
                      className="h-10 w-9 shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sf-product-unit">{ta("unit")}</Label>
                  <Input
                    id="sf-product-unit"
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

              <div className="space-y-1">
                <Label htmlFor="sf-product-category">{ta("category")}</Label>
                <select
                  id="sf-product-category"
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
                      {localizeCategoryName(category.id, category.name, locale)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={productDraft.available}
                  onClick={() =>
                    setProductDraft((draft) =>
                      draft ? { ...draft, available: !draft.available } : draft,
                    )
                  }
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-colors ${
                    productDraft.available
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                      : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  {productDraft.available ? (
                    <Eye className="h-4 w-4 text-primary" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                  {ta("availableForOrder")}
                </button>

                <button
                  type="button"
                  aria-pressed={productDraft.featured}
                  onClick={() =>
                    setProductDraft((draft) =>
                      draft ? { ...draft, featured: !draft.featured } : draft,
                    )
                  }
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-colors ${
                    productDraft.featured
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  <Star
                    className={`h-4 w-4 ${
                      productDraft.featured ? "fill-amber-400 text-amber-500" : ""
                    }`}
                  />
                  {ta("featuredProduct")}
                </button>
              </div>

              <div className="space-y-1.5 rounded-xl border border-border/70 bg-surface/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="sf-product-original-price" className="text-xs">
                    {ta("originalPrice")}
                  </Label>
                  {draftDiscountPercent !== null && (
                    <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                      -{draftDiscountPercent}%
                    </span>
                  )}
                </div>
                <Input
                  id="sf-product-original-price"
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
                      className="h-7 rounded-full border border-border bg-white px-2.5 text-[11px] font-bold text-foreground hover:border-primary/50 hover:text-primary"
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
                      className="h-7 rounded-full border border-destructive/30 bg-white px-2.5 text-[11px] font-semibold text-destructive hover:bg-destructive/10"
                    >
                      {ta("clearDiscount")}
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-border/70">
                <button
                  type="button"
                  onClick={() => setMoreProductOptions((prev) => !prev)}
                  aria-expanded={moreProductOptions}
                  className="flex h-10 w-full items-center justify-between px-3 text-xs font-bold text-muted-foreground hover:text-foreground"
                >
                  <span>{ta("moreOptions")}</span>
                  {moreProductOptions ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {moreProductOptions && (
                  <div className="space-y-3 border-t border-border/70 p-3">
                    {productIsNew && (
                      <div className="space-y-1">
                        <Label htmlFor="sf-product-id">{ta("productId")}</Label>
                        <Input
                          id="sf-product-id"
                          dir="ltr"
                          value={productDraft.id}
                          onChange={(event) => {
                            setProductIdManual(true);
                            setProductDraft((draft) =>
                              draft ? { ...draft, id: slugify(event.target.value) } : draft,
                            );
                          }}
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="sf-product-stock">{ta("stockQuantity")}</Label>
                        <Input
                          id="sf-product-stock"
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
                      <div className="space-y-1">
                        <Label htmlFor="sf-product-sort">{ta("sortOrder")}</Label>
                        <Input
                          id="sf-product-sort"
                          type="number"
                          min="0"
                          step="1"
                          dir="ltr"
                          value={productDraft.sortOrder}
                          onChange={(event) =>
                            setProductDraft((draft) =>
                              draft
                                ? { ...draft, sortOrder: Number(event.target.value) || 0 }
                                : draft,
                            )
                          }
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sf-product-description">{ta("description")}</Label>
                      <Textarea
                        id="sf-product-description"
                        rows={2}
                        value={productDraft.description}
                        onChange={(event) =>
                          setProductDraft((draft) =>
                            draft ? { ...draft, description: event.target.value } : draft,
                          )
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  type="submit"
                  className="h-11 flex-1"
                  disabled={saving || imageUploading || previewReadOnly}
                >
                  <Save className="h-4 w-4" />
                  {ta("saveProduct")}
                </Button>
                {!productIsNew && (
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={ta("deleteTargetLabel", { name: productDraft.name })}
                    disabled={saving || previewReadOnly}
                    onClick={() =>
                      setPendingDelete({
                        type: "product",
                        id: productDraft.id,
                        name: productDraft.name,
                      })
                    }
                    className="h-11 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>

      <Sheet
        open={Boolean(categoryDraft)}
        onOpenChange={(open) => {
          if (!open) setCategoryDraft(null);
        }}
      >
        <SheetContent side={sheetSide} className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader className="text-start">
            <SheetTitle>
              {categoryDraft
                ? categoryIsNew
                  ? ta("newCategory")
                  : ta("editCategory")
                : ta("categoryDetails")}
            </SheetTitle>
            <SheetDescription className="sr-only">{ta("categoryHelpText")}</SheetDescription>
          </SheetHeader>

          {categoryDraft && (
            <form onSubmit={handleSaveCategoryDraft} className="mt-4 space-y-3.5 pb-6">
              <ImageUpload
                value={categoryDraft.image}
                onChange={(image) =>
                  setCategoryDraft((draft) => (draft ? { ...draft, image } : draft))
                }
                folder="categories"
                label={ta("categoryImage")}
                disabled={saving}
                onUploadingChange={setImageUploading}
              />

              <div className="space-y-1">
                <Label htmlFor="sf-category-name">{ta("categoryName")}</Label>
                <Input
                  id="sf-category-name"
                  required
                  minLength={2}
                  value={categoryDraft.name}
                  onChange={(event) => {
                    const nextName = event.target.value;
                    setCategoryDraft((draft) =>
                      draft
                        ? {
                            ...draft,
                            name: nextName,
                            id: categoryIsNew && !categoryIdManual ? slugify(nextName) : draft.id,
                          }
                        : draft,
                    );
                  }}
                />
              </div>

              {categoryIsNew && (
                <div className="space-y-1">
                  <Label htmlFor="sf-category-id">{ta("categoryId")}</Label>
                  <Input
                    id="sf-category-id"
                    dir="ltr"
                    value={categoryDraft.id}
                    onChange={(event) => {
                      setCategoryIdManual(true);
                      setCategoryDraft((draft) =>
                        draft ? { ...draft, id: slugify(event.target.value) } : draft,
                      );
                    }}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="sf-category-sort">{ta("sortOrder")}</Label>
                  <Input
                    id="sf-category-sort"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={categoryDraft.sortOrder}
                    onChange={(event) =>
                      setCategoryDraft((draft) =>
                        draft ? { ...draft, sortOrder: Number(event.target.value) || 0 } : draft,
                      )
                    }
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    aria-pressed={categoryDraft.isActive}
                    onClick={() =>
                      setCategoryDraft((draft) =>
                        draft ? { ...draft, isActive: !draft.isActive } : draft,
                      )
                    }
                    className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-md border text-xs font-bold transition-colors ${
                      categoryDraft.isActive
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-border bg-surface text-muted-foreground"
                    }`}
                  >
                    {categoryDraft.isActive ? (
                      <Eye className="h-4 w-4 text-primary" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                    {categoryDraft.isActive ? ta("categoryActiveLabel") : ta("categoryHiddenLabel")}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="sf-category-description">{ta("description")}</Label>
                <Textarea
                  id="sf-category-description"
                  rows={2}
                  value={categoryDraft.description}
                  onChange={(event) =>
                    setCategoryDraft((draft) =>
                      draft ? { ...draft, description: event.target.value } : draft,
                    )
                  }
                />
              </div>

              {!categoryIsNew && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const targetId = categoryDraft.id;
                    setCategoryDraft(null);
                    openNewProductEditor(targetId);
                  }}
                  className="h-10 w-full justify-center gap-1.5 rounded-xl border-dashed border-primary/40 text-xs font-bold text-primary hover:bg-secondary/60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {ta("addProductHere")}
                </Button>
              )}

              <div className="flex gap-2 pt-1">
                <Button
                  type="submit"
                  className="h-11 flex-1"
                  disabled={saving || imageUploading || previewReadOnly}
                >
                  <Save className="h-4 w-4" />
                  {ta("saveCategory")}
                </Button>
                {!categoryIsNew && (
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={ta("deleteTargetLabel", { name: categoryDraft.name })}
                    disabled={saving || previewReadOnly}
                    onClick={() =>
                      setPendingDelete({
                        type: "category",
                        id: categoryDraft.id,
                        name: categoryDraft.name,
                      })
                    }
                    className="h-11 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.type === "category"
                ? ta("deleteCategoryTitle")
                : ta("deleteProductTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? pendingDelete.type === "category"
                  ? ta("deleteCategoryDescription", { name: pendingDelete.name })
                  : ta("deleteProductDescription", { name: pendingDelete.name })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>{ta("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void confirmDelete()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {ta("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminEditContext.Provider>
  );
}

export function useAdminEdit() {
  return useContext(AdminEditContext);
}
