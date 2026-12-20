import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ImagePlus, Upload, X, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { resolveProductImage } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import { uploadAdminImage } from "@/lib/admin-session";
import {
  createResizedWebpThumbnail,
  normalizeBannerImage,
  normalizeImage,
  normalizeProductImage,
} from "@/lib/image-processing";

interface ImageUploadProps {
  value: string;
  onChange: (value: string) => void;
  folder: "products" | "categories" | "banners";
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
  return resolveProductImage(value);
}

export function ImageUpload({
  value,
  onChange,
  folder,
  label,
  disabled = false,
  onUploadingChange,
}: ImageUploadProps) {
  const { ta } = useAdminI18n();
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
  const [removeBackground, setRemoveBackground] = useState(true);

  useEffect(() => {
    try {
      setRemoveBackground(window.localStorage.getItem(BACKGROUND_REMOVAL_KEY) !== "false");
    } catch {
      // Keep default enabled when storage is unavailable.
    }
  }, []);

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
          setReviewError(error instanceof Error ? error.message : ta("imagePrepareFailed"));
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
  }, [removeBackground, reviewFile, reviewOptions, ta]);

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
      toast.error(ta("invalidImageType"));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(ta("imageTooLarge"));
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
      const processed =
        folder === "banners" ? await normalizeBannerImage(file) : await normalizeImage(file);
      const thumbBlob =
        folder === "categories" ? await createResizedWebpThumbnail(processed.blob, 360) : null;
      const uploaded = await uploadAdminImage({
        blob: processed.blob,
        thumbBlob,
        folder,
        extension: processed.extension,
      });
      onChange(uploaded.key);
      toast.success(ta("imageUploaded"));
    } catch (error) {
      setPreview(getPreviewUrl(value));
      toast.error(error instanceof Error ? error.message : ta("imageUploadFailed"));
    } finally {
      URL.revokeObjectURL(objectUrl);
      setUploading(false);
    }
  };

  const uploadReviewedProductImage = async () => {
    if (!reviewBlob || uploading) return;

    setUploading(true);
    try {
      const thumbBlob = await createResizedWebpThumbnail(reviewBlob, 360);
      const uploaded = await uploadAdminImage({
        blob: reviewBlob,
        thumbBlob,
        folder: "products",
        extension: "webp",
      });
      onChange(uploaded.key);
      setReviewFile(null);
      setReviewBlob(null);
      toast.success(ta("reviewedPhotoUploaded"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("imageUploadFailed"));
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
      toast.error(ta("preferenceSaveFailed"));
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
      <div
        className={
          folder === "banners"
            ? "grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)]"
            : "grid grid-cols-[104px_minmax(0,1fr)] gap-3"
        }
      >
        <div
          className={`relative overflow-hidden rounded-lg border border-border bg-surface ${
            folder === "banners" ? "aspect-[5/2] w-full" : "aspect-square"
          }`}
        >
          {preview ? (
            <img
              src={preview}
              alt={ta("selectedImageAlt")}
              className="h-full w-full object-cover"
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
              className="absolute end-1.5 top-1.5 rounded-full bg-background/95 p-1 text-foreground shadow-sm"
              aria-label={ta("removeImage")}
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
            {uploading ? ta("uploading") : ta("takePhoto")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => galleryInputRef.current?.click()}
            disabled={disabled || uploading || processing}
          >
            <Upload className="h-4 w-4" />
            {ta("chooseFromPhone")}
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {folder === "products"
              ? ta("productUploadHint")
              : folder === "banners"
                ? ta("bannerUploadHint")
                : ta("categoryUploadHint")}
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
              {ta("autoRemoveBackground")}
            </label>
          )}
        </div>
      </div>

      {folder === "products" && reviewFile && (
        <section
          aria-label={ta("reviewImageAria")}
          className="space-y-4 rounded-lg border border-border bg-surface p-4"
        >
          <div>
            <h3 className="text-sm font-semibold text-foreground">{ta("reviewImageTitle")}</h3>
            <p className="text-xs text-muted-foreground">{ta("reviewImageHint")}</p>
          </div>
          <div className="mx-auto flex aspect-square w-full max-w-56 items-center justify-center overflow-hidden rounded-xl bg-muted">
            {reviewPreview ? (
              <img
                src={reviewPreview}
                alt={ta("processedPreviewAlt")}
                className="h-full w-full object-cover"
              />
            ) : (
              <p className="px-4 text-center text-sm text-muted-foreground">
                {processing ? ta("preparingPreview") : ta("previewUnavailable")}
              </p>
            )}
          </div>

          <label className="block space-y-2 text-sm">
            <span className="flex justify-between">
              <span>{ta("productSize")}</span>
              <span className="text-muted-foreground tabular-nums">{reviewOptions.scale}%</span>
            </span>
            <Slider
              aria-label={ta("productSize")}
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
              <span>{ta("horizontalPosition")}</span>
              <span className="text-muted-foreground tabular-nums">{reviewOptions.offsetX}</span>
            </span>
            <Slider
              aria-label={ta("horizontalPosition")}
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
              <span>{ta("verticalPosition")}</span>
              <span className="text-muted-foreground tabular-nums">{reviewOptions.offsetY}</span>
            </span>
            <Slider
              aria-label={ta("verticalPosition")}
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
              {ta("cancel")}
            </Button>
            <Button
              type="button"
              onClick={() => void uploadReviewedProductImage()}
              disabled={disabled || uploading || processing || !reviewBlob}
            >
              {uploading ? ta("uploading") : ta("approveAndUpload")}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
