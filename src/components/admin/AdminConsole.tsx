import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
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
  bulkDeleteProducts,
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
import {
  DEFAULT_LOW_STOCK_THRESHOLD,
  readLowStockThreshold,
  saveLowStockThreshold,
} from "@/lib/low-stock";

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
const HomeSectionsManager = lazy(() =>
  import("@/components/admin/HomeSectionsManager").then((m) => ({
    default: m.HomeSectionsManager,
  })),
);

const UNDO_DELETE_DELAY_MS = 5000;

interface PendingDeleteJob {
  ids: string[];
  products: Product[];
  timer: ReturnType<typeof setTimeout>;
  committed: boolean;
}

function sortProducts(list: Product[]): Product[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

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

  const [lowStockThreshold, setLowStockThreshold] = useState<number>(DEFAULT_LOW_STOCK_THRESHOLD);

  useEffect(() => {
    setLowStockThreshold(readLowStockThreshold());
  }, []);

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

  const pendingDeleteJobsRef = useRef<Map<string, PendingDeleteJob>>(new Map());

  useEffect(() => {
    setAdminVisibleCount(60);
  }, [productQuery, productCategoryFilter, productStatusFilter]);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [setupMode, setSetupMode] = useState<"env" | "claimed" | "unclaimed">("env");

  const invalidateStorefrontQueries = useCallback(() => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["storefront"] }),
      queryClient.invalidateQueries({ queryKey: ["catalog-browser-products"] }),
      queryClient.invalidateQueries({ queryKey: ["favorite-products"] }),
      queryClient.invalidateQueries({ queryKey: ["header-search-suggestions"] }),
    ]);
  }, [queryClient]);

  const commitDeleteJob = useCallback(
    async (jobId: string) => {
      const job = pendingDeleteJobsRef.current.get(jobId);
      if (!job || job.committed) return;
      job.committed = true;
      clearTimeout(job.timer);
      pendingDeleteJobsRef.current.delete(jobId);

      try {
        if (job.ids.length === 1) {
          await deleteProduct({ data: { id: job.ids[0]! } });
        } else {
          await bulkDeleteProducts({ data: { ids: job.ids } });
        }
        invalidateStorefrontQueries();
      } catch (error) {
        setAdminData((prev) => {
          if (!prev) return prev;
          const existingIds = new Set(prev.products.map((p) => p.id));
          const restored = job.products.filter((p) => !existingIds.has(p.id));
          if (restored.length === 0) return prev;
          return { ...prev, products: sortProducts([...prev.products, ...restored]) };
        });
        toast.error(messageOf(error));
      }
    },
    [invalidateStorefrontQueries, messageOf],
  );

  const flushPendingDeletes = useCallback(() => {
    for (const jobId of [...pendingDeleteJobsRef.current.keys()]) {
      void commitDeleteJob(jobId);
    }
  }, [commitDeleteJob]);

  const flushPendingDeletesRef = useRef(flushPendingDeletes);
  useEffect(() => {
    flushPendingDeletesRef.current = flushPendingDeletes;
  }, [flushPendingDeletes]);

  useEffect(() => {
    const onPageHide = () => flushPendingDeletesRef.current();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      flushPendingDeletesRef.current();
    };
  }, []);

  const scheduleOptimisticDeleteProducts = useCallback(
    (targets: Product[]) => {
      if (targets.length === 0 || previewReadOnly) return;
      const targetIds = targets.map((p) => p.id);
      const targetIdSet = new Set(targetIds);

      if (productDraft && targetIdSet.has(productDraft.id)) {
        setProductDraft(null);
      }
      setSelectedProductIds((prev) => prev.filter((id) => !targetIdSet.has(id)));
      setAdminData((prev) =>
        prev
          ? { ...prev, products: prev.products.filter((item) => !targetIdSet.has(item.id)) }
          : prev,
      );

      const jobId = `del-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const timer = setTimeout(() => {
        void commitDeleteJob(jobId);
      }, UNDO_DELETE_DELAY_MS);

      pendingDeleteJobsRef.current.set(jobId, {
        ids: targetIds,
        products: targets,
        timer,
        committed: false,
      });

      const label =
        targets.length === 1
          ? ta("productDeletedUndo", {
              name: localizeProductName(targets[0]!.id, targets[0]!.name, locale),
            })
          : ta("productsDeletedUndo", { count: targets.length });

      toast.success(label, {
        duration: UNDO_DELETE_DELAY_MS,
        action: {
          label: ta("undoAction"),
          onClick: () => {
            const job = pendingDeleteJobsRef.current.get(jobId);
            if (!job || job.committed) return;
            clearTimeout(job.timer);
            pendingDeleteJobsRef.current.delete(jobId);
            setAdminData((prev) => {
              if (!prev) return prev;
              const existingIds = new Set(prev.products.map((p) => p.id));
              const restored = job.products.filter((p) => !existingIds.has(p.id));
              if (restored.length === 0) return prev;
              return { ...prev, products: sortProducts([...prev.products, ...restored]) };
            });
            toast.success(ta("deleteRestored"));
          },
        },
      });
    },
    [commitDeleteJob, locale, previewReadOnly, productDraft, ta],
  );

  const refreshAdminData = useCallback(async () => {
    flushPendingDeletes();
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
    invalidateStorefrontQueries();
  }, [flushPendingDeletes, invalidateStorefrontQueries, ta]);

  const categoryProductCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of adminData?.products ?? []) {
      counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [adminData?.products]);

  const stats = useMemo(() => {
    const list = adminData?.products ?? [];
    let discounted = 0;
    let featured = 0;
    let lowStock = 0;
    for (const product of list) {
      if (getDiscountPercentage(product) !== null) discounted += 1;
      if (product.featured) featured += 1;
      if (
        !product.available ||
        (product.stockQuantity !== null && product.stockQuantity <= lowStockThreshold)
      ) {
        lowStock += 1;
      }
    }
    return { discounted, featured, lowStock };
  }, [adminData?.products, lowStockThreshold]);

  const localizedNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of adminData?.products ?? []) {
      map.set(product.id, localizeProductName(product.id, product.name, locale).toLowerCase());
    }
    return map;
  }, [adminData?.products, locale]);

  const filteredProducts = useMemo(() => {
    const list = adminData?.products ?? [];
    const normalizedQuery = productQuery.trim().toLowerCase();
    return list.filter((product) => {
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
      if (
        productStatusFilter === "unavailable" &&
        product.available &&
        product.stockQuantity !== 0
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        product.name.toLowerCase().includes(normalizedQuery) ||
        (localizedNameById.get(product.id)?.includes(normalizedQuery) ?? false) ||
        product.category.toLowerCase().includes(normalizedQuery) ||
        product.id.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [
    adminData?.products,
    localizedNameById,
    lowStockThreshold,
    productCategoryFilter,
    productQuery,
    productStatusFilter,
  ]);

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
    flushPendingDeletes();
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
    if (previewReadOnly) return;
    const prevStock = product.stockQuantity;
    const prevAvailable = product.available;
    const nextStock = Math.max(0, (product.stockQuantity ?? 0) + delta);
    const nextAvailable = product.available || nextStock > 0;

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
      invalidateStorefrontQueries();
      toast.success(
        ta("lowStockRestockDone", { name: localizeProductName(product.id, product.name, locale) }),
      );
    } catch (error) {
      setAdminData((prev) =>
        prev
          ? {
              ...prev,
              products: prev.products.map((item) =>
                item.id === product.id
                  ? { ...item, stockQuantity: prevStock, available: prevAvailable }
                  : item,
              ),
            }
          : prev,
      );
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
        return { ...prev, products: sortProducts(nextProducts) };
      });
      invalidateStorefrontQueries();
      setProductDraft(null);
      toast.success(ta("productSaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggleProductFlag = useCallback(
    async (product: Product, field: "available" | "featured") => {
      if (previewReadOnly) return;
      const prevValue = product[field];
      const nextValue = !prevValue;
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
      try {
        await quickUpdateProductFlags({ data: { id: product.id, [field]: nextValue } });
        invalidateStorefrontQueries();
      } catch (error) {
        setAdminData((prev) =>
          prev
            ? {
                ...prev,
                products: prev.products.map((item) =>
                  item.id === product.id ? { ...item, [field]: prevValue } : item,
                ),
              }
            : prev,
        );
        toast.error(messageOf(error));
      }
    },
    [invalidateStorefrontQueries, messageOf, previewReadOnly],
  );

  const handleBulkAction = async (
    action: "set-category" | "set-available" | "set-hidden" | "set-featured" | "clear-featured",
  ) => {
    if (previewReadOnly || selectedProductIds.length === 0 || !adminData) return;
    const ids = selectedProductIds.slice(0, 200);
    const idSet = new Set(ids);
    const snapshot = adminData.products;
    const targetCategory = adminData.categories.find((c) => c.id === bulkTargetCategoryId);

    setSelectedProductIds([]);
    setAdminData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        products: prev.products.map((item) => {
          if (!idSet.has(item.id)) return item;
          switch (action) {
            case "set-category":
              return targetCategory
                ? { ...item, categoryId: targetCategory.id, category: targetCategory.name }
                : item;
            case "set-available":
              return { ...item, available: true };
            case "set-hidden":
              return { ...item, available: false };
            case "set-featured":
              return { ...item, featured: true };
            case "clear-featured":
              return { ...item, featured: false };
          }
        }),
      };
    });

    try {
      const res = await bulkManageProducts({
        data: {
          ids,
          action,
          categoryId: action === "set-category" ? bulkTargetCategoryId : undefined,
        },
      });
      invalidateStorefrontQueries();
      toast.success(ta("bulkManageUpdated", { count: res.updatedCount }));
    } catch (error) {
      setAdminData((prev) => (prev ? { ...prev, products: snapshot } : prev));
      toast.error(messageOf(error));
    }
  };

  const handleBulkDeleteSelected = useCallback(() => {
    if (!adminData || previewReadOnly || selectedProductIds.length === 0) return;
    const idSet = new Set(selectedProductIds.slice(0, 200));
    const targets = adminData.products.filter((item) => idSet.has(item.id));
    scheduleOptimisticDeleteProducts(targets);
  }, [adminData, previewReadOnly, scheduleOptimisticDeleteProducts, selectedProductIds]);

  const handleRequestDeleteProduct = useCallback(
    (product: Product) => {
      scheduleOptimisticDeleteProducts([product]);
    },
    [scheduleOptimisticDeleteProducts],
  );

  const handleOpenEditProduct = useCallback((product: Product) => {
    setProductIsNew(false);
    setProductIdManual(true);
    setProductDraft(toProductDraft(product));
  }, []);

  const handleDuplicateProduct = useCallback((draft: ProductDraft) => {
    setProductIsNew(true);
    setProductIdManual(false);
    setProductDraft(draft);
  }, []);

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
      invalidateStorefrontQueries();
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

    const prevCategories = adminData.categories;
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

    try {
      await reorderCategories({ data: { orderedIds } });
      invalidateStorefrontQueries();
      toast.success(ta("categoryOrderSaved"));
    } catch (error) {
      setAdminData((prev) => (prev ? { ...prev, categories: prevCategories } : prev));
      toast.error(messageOf(error));
    }
  };

  const handleQuickToggleCategoryActive = async (category: Category) => {
    if (previewReadOnly) return;
    const prevActive = category.isActive;
    const nextActive = !prevActive;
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
    try {
      await quickToggleCategoryActive({ data: { id: category.id, isActive: nextActive } });
      invalidateStorefrontQueries();
    } catch (error) {
      setAdminData((prev) =>
        prev
          ? {
              ...prev,
              categories: prev.categories.map((c) =>
                c.id === category.id ? { ...c, isActive: prevActive } : c,
              ),
            }
          : prev,
      );
      toast.error(messageOf(error));
    }
  };

  const confirmPendingDelete = async () => {
    if (!pendingDelete || busy) return;
    const target = pendingDelete;
    setPendingDelete(null);
    if (target.type === "product") {
      const product = adminData?.products.find((p) => p.id === target.id);
      if (product) scheduleOptimisticDeleteProducts([product]);
      return;
    }
    setBusy(true);
    try {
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
      invalidateStorefrontQueries();
      toast.success(ta("categoryDeleted"));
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
      invalidateStorefrontQueries();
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
        homeSections: baseSettings.homeSections,
      };
      await saveSettings({ data: nextSettings });
      setSettingsDraft(nextSettings);
      setAdminData((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
      invalidateStorefrontQueries();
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
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-muted-foreground">
        {ta("checkingSession")}
      </div>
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

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: typeof Package;
    badge?: number;
    badgeTone?: "default" | "warning";
  }> = [
    { id: "products", label: ta("tabProducts"), icon: Package },
    { id: "popular", label: ta("tabPopular"), icon: Flame, badge: stats.featured },
    {
      id: "alerts",
      label: ta("tabAlerts"),
      icon: AlertTriangle,
      badge: stats.lowStock,
      badgeTone: stats.lowStock > 0 ? "warning" : "default",
    },
    { id: "orders", label: ta("tabSales"), icon: BarChart3 },
    { id: "discounts", label: ta("tabDiscounts"), icon: Percent, badge: stats.discounted },
    { id: "categories", label: ta("tabCategories"), icon: LayoutGrid, badge: categories.length },
    { id: "banners", label: ta("tabBanners"), icon: Image },
    { id: "settings", label: ta("tabSettings"), icon: Settings },
  ];

  return (
    <div className="min-w-0 bg-surface px-2.5 py-2 sm:px-5 sm:py-5">
      <div className="mx-auto min-w-0 max-w-6xl">
        <header className="overflow-hidden rounded-xl border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3">
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-extrabold leading-tight text-foreground sm:text-lg">
                {ta("title")}
              </h1>
              <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
                <span className="sm:hidden">{adminData.email}</span>
                <span className="hidden sm:inline">
                  {ta("signedInAs", { email: adminData.email })}
                </span>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {adminData.settings && (
                <button
                  type="button"
                  onClick={() => void handleQuickToggleDeliveryStatus()}
                  disabled={effectiveBusy || previewReadOnly}
                  title={ta("quickToggleDelivery")}
                  aria-label={
                    adminData.settings.deliveryOpen !== false
                      ? ta("deliveryOpenBadge")
                      : ta("deliveryPausedBadge")
                  }
                  aria-pressed={adminData.settings.deliveryOpen !== false}
                  className={`inline-flex h-8.5 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors disabled:opacity-50 sm:h-9 sm:border sm:px-2.5 ${
                    adminData.settings.deliveryOpen !== false
                      ? "bg-emerald-50 text-emerald-900 hover:bg-emerald-100 sm:border-emerald-200"
                      : "bg-rose-50 text-rose-900 hover:bg-rose-100 sm:border-rose-200"
                  }`}
                >
                  {adminData.settings.deliveryOpen !== false ? (
                    <Truck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  ) : (
                    <PauseCircle className="h-3.5 w-3.5 shrink-0 text-rose-700" />
                  )}
                  <span className="sm:hidden">
                    {adminData.settings.deliveryOpen !== false
                      ? ta("deliveryOpenShort")
                      : ta("deliveryPausedShort")}
                  </span>
                  <span className="hidden sm:inline">
                    {adminData.settings.deliveryOpen !== false
                      ? ta("deliveryOpenBadge")
                      : ta("deliveryPausedBadge")}
                  </span>
                </button>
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
                aria-label={ta("editOnStorefront")}
                title={ta("editOnStorefront")}
                className="h-8.5 gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold sm:h-9 sm:gap-1.5 sm:px-3"
              >
                <Pencil className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden min-[360px]:inline sm:hidden">{ta("edit")}</span>
                <span className="hidden sm:inline">{ta("editOnStorefront")}</span>
              </Button>
              <Link
                to="/"
                aria-label={ta("viewStore")}
                title={ta("viewStore")}
                className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:w-auto sm:gap-1.5 sm:border sm:border-border sm:bg-card sm:px-3"
              >
                <Store className="h-4 w-4 shrink-0" />
                <span className="hidden text-xs font-semibold sm:inline">{ta("viewStore")}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={effectiveBusy}
                aria-label={ta("signOut")}
                title={ta("signOut")}
                className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-50 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:h-9 sm:w-auto sm:gap-1.5 sm:border sm:border-border sm:bg-card sm:px-3 sm:hover:border-destructive/30"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="hidden text-xs font-semibold sm:inline">{ta("signOut")}</span>
              </button>
            </div>
          </div>

          <nav
            aria-label={ta("sectionsLabel")}
            className="scroll-fade-x flex items-stretch gap-0.5 overflow-x-auto border-t border-border/60 pe-8 ps-2 pt-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:pe-8 sm:ps-3.5 [&::-webkit-scrollbar]:hidden"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const isWarning = item.badgeTone === "warning";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setProductDraft(null);
                    setCategoryDraft(null);
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`relative inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-xs font-semibold transition-colors sm:h-11 sm:px-3 sm:text-[13px] ${
                    active
                      ? isWarning
                        ? "border-amber-600 text-amber-800"
                        : "border-primary text-primary"
                      : isWarning
                        ? "border-transparent text-amber-800/85 hover:bg-amber-50/70 hover:text-amber-900"
                        : "border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  <span>{item.label}</span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        isWarning
                          ? "text-amber-700"
                          : active
                            ? "text-primary/80"
                            : "text-muted-foreground/75"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {previewReadOnly && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <strong>{ta("previewNoticeTitle")}</strong> {ta("previewNoticeBody")}
          </div>
        )}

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
            lowStockThreshold={lowStockThreshold}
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
                categoryId: productCategoryFilter || categories[0]?.id || "",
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
            onOpenEditProduct={handleOpenEditProduct}
            onDuplicateProduct={handleDuplicateProduct}
            onRequestDeleteProduct={handleRequestDeleteProduct}
            onBulkDeleteSelected={handleBulkDeleteSelected}
            onQuickToggleProductFlag={handleQuickToggleProductFlag}
            onBulkAction={handleBulkAction}
            onRefreshAdminData={refreshAdminData}
          />
        )}

        {section === "alerts" && (
          <div className="mt-4">
            <LowStockAlertPanel
              products={products}
              threshold={lowStockThreshold}
              busy={effectiveBusy}
              previewReadOnly={previewReadOnly}
              onThresholdChange={handleThresholdChange}
              onQuickRestock={handleQuickRestock}
              onEditProduct={handleOpenEditProduct}
              onViewAllLowStock={() => {
                setSection("products");
                setProductViewMode("list");
                setProductStatusFilter("low-stock");
                setProductCategoryFilter("");
              }}
            />
          </div>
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
                overviewStats={{
                  totalProducts: products.length,
                  discountedCount: stats.discounted,
                  lowStockCount: stats.lowStock,
                  categoriesCount: categories.length,
                  onOpenProducts: () => {
                    setSection("products");
                    setProductStatusFilter("all");
                  },
                  onOpenDiscounts: () => setSection("discounts"),
                  onOpenAlerts: () => setSection("alerts"),
                  onOpenCategories: () => setSection("categories"),
                }}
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
              <HomeSectionsManager
                value={adminData.settings?.homeSections}
                categories={categories}
                disabled={effectiveBusy || imageUploading}
                previewReadOnly={previewReadOnly}
                onSaved={(nextHomeSections) => {
                  setAdminData((prev) =>
                    prev && prev.settings
                      ? {
                          ...prev,
                          settings: { ...prev.settings, homeSections: nextHomeSections },
                        }
                      : prev,
                  );
                  setSettingsDraft((prev) =>
                    prev ? { ...prev, homeSections: nextHomeSections } : prev,
                  );
                  invalidateStorefrontQueries();
                }}
              />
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
    </div>
  );
}
