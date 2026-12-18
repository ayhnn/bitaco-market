export type NormalizedImage =
  | { blob: Blob; contentType: "image/webp"; extension: "webp" }
  | { blob: Blob; contentType: "image/jpeg"; extension: "jpg" };
export type NormalizedProductImage = Extract<NormalizedImage, { contentType: "image/webp" }>;

export interface VisibleImageBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProductImageLayoutOptions {
  scale?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface ProductImageProcessingOptions extends ProductImageLayoutOptions {
  removeBackground?: boolean;
}

interface ProductImageLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

const CANVAS_SIZE = 800;
const CONTENT_SIZE = 720;
const MIN_CONTENT_MARGIN = 16;
const MAX_SOURCE_SIZE = 1600;
const MIN_PRODUCT_SCALE = 0.75;
const MAX_PRODUCT_SCALE = 1.1;

function loadImage(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The selected image could not be opened."));
    image.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function encodeCanvasToWebp(canvas: HTMLCanvasElement, quality = 0.9): Promise<Blob> {
  const nativeWebp = await canvasToBlob(canvas, "image/webp", quality);
  if (nativeWebp?.type === "image/webp") return nativeWebp;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("This browser could not prepare the product photo for WebP export.");
  }

  const { encode } = await import("@jsquash/webp");
  const encoded = await encode(context.getImageData(0, 0, canvas.width, canvas.height), {
    quality: Math.round(quality * 100),
  });
  return new Blob([encoded], { type: "image/webp" });
}

export async function createResizedWebpThumbnail(
  source: Blob,
  targetSize = 360,
): Promise<Blob | null> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return null;
  }
  const objectUrl = URL.createObjectURL(source);
  try {
    const image = await loadImage(objectUrl);
    if (!image.naturalWidth || !image.naturalHeight) return null;

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;
    const context = canvas.getContext("2d");
    if (!context) return null;

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, targetSize, targetSize);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    const scale = Math.min(targetSize / image.naturalWidth, targetSize / image.naturalHeight);
    const drawWidth = Math.max(1, Math.round(image.naturalWidth * scale));
    const drawHeight = Math.max(1, Math.round(image.naturalHeight * scale));
    const dx = Math.round((targetSize - drawWidth) / 2);
    const dy = Math.round((targetSize - drawHeight) / 2);
    context.drawImage(image, dx, dy, drawWidth, drawHeight);

    const webp = await encodeCanvasToWebp(canvas, 0.84);
    return webp.type === "image/webp" ? webp : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function normalizeProductImage(
  source: Blob,
  options: ProductImageProcessingOptions = {},
): Promise<NormalizedProductImage> {
  const processed = await processImage(source, options.removeBackground ?? true, true, options);
  if (processed.contentType !== "image/webp") {
    throw new Error("This browser cannot export WebP product photos. Try a newer browser.");
  }
  return processed;
}

export async function normalizeImage(
  source: Blob,
  removeBackground = false,
): Promise<NormalizedImage> {
  return processImage(source, removeBackground, false, {}, false);
}

export async function normalizeBannerImage(source: Blob): Promise<NormalizedImage> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("Photo processing is available in the browser only.");
  }

  const targetWidth = 1600;
  const targetHeight = 640;
  const objectUrl = URL.createObjectURL(source);

  try {
    const image = await loadImage(objectUrl);
    const width = image.naturalWidth;
    const height = image.naturalHeight;

    if (!width || !height) {
      throw new Error("The selected image has invalid dimensions.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("This browser could not prepare the banner image.");
    }

    const scale = Math.max(targetWidth / width, targetHeight / height);
    const drawWidth = Math.round(width * scale);
    const drawHeight = Math.round(height * scale);
    const dx = Math.round((targetWidth - drawWidth) / 2);
    const dy = Math.round((targetHeight - drawHeight) / 2);

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, dx, dy, drawWidth, drawHeight);

    const webp = await encodeCanvasToWebp(canvas);
    if (webp?.type === "image/webp") {
      return { blob: webp, contentType: "image/webp", extension: "webp" };
    }

    const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.9);
    if (jpeg?.type === "image/jpeg") {
      return { blob: jpeg, contentType: "image/jpeg", extension: "jpg" };
    }

    throw new Error("This browser cannot export WebP or JPEG banner images.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function findVisibleBounds(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  paddingRatio = 0.03,
): VisibleImageBounds | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3]! <= 16) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return null;

  const contentWidth = right - left + 1;
  const contentHeight = bottom - top + 1;
  const padX = Math.round(contentWidth * paddingRatio);
  const padY = Math.round(contentHeight * paddingRatio);
  const x = Math.max(0, left - padX);
  const y = Math.max(0, top - padY);
  const rightEdge = Math.min(width, right + padX + 1);
  const bottomEdge = Math.min(height, bottom + padY + 1);
  return { x, y, width: rightEdge - x, height: bottomEdge - y };
}

