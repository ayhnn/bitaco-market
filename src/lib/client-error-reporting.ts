/**
 * Client-side error reporting used by the application shell.
 * Replace this with a selected monitoring provider only when one is configured.
 */
export function reportClientError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof console === "undefined") return;
  console.error("[Bitaco Market]", context, error);
}
