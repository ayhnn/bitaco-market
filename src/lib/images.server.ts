import { formatR2PublicUrl } from "@/lib/cloudflare.server";

export async function signImagePaths<T extends { image: string }>(items: T[]): Promise<T[]> {
  return items.map((item) => ({
    ...item,
    image: formatR2PublicUrl(item.image),
  }));
}
