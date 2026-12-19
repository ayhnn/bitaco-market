interface MemoryCacheEntry {
  value: unknown;
  expiresAt: number;
}

const DEFAULT_MEMORY_TTL_MS = 10 * 60_000;
const DEFAULT_EDGE_TTL_SECONDS = 3600;
const MAX_MEMORY_ENTRIES = 240;
const VERSION_REFRESH_INTERVAL_MS = 60_000;
const EDGE_CACHE_ORIGIN = "https://cache.internal/bitaco";
const VERSION_CACHE_URL = `${EDGE_CACHE_ORIGIN}/catalog-version`;

let memoryVersion = "v1";
let lastVersionSyncAt = 0;
let cachingOverrideForTests: boolean | null = null;
const memoryCache = new Map<string, MemoryCacheEntry>();
const inFlightLoads = new Map<string, Promise<unknown>>();

function isVitestRuntime(): boolean {
  if (cachingOverrideForTests !== null) {
    return !cachingOverrideForTests;
  }
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return Boolean(proc?.env?.["VITEST"]);
}

export function setCatalogCachingForTests(enabled: boolean | null): void {
  cachingOverrideForTests = enabled;
  memoryCache.clear();
  inFlightLoads.clear();
  memoryVersion = `test-${Date.now().toString(36)}`;
  lastVersionSyncAt = 0;
}

function getEdgeCache(): Cache | null {
  try {
    const storage = globalThis.caches as unknown as { default?: Cache } | undefined;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

async function getCatalogCacheVersion(): Promise<string> {
  const now = Date.now();
  if (now - lastVersionSyncAt < VERSION_REFRESH_INTERVAL_MS) {
    return memoryVersion;
  }
  lastVersionSyncAt = now;

  const edgeCache = getEdgeCache();
  if (!edgeCache) {
    return memoryVersion;
  }

  try {
    const hit = await edgeCache.match(VERSION_CACHE_URL);
    if (hit) {
      const next = (await hit.text()).trim();
      if (next && next !== memoryVersion) {
        memoryVersion = next;
        memoryCache.clear();
      }
    }
  } catch {
    // Ignore edge cache read failures and use isolate memory version.
  }

  return memoryVersion;
}

function setMemoryEntry(fullKey: string, value: unknown, ttlMs: number): void {
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey !== undefined) {
      memoryCache.delete(firstKey);
    }
  }
  memoryCache.set(fullKey, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export async function getCachedCatalogValue<T>(
  key: string,
  loader: () => Promise<T>,
  options: { memoryTtlMs?: number; edgeTtlSeconds?: number } = {},
): Promise<T> {
  if (isVitestRuntime()) {
    return loader();
  }

  const memoryTtlMs = options.memoryTtlMs ?? DEFAULT_MEMORY_TTL_MS;
  const edgeTtlSeconds = options.edgeTtlSeconds ?? DEFAULT_EDGE_TTL_SECONDS;
  const version = await getCatalogCacheVersion();
  const fullKey = `${version}:${key}`;
  const now = Date.now();

  const memHit = memoryCache.get(fullKey);
  if (memHit && memHit.expiresAt > now) {
    return memHit.value as T;
  }
  if (memHit) {
    memoryCache.delete(fullKey);
  }

  const pending = inFlightLoads.get(fullKey);
  if (pending) {
    return (await pending) as T;
  }

  const work = (async (): Promise<T> => {
    const edgeCache = getEdgeCache();
    const edgeUrl = `${EDGE_CACHE_ORIGIN}/${encodeURIComponent(version)}/${encodeURIComponent(key)}`;

    if (edgeCache) {
      try {
        const cachedResp = await edgeCache.match(edgeUrl);
        if (cachedResp) {
          const parsed = (await cachedResp.json()) as T;
          setMemoryEntry(fullKey, parsed, memoryTtlMs);
          return parsed;
        }
      } catch {
        // Fall through to D1 loader if edge cache read fails.
      }
    }

    const fresh = await loader();
    setMemoryEntry(fullKey, fresh, memoryTtlMs);

    if (edgeCache) {
      try {
        await edgeCache.put(
          edgeUrl,
          new Response(JSON.stringify(fresh), {
            headers: {
              "content-type": "application/json",
              "cache-control": `public, max-age=${edgeTtlSeconds}`,
            },
          }),
        );
      } catch {
        // Best-effort edge cache population.
      }
    }

    return fresh;
  })();

  inFlightLoads.set(fullKey, work);
  try {
    return await work;
  } finally {
    inFlightLoads.delete(fullKey);
  }
}

export async function invalidateCatalogCache(): Promise<void> {
  const nextVersion = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  memoryVersion = nextVersion;
  lastVersionSyncAt = Date.now();
  memoryCache.clear();

  const edgeCache = getEdgeCache();
  if (!edgeCache) return;

  try {
    await edgeCache.put(
      VERSION_CACHE_URL,
      new Response(nextVersion, {
        headers: {
          "content-type": "text/plain",
          "cache-control": "public, max-age=86400",
        },
      }),
    );
  } catch {
    // Best-effort version bump in Cloudflare Cache API.
  }
}
