import { createMiddleware } from "@tanstack/react-start";
import { getAdminToken } from "@/lib/admin-session";

export const attachAdminAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const token = getAdminToken();
  if (!token) return next();
  return next({ headers: { Authorization: `Bearer ${token}` } });
});
