/**
 * Use the browser's normal local storage for Supabase auth sessions.
 * In server rendering, Supabase keeps the session in memory.
 */
export function browserAuthStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const storage = window.localStorage;
    storage.getItem("__bitaco_storage_probe__");
    return storage;
  } catch {
    // Private browsing restrictions or disabled storage should not block browsing.
    return undefined;
  }
}
