import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ImagePlus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolveProductImage } from "@/data/products";
import { supabase } from "@/integrations/supabase/client";
import { normalizeProductImage } from "@/lib/image-processing";

interface ImageUploadProps {
  value: string;
  onChange: (value: string) => void;
  folder: "products" | "categories";
  label: string;
  disabled?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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

  useEffect(() => {
    setPreview(getPreviewUrl(value));
  }, [value]);

  const uploadFile = async (file: File) => {
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
    if (!allowedTypes.has(file.type)) {
      toast.error("Choose a JPEG, PNG, WebP, or AVIF image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be smaller than 5 MB.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setUploading(true);
    onUploadingChange?.(true);

    try {
      const safeFolder = folder === "products" ? "products" : "categories";
      const previewReadOnly = import.meta.env.VITE_PREVIEW_READ_ONLY === "true";
      const uploadFolder = previewReadOnly ? "preview/" + safeFolder : safeFolder;
      const processed =
        folder === "products"
          ? await normalizeProductImage(file)
          : {
              blob: file,
              contentType: file.type,
              extension: file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg",
            };
      const path = uploadFolder + "/" + crypto.randomUUID() + "." + processed.extension;
      const { error } = await supabase.storage
        .from("product-images")
        .upload(path, processed.blob, {
          cacheControl: "3600",
          upsert: false,
          contentType: processed.contentType,
        });

      if (error) throw error;
      onChange(path);
      toast.success(folder === "products" ? "Photo optimized and uploaded." : "Image uploaded.");
    } catch (error) {
      setPreview(getPreviewUrl(value));
      toast.error(error instanceof Error ? error.message : "Image could not be uploaded.");
    } finally {
      URL.revokeObjectURL(objectUrl);
      setUploading(false);
      onUploadingChange?.(false);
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
            accept="image/jpeg,image/png,image/webp,image/avif"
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
            PNG, JPG, WebP or AVIF · Max 5 MB. Product photos are centered on a white 800 × 800 canvas.
          </p>
        </div>
      </div>
    </div>
  );
}
