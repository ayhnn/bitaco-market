import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";

const AdminConsole = lazy(() =>
  import("@/components/admin/AdminConsole").then((mod) => ({ default: mod.AdminConsole })),
);

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Store Administration — Bitaco Market" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminRoutePage,
});

function AdminRoutePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-muted-foreground">
          Loading…
        </main>
      }
    >
      <AdminConsole />
    </Suspense>
  );
}
