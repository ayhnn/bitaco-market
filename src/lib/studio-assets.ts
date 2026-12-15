const STUDIO_ASSET_PREFIX = "/studio-assets/";
const MODEL_ASSET_BASE = "https://huggingface.co/";
const MODEL_REPOSITORY = "onnx-community/BiRefNet_lite-ONNX";
const MODEL_REVISION = "main";
const ONNX_RUNTIME_VERSION = "1.31.0-dev.20260914-8d85527a0";
const RUNTIME_ASSET_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ONNX_RUNTIME_VERSION}/dist/`;
const RUNTIME_FILES = new Set([
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.asyncify.mjs",
  "ort-wasm-simd-threaded.asyncify.wasm",
]);

type WorkerCacheStorage = CacheStorage & { default?: Cache };

function isAllowedModelFile(path: string) {
  if (
    path === "config.json" ||
    path === "preprocessor_config.json" ||
    path === "processor_config.json" ||
    path === "quantize_config.json"
  ) {
    return true;
  }
  return /^onnx\/model(?:_[a-z0-9]+)?\.onnx(?:_data)?$/.test(path);
}

export async function handleStudioAssetRequest(
  request: Request,
  fetcher: typeof fetch = fetch,
): Promise<Response | null> {
  const requestUrl = new URL(request.url);
  if (!requestUrl.pathname.startsWith(STUDIO_ASSET_PREFIX)) return null;
  if (request.method !== "GET") {
    return new Response(null, { status: 405, headers: { Allow: "GET" } });
  }

  let assetPath: string;
  try {
    assetPath = decodeURIComponent(requestUrl.pathname.slice(STUDIO_ASSET_PREFIX.length));
  } catch {
    return new Response("Invalid studio asset path.", { status: 400 });
  }

  let upstreamUrl: URL;
  if (assetPath.startsWith("runtime/")) {
    const fileName = assetPath.slice("runtime/".length);
    if (!RUNTIME_FILES.has(fileName)) {
      return new Response("Unknown studio runtime asset.", { status: 404 });
    }
    upstreamUrl = new URL(fileName, RUNTIME_ASSET_BASE);
  } else {
    const expectedPrefix = `${MODEL_REPOSITORY}/resolve/${MODEL_REVISION}/`;
    if (!assetPath.startsWith(expectedPrefix)) {
      return new Response("Unknown studio model asset.", { status: 404 });
    }
    const filePath = assetPath.slice(expectedPrefix.length);
    const segments = filePath.split("/");
    if (
      !filePath ||
      segments.some((segment) => !segment || segment === "." || segment === "..") ||
      !segments.every((segment) => /^[A-Za-z0-9_.-]+$/.test(segment)) ||
      !isAllowedModelFile(filePath)
    ) {
      return new Response("Invalid studio asset path.", { status: 400 });
    }
    upstreamUrl = new URL(assetPath, MODEL_ASSET_BASE);
  }

  const edgeCache = (globalThis.caches as WorkerCacheStorage | undefined)?.default;
  if (edgeCache) {
    try {
      const cachedResponse = await edgeCache.match(request);
      if (cachedResponse) return cachedResponse;
    } catch (error) {
      console.warn("Could not read the studio asset edge cache.", error);
    }
  }

  try {
    const upstream = await fetcher(upstreamUrl, {
      method: "GET",
      redirect: "follow",
    });
    const headers = new Headers();
    const contentType = upstream.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);
    headers.set("cache-control", upstream.ok ? "public, max-age=86400" : "no-store");
    headers.set("x-content-type-options", "nosniff");
    const response = new Response(upstream.body, { status: upstream.status, headers });
    if (upstream.ok && edgeCache) {
      try {
        await edgeCache.put(request, response.clone());
      } catch (error) {
        console.warn("Could not cache the studio image-processing asset.", error);
      }
    }
    return response;
  } catch (error) {
    console.error("Could not retrieve the studio image-processing asset.", error);
    return new Response("Studio image-processing assets are temporarily unavailable.", {
      status: 502,
      headers: { "cache-control": "no-store" },
    });
  }
}
