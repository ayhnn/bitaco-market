import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { CatalogBrowser } from "@/components/CatalogBrowser";

const shopSearchSchema = z.object({ category: z.string().optional(), q: z.string().optional() });

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>) => shopSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Shop Groceries & Essentials — Bitaco Market" },
      {
        name: "description",
        content: "Browse groceries and household essentials from Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:title", content: "Shop Groceries & Essentials — Bitaco Market" },
      {
        property: "og:description",
        content: "Browse groceries and household essentials from Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const { category, q } = Route.useSearch();
  const navigate = useNavigate({ from: "/shop" });

  return (
    <CatalogBrowser
      activeCategoryId={category}
      searchQuery={q ?? ""}
      onSelectCategory={(nextCategory) =>
        void navigate({
          search: { category: nextCategory, q: q || undefined },
          replace: true,
          resetScroll: false,
        })
      }
      onClearSearch={() =>
        void navigate({
          search: { category, q: undefined },
          replace: true,
          resetScroll: false,
        })
      }
      onResetFilters={() =>
        void navigate({
          search: { category: undefined, q: undefined },
          replace: true,
          resetScroll: false,
        })
      }
    />
  );
}
