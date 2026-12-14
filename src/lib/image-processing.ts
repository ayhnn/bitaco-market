export interface NormalizedProductImage {
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
}

const CANVAS_SIZE = 800;
const CONTENT_SIZE = 672;

function loadImage(blob: Blob, objectUrl: string): Promise<HTMLImageElement> {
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
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("Photo processing is available in the browser only.");
  }

  const objectUrl = URL.createObjectURL(source);

  try {
    const image = await loadImage(source, objectUrl);
    const width = image.naturalWidth;
    const height = image.naturalHeight;

    if (!width || !height) {
      throw new Error("The selected image has invalid dimensions.");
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

    const scale = Math.min(1.5, CONTENT_SIZE / width, CONTENT_SIZE / height);
    const drawWidth = Math.round(width * scale);
    const drawHeight = Math.round(height * scale);
    const x = Math.round((CANVAS_SIZE - drawWidth) / 2);
    const y = Math.round((CANVAS_SIZE - drawHeight) / 2);

    context.drawImage(image, x, y, drawWidth, drawHeight);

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
