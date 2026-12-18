import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Flame,
  Image,
  LayoutGrid,
  LogOut,
  Package,
  PauseCircle,
  Pencil,
  Percent,
  Settings,
  Store,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { AdminAuthScreen } from "@/components/admin/AdminAuthScreen";
import { AdminCategoriesPanel } from "@/components/admin/AdminCategoriesPanel";
import { AdminCategoryDrawer } from "@/components/admin/AdminCategoryDrawer";
import { AdminProductDrawer } from "@/components/admin/AdminProductDrawer";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { AdminSettingsPanel } from "@/components/admin/AdminSettingsPanel";
import { LowStockAlertPanel } from "@/components/admin/LowStockAlertPanel";
import {
  slugify,
  type AdminData,
  type AdminSection,
  type PendingDelete,
  type ProductDraft,
  type ProductStatusFilter,
} from "@/components/admin/admin-types";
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
import {
  getDiscountPercentage,
  type Category,
  type Product,
  type StoreSettings,
} from "@/data/products";
import { useAdminEdit } from "@/lib/admin-edit";
import { useAdminI18n } from "@/lib/admin-i18n";
import { getAdminToken, setAdminToken } from "@/lib/admin-session";
import {
  bulkManageProducts,
  bulkQuickUpdateProducts,
  changeAdminPassword,
  deleteCategory,
  deleteProduct,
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
} from "@/lib/admin.functions";
import { localizeProductName, useI18n } from "@/lib/i18n";
import { readLowStockThreshold, saveLowStockThreshold } from "@/lib/low-stock";

const PopularProductsManager = lazy(() =>
  import("@/components/admin/PopularProductsManager").then((m) => ({
    default: m.PopularProductsManager,
  })),
);
const SalesOrdersManager = lazy(() =>
  import("@/components/admin/SalesOrdersManager").then((m) => ({
    default: m.SalesOrdersManager,
  })),
);
const DiscountManager = lazy(() =>
  import("@/components/admin/DiscountManager").then((m) => ({ default: m.DiscountManager })),
);
const HeroBannerManager = lazy(() =>
  import("@/components/admin/HeroBannerManager").then((m) => ({ default: m.HeroBannerManager })),
);
const PromoOfferManager = lazy(() =>
  import("@/components/admin/PromoOfferManager").then((m) => ({ default: m.PromoOfferManager })),
);

function toProductDraft(product: Product): ProductDraft {
  return {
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
  };
}

