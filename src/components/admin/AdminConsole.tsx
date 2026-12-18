import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Flame,
  Image,
  KeyRound,
  LayoutGrid,
  List,
  LogOut,
  Package,
  PauseCircle,
  Pencil,
  Percent,
  Plus,
  Save,
  Search,
  Settings,
  Sparkles,
  Star,
  Store,
  Table2,
  Trash2,
  Truck,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { BulkProductImport } from "@/components/admin/BulkProductImport";
import { BulkSpreadsheetEditor } from "@/components/admin/BulkSpreadsheetEditor";
import { DiscountManager } from "@/components/admin/DiscountManager";
import { HeroBannerManager } from "@/components/admin/HeroBannerManager";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { PopularProductsManager } from "@/components/admin/PopularProductsManager";
import { PromoOfferManager } from "@/components/admin/PromoOfferManager";
import { PromoPosterGenerator } from "@/components/admin/PromoPosterGenerator";
import { R2ImageSync } from "@/components/admin/R2ImageSync";
import { R2MediaCleaner } from "@/components/admin/R2MediaCleaner";
import { SalesOrdersManager } from "@/components/admin/SalesOrdersManager";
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
  type StoreSettings,
} from "@/data/products";
import { useAdminEdit } from "@/lib/admin-edit";
import { useAdminI18n } from "@/lib/admin-i18n";
import {
  bulkManageProducts,
  changeAdminPassword,
  deleteCategory,
  deleteProduct,
  deleteR2ImageObjects,
  getAdminData,
  getAdminSetup,
  quickToggleCategoryActive,
  quickUpdateProductFlags,
  reorderCategories,
  saveCategory,
  saveProduct,
  saveSettings,
  setupAdminCredentials,
  signInAdmin,
  updateProductImagePath,
} from "@/lib/admin.functions";
import { getAdminToken, setAdminToken, uploadAdminImage } from "@/lib/admin-session";
import { localizeCategoryName, localizeProductName, useI18n } from "@/lib/i18n";
import { normalizeProductImage } from "@/lib/image-processing";

type Section =
  "products" | "popular" | "orders" | "discounts" | "categories" | "banners" | "settings";
type ProductStatusFilter = "all" | "discounted" | "featured" | "low-stock" | "unavailable";
type AdminData = Awaited<ReturnType<typeof getAdminData>>;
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

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

