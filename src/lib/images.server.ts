import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function signImagePaths<T extends { image: string }>(items: T[]): Promise<T[]> {
  const paths = [
    ...new Set(
      items
        .map((item) => item.image)
        .filter((image) => image && !image.startsWith("local:") && !image.startsWith("https://")),
    ),
  ];
  if (paths.length === 0) return items;

  const { data, error } = await supabaseAdmin.storage
    .from("product-images")
    .createSignedUrls(paths, 60 * 60);
  if (error) throw new Error("Product images could not be loaded.");

  const signedByPath = new Map(
    data.filter((entry) => entry.signedUrl).map((entry) => [entry.path, entry.signedUrl]),
  );
  return items.map((item) => ({
    ...item,
    image: signedByPath.get(item.image) ?? item.image,
  }));
}
