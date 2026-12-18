import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getStorefrontData } from "@/lib/catalog.functions";

export const storefrontQueryOptions = queryOptions({
  queryKey: ["storefront"],
  queryFn: () => getStorefrontData(),
  staleTime: 5 * 60_000,
});

export function useStorefront() {
  return useSuspenseQuery(storefrontQueryOptions);
}
