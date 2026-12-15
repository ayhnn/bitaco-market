import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ImagePlus, Upload, X, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolveProductImage } from "@/data/products";
import { supabase } from "@/integrations/supabase/client";
import { normalizeImage } from "@/lib/studio-image";
import { StudioPhotoEditor } from "@/components/admin/StudioPhotoEditor";

interface ImageUploadProps {
  value: string;
  onChange: (value: string) => void;
  folder: "products" | "categories";
  label: string;
  disabled?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const BACKGROUND_REMOVAL_KEY = "bitaco-market-background-removal";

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
  const [editingSource, setEditingSource] = useState<Blob | null>(null);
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
      setEditingSource(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setUploading(true);
    onUploadingChange?.(true);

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
      setPreview(getPreviewUrl(path));
      toast.success("Image uploaded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image could not be uploaded.");
    } finally {
      URL.revokeObjectURL(objectUrl);
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  const uploadApprovedProductImage = async (image: Blob) => {
    const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";
    const uploadFolder = previewReadOnly ? "preview/products" : "products";
    setUploading(true);
    onUploadingChange?.(true);
    try {
      const path = `${uploadFolder}/${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage.from("product-images").upload(path, image, {
        cacheControl: "3600",
        upsert: false,
        contentType: "image/webp",
      });
      if (error) throw error;
      onChange(path);
      setPreview(getPreviewUrl(path));
      setEditingSource(null);
      toast.success("Approved product photo uploaded. Save the product to apply it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Approved photo could not be uploaded.");
      throw error;
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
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
      {editingSource && folder === "products" ? (
        <StudioPhotoEditor
          key={`${editingSource.size}-${editingSource.type}`}
          source={editingSource}
          useAiBackgroundRemoval={removeBackground}
          onApprove={uploadApprovedProductImage}
          onCancel={() => setEditingSource(null)}
        />
      ) : (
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
                disabled={disabled || uploading}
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
              disabled={disabled || uploading}
            >
              <Camera className="h-4 w-4" />
              {uploading ? "Uploading..." : "Take photo"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => galleryInputRef.current?.click()}
              disabled={disabled || uploading}
            >
              <Upload className="h-4 w-4" />
              Choose from phone
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Phone photos up to 12 MB are resized and saved as WebP on a white 800 × 800 canvas.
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
                Use AI background removal (falls back to edge cleanup)
              </label>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