export function AdminConsole() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { setEditMode } = useAdminEdit();
  const { ta } = useAdminI18n();
  const { locale } = useI18n();
  const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";

  const messageOf = useCallback(
    (error: unknown) => (error instanceof Error ? error.message : ta("genericError")),
    [ta],
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [section, setSection] = useState<AdminSection>("products");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [studioBusy, setStudioBusy] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [authError, setAuthError] = useState("");

  const [lowStockThreshold, setLowStockThreshold] = useState<number>(() => readLowStockThreshold());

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

  const handleThresholdChange = (nextThreshold: number) => {
    setLowStockThreshold(nextThreshold);
    saveLowStockThreshold(nextThreshold);
  };

  const handleQuickRestock = async (product: Product, delta: number) => {
    if (busy || previewReadOnly) return;
    const nextStock = Math.max(0, (product.stockQuantity ?? 0) + delta);
    const nextAvailable = product.available || nextStock > 0;
    try {
      await bulkQuickUpdateProducts({
        data: {
          items: [
            {
              id: product.id,
              priceIqd: product.priceIqd,
              originalPriceIqd: product.originalPriceIqd ?? null,
              stockQuantity: nextStock,
              sortOrder: product.sortOrder,
              available: nextAvailable,
              featured: product.featured,
            },
          ],
        },
      });
      setAdminData((prev) =>
        prev
          ? {
              ...prev,
              products: prev.products.map((item) =>
                item.id === product.id
                  ? { ...item, stockQuantity: nextStock, available: nextAvailable }
                  : item,
              ),
            }
          : prev,
      );
      await invalidateStorefrontQueries();
      toast.success(
        ta("lowStockRestockDone", { name: localizeProductName(product.id, product.name, locale) }),
      );
    } catch (error) {
      toast.error(messageOf(error));
    }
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
      await saveProduct({ data: savedPayload });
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
      await quickUpdateProductFlags({ data: { id: product.id, [field]: nextValue } });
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
      await quickToggleCategoryActive({ data: { id: category.id, isActive: nextActive } });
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
          return { ...prev, categories: prev.categories.filter((c) => c.id !== target.id) };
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
      await saveSettings({ data: nextSettings });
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
      await saveSettings({ data: nextSettings });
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

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-muted-foreground">
        {ta("checkingSession")}
      </main>
    );
  }

  if (!adminData?.isAdmin) {
    return (
      <AdminAuthScreen
        setupMode={setupMode}
        email={email}
        password={password}
        authError={authError}
        busy={busy}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
      />
    );
  }

  const effectiveBusy = busy || studioBusy;
  const categories = adminData.categories;
  const products = adminData.products;
  const discountedProductCount = products.filter(
    (product) => getDiscountPercentage(product) !== null,
  ).length;
  const featuredProductCount = products.filter((product) => product.featured).length;
  const lowStockProductCount = products.filter(
    (product) =>
      !product.available ||
      (product.stockQuantity !== null && product.stockQuantity <= lowStockThreshold),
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
      !(product.stockQuantity !== null && product.stockQuantity <= lowStockThreshold)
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

  const navItems: Array<{ id: AdminSection; label: string; icon: typeof Package; badge?: number }> =
    [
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
                  disabled={effectiveBusy || previewReadOnly}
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
                disabled={effectiveBusy}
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

        <LowStockAlertPanel
          products={products}
          threshold={lowStockThreshold}
          busy={effectiveBusy}
          previewReadOnly={previewReadOnly}
          onThresholdChange={handleThresholdChange}
          onQuickRestock={handleQuickRestock}
          onEditProduct={(product) => {
            setProductIsNew(false);
            setProductIdManual(true);
            setProductDraft(toProductDraft(product));
          }}
          onViewAllLowStock={() => {
            setSection("products");
            setProductViewMode("list");
            setProductStatusFilter("low-stock");
            setProductCategoryFilter("");
          }}
        />

        {section === "products" && (
          <AdminProductsPanel
            products={products}
            filteredProducts={filteredProducts}
            categories={categories}
            categoryProductCounts={categoryProductCounts}
            productViewMode={productViewMode}
            setProductViewMode={setProductViewMode}
            productQuery={productQuery}
            setProductQuery={setProductQuery}
            productCategoryFilter={productCategoryFilter}
            setProductCategoryFilter={setProductCategoryFilter}
            productStatusFilter={productStatusFilter}
            setProductStatusFilter={setProductStatusFilter}
            adminVisibleCount={adminVisibleCount}
            setAdminVisibleCount={setAdminVisibleCount}
            selectedProductIds={selectedProductIds}
            setSelectedProductIds={setSelectedProductIds}
            bulkTargetCategoryId={bulkTargetCategoryId}
            setBulkTargetCategoryId={setBulkTargetCategoryId}
            toolsExpanded={toolsExpanded}
            setToolsExpanded={setToolsExpanded}
            busy={effectiveBusy}
            imageUploading={imageUploading}
            previewReadOnly={previewReadOnly}
            onStudioBusyChange={setStudioBusy}
            onOpenNewProduct={() => {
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
            onOpenEditProduct={(product) => {
              setProductIsNew(false);
              setProductIdManual(true);
              setProductDraft(toProductDraft(product));
            }}
            onDuplicateProduct={(draft) => {
              setProductIsNew(true);
              setProductIdManual(false);
              setProductDraft(draft);
            }}
            onRequestDeleteProduct={(product) =>
              setPendingDelete({ type: "product", id: product.id, name: product.name })
            }
            onQuickToggleProductFlag={handleQuickToggleProductFlag}
            onBulkAction={handleBulkAction}
            onRefreshAdminData={refreshAdminData}
          />
        )}

        {section === "popular" && (
          <div className="mt-4">
            <Suspense
              fallback={
                <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  …
                </div>
              }
            >
              <PopularProductsManager
                products={products}
                disabled={effectiveBusy || imageUploading}
                previewReadOnly={previewReadOnly}
                onRefresh={refreshAdminData}
              />
            </Suspense>
          </div>
        )}

        {section === "orders" && (
          <div className="mt-4">
            <Suspense
              fallback={
                <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  …
                </div>
              }
            >
              <SalesOrdersManager
                products={products}
                disabled={effectiveBusy || imageUploading}
                previewReadOnly={previewReadOnly}
              />
            </Suspense>
          </div>
        )}

        {section === "discounts" && (
          <Suspense
            fallback={
              <div className="mt-4 rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                …
              </div>
            }
          >
            <DiscountManager
              products={products}
              categories={categories}
              disabled={effectiveBusy || imageUploading}
              previewReadOnly={previewReadOnly}
              onRefresh={refreshAdminData}
            />
          </Suspense>
        )}

        {section === "categories" && (
          <AdminCategoriesPanel
            categories={categories}
            categoryProductCounts={categoryProductCounts}
            busy={effectiveBusy}
            previewReadOnly={previewReadOnly}
            onAddCategory={() => {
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
            onEditCategory={(category) => {
              setCategoryIsNew(false);
              setCategoryIdManual(true);
              setCategoryDraft({ ...category });
            }}
            onMoveCategory={(index, targetIndex) => void handleMoveCategory(index, targetIndex)}
            onToggleCategoryActive={(category) => void handleQuickToggleCategoryActive(category)}
            onViewCategoryProducts={(categoryId) => {
              setSection("products");
              setProductCategoryFilter(categoryId);
              setProductStatusFilter("all");
              setProductQuery("");
              setSelectedProductIds([]);
            }}
            onRequestDeleteCategory={(category) =>
              setPendingDelete({ type: "category", id: category.id, name: category.name })
            }
          />
        )}

        {section === "banners" && (
          <Suspense
            fallback={
              <div className="mt-4 rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                …
              </div>
            }
          >
            <div>
              <HeroBannerManager
                slides={adminData.heroSlides}
                categories={categories}
                disabled={effectiveBusy || imageUploading}
                previewReadOnly={previewReadOnly}
                onRefresh={refreshAdminData}
              />
              <PromoOfferManager
                offers={adminData.promoOffers}
                products={products}
                disabled={effectiveBusy || imageUploading}
                previewReadOnly={previewReadOnly}
                onRefresh={refreshAdminData}
              />
            </div>
          </Suspense>
        )}

        {section === "settings" && settingsDraft && (
          <AdminSettingsPanel
            settingsDraft={settingsDraft}
            setSettingsDraft={setSettingsDraft}
            setupMode={setupMode}
            busy={effectiveBusy}
            imageUploading={imageUploading}
            previewReadOnly={previewReadOnly}
            currentPassword={currentPassword}
            newPassword={newPassword}
            confirmNewPassword={confirmNewPassword}
            onCurrentPasswordChange={setCurrentPassword}
            onNewPasswordChange={setNewPassword}
            onConfirmNewPasswordChange={setConfirmNewPassword}
            onSaveSettings={saveStoreSettings}
            onPasswordChange={handlePasswordChange}
            onRefreshAdminData={refreshAdminData}
          />
        )}
      </div>

      <AdminProductDrawer
        productDraft={productDraft}
        setProductDraft={setProductDraft}
        productIsNew={productIsNew}
        productIdManual={productIdManual}
        setProductIdManual={setProductIdManual}
        categories={categories}
        busy={effectiveBusy}
        imageUploading={imageUploading}
        setImageUploading={setImageUploading}
        previewReadOnly={previewReadOnly}
        onSubmit={saveProductDraft}
      />

      <AdminCategoryDrawer
        categoryDraft={categoryDraft}
        setCategoryDraft={setCategoryDraft}
        categoryIsNew={categoryIsNew}
        categoryIdManual={categoryIdManual}
        setCategoryIdManual={setCategoryIdManual}
        busy={effectiveBusy}
        imageUploading={imageUploading}
        setImageUploading={setImageUploading}
        previewReadOnly={previewReadOnly}
        onSubmit={saveCategoryDraft}
      />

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
