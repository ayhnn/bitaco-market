import { useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolveProductImage, type Product } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import { uploadAdminImage } from "@/lib/admin-session";
import { deleteR2ImageObjects, updateProductImagePath } from "@/lib/admin.functions";
import { createResizedWebpThumbnail, normalizeProductImage } from "@/lib/image-processing";

interface AdminPhotoStudioCardProps {
  products: Product[];
  disabled?: boolean;
  previewReadOnly?: boolean;
  onRefresh: () => Promise<void>;
  onBusyChange?: (busy: boolean) => void;
}

export function AdminPhotoStudioCard({
  products,
  disabled = false,
  previewReadOnly = false,
  onRefresh,
  onBusyChange,
}: AdminPhotoStudioCardProps) {
  const { ta } = useAdminI18n();
  const [studioBusy, setStudioBusy] = useState(false);
  const [studioProgress, setStudioProgress] = useState("");
  const [studioTotal, setStudioTotal] = useState(0);
  const [studioRemoveBackground, setStudioRemoveBackground] = useState(true);

  const standardizeStoredProductImages = async () => {
    if (studioBusy || disabled || previewReadOnly) return;

    const storedProducts = products.filter((product) => Boolean(product.image));
    const skipped = products.length - storedProducts.length;

    if (storedProducts.length === 0) {
      toast.info(ta("studioNoPhotos"));
      return;
    }

    setStudioBusy(true);
    onBusyChange?.(true);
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
          const thumbBlob = await createResizedWebpThumbnail(processed.blob, 360).catch(() => null);
          const uploaded = await uploadAdminImage({
            blob: processed.blob,
            thumbBlob,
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

      if (completed > 0) await onRefresh();

      const summary = ta("studioSummary", { completed, failed, skipped });
      if (failed > 0) toast.error(summary);
      else toast.success(summary);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setStudioBusy(false);
      onBusyChange?.(false);
      setStudioProgress("");
      setStudioTotal(0);
    }
  };

  return (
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
          disabled={studioBusy || disabled || previewReadOnly}
          className="h-10 shrink-0"
        >
          <Sparkles className="h-4 w-4" />
          {studioBusy ? ta("studioProcessing", { progress: studioProgress }) : ta("studioButton")}
        </Button>
      </div>
      <label className="mt-3 flex min-h-10 items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={studioRemoveBackground}
          onChange={(event) => setStudioRemoveBackground(event.target.checked)}
          disabled={studioBusy || disabled}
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
  );
}
