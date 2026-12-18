import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { CatalogBrowser } from "@/components/CatalogBrowser";

const categoriesSearchSchema = z.object({
  category: z.string().optional(),
  q: z.string().optional(),
});

export const Route = createFileRoute("/categories")({
  validateSearch: (search: Record<string, unknown>) => categoriesSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Categories — Bitaco Market" },
      {
        name: "description",
        content: "Browse all grocery and household categories at Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:title", content: "Categories — Bitaco Market" },
      {
        property: "og:description",
        content: "Browse all grocery and household categories at Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const { category, q } = Route.useSearch();
  const navigate = useNavigate({ from: "/categories" });

  return (
    <CatalogBrowser
      activeCategoryId={category}
      searchQuery={q ?? ""}
      onSelectCategory={(nextCategory) =>
        void navigate({
          search: { category: nextCategory, q: q || undefined },
          replace: true,
        })
      }
      onClearSearch={() =>
        void navigate({
          search: { category, q: undefined },
          replace: true,
        })
      }
      onResetFilters={() =>
        void navigate({
          search: { category: undefined, q: undefined },
          replace: true,
        })
      }
    />
  );
}
