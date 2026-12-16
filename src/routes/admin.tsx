import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, Plus, Save, Search, Sparkles, Store, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { BulkProductImport } from "@/components/admin/BulkProductImport";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { PromoPosterGenerator } from "@/components/admin/PromoPosterGenerator";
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
import { Textarea } from "@/components/ui/textarea";
import {
  formatIqd,
  resolveProductImage,
  type Category,
  type Product,
  type StoreSettings,
} from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import {
  changeAdminPassword,
  deleteCategory,
  deleteProduct,
  deleteR2ImageObjects,
  getAdminData,
  getAdminSetup,
  saveCategory,
  saveProduct,
  saveSettings,
  setupAdminCredentials,
  signInAdmin,
  updateProductImagePath,
} from "@/lib/admin.functions";
import { getAdminToken, setAdminToken, uploadAdminImage } from "@/lib/admin-session";
import { useI18n } from "@/lib/i18n";
import { normalizeProductImage } from "@/lib/image-processing";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Store Administration — Bitaco Market" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminPage,
});

type Section = "products" | "categories" | "settings";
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
>;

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

function AdminPage() {
  const queryClient = useQueryClient();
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
  const [authError, setAuthError] = useState("");

  const [productDraft, setProductDraft] = useState<ProductDraft | null>(null);
  const [productIsNew, setProductIsNew] = useState(false);
  const [productIdManual, setProductIdManual] = useState(false);

  const [categoryDraft, setCategoryDraft] = useState<Category | null>(null);
  const [categoryIsNew, setCategoryIsNew] = useState(false);
  const [categoryIdManual, setCategoryIdManual] = useState(false);

  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);
  const [productQuery, setProductQuery] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const productEditorRef = useRef<HTMLDivElement>(null);
  const categoryEditorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!productDraft || typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      productEditorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }
  }, [productDraft]);

  useEffect(() => {
    if (!categoryDraft || typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      categoryEditorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }
  }, [categoryDraft]);

  const [setupMode, setSetupMode] = useState<"env" | "claimed" | "unclaimed">("env");

  const refreshAdminData = useCallback(async () => {
    const result = await getAdminData();
    if (!result.isAdmin || !result.settings) {
      throw new Error(ta("notAdminError"));
    }
    setAdminData(result);
    setSettingsDraft(result.settings);
    await queryClient.invalidateQueries({ queryKey: ["storefront"] });
  }, [queryClient, ta]);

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
      await saveProduct({ data: productDraft });
      await refreshAdminData();
      setProductDraft(null);
      toast.success(ta("productSaved"));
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
      await refreshAdminData();
      setCategoryDraft(null);
      toast.success(ta("categorySaved"));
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
        await refreshAdminData();
        toast.success(ta("productDeleted"));
      } else {
        await deleteCategory({ data: { id: target.id } });
        if (categoryDraft?.id === target.id) setCategoryDraft(null);
        await refreshAdminData();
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
      await saveSettings({ data: settingsDraft });
      await refreshAdminData();
      toast.success(ta("settingsSaved"));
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
            <Button type="submit" className="w-full" disabled={busy}>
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
  const normalizedProductQuery = productQuery.trim().toLowerCase();
  const filteredProducts = products.filter((product) => {
    if (productCategoryFilter && product.categoryId !== productCategoryFilter) return false;
    if (!normalizedProductQuery) return true;
    return (
      product.name.toLowerCase().includes(normalizedProductQuery) ||
      product.category.toLowerCase().includes(normalizedProductQuery) ||
      product.id.toLowerCase().includes(normalizedProductQuery)
    );
  });
  const availableProductCount = products.filter((product) => product.available).length;
  const featuredProductCount = products.filter((product) => product.featured).length;

  return (
    <main className="bg-surface px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {ta("brand")}
            </p>
            <h1 className="mt-1 text-3xl font-bold text-foreground">{ta("title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {ta("signedInAs", { email: adminData.email })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/">
                <Store className="h-4 w-4" />
                {ta("viewStore")}
              </Link>
            </Button>
            <Button type="button" variant="outline" onClick={handleLogout} disabled={busy}>
              <LogOut className="h-4 w-4" />
              {ta("signOut")}
            </Button>
          </div>
        </header>

        {previewReadOnly && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <strong>{ta("previewNoticeTitle")}</strong> {ta("previewNoticeBody")}
          </div>
        )}

        <nav aria-label={ta("sectionsLabel")} className="mt-6 flex flex-wrap gap-2">
          {(["products", "categories", "settings"] as const).map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={section === item ? "default" : "outline"}
              onClick={() => {
                setSection(item);
                setProductDraft(null);
                setCategoryDraft(null);
              }}
            >
              {item === "products"
                ? ta("tabProducts")
                : item === "categories"
                  ? ta("tabCategories")
                  : ta("tabSettings")}
            </Button>
          ))}
        </nav>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{ta("statProducts")}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {products.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{ta("statAvailable")}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {availableProductCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{ta("statFeatured")}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {featuredProductCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{ta("statCategories")}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {categories.length}
            </p>
          </div>
        </div>

        {section === "products" && (
          <div className="mt-6 space-y-6">
            <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                    <Sparkles className="h-4 w-4 text-primary" />
                    {ta("studioTitle")}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{ta("studioSubtitle")}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void standardizeStoredProductImages()}
                  disabled={studioBusy || busy || imageUploading || previewReadOnly}
                  className="shrink-0"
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
            </section>

            <BulkProductImport onImported={refreshAdminData} disabled={busy} />
            <PromoPosterGenerator products={products} />

            <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
              <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">{ta("tabProducts")}</h2>
                    <p className="text-xs text-muted-foreground">
                      {ta("productsCount", { count: products.length })}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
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
                      });
                    }}
                    disabled={busy || imageUploading || categories.length === 0}
                  >
                    <Plus className="h-4 w-4" />
                    {ta("addProduct")}
                  </Button>
                </div>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="search"
                      value={productQuery}
                      onChange={(event) => setProductQuery(event.target.value)}
                      placeholder={ta("searchPlaceholder")}
                      aria-label={ta("searchLabel")}
                      className="ps-9"
                    />
                  </div>
                  <select
                    value={productCategoryFilter}
                    onChange={(event) => setProductCategoryFilter(event.target.value)}
                    aria-label={ta("filterByCategory")}
                    className="h-10 rounded-md border border-input bg-white px-3 text-sm text-foreground"
                  >
                    <option value="">{ta("allCategoriesFilter")}</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 divide-y divide-border">
                  {filteredProducts.map((product) => (
                    <div key={product.id} className="flex items-center gap-3 py-3">
                      <ProductImage
                        src={product.image ? resolveProductImage(product.image) : ""}
                        alt={product.name}
                        width={48}
                        height={48}
                        className="h-12 w-12 shrink-0 rounded-md border border-border/60 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {product.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatIqd(product.priceIqd, locale)} {t("currencyIqd")} ·{" "}
                          {product.originalPriceIqd &&
                            product.originalPriceIqd > product.priceIqd && (
                              <del className="me-1">
                                {formatIqd(product.originalPriceIqd, locale)} {t("currencyIqd")}{" "}
                                ·{" "}
                              </del>
                            )}
                          {product.available ? ta("available") : ta("unavailable")} ·{" "}
                          {product.stockQuantity === null
                            ? ta("stockUnlimited")
                            : ta("stockCount", { count: product.stockQuantity })}
                        </p>
                      </div>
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
                          });
                        }}
                      >
                        {ta("edit")}
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={ta("deleteTargetLabel", { name: product.name })}
                        onClick={() =>
                          setPendingDelete({
                            type: "product",
                            id: product.id,
                            name: product.name,
                          })
                        }
                        disabled={busy || previewReadOnly}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                  {filteredProducts.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      {products.length === 0 ? ta("noProductsYet") : ta("noMatchingProducts")}
                    </p>
                  )}
                </div>
              </div>

              <div
                ref={productEditorRef}
                className="scroll-mt-4 rounded-xl border border-border bg-card p-4 sm:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-foreground">
                    {productDraft
                      ? productIsNew
                        ? ta("newProduct")
                        : ta("editProduct")
                      : ta("productDetails")}
                  </h2>
                  {productDraft && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setProductDraft(null)}
                      aria-label={ta("closeProductEditor")}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {productDraft ? (
                  <form onSubmit={saveProductDraft} className="mt-4 space-y-3">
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
                                  id:
                                    productIsNew && !productIdManual ? slugify(nextName) : draft.id,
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
                    <div className="space-y-1">
                      <Label htmlFor="product-original-price">{ta("originalPrice")}</Label>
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
                    <label className="flex items-center gap-2 text-sm">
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
                    <label className="flex items-center gap-2 text-sm">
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
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={busy || imageUploading || previewReadOnly}
                    >
                      <Save className="h-4 w-4" />
                      {ta("saveProduct")}
                    </Button>
                  </form>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">{ta("selectProductHint")}</p>
                )}
              </div>
            </section>
          </div>
        )}

        {section === "categories" && (
          <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
            <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-foreground">{ta("tabCategories")}</h2>
                  <p className="text-xs text-muted-foreground">
                    {ta("categoriesCount", { count: categories.length })}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setCategoryIsNew(true);
                    setCategoryIdManual(false);
                    setCategoryDraft({
                      id: "",
                      name: "",
                      description: "",
                      image: "",
                      sortOrder: categories.length * 10,
                      isActive: true,
                    });
                  }}
                >
                  <Plus className="h-4 w-4" />
                  {ta("addCategory")}
                </Button>
              </div>
              <div className="mt-4 divide-y divide-border">
                {categories.map((category) => (
                  <div key={category.id} className="flex items-center gap-3 py-3">
                    <ProductImage
                      src={category.image ? resolveProductImage(category.image) : ""}
                      alt={category.name}
                      width={40}
                      height={40}
                      className="h-10 w-10 shrink-0 rounded-md border border-border/60 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {category.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {category.isActive ? ta("active") : ta("hidden")} · {category.id}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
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
                      variant="ghost"
                      aria-label={ta("deleteTargetLabel", { name: category.name })}
                      onClick={() =>
                        setPendingDelete({
                          type: "category",
                          id: category.id,
                          name: category.name,
                        })
                      }
                      disabled={busy || previewReadOnly}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div
              ref={categoryEditorRef}
              className="scroll-mt-4 rounded-xl border border-border bg-card p-4 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-foreground">
                  {categoryDraft
                    ? categoryIsNew
                      ? ta("newCategory")
                      : ta("editCategory")
                    : ta("categoryDetails")}
                </h2>
                {categoryDraft && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={ta("closeCategoryEditor")}
                    onClick={() => setCategoryDraft(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {categoryDraft ? (
                <form onSubmit={saveCategoryDraft} className="mt-4 space-y-3">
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
                                id:
                                  categoryIsNew && !categoryIdManual ? slugify(nextName) : draft.id,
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
                  <label className="flex items-center gap-2 text-sm">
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
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={busy || imageUploading || previewReadOnly}
                  >
                    <Save className="h-4 w-4" />
                    {ta("saveCategory")}
                  </Button>
                </form>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">{ta("categoryHelpText")}</p>
              )}
            </div>
          </section>
        )}

        {section === "settings" && settingsDraft && (
          <div className="mt-6 space-y-6">
            <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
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
                  <Button type="submit" disabled={busy || imageUploading || previewReadOnly}>
                    <Save className="h-4 w-4" />
                    {ta("saveSettings")}
                  </Button>
                </div>
              </form>
            </section>

            {setupMode === "claimed" && (
              <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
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
                    <Button type="submit" variant="outline" disabled={busy || previewReadOnly}>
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