export function AdminConsole() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { setEditMode } = useAdminEdit();
  const { ta } = useAdminI18n();
  const { locale, t } = useI18n();
  const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";

  const messageOf = useCallback(
    (error: unknown) => (error instanceof Error ? error.message : ta("genericError")),
    [ta],
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [section, setSection] = useState<Section>("products");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [studioBusy, setStudioBusy] = useState(false);
  const [studioProgress, setStudioProgress] = useState("");
  const [studioTotal, setStudioTotal] = useState(0);
  const [studioRemoveBackground, setStudioRemoveBackground] = useState(true);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [authError, setAuthError] = useState("");

  const [productDraft, setProductDraft] = useState<ProductDraft | null>(null);
  const [productIsNew, setProductIsNew] = useState(false);
  const [productIdManual, setProductIdManual] = useState(false);

  const [categoryDraft, setCategoryDraft] = useState<Category | null>(null);
  const [categoryIsNew, setCategoryIsNew] = useState(false);
  const [categoryIdManual, setCategoryIdManual] = useState(false);

  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);
  const [productViewMode, setProductViewMode] = useState<"list" | "spreadsheet">("list");
  const [productQuery, setProductQuery] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("");
  const [productStatusFilter, setProductStatusFilter] = useState<ProductStatusFilter>("all");
  const [adminVisibleCount, setAdminVisibleCount] = useState(60);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkTargetCategoryId, setBulkTargetCategoryId] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  useEffect(() => {
    setAdminVisibleCount(60);
  }, [productQuery, productCategoryFilter, productStatusFilter]);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [setupMode, setSetupMode] = useState<"env" | "claimed" | "unclaimed">("env");

  const invalidateStorefrontQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["storefront"] }),
      queryClient.invalidateQueries({ queryKey: ["catalog-browser-products"] }),
      queryClient.invalidateQueries({ queryKey: ["favorite-products"] }),
      queryClient.invalidateQueries({ queryKey: ["header-search-suggestions"] }),
    ]);
  }, [queryClient]);

  const refreshAdminData = useCallback(async () => {
    const result = await getAdminData();
    if (!result.isAdmin || !result.settings) {
      throw new Error(ta("notAdminError"));
    }
    setAdminData(result);
    setSettingsDraft(result.settings);
    setBulkTargetCategoryId((prev) =>
      prev && result.categories.some((c) => c.id === prev)
        ? prev
        : (result.categories[0]?.id ?? ""),
    );
    setSelectedProductIds((prev) => {
      const valid = new Set(result.products.map((p) => p.id));
      const next = prev.filter((id) => valid.has(id));
      return next.length === prev.length ? prev : next;
    });
    await invalidateStorefrontQueries();
  }, [invalidateStorefrontQueries, ta]);

  const categoryProductCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of adminData?.products ?? []) {
      counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [adminData?.products]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(async () => {
        const status = await getAdminSetup();
        if (!active) return;
        setSetupMode(status.mode);
        if (status.allowedEmailHint) {
          setEmail((prev) => prev || status.allowedEmailHint || "");
        }
        if (getAdminToken()) {
          await refreshAdminData();
        }
      })
      .catch((sessionError) => {
        if (!active) return;
        setAuthError(messageOf(sessionError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [messageOf, refreshAdminData]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setAuthError("");
    try {
      const result =
        setupMode === "unclaimed"
          ? await setupAdminCredentials({ data: { email: email.trim(), password } })
          : await signInAdmin({ data: { email: email.trim(), password } });
      setAdminToken(result.token);
      setSetupMode(setupMode === "unclaimed" ? "claimed" : setupMode);
      await refreshAdminData();
      setPassword("");
      toast.success(ta("sessionStarted"));
    } catch (error) {
      setAdminToken(null);
      setAuthError(messageOf(error));
    } finally {
      setBusy(false);
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setAdminData(null);
    setProductDraft(null);
    setCategoryDraft(null);
    setPassword("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setAuthError("");
  };

  const saveProductDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!productDraft || imageUploading) return;
    setBusy(true);
    try {
      const normalizedVariants = productDraft.variants
        .map((variant, idx) => {
          const cleanUnit = variant.unit.trim();
          if (!cleanUnit) return null;
          const cleanId = slugify(variant.id || cleanUnit) || `option-${idx + 1}`;
          return {
            id: cleanId,
            unit: cleanUnit,
            priceIqd: Math.max(0, Math.round(variant.priceIqd)),
            originalPriceIqd:
              variant.originalPriceIqd !== null &&
              variant.originalPriceIqd !== undefined &&
              variant.originalPriceIqd > variant.priceIqd
                ? Math.round(variant.originalPriceIqd)
                : null,
            stockQuantity:
              variant.stockQuantity === null || variant.stockQuantity === undefined
                ? null
                : Math.max(0, Math.floor(variant.stockQuantity)),
          };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);

      const savedPayload = {
        ...productDraft,
        variants: normalizedVariants,
      };
      await saveProduct({
        data: savedPayload,
      });
      setAdminData((prev) => {
        if (!prev) return prev;
        const catName = prev.categories.find((c) => c.id === savedPayload.categoryId)?.name ?? "";
        const nextProduct: Product = {
          ...savedPayload,
          category: catName,
          variants: normalizedVariants.length > 0 ? normalizedVariants : undefined,
        };
        const exists = prev.products.some((item) => item.id === savedPayload.id);
        const nextProducts = exists
          ? prev.products.map((item) =>
              item.id === savedPayload.id ? { ...item, ...nextProduct } : item,
            )
          : [...prev.products, nextProduct];
        nextProducts.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
        return { ...prev, products: nextProducts };
      });
      await invalidateStorefrontQueries();
      setProductDraft(null);
      toast.success(ta("productSaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggleProductFlag = async (
    product: Product,
    field: "available" | "featured",
  ) => {
    if (busy || previewReadOnly) return;
    const nextValue = !product[field];
    setBusy(true);
    try {
      await quickUpdateProductFlags({
        data: {
          id: product.id,
          [field]: nextValue,
        },
      });
      setAdminData((prev) =>
        prev
          ? {
              ...prev,
              products: prev.products.map((item) =>
                item.id === product.id ? { ...item, [field]: nextValue } : item,
              ),
            }
          : prev,
      );
      await invalidateStorefrontQueries();
      toast.success(ta("quickUpdated"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleBulkAction = async (
    action: "set-category" | "set-available" | "set-hidden" | "set-featured" | "clear-featured",
  ) => {
    if (busy || previewReadOnly || selectedProductIds.length === 0) return;
    const ids = selectedProductIds.slice(0, 200);
    setBusy(true);
    try {
      const res = await bulkManageProducts({
        data: {
          ids,
          action,
          categoryId: action === "set-category" ? bulkTargetCategoryId : undefined,
        },
      });
      setSelectedProductIds([]);
      await refreshAdminData();
      toast.success(ta("bulkManageUpdated", { count: res.updatedCount }));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const saveCategoryDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!categoryDraft) return;
    setBusy(true);
    try {
      await saveCategory({ data: categoryDraft });
      const savedCategory = { ...categoryDraft };
      setAdminData((prev) => {
        if (!prev) return prev;
        const exists = prev.categories.some((c) => c.id === savedCategory.id);
        const nextCategories = (
          exists
            ? prev.categories.map((c) => (c.id === savedCategory.id ? savedCategory : c))
            : [...prev.categories, savedCategory]
        ).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
        const nextProducts = prev.products.map((p) =>
          p.categoryId === savedCategory.id ? { ...p, category: savedCategory.name } : p,
        );
        return { ...prev, categories: nextCategories, products: nextProducts };
      });
      setBulkTargetCategoryId((prev) => prev || savedCategory.id);
      await invalidateStorefrontQueries();
      setCategoryDraft(null);
      toast.success(ta("categorySaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleMoveCategory = async (index: number, targetIndex: number) => {
    if (!adminData || busy || previewReadOnly) return;
    if (targetIndex < 0 || targetIndex >= adminData.categories.length || index === targetIndex) {
      return;
    }
    const orderedIds = adminData.categories.map((cat) => cat.id);
    const [moved] = orderedIds.splice(index, 1);
    if (!moved) return;
    orderedIds.splice(targetIndex, 0, moved);

    setBusy(true);
    try {
      await reorderCategories({ data: { orderedIds } });
      setAdminData((prev) => {
        if (!prev) return prev;
        const byId = new Map(prev.categories.map((c) => [c.id, c]));
        const nextCategories = orderedIds
          .map((id, idx) => {
            const cat = byId.get(id);
            return cat ? { ...cat, sortOrder: (idx + 1) * 10 } : null;
          })
          .filter((cat): cat is Category => cat !== null);
        return { ...prev, categories: nextCategories };
      });
      await invalidateStorefrontQueries();
      toast.success(ta("categoryOrderSaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggleCategoryActive = async (category: Category) => {
    if (busy || previewReadOnly) return;
    const nextActive = !category.isActive;
    setBusy(true);
    try {
      await quickToggleCategoryActive({
        data: { id: category.id, isActive: nextActive },
      });
      setAdminData((prev) =>
        prev
          ? {
              ...prev,
              categories: prev.categories.map((c) =>
                c.id === category.id ? { ...c, isActive: nextActive } : c,
              ),
            }
          : prev,
      );
      await invalidateStorefrontQueries();
      toast.success(ta("quickUpdated"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const confirmPendingDelete = async () => {
    if (!pendingDelete || busy) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusy(true);
    try {
      if (target.type === "product") {
        await deleteProduct({ data: { id: target.id } });
        if (productDraft?.id === target.id) setProductDraft(null);
        setSelectedProductIds((prev) => prev.filter((id) => id !== target.id));
        setAdminData((prev) =>
          prev
            ? { ...prev, products: prev.products.filter((item) => item.id !== target.id) }
            : prev,
        );
        await invalidateStorefrontQueries();
        toast.success(ta("productDeleted"));
      } else {
        await deleteCategory({ data: { id: target.id } });
        if (categoryDraft?.id === target.id) setCategoryDraft(null);
        setAdminData((prev) => {
          if (!prev) return prev;
          const nextCategories = prev.categories.filter((c) => c.id !== target.id);
          return { ...prev, categories: nextCategories };
        });
        setBulkTargetCategoryId((prev) =>
          prev === target.id
            ? (adminData?.categories.find((c) => c.id !== target.id)?.id ?? "")
            : prev,
        );
        await invalidateStorefrontQueries();
        toast.success(ta("categoryDeleted"));
      }
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const saveStoreSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!settingsDraft) return;
    setBusy(true);
    try {
      const nextSettings: StoreSettings = {
        ...settingsDraft,
        deliveryOpen: settingsDraft.deliveryOpen !== false,
        deliveryClosedNote: settingsDraft.deliveryClosedNote ?? "",
        freeDeliveryThresholdIqd: settingsDraft.freeDeliveryThresholdIqd ?? null,
      };
      await saveSettings({
        data: nextSettings,
      });
      setSettingsDraft(nextSettings);
      setAdminData((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
      await invalidateStorefrontQueries();
      toast.success(ta("settingsSaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggleDeliveryStatus = async () => {
    const baseSettings = adminData?.settings ?? settingsDraft;
    if (!baseSettings || busy || previewReadOnly) return;
    const nextOpen = baseSettings.deliveryOpen === false;
    setBusy(true);
    try {
      const nextSettings: StoreSettings = {
        whatsappNumber: baseSettings.whatsappNumber,
        deliveryFeeIqd: baseSettings.deliveryFeeIqd,
        deliveryZones: baseSettings.deliveryZones,
        minimumOrderIqd: baseSettings.minimumOrderIqd,
        deliveryWindow: baseSettings.deliveryWindow,
        storePhone: baseSettings.storePhone,
        storeAddress: baseSettings.storeAddress,
        openingHours: baseSettings.openingHours,
        deliveryOpen: nextOpen,
        deliveryClosedNote: baseSettings.deliveryClosedNote ?? "",
        freeDeliveryThresholdIqd: baseSettings.freeDeliveryThresholdIqd ?? null,
      };
      await saveSettings({
        data: nextSettings,
      });
      setSettingsDraft(nextSettings);
      setAdminData((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
      await invalidateStorefrontQueries();
      toast.success(ta("deliveryStatusUpdated"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || previewReadOnly) return;
    if (newPassword !== confirmNewPassword) {
      toast.error(ta("passwordMismatch"));
      return;
    }
    setBusy(true);
    try {
      const result = await changeAdminPassword({
        data: { currentPassword, newPassword },
      });
      setAdminToken(result.token);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success(ta("passwordUpdated"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const standardizeStoredProductImages = async () => {
    if (studioBusy || previewReadOnly || !adminData) return;

    const storedProducts = adminData.products.filter((product) => Boolean(product.image));
    const skipped = adminData.products.length - storedProducts.length;

    if (storedProducts.length === 0) {
      toast.info(ta("studioNoPhotos"));
      return;
    }

    setStudioBusy(true);
    setBusy(true);
    setStudioTotal(storedProducts.length);
    setStudioProgress(`0/${storedProducts.length}`);
    let completed = 0;
    let failed = 0;

    try {
      for (let index = 0; index < storedProducts.length; index += 1) {
        const product = storedProducts[index];
        if (!product) {
          throw new Error(ta("studioListChanged"));
        }
        try {
          const response = await fetch(resolveProductImage(product.image));
          if (!response.ok) throw new Error(ta("studioDownloadFailed"));
          const sourceImage = await response.blob();

          const processed = await normalizeProductImage(sourceImage, {
            removeBackground: studioRemoveBackground,
          });
          const uploaded = await uploadAdminImage({
            blob: processed.blob,
            folder: "products/studio",
            filename: `${product.id}-${crypto.randomUUID().slice(0, 8)}`,
            extension: processed.extension,
          });

          try {
            await updateProductImagePath({ data: { id: product.id, image: uploaded.key } });
          } catch (updateError) {
            await deleteR2ImageObjects({ data: { keys: [uploaded.key] } }).catch(() => undefined);
            throw updateError;
          }

          completed += 1;
        } catch (error) {
          console.error("Could not standardize product photo", { productId: product.id, error });
          failed += 1;
        }
        setStudioProgress(`${index + 1}/${storedProducts.length}`);
      }

      if (completed > 0) await refreshAdminData();

      const summary = ta("studioSummary", { completed, failed, skipped });
      if (failed > 0) toast.error(summary);
      else toast.success(summary);
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setStudioBusy(false);
      setBusy(false);
      setStudioProgress("");
      setStudioTotal(0);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-muted-foreground">
        {ta("checkingSession")}
      </main>
    );
  }

  if (!adminData?.isAdmin) {
    return (
      <main className="bg-surface px-4 py-14 sm:py-20">
        <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {ta("brand")}
          </p>
          <h1 className="mt-2 text-2xl font-bold text-foreground">{ta("title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {setupMode === "unclaimed" ? ta("setupPrompt") : ta("signInPrompt")}
          </p>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-email">{ta("email")}</Label>
              <Input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                dir="ltr"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">
                {setupMode === "unclaimed" ? ta("createPasswordLabel") : ta("passwordLabel")}
              </Label>
              <Input
                id="admin-password"
                name="password"
                type="password"
                autoComplete={setupMode === "unclaimed" ? "new-password" : "current-password"}
                required
                minLength={setupMode === "unclaimed" ? 8 : 1}
                dir="ltr"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {authError && (
              <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {authError}
              </p>
            )}
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {busy
                ? setupMode === "unclaimed"
                  ? ta("creatingAccount")
                  : ta("signingIn")
                : setupMode === "unclaimed"
                  ? ta("setUpAdmin")
                  : ta("signIn")}
            </Button>
          </form>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{ta("securityNote")}</p>
        </div>
      </main>
    );
  }

  const categories = adminData.categories;
  const products = adminData.products;
  const discountedProductCount = products.filter(
    (product) => getDiscountPercentage(product) !== null,
  ).length;
  const featuredProductCount = products.filter((product) => product.featured).length;
  const lowStockProductCount = products.filter(
    (product) =>
      !product.available || (product.stockQuantity !== null && product.stockQuantity <= 5),
  ).length;
  const normalizedProductQuery = productQuery.trim().toLowerCase();
  const filteredProducts = products.filter((product) => {
    if (productCategoryFilter && product.categoryId !== productCategoryFilter) return false;
    if (productStatusFilter === "discounted" && getDiscountPercentage(product) === null) {
      return false;
    }
    if (productStatusFilter === "featured" && !product.featured) return false;
    if (
      productStatusFilter === "low-stock" &&
      !(product.available && product.stockQuantity !== null && product.stockQuantity <= 5)
    ) {
      return false;
    }
    if (productStatusFilter === "unavailable" && product.available && product.stockQuantity !== 0) {
      return false;
    }
    if (!normalizedProductQuery) return true;
    return (
      product.name.toLowerCase().includes(normalizedProductQuery) ||
      localizeProductName(product.id, product.name, locale)
        .toLowerCase()
        .includes(normalizedProductQuery) ||
      product.category.toLowerCase().includes(normalizedProductQuery) ||
      product.id.toLowerCase().includes(normalizedProductQuery)
    );
  });

  const navItems: Array<{ id: Section; label: string; icon: typeof Package; badge?: number }> = [
    { id: "products", label: ta("tabProducts"), icon: Package },
    { id: "popular", label: ta("tabPopular"), icon: Flame, badge: featuredProductCount },
    { id: "orders", label: ta("tabSales"), icon: BarChart3 },
    {
      id: "discounts",
      label: ta("tabDiscounts"),
      icon: Percent,
      badge: discountedProductCount,
    },
    { id: "categories", label: ta("tabCategories"), icon: LayoutGrid, badge: categories.length },
    { id: "banners", label: ta("tabBanners"), icon: Image },
    { id: "settings", label: ta("tabSettings"), icon: Settings },
  ];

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
    <main className="min-w-0 bg-surface px-3 py-4 sm:px-5 sm:py-8">
      <div className="mx-auto min-w-0 max-w-6xl">
        <header className="rounded-2xl border border-border bg-card p-3.5 shadow-2xs sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
                {ta("brand")}
              </p>
              <h1 className="mt-0.5 text-xl font-extrabold text-foreground sm:text-2xl">
                {ta("title")}
              </h1>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {ta("signedInAs", { email: adminData.email })}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center">
              {adminData.settings && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleQuickToggleDeliveryStatus()}
                  disabled={busy || previewReadOnly}
                  title={ta("quickToggleDelivery")}
                  aria-pressed={adminData.settings.deliveryOpen !== false}
                  className={`h-10 justify-center gap-1.5 px-2.5 text-xs font-semibold sm:px-3 ${
                    adminData.settings.deliveryOpen !== false
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                      : "border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100"
                  }`}
                >
                  {adminData.settings.deliveryOpen !== false ? (
                    <Truck className="h-4 w-4 shrink-0 text-emerald-700" />
                  ) : (
                    <PauseCircle className="h-4 w-4 shrink-0 text-rose-700" />
                  )}
                  <span className="truncate">
                    {adminData.settings.deliveryOpen !== false
                      ? ta("deliveryOpenBadge")
                      : ta("deliveryPausedBadge")}
                  </span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditMode(true);
                  void navigate({
                    to: "/categories",
                    search: { category: undefined, q: undefined },
                  });
                }}
                className="h-10 px-2.5 text-xs sm:px-3"
              >
                <Pencil className="h-4 w-4 shrink-0" />
                <span className="truncate">{ta("editOnStorefront")}</span>
              </Button>
              <Button asChild size="sm" variant="outline" className="h-10 px-2.5 text-xs sm:px-3">
                <Link to="/">
                  <Store className="h-4 w-4 shrink-0" />
                  <span className="truncate">{ta("viewStore")}</span>
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleLogout}
                disabled={busy}
                className="h-10 px-2.5 text-xs sm:px-3"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="truncate">{ta("signOut")}</span>
              </Button>
            </div>
          </div>

          <nav
            aria-label={ta("sectionsLabel")}
            className="mt-3.5 flex gap-1.5 overflow-x-auto border-t border-border/60 pt-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => {
                    setSection(item.id);
                    setProductDraft(null);
                    setCategoryDraft(null);
                  }}
                  className="h-10 shrink-0 gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold sm:text-sm"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active ? "bg-white/20 text-white" : "bg-primary/15 text-primary"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Button>
              );
            })}
          </nav>
        </header>

        {previewReadOnly && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <strong>{ta("previewNoticeTitle")}</strong> {ta("previewNoticeBody")}
          </div>
        )}

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setSection("products");
              setProductStatusFilter("all");
            }}
            className="rounded-xl border border-border bg-card p-3 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statProducts")}
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">
              {products.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setSection("discounts")}
            className="rounded-xl border border-border bg-card p-3 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statDiscounted")}
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-primary sm:text-2xl">
              {discountedProductCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("products");
              setProductStatusFilter("low-stock");
            }}
            className="rounded-xl border border-border bg-card p-3 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statLowStock")}
            </p>
            <p
              className={`mt-1 text-xl font-extrabold tabular-nums sm:text-2xl ${
                lowStockProductCount > 0 ? "text-amber-700" : "text-foreground"
              }`}
            >
              {lowStockProductCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setSection("categories")}
            className="rounded-xl border border-border bg-card p-3 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statCategories")}
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">
              {categories.length}
            </p>
          </button>
        </div>

        {section === "products" && (
          <div className="mt-4 space-y-4">
            <section className="overflow-hidden rounded-2xl border border-border bg-card p-3.5 shadow-2xs sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-foreground">{ta("tabProducts")}</h2>
                  <p className="text-xs text-muted-foreground">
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
                    className="inline-flex rounded-xl border border-border bg-surface p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setProductViewMode("list")}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                        productViewMode === "list"
                          ? "bg-white text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                      {ta("viewModeList")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProductViewMode("spreadsheet");
                        setProductDraft(null);
                      }}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                        productViewMode === "spreadsheet"
                          ? "bg-white text-primary shadow-2xs"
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
                    className="h-10 flex-1 rounded-xl px-3.5 sm:flex-initial"
                    onClick={() => {
                      setProductViewMode("list");
                      setProductIsNew(true);
                      setProductIdManual(false);
                      setProductDraft({
                        id: "",
                        categoryId: categories[0]?.id ?? "",
                        name: "",
                        unit: "1 pcs",
                        priceIqd: 0,
                        originalPriceIqd: null,
                        description: "",
                        image: "",
                        available: true,
                        stockQuantity: null,
                        featured: false,
                        sortOrder: products.length * 10,
                        variants: [],
                      });
                    }}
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
                    className="h-10 ps-9"
                  />
                </div>
                <select
                  value={productCategoryFilter}
                  onChange={(event) => setProductCategoryFilter(event.target.value)}
                  aria-label={ta("filterByCategory")}
                  className="h-10 rounded-md border border-input bg-white px-3 text-sm text-foreground"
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

              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                    className={`h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                      productStatusFilter === chip.id
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-surface text-foreground hover:bg-muted"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {productViewMode === "list" && filteredProducts.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-surface/70 px-3 py-2.5">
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
                      <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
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
                              {category.name}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || previewReadOnly || !bulkTargetCategoryId}
                          onClick={() => void handleBulkAction("set-category")}
                          className="h-9 text-xs"
                        >
                          {ta("bulkMoveApply")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || previewReadOnly}
                          onClick={() => void handleBulkAction("set-available")}
                          className="h-9 text-xs"
                        >
                          {ta("bulkSetAvailable")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || previewReadOnly}
                          onClick={() => void handleBulkAction("set-hidden")}
                          className="h-9 text-xs"
                        >
                          {ta("bulkSetHidden")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || previewReadOnly}
                          onClick={() => void handleBulkAction("set-featured")}
                          className="h-9 text-xs"
                        >
                          {ta("bulkSetFeatured")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || previewReadOnly}
                          onClick={() => void handleBulkAction("clear-featured")}
                          className="h-9 text-xs"
                        >
                          {ta("bulkClearFeatured")}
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
                <BulkSpreadsheetEditor
                  products={filteredProducts}
                  categories={categories}
                  disabled={busy || imageUploading}
                  previewReadOnly={previewReadOnly}
                  onRefresh={refreshAdminData}
                />
              ) : (
                <div className="mt-3 divide-y divide-border">
                  {filteredProducts.slice(0, adminVisibleCount).map((product) => {
                    const discountPct = getDiscountPercentage(product);
                    const isLowStock =
                      product.stockQuantity !== null &&
                      product.stockQuantity > 0 &&
                      product.stockQuantity <= 5;
                    const isOutOfStock = !product.available || product.stockQuantity === 0;
                    const isSelected = selectedProductIds.includes(product.id);
                    return (
                      <div
                        key={product.id}
                        className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            aria-label={ta("selectProductLabel", { name: product.name })}
                            onChange={(event) => {
                              const checked = event.target.checked;
                              setSelectedProductIds((prev) => {
                                if (checked) {
                                  if (prev.includes(product.id) || prev.length >= 200) return prev;
                                  return [...prev, product.id];
                                }
                                return prev.filter((id) => id !== product.id);
                              });
                            }}
                            className="h-4 w-4 shrink-0 accent-primary"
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
                                <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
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
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                                  {ta("lowStockBadge", { count: product.stockQuantity ?? 0 })}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              <span className="font-semibold text-foreground">
                                {formatIqd(product.priceIqd, locale)} {t("currencyIqd")}
                              </span>
                              {product.originalPriceIqd &&
                                product.originalPriceIqd > product.priceIqd && (
                                  <del className="ms-1.5">
                                    {formatIqd(product.originalPriceIqd, locale)} {t("currencyIqd")}
                                  </del>
                                )}{" "}
                              · {product.unit} ·{" "}
                              {product.stockQuantity === null
                                ? ta("stockUnlimited")
                                : ta("stockCount", { count: product.stockQuantity })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 ps-7 sm:ps-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label={ta("toggleFeaturedLabel", { name: product.name })}
                            aria-pressed={product.featured}
                            disabled={busy || previewReadOnly}
                            onClick={() => void handleQuickToggleProductFlag(product, "featured")}
                            className="h-10 w-10 rounded-xl"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                product.featured
                                  ? "fill-amber-400 text-amber-500"
                                  : "text-muted-foreground"
                              }`}
                            />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label={ta("toggleAvailableLabel", { name: product.name })}
                            aria-pressed={product.available}
                            disabled={busy || previewReadOnly}
                            onClick={() => void handleQuickToggleProductFlag(product, "available")}
                            className="h-10 w-10 rounded-xl"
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
                            variant="outline"
                            title={ta("duplicateProduct")}
                            aria-label={`${ta("duplicateProduct")}: ${product.name}`}
                            onClick={() => {
                              setProductIsNew(true);
                              setProductIdManual(false);
                              setProductDraft({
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
                              });
                            }}
                            disabled={busy}
                            className="h-10 w-10 rounded-xl"
                          >
                            <Copy className="h-4 w-4 text-muted-foreground" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setProductIsNew(false);
                              setProductIdManual(true);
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
                            }}
                            className="h-10 rounded-xl px-3.5"
                          >
                            {ta("edit")}
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label={ta("deleteTargetLabel", { name: product.name })}
                            onClick={() =>
                              setPendingDelete({
                                type: "product",
                                id: product.id,
                                name: product.name,
                              })
                            }
                            disabled={busy || previewReadOnly}
                            className="h-10 w-10 rounded-xl"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  {filteredProducts.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      {products.length === 0 ? ta("noProductsYet") : ta("noMatchingProducts")}
                    </p>
                  )}
                  {adminVisibleCount < filteredProducts.length && (
                    <div className="flex justify-center pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 rounded-xl px-4"
                        onClick={() => setAdminVisibleCount((c) => c + 60)}
                      >
                        {t("showMoreProducts")} ({filteredProducts.length - adminVisibleCount})
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card shadow-2xs">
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
                  <div className="rounded-xl border border-border bg-surface/50 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                          <Sparkles className="h-4 w-4 text-primary" />
                          {ta("studioTitle")}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">{ta("studioSubtitle")}</p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void standardizeStoredProductImages()}
                        disabled={studioBusy || busy || imageUploading || previewReadOnly}
                        className="h-10 shrink-0"
                      >
                        <Sparkles className="h-4 w-4" />
                        {studioBusy
                          ? ta("studioProcessing", { progress: studioProgress })
                          : ta("studioButton")}
                      </Button>
                    </div>
                    <label className="mt-3 flex min-h-10 items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={studioRemoveBackground}
                        onChange={(event) => setStudioRemoveBackground(event.target.checked)}
                        disabled={studioBusy || busy}
                        className="h-4 w-4 accent-primary"
                      />
                      {ta("studioRemoveBg")}
                    </label>
                    {studioBusy && (
                      <div className="mt-3 space-y-1">
                        <progress
                          className="h-2 w-full accent-primary"
                          value={Number(studioProgress.split("/")[0]) || 0}
                          max={studioTotal}
                          aria-label={ta("studioProgressLabel")}
                        />
                        <p className="text-xs text-muted-foreground" aria-live="polite">
                          {ta("studioProgressText", { progress: studioProgress })}
                        </p>
                      </div>
                    )}
                  </div>

                  <BulkProductImport onImported={refreshAdminData} disabled={busy} />
                  <PromoPosterGenerator products={products} />
                </div>
              )}
            </section>
          </div>
        )}

        {section === "popular" && (
          <div className="mt-4">
            <PopularProductsManager
              products={products}
              disabled={busy || imageUploading}
              previewReadOnly={previewReadOnly}
              onRefresh={refreshAdminData}
            />
          </div>
        )}

        {section === "orders" && (
          <div className="mt-4">
            <SalesOrdersManager
              products={products}
              disabled={busy || imageUploading}
              previewReadOnly={previewReadOnly}
            />
          </div>
        )}

        {section === "discounts" && (
          <DiscountManager
            products={products}
            categories={categories}
            disabled={busy || imageUploading}
            previewReadOnly={previewReadOnly}
            onRefresh={refreshAdminData}
          />
        )}

        {section === "categories" && (
          <section className="mt-4 rounded-2xl border border-border bg-card p-3.5 shadow-2xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-foreground">{ta("tabCategories")}</h2>
                <p className="text-xs text-muted-foreground">
                  {ta("categoriesCount", { count: categories.length })}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                className="h-10 rounded-xl px-3.5"
                onClick={() => {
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
                }}
              >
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
                          {category.isActive
                            ? ta("categoryActiveLabel")
                            : ta("categoryHiddenLabel")}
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
                      onClick={() => void handleMoveCategory(index, 0)}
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
                      onClick={() => void handleMoveCategory(index, index - 1)}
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
                      onClick={() => void handleMoveCategory(index, index + 1)}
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
                      onClick={() => void handleQuickToggleCategoryActive(category)}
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
                      onClick={() => {
                        setSection("products");
                        setProductCategoryFilter(category.id);
                        setProductStatusFilter("all");
                        setProductQuery("");
                        setSelectedProductIds([]);
                      }}
                    >
                      {ta("viewCategoryProducts")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-10 rounded-xl px-3"
                      onClick={() => {
                        setCategoryIsNew(false);
                        setCategoryIdManual(true);
                        setCategoryDraft({ ...category });
                      }}
                    >
                      {ta("edit")}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label={ta("deleteTargetLabel", { name: category.name })}
                      onClick={() =>
                        setPendingDelete({
                          type: "category",
                          id: category.id,
                          name: category.name,
                        })
                      }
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
        )}

        {section === "banners" && (
          <div>
            <HeroBannerManager
              slides={adminData.heroSlides}
              categories={categories}
              disabled={busy || imageUploading}
              previewReadOnly={previewReadOnly}
              onRefresh={refreshAdminData}
            />
            <PromoOfferManager
              offers={adminData.promoOffers}
              products={products}
              disabled={busy || imageUploading}
              previewReadOnly={previewReadOnly}
              onRefresh={refreshAdminData}
            />
          </div>
        )}

        {section === "settings" && settingsDraft && (
          <div className="mt-4 space-y-6">
            <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
              <h2 className="text-lg font-bold text-foreground">{ta("settingsTitle")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{ta("settingsSubtitle")}</p>
              <form onSubmit={saveStoreSettings} className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="setting-whatsapp">{ta("whatsappNumber")}</Label>
                  <Input
                    id="setting-whatsapp"
                    dir="ltr"
                    value={settingsDraft.whatsappNumber}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, whatsappNumber: event.target.value } : draft,
                      )
                    }
                    placeholder={ta("whatsappPlaceholder")}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="setting-phone">{ta("storePhone")}</Label>
                  <Input
                    id="setting-phone"
                    dir="ltr"
                    value={settingsDraft.storePhone}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, storePhone: event.target.value } : draft,
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="setting-delivery-fee">{ta("deliveryFee")}</Label>
                  <Input
                    id="setting-delivery-fee"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={settingsDraft.deliveryFeeIqd ?? ""}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft
                          ? {
                              ...draft,
                              deliveryFeeIqd:
                                event.target.value === "" ? null : Number(event.target.value),
                            }
                          : draft,
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="setting-minimum">{ta("minimumOrder")}</Label>
                  <Input
                    id="setting-minimum"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={settingsDraft.minimumOrderIqd}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, minimumOrderIqd: Number(event.target.value) } : draft,
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="setting-free-threshold">{ta("freeDeliveryThresholdLabel")}</Label>
                  <Input
                    id="setting-free-threshold"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={settingsDraft.freeDeliveryThresholdIqd ?? ""}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft
                          ? {
                              ...draft,
                              freeDeliveryThresholdIqd:
                                event.target.value === "" ? null : Number(event.target.value),
                            }
                          : draft,
                      )
                    }
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-md border border-input bg-surface px-3 text-sm font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={settingsDraft.deliveryOpen !== false}
                      onChange={(event) =>
                        setSettingsDraft((draft) =>
                          draft ? { ...draft, deliveryOpen: event.target.checked } : draft,
                        )
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    <span>{ta("deliveryOpenLabel")}</span>
                  </label>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="setting-closed-note">{ta("deliveryClosedNoteLabel")}</Label>
                  <Input
                    id="setting-closed-note"
                    value={settingsDraft.deliveryClosedNote ?? ""}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, deliveryClosedNote: event.target.value } : draft,
                      )
                    }
                    placeholder={ta("deliveryClosedNotePlaceholder")}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="setting-zones">{ta("deliveryZones")}</Label>
                  <Textarea
                    id="setting-zones"
                    rows={2}
                    value={settingsDraft.deliveryZones}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, deliveryZones: event.target.value } : draft,
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="setting-window">{ta("deliveryWindow")}</Label>
                  <Input
                    id="setting-window"
                    value={settingsDraft.deliveryWindow}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, deliveryWindow: event.target.value } : draft,
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="setting-hours">{ta("openingHours")}</Label>
                  <Input
                    id="setting-hours"
                    value={settingsDraft.openingHours}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, openingHours: event.target.value } : draft,
                      )
                    }
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="setting-address">{ta("storeAddress")}</Label>
                  <Textarea
                    id="setting-address"
                    rows={2}
                    value={settingsDraft.storeAddress}
                    onChange={(event) =>
                      setSettingsDraft((draft) =>
                        draft ? { ...draft, storeAddress: event.target.value } : draft,
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="submit"
                    className="h-11 w-full sm:w-auto"
                    disabled={busy || imageUploading || previewReadOnly}
                  >
                    <Save className="h-4 w-4" />
                    {ta("saveSettings")}
                  </Button>
                </div>
              </form>
            </section>

            <R2ImageSync
              disabled={busy || imageUploading}
              previewReadOnly={previewReadOnly}
              onSynced={refreshAdminData}
            />

            <R2MediaCleaner disabled={busy || imageUploading} previewReadOnly={previewReadOnly} />

            {setupMode === "claimed" && (
              <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
                  <KeyRound className="h-4 w-4 text-primary" />
                  {ta("passwordSectionTitle")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {ta("passwordSectionSubtitle")}
                </p>
                <form
                  onSubmit={handlePasswordChange}
                  className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="current-admin-password">{ta("currentPassword")}</Label>
                    <Input
                      id="current-admin-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      dir="ltr"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="new-admin-password">{ta("newPassword")}</Label>
                    <Input
                      id="new-admin-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      dir="ltr"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="confirm-admin-password">{ta("confirmNewPassword")}</Label>
                    <Input
                      id="confirm-admin-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      dir="ltr"
                      value={confirmNewPassword}
                      onChange={(event) => setConfirmNewPassword(event.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="submit"
                      variant="outline"
                      className="h-11 w-full sm:w-auto"
                      disabled={busy || previewReadOnly}
                    >
                      <KeyRound className="h-4 w-4" />
                      {busy ? ta("updatingPassword") : ta("updatePassword")}
                    </Button>
                  </div>
                </form>
              </section>
            )}
          </div>
        )}
      </div>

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
            <form onSubmit={saveProductDraft} className="mt-5 space-y-3.5 pb-6">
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

      <Sheet
        open={Boolean(categoryDraft)}
        onOpenChange={(open) => {
          if (!open) setCategoryDraft(null);
        }}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="text-start">
            <SheetTitle>
              {categoryDraft
                ? categoryIsNew
                  ? ta("newCategory")
                  : ta("editCategory")
                : ta("categoryDetails")}
            </SheetTitle>
            <SheetDescription>{ta("categoryHelpText")}</SheetDescription>
          </SheetHeader>

          {categoryDraft && (
            <form onSubmit={saveCategoryDraft} className="mt-5 space-y-3.5 pb-6">
              <div className="space-y-1">
                <Label htmlFor="category-name">{ta("categoryName")}</Label>
                <Input
                  id="category-name"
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
              <div className="space-y-1">
                <Label htmlFor="category-id">{ta("categoryId")}</Label>
                <Input
                  id="category-id"
                  required
                  dir="ltr"
                  readOnly={!categoryIsNew}
                  disabled={!categoryIsNew}
                  value={categoryDraft.id}
                  onChange={(event) => {
                    setCategoryIdManual(true);
                    setCategoryDraft((draft) =>
                      draft ? { ...draft, id: slugify(event.target.value) } : draft,
                    );
                  }}
                />
                {!categoryIsNew && (
                  <p className="text-xs text-muted-foreground">{ta("idLockedHint")}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="category-description">{ta("description")}</Label>
                <Textarea
                  id="category-description"
                  rows={3}
                  value={categoryDraft.description}
                  onChange={(event) =>
                    setCategoryDraft((draft) =>
                      draft ? { ...draft, description: event.target.value } : draft,
                    )
                  }
                />
              </div>
              <ImageUpload
                value={categoryDraft.image}
                onChange={(image) =>
                  setCategoryDraft((draft) => (draft ? { ...draft, image } : draft))
                }
                folder="categories"
                label={ta("categoryImage")}
                disabled={busy}
                onUploadingChange={setImageUploading}
              />
              <div className="space-y-1">
                <Label htmlFor="category-sort">{ta("sortOrder")}</Label>
                <Input
                  id="category-sort"
                  type="number"
                  min="0"
                  dir="ltr"
                  value={categoryDraft.sortOrder}
                  onChange={(event) =>
                    setCategoryDraft((draft) =>
                      draft ? { ...draft, sortOrder: Number(event.target.value) } : draft,
                    )
                  }
                />
              </div>
              <label className="flex min-h-10 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={categoryDraft.isActive}
                  onChange={(event) =>
                    setCategoryDraft((draft) =>
                      draft ? { ...draft, isActive: event.target.checked } : draft,
                    )
                  }
                  className="h-4 w-4 accent-primary"
                />
                {ta("visibleInStorefront")}
              </label>
              <div className="flex gap-2 pt-2">
                <Button
                  type="submit"
                  className="h-11 flex-1"
                  disabled={busy || imageUploading || previewReadOnly}
                >
                  <Save className="h-4 w-4" />
                  {ta("saveCategory")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setCategoryDraft(null)}
                >
                  {ta("closeEditor")}
                </Button>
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
              onClick={() => void confirmPendingDelete()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {ta("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
