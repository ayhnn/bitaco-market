import "./lib/error-capture";

import { extractBearerToken, verifyAdminToken } from "./lib/admin-auth.server";
import { invalidateCatalogCache } from "./lib/catalog-cache.server";
import {
  getD1,
  getR2,
  getRuntimeEnvVar,
  runWithCloudflareEnv,
  sanitizeImageObjectKey,
} from "./lib/cloudflare.server";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  detectImageMimeType,
  matchesImageMagicBytes,
} from "./lib/image-validation";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { registerLocaleBundle } from "./lib/i18n";
import { arBundle } from "./lib/i18n/ar";
import { kuBundle } from "./lib/i18n/ku";
import { recordCustomerOrderSchema } from "./lib/orders";
import { recordOrderInDb } from "./lib/orders.server";
import { deductOrderStockInDb } from "./lib/stock-deduction.server";

registerLocaleBundle("ku", kuBundle);
registerLocaleBundle("ar", arBundle);

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

type ExecutionCtx = {
  waitUntil?: (promise: Promise<unknown>) => void;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

const MAX_R2_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_MISSING_THUMB_KEYS = 4000;
const missingThumbKeys = new Set<string>();

const PUBLIC_CACHEABLE_HTML_PATHS = new Set([
  "/",
  "/shop",
  "/categories",
  "/about",
  "/contact",
  "/delivery",
]);

function getEdgeCache(): Cache | null {
  try {
    const storage = globalThis.caches as unknown as { default?: Cache } | undefined;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

function scheduleBackground(ctx: ExecutionCtx | undefined, task: Promise<unknown>): void {
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(task.catch(() => undefined));
  } else {
    void task.catch(() => undefined);
  }
}

function rememberMissingThumb(thumbKey: string): void {
  if (missingThumbKeys.size >= MAX_MISSING_THUMB_KEYS) {
    const oldest = missingThumbKeys.values().next().value;
    if (oldest !== undefined) missingThumbKeys.delete(oldest);
  }
  missingThumbKeys.add(thumbKey);
}

function buildImageCacheRequest(url: URL, isThumbRequest: boolean): Request {
  const canonical = `${url.origin}${url.pathname}${isThumbRequest ? "?w=360" : ""}`;
  return new Request(canonical, { method: "GET" });
}

function maybeApplyPublicEdgeCacheHeaders(request: Request, response: Response): Response {
  if (request.method !== "GET" || response.status !== 200) return response;
  if (request.headers.has("authorization")) return response;
  if (response.headers.has("set-cookie")) return response;

  const url = new URL(request.url);
  if (!PUBLIC_CACHEABLE_HTML_PATHS.has(url.pathname)) return response;

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) return response;

  const headers = new Headers(response.headers);
  headers.set("cache-control", "public, max-age=0, s-maxage=120, stale-while-revalidate=600");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleApiRoutes(request: Request, ctx?: ExecutionCtx): Promise<Response | null> {
  const url = new URL(request.url);
  const { pathname } = url;

  if (
    pathname.startsWith("/api/images/") &&
    (request.method === "GET" || request.method === "HEAD")
  ) {
    const rawKey = pathname.slice("/api/images/".length);
    let key: string;
    try {
      key = sanitizeImageObjectKey(decodeURIComponent(rawKey));
    } catch {
      return new Response("Invalid image path", { status: 400 });
    }

    const requestedWidth = url.searchParams.get("w");
    const isThumbRequest = requestedWidth === "360";
    const thumbKey = isThumbRequest ? sanitizeImageObjectKey(`thumbs/360/${key}`) : null;
    const edgeCache = getEdgeCache();
    const cacheReq = buildImageCacheRequest(url, isThumbRequest);

    if (edgeCache) {
      try {
        const edgeHit = await edgeCache.match(cacheReq);
        if (edgeHit) {
          const etag = edgeHit.headers.get("etag");
          const ifNoneMatch = request.headers.get("if-none-match");
          if (etag && ifNoneMatch && ifNoneMatch === etag) {
            return new Response(null, { status: 304, headers: edgeHit.headers });
          }
          if (request.method === "HEAD") {
            return new Response(null, { status: edgeHit.status, headers: edgeHit.headers });
          }
          return edgeHit;
        }
      } catch {
        // Fall through to R2 on edge cache failure.
      }
    }

    const bucket = await getR2();
    const shouldCheckThumb = Boolean(thumbKey && !missingThumbKeys.has(thumbKey));

    if (request.method === "HEAD" && typeof bucket.head === "function") {
      const thumbHead = shouldCheckThumb && thumbKey ? await bucket.head(thumbKey) : null;
      if (shouldCheckThumb && thumbKey && !thumbHead) {
        rememberMissingThumb(thumbKey);
      }
      const headObj = thumbHead ?? (await bucket.head(key));
      if (headObj) {
        const headers = new Headers();
        headers.set("content-type", headObj.httpMetadata?.contentType ?? "image/webp");
        headers.set(
          "cache-control",
          headObj.httpMetadata?.cacheControl ?? "public, max-age=31536000, immutable",
        );
        headers.set("x-content-type-options", "nosniff");
        headers.set("x-r2-cache", "hit");
        if (thumbKey && headObj.key === thumbKey) {
          headers.set("x-image-variant", "thumb-360");
        }
        if (headObj.httpEtag) {
          headers.set("etag", headObj.httpEtag);
          const ifNoneMatch = request.headers.get("if-none-match");
          if (ifNoneMatch && ifNoneMatch === headObj.httpEtag) {
            return new Response(null, { status: 304, headers });
          }
        }
        return new Response(null, { status: 200, headers });
      }
    }

    const thumbObj = shouldCheckThumb && thumbKey ? await bucket.get(thumbKey) : null;
    if (shouldCheckThumb && thumbKey && !thumbObj) {
      rememberMissingThumb(thumbKey);
    }
    const obj = thumbObj ?? (await bucket.get(key));
    if (!obj) {
      let upstreamUrl: string | undefined;
      if (key.startsWith("products/bm-")) {
        const { getMarketSourceUrlByR2Key } = await import("./data/market-products");
        upstreamUrl = getMarketSourceUrlByR2Key(key);
      }
      if (!upstreamUrl) {
        const notFoundResp = new Response("Not found", {
          status: 404,
          headers: { "cache-control": "public, max-age=300" },
        });
        if (edgeCache && request.method === "GET") {
          scheduleBackground(ctx, edgeCache.put(cacheReq, notFoundResp.clone()));
        }
        return notFoundResp;
      }
      try {
        const upstreamResp = await fetch(upstreamUrl, {
          headers: { Accept: "image/webp,image/jpeg,image/png,image/*;q=0.8" },
          signal: AbortSignal.timeout(10_000),
        });
        if (!upstreamResp.ok) {
          const notFoundResp = new Response("Not found", {
            status: 404,
            headers: { "cache-control": "public, max-age=300" },
          });
          if (edgeCache && request.method === "GET") {
            scheduleBackground(ctx, edgeCache.put(cacheReq, notFoundResp.clone()));
          }
          return notFoundResp;
        }
        const bytes = new Uint8Array(await upstreamResp.arrayBuffer());
        const detectedMime =
          bytes.length > 0 && bytes.length <= MAX_R2_IMAGE_BYTES
            ? detectImageMimeType(bytes)
            : null;
        if (!detectedMime) {
          return new Response("Invalid upstream image", { status: 502 });
        }
        const cacheControl = "public, max-age=31536000, immutable";
        await bucket.put(key, bytes, {
          httpMetadata: {
            contentType: detectedMime,
            cacheControl,
          },
        });
        const headers = new Headers();
        headers.set("content-type", detectedMime);
        headers.set("cache-control", cacheControl);
        headers.set("x-content-type-options", "nosniff");
        headers.set("x-r2-cache", "populated");
        const response = new Response(bytes, { status: 200, headers });
        if (edgeCache && request.method === "GET") {
          scheduleBackground(ctx, edgeCache.put(cacheReq, response.clone()));
        }
        if (request.method === "HEAD") {
          return new Response(null, { status: 200, headers });
        }
        return response;
      } catch {
        return new Response("Upstream image unavailable", { status: 502 });
      }
    }

    const headers = new Headers();
    headers.set("content-type", obj.httpMetadata?.contentType ?? "image/webp");
    headers.set(
      "cache-control",
      obj.httpMetadata?.cacheControl ?? "public, max-age=31536000, immutable",
    );
    headers.set("x-content-type-options", "nosniff");
    headers.set("x-r2-cache", "hit");
    if (thumbObj) {
      headers.set("x-image-variant", "thumb-360");
    }
    if (obj.httpEtag) {
      headers.set("etag", obj.httpEtag);
      const ifNoneMatch = request.headers.get("if-none-match");
      if (ifNoneMatch && ifNoneMatch === obj.httpEtag) {
        return new Response(null, { status: 304, headers });
      }
    }
    if (request.method === "HEAD") {
      if (obj.body && typeof (obj.body as ReadableStream<Uint8Array>).cancel === "function") {
        void (obj.body as ReadableStream<Uint8Array>).cancel().catch(() => undefined);
      }
      return new Response(null, { status: 200, headers });
    }
    const streamOrBuffer =
      obj.body instanceof ReadableStream ||
      obj.body instanceof Uint8Array ||
      obj.body instanceof ArrayBuffer
        ? obj.body
        : await obj.arrayBuffer();
    const response = new Response(streamOrBuffer, { status: 200, headers });
    if (edgeCache) {
      scheduleBackground(ctx, edgeCache.put(cacheReq, response.clone()));
    }
    return response;
  }

  if (pathname === "/api/admin/upload" && request.method === "POST") {
    const token = extractBearerToken(request.headers.get("authorization"));
    const session = await verifyAdminToken(token);
    if (!session) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      return Response.json(
        { error: "This preview is read-only. Uploads are disabled." },
        { status: 403 },
      );
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ error: "Invalid multipart form payload." }, { status: 400 });
    }

    const isUploadedFileLike = (value: unknown): value is Blob =>
      typeof value === "object" &&
      value !== null &&
      typeof (value as { arrayBuffer?: unknown }).arrayBuffer === "function" &&
      typeof (value as { size?: unknown }).size === "number" &&
      typeof (value as { type?: unknown }).type === "string";

    const file = formData.get("file");
    const folderInput = String(formData.get("folder") ?? "products");
    const customNameInput = String(formData.get("filename") ?? "").trim();

    if (!isUploadedFileLike(file)) {
      return Response.json({ error: "Image file is required." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_R2_IMAGE_BYTES) {
      return Response.json({ error: "Image must be between 1 byte and 5 MB." }, { status: 400 });
    }

    const ext = ALLOWED_IMAGE_MIME_TYPES.get(file.type);
    if (!ext) {
      return Response.json(
        { error: "Only WebP, JPEG, or PNG images are accepted." },
        { status: 415 },
      );
    }

    const payloadBytes = new Uint8Array(await file.arrayBuffer());
    if (!matchesImageMagicBytes(payloadBytes, file.type)) {
      return Response.json(
        { error: "The uploaded file does not match its declared image format." },
        { status: 415 },
      );
    }

    const folder =
      folderInput === "categories"
        ? "categories"
        : folderInput === "banners"
          ? "banners"
          : folderInput === "products/studio"
            ? "products/studio"
            : folderInput === "products/imported"
              ? "products/imported"
              : "products";

    const safeBaseName =
      customNameInput && /^[a-z0-9-]+$/i.test(customNameInput)
        ? customNameInput.toLowerCase()
        : crypto.randomUUID();
    const key = sanitizeImageObjectKey(`${folder}/${safeBaseName}.${ext}`);

    const thumb = formData.get("thumb");
    const bucket = await getR2();
    await bucket.put(key, payloadBytes, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    let hasThumb = false;
    if (isUploadedFileLike(thumb) && thumb.size > 0 && thumb.size <= MAX_R2_IMAGE_BYTES) {
      const thumbExt = ALLOWED_IMAGE_MIME_TYPES.get(thumb.type);
      if (thumbExt) {
        const thumbBytes = new Uint8Array(await thumb.arrayBuffer());
        if (matchesImageMagicBytes(thumbBytes, thumb.type)) {
          const thumbKey = sanitizeImageObjectKey(`thumbs/360/${key}`);
          await bucket.put(thumbKey, thumbBytes, {
            httpMetadata: {
              contentType: thumb.type,
              cacheControl: "public, max-age=31536000, immutable",
            },
          });
          missingThumbKeys.delete(thumbKey);
          hasThumb = true;
        }
      }
    }

    return Response.json({ key, url: `/api/images/${key}`, hasThumb }, { status: 201 });
  }

  if (pathname === "/api/orders/whatsapp" && request.method === "POST") {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const parsed = recordCustomerOrderSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Invalid order payload." }, { status: 400 });
    }

    if (getRuntimeEnvVar("PREVIEW_READ_ONLY") === "true") {
      return Response.json({ ok: true, orderId: parsed.data.id, deducted: false });
    }

    try {
      const db = await getD1();
      const [, stockResult] = await Promise.all([
        recordOrderInDb(db, {
          id: parsed.data.id,
          orderCode: parsed.data.orderCode,
          customerName: parsed.data.customerName,
          phoneNumber: parsed.data.phoneNumber,
          deliveryAddress: parsed.data.deliveryAddress,
          items: parsed.data.items,
          source: "whatsapp",
          status: "pending",
        }),
        deductOrderStockInDb(db, {
          orderKey: parsed.data.id,
          orderCode: parsed.data.orderCode,
          items: parsed.data.items,
        }),
      ]);

      if (stockResult.deducted) {
        await invalidateCatalogCache();
      }

      return Response.json({
        ok: true,
        orderId: parsed.data.id,
        deducted: stockResult.deducted,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not record WhatsApp order.";
      const status = message.includes("No valid catalog products") ? 400 : 500;
      return Response.json({ error: message }, { status });
    }
  }

  return null;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    return runWithCloudflareEnv(env, async () => {
      try {
        const apiResponse = await handleApiRoutes(request, ctx as ExecutionCtx | undefined);
        if (apiResponse) return apiResponse;

        const handler = await getServerEntry();
        const rawResponse = await handler.fetch(request, env, ctx);
        const normalized = await normalizeCatastrophicSsrResponse(rawResponse);
        return maybeApplyPublicEdgeCacheHeaders(request, normalized);
      } catch (error) {
        console.error(error);
        return new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      }
    });
  },
};
