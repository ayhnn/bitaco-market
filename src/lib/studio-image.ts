import type { ProgressInfo, RawImage } from "@huggingface/transformers";

export interface StudioDraft {
  width: number;
  height: number;
  pixels: ImageData;
  mask: Uint8Array;
  backend: "webgpu" | "wasm" | "flood-fill";
}

interface ImageBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StudioImageGeometry {
  crop: ImageBounds;
  draw: ImageBounds;
}

interface BackgroundRemover {
  (image: HTMLCanvasElement): Promise<RawImage>;
  dispose(): Promise<void>;
}

interface TransformersEnvironment {
  useBrowserCache: boolean;
  useWasmCache: boolean;
  remoteHost: string;
  remotePathTemplate: string;
  backends: {
    onnx: {
      wasm: {
        numThreads: number;
        wasmPaths: {
          mjs: string;
          wasm: string;
        };
      };
    };
  };
}

interface NavigatorWithGpu extends Navigator {
  gpu?: {
    requestAdapter: (options?: {
      powerPreference?: "low-power" | "high-performance";
    }) => Promise<unknown | null>;
  };
}

const MODEL_ID = "onnx-community/BiRefNet_lite-ONNX";
const MODEL_REVISION = "main";
const MAX_SOURCE_SIZE = 1024;
const CANVAS_SIZE = 800;
const CONTENT_SIZE = Math.round(CANVAS_SIZE * 0.78);
const WEBP_QUALITY = 0.84;

const pipelines = new Map<string, Promise<BackgroundRemover>>();
const previewCanvases = new WeakMap<
  StudioDraft,
  { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; imageData: ImageData }
>();
const visibleBoundsCache = new WeakMap<Uint8Array, ImageBounds | null>();
let inferenceQueue: Promise<void> = Promise.resolve();

export function getScaledDimensions(width: number, height: number, maxSize = MAX_SOURCE_SIZE) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maxSize) ||
    width <= 0 ||
    height <= 0 ||
    maxSize <= 0
  ) {
    throw new Error("The selected image has invalid dimensions.");
  }

  const scale = Math.min(1, maxSize / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function loadImage(source: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(source);
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("The selected image could not be opened."));
    };
    image.src = objectUrl;
  });
}

async function prepareSource(source: Blob) {
  const image = await loadImage(source);
  const dimensions = getScaledDimensions(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser could not prepare the product photo.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, pixels: context.getImageData(0, 0, canvas.width, canvas.height) };
}

function formatProgress(info: ProgressInfo): string {
  if ("progress" in info && typeof info.progress === "number") {
    const percent = Math.max(0, Math.min(100, Math.round(info.progress)));
    const file = "file" in info ? info.file : "AI model";
    return `Downloading ${file} (${percent}%)`;
  }
  return "Loading the AI photo model…";
}

function needsLegacySafariWasm() {
  if (typeof navigator === "undefined") return false;
  const userAgent = navigator.userAgent;
  if (!/Safari\//.test(userAgent) || /(Chrome|CriOS|FxiOS|EdgiOS|OPiOS)/.test(userAgent)) {
    return false;
  }
  const version = /Version\/(\d+)/.exec(userAgent)?.[1];
  return version !== undefined && Number(version) < 26 && !(navigator as NavigatorWithGpu).gpu;
}

async function getPipeline(
  device: "webgpu" | "wasm",
  onProgress?: (message: string) => void,
): Promise<BackgroundRemover> {
  const cached = pipelines.get(device);
  if (cached) return cached;

  const loadPromise = (async () => {
    const transformers = await import("@huggingface/transformers");
    const environment = transformers.env as TransformersEnvironment;
    environment.useBrowserCache = true;
    environment.useWasmCache = false;
    environment.remoteHost = `${window.location.origin}/`;
    environment.remotePathTemplate = "studio-assets/{model}/resolve/{revision}/";
    environment.backends.onnx.wasm.numThreads = 1;
    const wasmSuffix = needsLegacySafariWasm() ? "" : ".asyncify";
    environment.backends.onnx.wasm.wasmPaths = {
      mjs: `${window.location.origin}/studio-assets/runtime/ort-wasm-simd-threaded${wasmSuffix}.mjs`,
      wasm: `${window.location.origin}/studio-assets/runtime/ort-wasm-simd-threaded${wasmSuffix}.wasm`,
    };

    return transformers.pipeline("background-removal", MODEL_ID, {
      device,
      dtype: device === "webgpu" ? "fp16" : "q8",
      revision: MODEL_REVISION,
      progress_callback: (info) => onProgress?.(formatProgress(info)),
    }) as Promise<BackgroundRemover>;
  })();
  pipelines.set(device, loadPromise);

  try {
    return await loadPromise;
  } catch (error) {
    pipelines.delete(device);
    throw error;
  }
}

