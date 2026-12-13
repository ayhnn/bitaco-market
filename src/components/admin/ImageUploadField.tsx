import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resolveProductImage } from "@/data/products";
import { supabase } from "@/integrations/supabase/client";

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/avif": "avif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

interface ImageUploadFieldProps {
  id: string;
  label: string;
  folder: "categories" | "products";
  value: string;
  onChange: (value: string) => void;
  onUploadingChange: (uploading: boolean) => void;
  disabled?: boolean;
}

export function getAdminImageUrl(image: string): string {
  if (!image || image.startsWith("local:") || image.startsWith("https://")) {
    return resolveProductImage(image);
  }
  return supabase.storage.from("product-images").getPublicUrl(image).data.publicUrl;
}

export function ImageUploadField({
  id,
  label,
  folder,
  value,
  onChange,
  onUploadingChange,
  disabled = false,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const extension = IMAGE_EXTENSIONS[file.type];
    if (!extension) {
      toast.error("Choose a JPEG, PNG, WebP, or AVIF image.");
      input.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error("Images must be 5 MB or smaller.");
      input.value = "";
      return;
    }

    setUploading(true);
    onUploadingChange(true);
    try {
      const path = `${folder}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("product-images").upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      onChange(path);
      toast.success("Image uploaded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setUploading(false);
      onUploadingChange(false);
      input.value = "";
    }
  };

  const previewUrl = value ? getAdminImageUrl(value) : "";

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {previewUrl && (
        <img
          src={previewUrl}
          alt={`${label} preview`}
          className="h-28 w-28 rounded-md border border-border bg-surface object-cover"
        />
      )}
      <Input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="https://… or uploaded image"
        disabled={disabled || uploading}
      />
      <Input
        id={`${id}-file`}
        type="file"
        accept="image/avif,image/jpeg,image/png,image/webp"
        aria-label={`Upload ${label.toLowerCase()}`}
        onChange={handleUpload}
        disabled={disabled || uploading}
      />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {uploading
          ? "Uploading image…"
          : "Upload a JPEG, PNG, WebP, or AVIF image (up to 5 MB), or paste an image URL."}
      </p>
    </div>
  );
}
