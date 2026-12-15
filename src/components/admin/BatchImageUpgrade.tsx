import { useState } from "react";
import { Camera, Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/data/products";
import { resolveProductImage } from "@/data/products";
import { supabase } from "@/integrations/supabase/client";
import { MAX_STUDIO_SAMPLE_PRODUCTS, toggleStudioSample } from "@/lib/studio-batch";
import { Button } from "@/components/ui/button";
import { StudioPhotoEditor } from "@/components/admin/StudioPhotoEditor";

type SampleProduct = Pick<Product, "id" | "name" | "image">;
const BACKGROUND_REMOVAL_KEY = "bitaco-market-background-removal";

interface BatchImageUpgradeProps {
  products: SampleProduct[];
  onImported: () => Promise<void>;
  disabled?: boolean;
  imageUploading?: boolean;
  previewReadOnly?: boolean;
  onBusyChange?: (busy: boolean) => void;
}

function getSampleImageUrl(image: string) {
  if (image.startsWith("local:")) return resolveProductImage(image);
  if (image.startsWith("https://") || image.startsWith("http://")) return image;
  return supabase.storage.from("product-images").getPublicUrl(image).data.publicUrl;
}

export function BatchImageUpgrade({
  products,
  onImported,
  disabled = false,
  imageUploading = false,
  previewReadOnly = false,
  onBusyChange,
}: BatchImageUpgradeProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [approvedIds, setApprovedIds] = useState<string[]>([]);
  const [approvedPreviews, setApprovedPreviews] = useState<Record<string, string>>({});
  const [activeProduct, setActiveProduct] = useState<SampleProduct | null>(null);
  const [source, setSource] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [removeBackground, setRemoveBackground] = useState(() => {
    try {
      return window.localStorage.getItem(BACKGROUND_REMOVAL_KEY) !== "false";
    } catch {
      return true;
    }
  });

  const selectProduct = (productId: string) => {
    setSelectedIds((selected) => {
      if (
        !selected.includes(productId) &&
        selected.length + approvedIds.length >= MAX_STUDIO_SAMPLE_PRODUCTS
      ) {
        return selected;
      }
      return toggleStudioSample(selected, productId);
    });
  };

  const handleBackgroundRemovalChange = (enabled: boolean) => {
    setRemoveBackground(enabled);
    try {
      window.localStorage.setItem(BACKGROUND_REMOVAL_KEY, String(enabled));
    } catch {
      toast.error("Could not save this photo-processing preference.");
    }
  };

  const openEditor = async (product: SampleProduct) => {
    setBusy(true);
    onBusyChange?.(true);
    try {
      let image: Blob;
      if (product.image.startsWith("local:")) {
        const response = await fetch(resolveProductImage(product.image));
        if (!response.ok) throw new Error("The sample photo could not be opened.");
        image = await response.blob();
      } else if (product.image.startsWith("https://") || product.image.startsWith("http://")) {
        const response = await fetch(product.image);
        if (!response.ok) throw new Error("The sample photo could not be opened.");
        image = await response.blob();
      } else {
        const { data, error } = await supabase.storage
          .from("product-images")
          .download(product.image);
        if (error || !data) throw error ?? new Error("The sample photo could not be downloaded.");
        image = data;
      }
      setActiveProduct(product);
      setSource(image);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The sample photo could not be opened.");
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  const approveProductImage = async (image: Blob) => {
    if (!activeProduct) throw new Error("Select a sample product before saving its photo.");
    const storage = supabase.storage.from("product-images");
    const newPath = previewReadOnly
      ? `preview/products/${crypto.randomUUID()}.webp`
      : `products/studio/${activeProduct.id}-${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await storage.upload(newPath, image, {
      cacheControl: "31536000",
      contentType: "image/webp",
      upsert: false,
    });
    if (uploadError) throw uploadError;

    if (!previewReadOnly) {
      const { error: updateError } = await supabase
        .from("products")
        .update({ image: newPath })
        .eq("id", activeProduct.id)
        .select("id")
        .single();
      if (updateError) {
        const { error: cleanupError } = await storage.remove([newPath]);
        if (cleanupError) {
          console.error("Could not remove the unreferenced approved product image.", cleanupError);
        }
        throw updateError;
      }
    }

    setSelectedIds((selected) => selected.filter((id) => id !== activeProduct.id));
    setApprovedIds((approved) => [...approved, activeProduct.id]);
    if (previewReadOnly) {
      setApprovedPreviews((previews) => ({
        ...previews,
        [activeProduct.id]: storage.getPublicUrl(newPath).data.publicUrl,
      }));
    }
    setActiveProduct(null);
    setSource(null);
    setBusy(false);
    onBusyChange?.(false);
    toast.success(
      previewReadOnly
        ? `${activeProduct.name} photo saved to preview storage; the catalog is unchanged.`
        : `${activeProduct.name} photo approved and saved.`,
    );
    if (!previewReadOnly) {
      try {
        await onImported();
      } catch {
        toast.error("The image was saved. Reload the admin page to refresh the product list.");
      }
    }
  };

  const cancelEditor = () => {
    setActiveProduct(null);
    setSource(null);
    setBusy(false);
    onBusyChange?.(false);
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-primary" />
          Five-product photo trial
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Select up to {MAX_STUDIO_SAMPLE_PRODUCTS} samples. Photos are only downloaded for local
          preview; each product stays unchanged until you approve its edited image.
        </p>
      </div>

      {previewReadOnly && (
        <p className="mt-3 text-sm text-amber-700">
          Approved photos are saved to isolated preview storage only; catalog products stay
          unchanged.
        </p>
      )}

      {!activeProduct && (
        <div className="mt-4 space-y-3">
          <p className="text-xs font-medium text-muted-foreground" aria-live="polite">
            {selectedIds.length + approvedIds.length} of {MAX_STUDIO_SAMPLE_PRODUCTS} trial products
            used
          </p>
          <label className="flex min-h-10 items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={removeBackground}
              onChange={(event) => handleBackgroundRemovalChange(event.target.checked)}
              disabled={busy || disabled}
              className="h-4 w-4 accent-primary"
            />
            <Sparkles className="h-4 w-4 text-primary" />
            Use AI background removal (falls back to edge cleanup)
          </label>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {products.map((product) => {
              const selected = selectedIds.includes(product.id);
              const approved = approvedIds.includes(product.id);
              return (
                <div
                  key={product.id}
                  className="flex items-center gap-3 rounded-lg border border-border p-2"
                >
                  <img
                    src={getSampleImageUrl(product.image)}
                    alt=""
                    className="h-12 w-12 rounded bg-white object-contain p-1"
                  />
                  <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selected || approved}
                      disabled={
                        busy ||
                        disabled ||
                        approved ||
                        (!selected &&
                          selectedIds.length + approvedIds.length >= MAX_STUDIO_SAMPLE_PRODUCTS)
                      }
                      onChange={() => selectProduct(product.id)}
                      className="h-4 w-4 shrink-0 accent-primary"
                    />
                    <span className="truncate">{product.name}</span>
                  </label>
                  {selected && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void openEditor(product)}
                      disabled={busy || disabled || imageUploading}
                    >
                      <Camera className="h-4 w-4" />
                      Preview
                    </Button>
                  )}
                  {approved && (
                    <span className="flex items-center gap-2 text-xs font-medium text-primary">
                      {previewReadOnly ? "Preview saved" : "Approved"}
                      {approvedPreviews[product.id] && (
                        <a
                          href={approvedPreviews[product.id]}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                        >
                          View image
                        </a>
                      )}
                    </span>
                  )}
                  {selected && !approved && (
                    <Check className="h-4 w-4 shrink-0 text-primary" aria-label="Selected" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeProduct && source && (
        <div className="mt-4">
          <StudioPhotoEditor
            key={activeProduct.id}
            source={source}
            onApprove={approveProductImage}
            onCancel={cancelEditor}
            useAiBackgroundRemoval={removeBackground}
            title={`Preview: ${activeProduct.name}`}
          />
        </div>
      )}
    </section>
  );
}
