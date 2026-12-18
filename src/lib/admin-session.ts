const ADMIN_TOKEN_STORAGE_KEY = "bitaco-admin-token";
const ADMIN_EDIT_MODE_STORAGE_KEY = "bitaco-admin-edit-mode";

let inMemoryAdminToken: string | null = null;
const sessionListeners = new Set<() => void>();

function notifySessionListeners() {
  for (const listener of sessionListeners) {
    listener();
  }
}

export function subscribeAdminSession(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export function getAdminToken(): string | null {
  if (inMemoryAdminToken) return inMemoryAdminToken;
  if (typeof window !== "undefined") {
    try {
      const stored = window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
      if (stored) {
        inMemoryAdminToken = stored;
        return stored;
      }
    } catch {
      // Ignore storage access errors in restricted frames.
    }
  }
  return null;
}

export function setAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
  if (typeof window !== "undefined") {
    try {
      if (token) {
        window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
        window.sessionStorage.removeItem(ADMIN_EDIT_MODE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors.
    }
  }
  notifySessionListeners();
}

export function getStoredAdminEditMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(ADMIN_EDIT_MODE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setStoredAdminEditMode(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(ADMIN_EDIT_MODE_STORAGE_KEY, "1");
    } else {
      window.sessionStorage.removeItem(ADMIN_EDIT_MODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors.
  }
}

export async function uploadAdminImage(options: {
  blob: Blob;
  thumbBlob?: Blob | null;
  folder: "products" | "categories" | "banners" | "products/studio" | "products/imported";
  filename?: string;
  extension?: string;
  signal?: AbortSignal;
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
  if (options.thumbBlob && options.thumbBlob.size > 0) {
    const thumbFile = new File([options.thumbBlob], "thumb.webp", {
      type: options.thumbBlob.type || "image/webp",
    });
    formData.append("thumb", thumbFile);
  }
  formData.append("folder", options.folder);
  if (options.filename) {
    formData.append("filename", options.filename);
  }

  const timeoutSignal = AbortSignal.timeout(25_000);
  const combinedSignal =
    options.signal && typeof AbortSignal.any === "function"
      ? AbortSignal.any([options.signal, timeoutSignal])
      : (options.signal ?? timeoutSignal);

  const response = await fetch("/api/admin/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
    signal: combinedSignal,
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
