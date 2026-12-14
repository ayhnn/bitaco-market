export interface NormalizedProductImage {
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
}

const CANVAS_SIZE = 800;
const CONTENT_SIZE = 672;
const MAX_SOURCE_SIZE = 1600;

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

/**
 * Creates a consistent square product image without cropping the original item.
 * The product is fitted inside a white canvas with safe margins and exported
 * in a compressed format supported by the current browser.
 */
export async function normalizeProductImage(source: Blob): Promise<NormalizedProductImage> {
  return normalizeImage(source, true);
}

export async function normalizeImage(
  source: Blob,
  removeBackground = false,
): Promise<NormalizedProductImage> {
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
    const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: removeBackground });
    if (!sourceContext) {
      throw new Error("This browser could not prepare the product photo.");
    }
    sourceContext.drawImage(image, 0, 0, sourceCanvas.width, sourceCanvas.height);
    if (removeBackground) removeEdgeBackground(sourceCanvas, sourceContext);
    const sourceBounds = removeBackground
      ? findVisibleBounds(sourceCanvas)
      : { x: 0, y: 0, width: sourceCanvas.width, height: sourceCanvas.height };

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

    const scale = Math.min(
      1.5,
      CONTENT_SIZE / sourceBounds.width,
      CONTENT_SIZE / sourceBounds.height,
    );
    const drawWidth = Math.round(sourceBounds.width * scale);
    const drawHeight = Math.round(sourceBounds.height * scale);
    const x = Math.round((CANVAS_SIZE - drawWidth) / 2);
    const y = Math.round((CANVAS_SIZE - drawHeight) / 2);

    context.shadowColor = "rgba(22, 32, 24, 0.12)";
    context.shadowBlur = 18;
    context.shadowOffsetY = 8;
    context.drawImage(
      sourceCanvas,
      sourceBounds.x,
      sourceBounds.y,
      sourceBounds.width,
      sourceBounds.height,
      x,
      y,
      drawWidth,
      drawHeight,
    );

    const webp = await canvasToBlob(canvas, "image/webp", 0.9);
    if (webp?.type === "image/webp") {
      return { blob: webp, contentType: "image/webp", extension: "webp" };
    }

    const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.9);
    if (jpeg?.type === "image/jpeg") {
      return { blob: jpeg, contentType: "image/jpeg", extension: "jpg" };
    }

    throw new Error("This browser cannot export the product photo. Try a newer browser.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function findVisibleBounds(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return { x: 0, y: 0, width: canvas.width, height: canvas.height };
  }
  const { width, height } = canvas;
  const pixels = context.getImageData(0, 0, width, height).data;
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
  if (right < left || bottom < top) {
    return { x: 0, y: 0, width, height };
  }

  const contentWidth = right - left + 1;
  const contentHeight = bottom - top + 1;
  const padX = Math.round(contentWidth * 0.1);
  const padY = Math.round(contentHeight * 0.1);
  const x = Math.max(0, left - padX);
  const y = Math.max(0, top - padY);
  const rightEdge = Math.min(width, right + padX + 1);
  const bottomEdge = Math.min(height, bottom + padY + 1);
  return { x, y, width: rightEdge - x, height: bottomEdge - y };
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
