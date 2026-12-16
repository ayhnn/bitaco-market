import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ImagePlus, Upload, X, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { resolveProductImage } from "@/data/products";
import { supabase } from "@/integrations/supabase/client";
import { normalizeImage, normalizeProductImage } from "@/lib/image-processing";

interface ImageUploadProps {
  value: string;
  onChange: (value: string) => void;
  folder: "products" | "categories";
  label: string;
  disabled?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

interface ReviewOptions {
  scale: number;
  offsetX: number;
  offsetY: number;
}

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const BACKGROUND_REMOVAL_KEY = "bitaco-market-background-removal";
const DEFAULT_REVIEW_OPTIONS: ReviewOptions = { scale: 100, offsetX: 0, offsetY: 0 };

function getPreviewUrl(value: string) {
  if (!value) return "";
  if (value.startsWith("local:")) return resolveProductImage(value);
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  return supabase.storage.from("product-images").getPublicUrl(value).data.publicUrl;
}

export function ImageUpload({
  value,
  onChange,
  folder,
  label,
  disabled = false,
  onUploadingChange,
}: ImageUploadProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(getPreviewUrl(value));
  const [reviewFile, setReviewFile] = useState<File | null>(null);
  const [reviewBlob, setReviewBlob] = useState<Blob | null>(null);
  const [reviewPreview, setReviewPreview] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [reviewOptions, setReviewOptions] = useState(DEFAULT_REVIEW_OPTIONS);
  const [removeBackground, setRemoveBackground] = useState(() => {
    try {
      return window.localStorage.getItem(BACKGROUND_REMOVAL_KEY) !== "false";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    setPreview(getPreviewUrl(value));
  }, [value]);

  useEffect(() => {
    onUploadingChange?.(Boolean(reviewFile) || processing || uploading);
  }, [onUploadingChange, processing, reviewFile, uploading]);

  useEffect(() => {
    if (!reviewFile) {
      setReviewPreview("");
      return;
    }

    let active = true;
    let objectUrl = "";
    setProcessing(true);
    setReviewBlob(null);
    setReviewError("");
    setReviewPreview("");
    const timer = window.setTimeout(() => {
      void normalizeProductImage(reviewFile, {
        removeBackground,
        scale: reviewOptions.scale / 100,
        offsetX: reviewOptions.offsetX,
        offsetY: reviewOptions.offsetY,
      })
        .then((processed) => {
          if (!active) return;
          objectUrl = URL.createObjectURL(processed.blob);
          setReviewBlob(processed.blob);
          setReviewPreview(objectUrl);
        })
        .catch((error: unknown) => {
          if (!active) return;
          setReviewError(
            error instanceof Error ? error.message : "The product image could not be prepared.",
          );
        })
        .finally(() => {
          if (active) setProcessing(false);
        });
    }, 100);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [removeBackground, reviewFile, reviewOptions]);

  const uploadFile = async (file: File) => {
    const allowedTypes = new Set([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
      "image/heic",
      "image/heif",
    ]);
    if (!allowedTypes.has(file.type)) {
      toast.error("Choose a JPEG, PNG, WebP, AVIF, or supported phone-camera image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be smaller than 12 MB.");
      return;
    }

    if (folder === "products") {
      setReviewOptions(DEFAULT_REVIEW_OPTIONS);
      setReviewError("");
      setReviewFile(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setUploading(true);

    try {
      const safeFolder = "categories";
      const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";
      const uploadFolder = previewReadOnly ? "preview/" + safeFolder : safeFolder;
      const processed = await normalizeImage(file);
      const path = uploadFolder + "/" + crypto.randomUUID() + "." + processed.extension;
      const { error } = await supabase.storage.from("product-images").upload(path, processed.blob, {
        cacheControl: "3600",
        upsert: false,
        contentType: processed.contentType,
      });

      if (error) throw error;
      onChange(path);
      toast.success("Image uploaded.");
    } catch (error) {
      setPreview(getPreviewUrl(value));
      toast.error(error instanceof Error ? error.message : "Image could not be uploaded.");
    } finally {
      URL.revokeObjectURL(objectUrl);
      setUploading(false);
    }
  };

  const uploadReviewedProductImage = async () => {
    if (!reviewBlob || uploading) return;

    setUploading(true);
    try {
      const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";
      const uploadFolder = previewReadOnly ? "preview/products" : "products";
      const path = uploadFolder + "/" + crypto.randomUUID() + ".webp";
      const { error } = await supabase.storage.from("product-images").upload(path, reviewBlob, {
        cacheControl: "3600",
        upsert: false,
        contentType: "image/webp",
      });

      if (error) throw error;
      onChange(path);
      setReviewFile(null);
      setReviewBlob(null);
      toast.success("Reviewed product photo uploaded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const cancelReview = () => {
    setReviewFile(null);
    setReviewBlob(null);
    setReviewPreview("");
    setReviewError("");
    setProcessing(false);
  };

  const handleBackgroundRemovalChange = (enabled: boolean) => {
    setRemoveBackground(enabled);
    try {
      window.localStorage.setItem(BACKGROUND_REMOVAL_KEY, String(enabled));
    } catch {
      toast.error("Could not save this photo-processing preference.");
    }
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void uploadFile(file);
    event.target.value = "";
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-3">
        <div className="relative aspect-square overflow-hidden rounded-lg border border-border bg-surface">
          {preview ? (
            <img
              src={preview}
              alt="Selected image preview"
              className={`h-full w-full ${folder === "products" ? "bg-white object-contain p-2" : "object-cover"}`}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <ImagePlus className="h-7 w-7" />
            </div>
          )}
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              disabled={disabled || uploading || Boolean(reviewFile)}
              className="absolute top-1.5 right-1.5 rounded-full bg-background/95 p-1 text-foreground shadow-sm"
              aria-label="Remove image"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col justify-center gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFile}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
          <Button
            type="button"
            size="sm"
            onClick={() => cameraInputRef.current?.click()}
            disabled={disabled || uploading || processing}
          >
            <Camera className="h-4 w-4" />
            {uploading ? "Uploading..." : "Take photo"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => galleryInputRef.current?.click()}
            disabled={disabled || uploading || processing}
          >
            <Upload className="h-4 w-4" />
            Choose from phone
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {folder === "products"
              ? "Preview and adjust the centered 800 × 800 WebP before uploading."
              : "Phone photos up to 12 MB are resized and saved as WebP on a white 800 × 800 canvas."}
          </p>
          {folder === "products" && (
            <label className="flex min-h-10 items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={removeBackground}
                onChange={(event) => handleBackgroundRemovalChange(event.target.checked)}
                disabled={disabled || uploading}
                className="h-4 w-4 accent-primary"
              />
              <Sparkles className="h-4 w-4 text-primary" />
              Automatically remove a plain background
            </label>
          )}
        </div>
      </div>

      {folder === "products" && reviewFile && (
        <section
          aria-label="Review processed product image"
          className="space-y-4 rounded-lg border border-border bg-surface p-4"
        >
          <div>
            <h3 className="text-sm font-semibold text-foreground">Review product image</h3>
            <p className="text-xs text-muted-foreground">
              The preview shows the exact 800 × 800 WebP that will be uploaded.
            </p>
          </div>
          <div className="mx-auto flex aspect-square w-full max-w-56 items-center justify-center overflow-hidden rounded-md border border-border bg-white">
            {reviewPreview ? (
              <img
                src={reviewPreview}
                alt="Processed product image preview"
                className="h-full w-full"
              />
            ) : (
              <p className="px-4 text-center text-sm text-muted-foreground">
                {processing ? "Preparing preview…" : "Preview unavailable"}
              </p>
            )}
          </div>

          <label className="block space-y-2 text-sm">
            <span className="flex justify-between">
              <span>Product size</span>
              <span className="text-muted-foreground">{reviewOptions.scale}%</span>
            </span>
            <Slider
              aria-label="Product size"
              min={75}
              max={110}
              step={1}
              value={[reviewOptions.scale]}
              onValueChange={([scale]) =>
                setReviewOptions((options) => ({ ...options, scale: scale ?? 100 }))
              }
              disabled={uploading}
            />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="flex justify-between">
              <span>Horizontal position</span>
              <span className="text-muted-foreground">{reviewOptions.offsetX}</span>
            </span>
            <Slider
              aria-label="Horizontal position"
              min={-100}
              max={100}
              step={1}
              value={[reviewOptions.offsetX]}
              onValueChange={([offsetX]) =>
                setReviewOptions((options) => ({ ...options, offsetX: offsetX ?? 0 }))
              }
              disabled={uploading}
            />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="flex justify-between">
              <span>Vertical position</span>
              <span className="text-muted-foreground">{reviewOptions.offsetY}</span>
            </span>
            <Slider
              aria-label="Vertical position"
              min={-100}
              max={100}
              step={1}
              value={[reviewOptions.offsetY]}
              onValueChange={([offsetY]) =>
                setReviewOptions((options) => ({ ...options, offsetY: offsetY ?? 0 }))
              }
              disabled={uploading}
            />
          </label>

          {reviewError && (
            <p role="alert" className="text-sm text-destructive">
              {reviewError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={cancelReview} disabled={uploading}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void uploadReviewedProductImage()}
              disabled={disabled || uploading || processing || !reviewBlob}
            >
              {uploading ? "Uploading…" : "Approve and upload"}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