async function hasWebGpuAdapter(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  const gpu = (navigator as NavigatorWithGpu).gpu;
  if (!gpu) return false;
  try {
    return (await gpu.requestAdapter({ powerPreference: "low-power" })) !== null;
  } catch {
    return false;
  }
}

export async function inferMask(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (message: string) => void,
): Promise<{ mask: Uint8Array; backend: "webgpu" | "wasm" }> {
  const firstDevice: "webgpu" | "wasm" = (await hasWebGpuAdapter()) ? "webgpu" : "wasm";
  const devices: Array<"webgpu" | "wasm"> = [firstDevice];
  if (firstDevice === "webgpu") devices.push("wasm");

  let lastError: unknown;
  for (const device of devices) {
    let remover: BackgroundRemover | undefined;
    try {
      onProgress?.(device === "webgpu" ? "Preparing WebGPU…" : "Using WASM fallback…");
      remover = await getPipeline(device, onProgress);
      const foreground = await remover(sourceCanvas);
      return { mask: extractAlphaMask(foreground), backend: device };
    } catch (error) {
      lastError = error;
      if (device === "webgpu") {
        console.warn("WebGPU photo processing failed; trying WASM.", error);
      }
    } finally {
      if (remover) {
        await remover.dispose().catch((disposeError: unknown) => {
          console.warn(`Could not release the ${device} photo model.`, disposeError);
        });
      }
      pipelines.delete(device);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("The BiRefNet photo model could not process this image.");
}

function extractAlphaMask(image: RawImage): Uint8Array {
  const { data, width, height, channels } = image;
  if (width <= 0 || height <= 0 || data.length !== width * height * channels) {
    throw new Error("The AI model returned an invalid mask.");
  }

  const mask = new Uint8Array(width * height);
  for (let pixel = 0; pixel < mask.length; pixel += 1) {
    const offset = pixel * channels;
    if (channels === 1) {
      mask[pixel] = data[offset]!;
    } else if (channels === 4) {
      mask[pixel] = data[offset + 3]!;
    } else {
      const red = data[offset]!;
      const green = data[offset + 1]!;
      const blue = data[offset + 2]!;
      mask[pixel] = Math.round(red * 0.299 + green * 0.587 + blue * 0.114);
    }
  }
  return mask;
}

export async function createStudioDraft(
  source: Blob,
  onProgress?: (message: string) => void,
  useAi = true,
  signal?: AbortSignal,
): Promise<StudioDraft> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("The photo studio is available in the browser only.");
  }

  const sourceData = await prepareSource(source);
  const previous = inferenceQueue;
  let release: (() => void) | undefined;
  inferenceQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;

  try {
    if (signal?.aborted) throw new DOMException("Photo processing was cancelled.", "AbortError");
    let mask: Uint8Array;
    let backend: StudioDraft["backend"];
    try {
      if (!useAi) throw new Error("AI background removal is disabled by the administrator.");
      const result = await inferMask(sourceData.canvas, onProgress);
      if (result.mask.length !== sourceData.canvas.width * sourceData.canvas.height) {
        throw new Error("The AI mask dimensions do not match the product photo.");
      }
      mask = result.mask;
      backend = result.backend;
    } catch (error) {
      console.warn("BiRefNet failed; using the local edge-cleanup fallback.", error);
      const context = sourceData.canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("This browser could not prepare the product photo.");
      removeEdgeBackground(sourceData.canvas, context);
      const fallbackPixels = context.getImageData(
        0,
        0,
        sourceData.canvas.width,
        sourceData.canvas.height,
      );
      mask = new Uint8Array(sourceData.canvas.width * sourceData.canvas.height);
      for (let index = 0; index < mask.length; index += 1) {
        mask[index] = fallbackPixels.data[index * 4 + 3]!;
      }
      backend = "flood-fill";
      onProgress?.("AI unavailable; using edge-cleanup fallback.");
    }

    return {
      width: sourceData.canvas.width,
      height: sourceData.canvas.height,
      pixels: sourceData.pixels,
      mask,
      backend,
    };
  } finally {
    sourceData.canvas.width = 0;
    sourceData.canvas.height = 0;
    release?.();
  }
}

