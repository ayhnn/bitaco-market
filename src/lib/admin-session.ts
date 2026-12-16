let inMemoryAdminToken: string | null = null;

export function getAdminToken(): string | null {
  return inMemoryAdminToken;
}

export function setAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export async function uploadAdminImage(options: {
  blob: Blob;
  folder: "products" | "categories" | "banners" | "products/studio" | "products/imported";
  filename?: string;
  extension?: string;
}): Promise<{ key: string; url: string }> {
  const token = getAdminToken();
  if (!token) {
    throw new Error("Please sign in as an administrator before uploading images.");
  }

  const ext =
    options.extension ??
    (options.blob.type === "image/png"
      ? "png"
      : options.blob.type === "image/jpeg"
        ? "jpg"
        : "webp");
  const fileName = `${options.filename ?? crypto.randomUUID()}.${ext}`;
  const file = new File([options.blob], fileName, {
    type: options.blob.type || "image/webp",
  });

  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", options.folder);
  if (options.filename) {
    formData.append("filename", options.filename);
  }

  const response = await fetch("/api/admin/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    let message = "Image could not be uploaded.";
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Fallback to default message.
    }
    throw new Error(message);
  }

  return (await response.json()) as { key: string; url: string };
}
