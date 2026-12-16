import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LogOut, Plus, Save, Search, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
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
import {
  claimAdminAccess,
  deleteCategory,
  deleteProduct,
  getAdminData,
  saveCategory,
  saveProduct,
  saveSettings,
} from "@/lib/admin.functions";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { BulkProductImport } from "@/components/admin/BulkProductImport";
import { normalizeProductImage } from "@/lib/image-processing";
import { PromoPosterGenerator } from "@/components/admin/PromoPosterGenerator";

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

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function adminImagePreview(value: string) {
  if (!value) return "";
  if (value.startsWith("local:")) return resolveProductImage(value);
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  return supabase.storage.from("product-images").getPublicUrl(value).data.publicUrl;
}

function AdminPage() {
  const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";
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
  const [categoryDraft, setCategoryDraft] = useState<Category | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);
  const [productQuery, setProductQuery] = useState("");
  const productEditorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!productDraft || typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      productEditorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }
  }, [productDraft]);

  const refreshAdminData = useCallback(async () => {
    let result = await getAdminData();
    if (!result.isAdmin) {
      await claimAdminAccess();
      result = await getAdminData();
    }
    if (!result.isAdmin || !result.settings) {
      throw new Error("This account does not have administrator access.");
    }
    setAdminData(result);
    setSettingsDraft(result.settings);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => supabase.auth.getSession())
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          setAuthError(error.message);
          setLoading(false);
          return;
        }
        if (data.session?.user.email) {
          setEmail(data.session.user.email);
          try {
            await refreshAdminData();
          } catch (loadError) {
            if (active) setAuthError(messageOf(loadError));
          }
        }
        if (active) setLoading(false);
      })
      .catch((sessionError) => {
        if (!active) return;
        setAuthError(messageOf(sessionError));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAdminData]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setAuthError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      await refreshAdminData();
      setPassword("");
      toast.success("Administrator session started.");
    } catch (error) {
      setAuthError(messageOf(error));
    } finally {
      setBusy(false);
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    setAdminData(null);
    setProductDraft(null);
    setCategoryDraft(null);
    setPassword("");
    setAuthError(error?.message ?? "");
    setBusy(false);
  };

  const saveProductDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!productDraft || imageUploading) return;
    setBusy(true);
    try {
      await saveProduct({ data: productDraft });
      await refreshAdminData();
      setProductDraft(null);
      toast.success("Product saved.");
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
      toast.success("Category saved.");
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm("Delete this product? This cannot be undone.")) return;
    setBusy(true);
    try {
      await deleteProduct({ data: { id } });
      await refreshAdminData();
      toast.success("Product deleted.");
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!window.confirm("Delete this category? Products must be moved first.")) return;
    setBusy(true);
    try {
      await deleteCategory({ data: { id } });
      await refreshAdminData();
      toast.success("Category deleted.");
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
      toast.success("Store settings saved.");
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const standardizeStoredProductImages = async () => {
    if (studioBusy || previewReadOnly || !adminData) return;

    const storedProducts: Array<{ id: string; image: string }> = [];
    let scannedProducts = 0;
    try {
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase
          .from("products")
          .select("id, image")
          .order("id")
          .range(offset, offset + 499);
        if (error) throw error;
        const page = data ?? [];
        scannedProducts += page.length;
        storedProducts.push(...page.filter((product) => Boolean(product.image)));
        if (page.length < 500) break;
      }
    } catch (error) {
      toast.error(messageOf(error));
      return;
    }

    const skipped = scannedProducts - storedProducts.length;

    if (storedProducts.length === 0) {
      toast.info("No product photos were found to process.");
      return;
    }

    setStudioBusy(true);
    setBusy(true);
    setStudioTotal(storedProducts.length);
    setStudioProgress(`0/${storedProducts.length}`);
    const storage = supabase.storage.from("product-images");
    let completed = 0;
    let failed = 0;

    try {
      for (let index = 0; index < storedProducts.length; index += 1) {
        const product = storedProducts[index];
        if (!product)
          throw new Error("The product list changed while photos were being processed.");
        try {
          let sourceImage: Blob;
          if (product.image.startsWith("local:")) {
            const response = await fetch(resolveProductImage(product.image));
            if (!response.ok) throw new Error("Local product photo could not be downloaded.");
            sourceImage = await response.blob();
          } else if (product.image.startsWith("https://") || product.image.startsWith("http://")) {
            const response = await fetch(product.image);
            if (!response.ok) throw new Error("Remote product photo could not be downloaded.");
            sourceImage = await response.blob();
          } else {
            const { data, error } = await storage.download(product.image);
            if (error || !data) throw error ?? new Error("Photo could not be downloaded.");
            sourceImage = data;
          }

          const processed = await normalizeProductImage(sourceImage, {
            removeBackground: studioRemoveBackground,
          });
          const newPath = `products/studio/${product.id}-${crypto.randomUUID()}.${processed.extension}`;
          const { error: uploadError } = await storage.upload(newPath, processed.blob, {
            cacheControl: "31536000",
            contentType: processed.contentType,
            upsert: false,
          });
          if (uploadError) throw uploadError;

          const { error: updateError } = await supabase
            .from("products")
            .update({ image: newPath })
            .eq("id", product.id);
          if (updateError) {
            await storage.remove([newPath]);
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

      const summary = `${completed} photo(s) standardized; ${failed} failed; ${skipped} skipped.`;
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
        Checking administrator session…
      </main>
    );
  }

  if (!adminData?.isAdmin) {
    return (
      <main className="bg-surface px-4 py-14 sm:py-20">
        <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Bitaco Market
          </p>
          <h1 className="mt-2 text-2xl font-bold text-foreground">Store administration</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with the administrator account to manage products, categories, and delivery
            settings.
          </p>
          {!isSupabaseConfigured() && (
            <p
              role="status"
              className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"
            >
              Supabase credentials are not configured for this preview. Storefront browsing works
              with the built-in catalog; set <code>VITE_SUPABASE_URL</code> and{" "}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to enable admin sign-in.
            </p>
          )}
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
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
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Administrator access is restricted by the server-side ADMIN_EMAILS allowlist. Public
            visitors cannot edit store data.
          </p>
        </div>
      </main>
    );
  }

  const categories = adminData.categories;
  const products = adminData.products;
  const normalizedProductQuery = productQuery.trim().toLowerCase();
  const filteredProducts = products.filter(
    (product) =>
      !normalizedProductQuery ||
      product.name.toLowerCase().includes(normalizedProductQuery) ||
      product.category.toLowerCase().includes(normalizedProductQuery),
  );
  const availableProductCount = products.filter((product) => product.available).length;
  const featuredProductCount = products.filter((product) => product.featured).length;

  return (
    <main className="bg-surface px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Bitaco Market
            </p>
            <h1 className="mt-1 text-3xl font-bold text-foreground">Store administration</h1>
            <p className="mt-1 text-sm text-muted-foreground">Signed in as {adminData.email}</p>
          </div>
          <Button type="button" variant="outline" onClick={handleLogout} disabled={busy}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </header>

        {previewReadOnly && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"
          >
            <strong>Preview mode — read only.</strong> You can inspect and edit forms locally and
            test photo uploads, but product, category, and store-setting changes cannot be saved to
            the live market.
          </div>
        )}

        <nav aria-label="Administration sections" className="mt-6 flex flex-wrap gap-2">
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
                ? "Products"
                : item === "categories"
                  ? "Categories"
                  : "Store settings"}
            </Button>
          ))}
        </nav>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Products</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {products.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Available</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {availableProductCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Featured</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {featuredProductCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Categories</p>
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
                    Product photo studio
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Standardize all existing product photos to 800 × 800 WebP with a white
                    background and preserved proportions. Original images remain unchanged.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void standardizeStoredProductImages()}
                  disabled={studioBusy || busy || imageUploading || previewReadOnly}
                  className="shrink-0"
                >
                  <Sparkles className="h-4 w-4" />
                  {studioBusy ? `Processing ${studioProgress}…` : "Standardize existing photos"}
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
                Remove simple edge-connected backgrounds while processing
              </label>
              {studioBusy && (
                <div className="mt-3 space-y-1">
                  <progress
                    className="h-2 w-full accent-primary"
                    value={Number(studioProgress.split("/")[0]) || 0}
                    max={studioTotal}
                    aria-label="Photo standardization progress"
                  />
                  <p className="text-xs text-muted-foreground" aria-live="polite">
                    Processing {studioProgress}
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
                    <h2 className="text-lg font-bold text-foreground">Products</h2>
                    <p className="text-xs text-muted-foreground">{products.length} products</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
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
                      })
                    }
                    disabled={busy || imageUploading || categories.length === 0}
                  >
                    <Plus className="h-4 w-4" /> Add product
                  </Button>
                </div>
                <div className="relative mt-4">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={productQuery}
                    onChange={(event) => setProductQuery(event.target.value)}
                    placeholder="Search products or categories"
                    aria-label="Search products"
                    className="pl-9"
                  />
                </div>
                <div className="mt-4 divide-y divide-border">
                  {filteredProducts.map((product) => (
                    <div key={product.id} className="flex items-center gap-3 py-3">
                      {adminImagePreview(product.image) ? (
                        <img
                          src={adminImagePreview(product.image)}
                          alt=""
                          className="h-12 w-12 rounded-md border border-border bg-white object-contain p-1"
                        />
                      ) : (
                        <div
                          className="h-12 w-12 rounded-md border border-border bg-surface"
                          aria-hidden
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {product.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatIqd(product.priceIqd)} ·{" "}
                          {product.originalPriceIqd &&
                            product.originalPriceIqd > product.priceIqd && (
                              <del className="me-1">{formatIqd(product.originalPriceIqd)} · </del>
                            )}
                          {product.available ? "Available" : "Unavailable"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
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
                          })
                        }
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Delete ${product.name}`}
                        onClick={() => void handleDeleteProduct(product.id)}
                        disabled={busy || previewReadOnly}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                  {filteredProducts.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      {products.length === 0
                        ? "No products yet. Add the first product using the form."
                        : "No products match this search."}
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
                    {productDraft ? "Edit product" : "Product details"}
                  </h2>
                  {productDraft && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setProductDraft(null)}
                      aria-label="Close product editor"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {productDraft ? (
                  <form onSubmit={saveProductDraft} className="mt-4 space-y-3">
                    <div className="space-y-1">
                      <Label htmlFor="product-name">Product name</Label>
                      <Input
                        id="product-name"
                        required
                        minLength={2}
                        value={productDraft.name}
                        onChange={(event) =>
                          setProductDraft((draft) =>
                            draft
                              ? {
                                  ...draft,
                                  name: event.target.value,
                                  id: draft.id || slugify(event.target.value),
                                }
                              : draft,
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="product-id">Product ID (lowercase slug)</Label>
                      <Input
                        id="product-id"
                        required
                        value={productDraft.id}
                        onChange={(event) =>
                          setProductDraft((draft) =>
                            draft ? { ...draft, id: slugify(event.target.value) } : draft,
                          )
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="product-price">Price</Label>
                        <Input
                          id="product-price"
                          type="number"
                          min="0"
                          step="1"
                          required
                          value={productDraft.priceIqd}
                          onChange={(event) =>
                            setProductDraft((draft) =>
                              draft ? { ...draft, priceIqd: Number(event.target.value) } : draft,
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="product-unit">Unit</Label>
                        <Input
                          id="product-unit"
                          required
                          value={productDraft.unit}
                          onChange={(event) =>
                            setProductDraft((draft) =>
                              draft ? { ...draft, unit: event.target.value } : draft,
                            )
                          }
                          placeholder="1 kg / 1 pcs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="product-original-price">Original price (optional)</Label>
                      <Input
                        id="product-original-price"
                        type="number"
                        min={productDraft.priceIqd}
                        step="1"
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
                      <p className="text-xs text-muted-foreground">
                        Set a higher previous price to show a discount.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="product-category">Category</Label>
                      <select
                        id="product-category"
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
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
                      <Label htmlFor="product-description">Description</Label>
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
                      label="Product image"
                      disabled={busy}
                      onUploadingChange={setImageUploading}
                    />
                    <div className="space-y-1">
                      <Label htmlFor="product-stock">
                        Stock quantity (leave blank for unlimited)
                      </Label>
                      <Input
                        id="product-stock"
                        type="number"
                        min="0"
                        step="1"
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
                      />{" "}
                      Available for order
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
                      />{" "}
                      Featured product
                    </label>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={busy || imageUploading || previewReadOnly}
                    >
                      <Save className="h-4 w-4" /> Save product
                    </Button>
                  </form>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Select a product to edit, or choose Add product to create a new catalog item.
                    Upload an image directly from your phone camera or photo library.
                  </p>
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
                  <h2 className="text-lg font-bold text-foreground">Categories</h2>
                  <p className="text-xs text-muted-foreground">{categories.length} categories</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    setCategoryDraft({
                      id: "",
                      name: "",
                      description: "",
                      image: "",
                      sortOrder: categories.length * 10,
                      isActive: true,
                    })
                  }
                >
                  <Plus className="h-4 w-4" /> Add category
                </Button>
              </div>
              <div className="mt-4 divide-y divide-border">
                {categories.map((category) => (
                  <div key={category.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {category.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {category.isActive ? "Active" : "Hidden"} · {category.id}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setCategoryDraft({ ...category })}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${category.name}`}
                      onClick={() => void handleDeleteCategory(category.id)}
                      disabled={busy || previewReadOnly}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-foreground">
                  {categoryDraft ? "Edit category" : "Category details"}
                </h2>
                {categoryDraft && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Close category editor"
                    onClick={() => setCategoryDraft(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {categoryDraft ? (
                <form onSubmit={saveCategoryDraft} className="mt-4 space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="category-name">Name</Label>
                    <Input
                      id="category-name"
                      required
                      minLength={2}
                      value={categoryDraft.name}
                      onChange={(event) =>
                        setCategoryDraft((draft) =>
                          draft
                            ? {
                                ...draft,
                                name: event.target.value,
                                id: draft.id || slugify(event.target.value),
                              }
                            : draft,
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="category-id">Category ID (lowercase slug)</Label>
                    <Input
                      id="category-id"
                      required
                      value={categoryDraft.id}
                      onChange={(event) =>
                        setCategoryDraft((draft) =>
                          draft ? { ...draft, id: slugify(event.target.value) } : draft,
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="category-description">Description</Label>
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
                    label="Category image"
                    disabled={busy}
                    onUploadingChange={setImageUploading}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="category-sort">Sort order</Label>
                    <Input
                      id="category-sort"
                      type="number"
                      min="0"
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
                    />{" "}
                    Visible in storefront
                  </label>
                  <Button type="submit" className="w-full" disabled={busy || previewReadOnly}>
                    <Save className="h-4 w-4" /> Save category
                  </Button>
                </form>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  Create and organize the storefront categories here. A category with products
                  cannot be deleted until those products are moved or removed.
                </p>
              )}
            </div>
          </section>
        )}

        {section === "settings" && settingsDraft && (
          <section className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-6">
            <h2 className="text-lg font-bold text-foreground">Store and delivery settings</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              These values are used in the storefront and WhatsApp order message.
            </p>
            <form onSubmit={saveStoreSettings} className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="setting-whatsapp">WhatsApp number</Label>
                <Input
                  id="setting-whatsapp"
                  value={settingsDraft.whatsappNumber}
                  onChange={(event) =>
                    setSettingsDraft((draft) =>
                      draft ? { ...draft, whatsappNumber: event.target.value } : draft,
                    )
                  }
                  placeholder="+964 750 123 4567"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="setting-phone">Store phone</Label>
                <Input
                  id="setting-phone"
                  value={settingsDraft.storePhone}
                  onChange={(event) =>
                    setSettingsDraft((draft) =>
                      draft ? { ...draft, storePhone: event.target.value } : draft,
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="setting-delivery-fee">Delivery fee (blank if not fixed)</Label>
                <Input
                  id="setting-delivery-fee"
                  type="number"
                  min="0"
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
                <Label htmlFor="setting-minimum">Minimum order</Label>
                <Input
                  id="setting-minimum"
                  type="number"
                  min="0"
                  value={settingsDraft.minimumOrderIqd}
                  onChange={(event) =>
                    setSettingsDraft((draft) =>
                      draft ? { ...draft, minimumOrderIqd: Number(event.target.value) } : draft,
                    )
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="setting-zones">Delivery zones</Label>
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
                <Label htmlFor="setting-window">Delivery window</Label>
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
                <Label htmlFor="setting-hours">Opening hours</Label>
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
                <Label htmlFor="setting-address">Store address</Label>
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
                  <Save className="h-4 w-4" /> Save store settings
                </Button>
              </div>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
