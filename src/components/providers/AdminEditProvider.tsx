import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { AdminEditContext, DEFAULT_ADMIN_EDIT_CONTEXT } from "@/lib/admin-edit";
import { getAdminToken, subscribeAdminSession } from "@/lib/admin-session";

const AdminEditRuntime = lazy(() =>
  import("@/components/admin/AdminEditRuntime").then((mod) => ({
    default: mod.AdminEditRuntime,
  })),
);

export function AdminEditProvider({ children }: { children: ReactNode }) {
  const [hasAdminSession, setHasAdminSession] = useState(false);

  useEffect(() => {
    const sync = () => {
      setHasAdminSession(Boolean(getAdminToken()));
    };
    sync();
    return subscribeAdminSession(sync);
  }, []);

  if (!hasAdminSession) {
    return (
      <AdminEditContext.Provider value={DEFAULT_ADMIN_EDIT_CONTEXT}>
        {children}
      </AdminEditContext.Provider>
    );
  }

  return (
    <Suspense
      fallback={
        <AdminEditContext.Provider value={DEFAULT_ADMIN_EDIT_CONTEXT}>
          {children}
        </AdminEditContext.Provider>
      }
    >
      <AdminEditRuntime>{children}</AdminEditRuntime>
    </Suspense>
  );
}
