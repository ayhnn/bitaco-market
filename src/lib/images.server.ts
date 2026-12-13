import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// The product-images bucket is public, so public object URLs are sufficient.
// Upload and mutation permissions remain protected by the bucket's RLS policies.
let storageClient: ReturnType<typeof createClient<Database>> | undefined;

function getStorageClient() {
  if (storageClient) return storageClient;
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("Supabase storage is not configured for this deployment.");
  }
  storageClient = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
  });
  return storageClient;
}

export async function signImagePaths<T extends { image: string }>(items: T[]): Promise<T[]> {
  const paths = [
    ...new Set(
      items
        .map((item) => item.image)
        .filter((image) => image && !image.startsWith("local:") && !image.startsWith("https://")),
    ),
  ];
  if (paths.length === 0) return items;

  const storage = getStorageClient().storage.from("product-images");
  const publicUrls = new Map(
    paths.map((path) => [path, storage.getPublicUrl(path).data.publicUrl]),
  );
  return items.map((item) => ({
    ...item,
    image: publicUrls.get(item.image) ?? item.image,
  }));
}