export async function createNonProductDraft(source: Blob): Promise<StudioDraft> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("The photo studio is available in the browser only.");
  }
  const { canvas, pixels } = await prepareSource(source);
  const width = canvas.width;
  const height = canvas.height;
  const mask = new Uint8Array(width * height);
  mask.fill(255);
  canvas.width = 0;
  canvas.height = 0;
  return { width, height, pixels, mask, backend: "flood-fill" };
}

function findVisibleBounds(mask: Uint8Array, width: number, height: number): ImageBounds | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x]! <= 16) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

export function getStudioImageGeometry(
  draft: StudioDraft,
  mask: Uint8Array | null,
  original = false,
): StudioImageGeometry {
  let bounds: ImageBounds | null = null;
  if (mask && !original) {
    const cachedBounds = visibleBoundsCache.get(mask);
    if (cachedBounds !== undefined) {
      bounds = cachedBounds;
    } else {
      bounds = findVisibleBounds(mask, draft.width, draft.height);
      visibleBoundsCache.set(mask, bounds);
    }
  }
  const crop = bounds ?? { x: 0, y: 0, width: draft.width, height: draft.height };
  const scale = Math.min(CONTENT_SIZE / crop.width, CONTENT_SIZE / crop.height);
  const drawWidth = Math.max(1, Math.round(crop.width * scale));
  const drawHeight = Math.max(1, Math.round(crop.height * scale));
  return {
    crop,
    draw: {
      x: Math.round((CANVAS_SIZE - drawWidth) / 2),
      y: Math.round((CANVAS_SIZE - drawHeight) / 2),
      width: drawWidth,
      height: drawHeight,
    },
  };
}

export function drawStudioPreview(
  target: HTMLCanvasElement,
  draft: StudioDraft,
  mask: Uint8Array | null,
  original = false,
  cropMask: Uint8Array | null = mask,
) {
  if (target.width !== CANVAS_SIZE) target.width = CANVAS_SIZE;
  if (target.height !== CANVAS_SIZE) target.height = CANVAS_SIZE;
  const context = target.getContext("2d");
  if (!context) throw new Error("This browser could not draw the product preview.");

  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  let cache = previewCanvases.get(draft);
  if (!cache) {
    const canvas = document.createElement("canvas");
    canvas.width = draft.width;
    canvas.height = draft.height;
    const scratchContext = canvas.getContext("2d");
    if (!scratchContext) throw new Error("This browser could not compose the product preview.");
    cache = {
      canvas,
      context: scratchContext,
      imageData: new ImageData(draft.width, draft.height),
    };
    previewCanvases.set(draft, cache);
  }
  const pixels = cache.imageData.data;
  pixels.set(draft.pixels.data);
  const visibleMask = original ? null : mask;
  if (visibleMask) {
    for (let index = 0; index < visibleMask.length; index += 1) {
      pixels[index * 4 + 3] = Math.round((pixels[index * 4 + 3]! * visibleMask[index]!) / 255);
    }
  }

  const geometry = getStudioImageGeometry(draft, original ? null : cropMask, original);
  cache.context.putImageData(cache.imageData, 0, 0);

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  if (!original) {
    context.filter = "brightness(1.035) contrast(1.035)";
    context.shadowColor = "rgba(22, 32, 24, 0.12)";
    context.shadowBlur = 18;
    context.shadowOffsetY = 8;
  }
  context.drawImage(
    cache.canvas,
    geometry.crop.x,
    geometry.crop.y,
    geometry.crop.width,
    geometry.crop.height,
    geometry.draw.x,
    geometry.draw.y,
    geometry.draw.width,
    geometry.draw.height,
  );
  context.filter = "none";
  context.shadowColor = "transparent";
  context.shadowBlur = 0;
  context.shadowOffsetY = 0;
}