export function calculateProductImageLayout(
  bounds: VisibleImageBounds,
  options: ProductImageLayoutOptions = {},
): ProductImageLayout {
  const requestedScale = Math.min(
    MAX_PRODUCT_SCALE,
    Math.max(MIN_PRODUCT_SCALE, options.scale ?? 1),
  );
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  const scale = Math.min(
    (CONTENT_SIZE * requestedScale) / width,
    (CONTENT_SIZE * requestedScale) / height,
    (CANVAS_SIZE - MIN_CONTENT_MARGIN * 2) / width,
    (CANVAS_SIZE - MIN_CONTENT_MARGIN * 2) / height,
  );
  const drawWidth = Math.max(1, Math.round(width * scale));
  const drawHeight = Math.max(1, Math.round(height * scale));
  const centerX = (CANVAS_SIZE - drawWidth) / 2;
  const centerY = (CANVAS_SIZE - drawHeight) / 2;
  const shiftX = Math.max(0, centerX - MIN_CONTENT_MARGIN);
  const shiftY = Math.max(0, centerY - MIN_CONTENT_MARGIN);
  const offsetX = Math.min(100, Math.max(-100, options.offsetX ?? 0)) / 100;
  const offsetY = Math.min(100, Math.max(-100, options.offsetY ?? 0)) / 100;

  return {
    x: Math.round(centerX + shiftX * offsetX),
    y: Math.round(centerY + shiftY * offsetY),
    width: drawWidth,
    height: drawHeight,
  };
}

async function processImage(
  source: Blob,
  removeBackground: boolean,
  cropToVisible: boolean,
  layoutOptions: ProductImageLayoutOptions = {},
  requireWebp = true,
): Promise<NormalizedImage> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("Photo processing is available in the browser only.");
  }

  const objectUrl = URL.createObjectURL(source);

  try {
    const image = await loadImage(objectUrl);
    const width = image.naturalWidth;
    const height = image.naturalHeight;

    if (!width || !height) {
      throw new Error("The selected image has invalid dimensions.");
    }

    const sourceScale = Math.min(1, MAX_SOURCE_SIZE / Math.max(width, height));
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = Math.max(1, Math.round(width * sourceScale));
    sourceCanvas.height = Math.max(1, Math.round(height * sourceScale));
    const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
    if (!sourceContext) {
      throw new Error("This browser could not prepare the product photo.");
    }
    sourceContext.drawImage(image, 0, 0, sourceCanvas.width, sourceCanvas.height);

    const initialPixels = sourceContext.getImageData(
      0,
      0,
      sourceCanvas.width,
      sourceCanvas.height,
    ).data;
    let hasTransparency = false;
    for (let index = 3; index < initialPixels.length; index += 4) {
      if (initialPixels[index]! < 250) {
        hasTransparency = true;
        break;
      }
    }
    if (removeBackground && !hasTransparency) removeEdgeBackground(sourceCanvas, sourceContext);

    const pixels = sourceContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height).data;
    const visibleBounds = cropToVisible
      ? findVisibleBounds(pixels, sourceCanvas.width, sourceCanvas.height)
      : { x: 0, y: 0, width: sourceCanvas.width, height: sourceCanvas.height };
    if (!visibleBounds) {
      throw new Error("No visible product was found in the selected image.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("This browser could not prepare the product photo.");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    if (!cropToVisible) {
      context.shadowColor = "rgba(22, 32, 24, 0.12)";
      context.shadowBlur = 18;
      context.shadowOffsetY = 8;
    }

    const layout = calculateProductImageLayout(visibleBounds, layoutOptions);
    context.drawImage(
      sourceCanvas,
      visibleBounds.x,
      visibleBounds.y,
      visibleBounds.width,
      visibleBounds.height,
      layout.x,
      layout.y,
      layout.width,
      layout.height,
    );

    const webp = await encodeCanvasToWebp(canvas);
    if (webp?.type === "image/webp") {
      return { blob: webp, contentType: "image/webp", extension: "webp" };
    }

    if (!requireWebp) {
      const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.9);
      if (jpeg?.type === "image/jpeg") {
        return { blob: jpeg, contentType: "image/jpeg", extension: "jpg" };
      }
    }

    throw new Error("This browser cannot export WebP product photos. Try a newer browser.");
  } finally {
    URL.revokeObjectURL(objectUrl);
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