export function releaseStudioPreview(draft: StudioDraft) {
  const cache = previewCanvases.get(draft);
  if (cache) {
    cache.canvas.width = 0;
    cache.canvas.height = 0;
    previewCanvases.delete(draft);
  }
}

export async function exportStudioImage(
  draft: StudioDraft,
  mask: Uint8Array,
  cropMask: Uint8Array | null = mask,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  try {
    drawStudioPreview(canvas, draft, mask, false, cropMask);
    const result = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY);
    if (!result || result.type !== "image/webp") {
      throw new Error("This browser cannot export WebP product photos.");
    }
    return result;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function normalizeProductImage(source: Blob): Promise<{
  blob: Blob;
  contentType: "image/webp";
  extension: "webp";
}> {
  const draft = await createStudioDraft(source);
  try {
    return {
      blob: await exportStudioImage(draft, draft.mask),
      contentType: "image/webp",
      extension: "webp",
    };
  } finally {
    releaseStudioPreview(draft);
  }
}

export async function normalizeImage(source: Blob): Promise<{
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
}> {
  const draft = await createNonProductDraft(source);
  const canvas = document.createElement("canvas");
  try {
    drawStudioPreview(canvas, draft, draft.mask);
    const webp = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY);
    if (webp?.type === "image/webp") {
      return { blob: webp, contentType: "image/webp", extension: "webp" };
    }
    const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.9);
    if (jpeg?.type === "image/jpeg") {
      return { blob: jpeg, contentType: "image/jpeg", extension: "jpg" };
    }
    throw new Error("This browser cannot export the category photo. Try a newer browser.");
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    releaseStudioPreview(draft);
  }
}

function removeEdgeBackground(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  const { width, height } = canvas;
  const imageData = context.getImageData(0, 0, width, height);
  const pixels = imageData.data;
  const borderColors: number[][] = [];
  const step = Math.max(1, Math.floor(Math.max(width, height) / 200));

  const addBorderColor = (x: number, y: number) => {
    const offset = (y * width + x) * 4;
    if (pixels[offset + 3]! > 16) {
      borderColors.push([pixels[offset]!, pixels[offset + 1]!, pixels[offset + 2]!]);
    }
  };
  for (let x = 0; x < width; x += step) {
    addBorderColor(x, 0);
    addBorderColor(x, height - 1);
  }
  for (let y = 0; y < height; y += step) {
    addBorderColor(0, y);
    addBorderColor(width - 1, y);
  }
  if (borderColors.length === 0) return;

  const medianChannel = (channel: number) => {
    const values = borderColors.map((color) => color[channel]!).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)]!;
  };
  const background = [medianChannel(0), medianChannel(1), medianChannel(2)];
  const thresholdSquared = 58 * 58;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const enqueueIfBackground = (pixelIndex: number) => {
    if (visited[pixelIndex]) return;
    visited[pixelIndex] = 1;
    const offset = pixelIndex * 4;
    if (pixels[offset + 3]! < 16) return;
    const red = pixels[offset]! - background[0]!;
    const green = pixels[offset + 1]! - background[1]!;
    const blue = pixels[offset + 2]! - background[2]!;
    const distanceSquared = red * red + green * green + blue * blue;
    if (distanceSquared > thresholdSquared) return;
    pixels[offset + 3] = Math.round(
      pixels[offset + 3]! * Math.min(1, Math.sqrt(distanceSquared) / 58),
    );
    queue[tail++] = pixelIndex;
  };

  for (let x = 0; x < width; x += 1) {
    enqueueIfBackground(x);
    enqueueIfBackground((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    enqueueIfBackground(y * width);
    enqueueIfBackground(y * width + width - 1);
  }

  while (head < tail) {
    const index = queue[head++]!;
    const x = index % width;
    const y = Math.floor(index / width);
    if (x > 0) enqueueIfBackground(index - 1);
    if (x + 1 < width) enqueueIfBackground(index + 1);
    if (y > 0) enqueueIfBackground(index - width);
    if (y + 1 < height) enqueueIfBackground(index + width);
  }

  context.putImageData(imageData, 0, 0);
}
