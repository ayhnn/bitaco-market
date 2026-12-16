import { describe, expect, it, vi } from "vitest";
import {
  calculateProductImageLayout,
  encodeCanvasToWebp,
  findVisibleBounds,
} from "@/lib/image-processing";

vi.mock("@jsquash/webp", () => ({
  encode: async () => {
    const data = new Uint8Array(12);
    data.set([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]);
    return data.buffer;
  },
}));

function pixelsWithVisibleRectangle(
  width: number,
  height: number,
  bounds: { x: number; y: number; width: number; height: number },
) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = bounds.y; y < bounds.y + bounds.height; y += 1) {
    for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) {
      pixels[(y * width + x) * 4 + 3] = 255;
    }
  }
  return pixels;
}

describe("product image processing geometry", () => {
  it("can encode a WebP when the browser canvas encoder is unavailable", async () => {
    const canvas = {
      width: 1,
      height: 1,
      toBlob: (callback: BlobCallback) => callback(new Blob(["fallback"], { type: "image/png" })),
      getContext: () => ({
        getImageData: () => ({
          width: 1,
          height: 1,
          data: new Uint8ClampedArray([255, 255, 255, 255]),
        }),
      }),
    } as unknown as HTMLCanvasElement;

    const webp = await encodeCanvasToWebp(canvas);

    expect(webp.type).toBe("image/webp");
    expect(webp.size).toBe(12);
  });

  it("trims transparent margins tightly while leaving a safety pad", () => {
    const bounds = findVisibleBounds(
      pixelsWithVisibleRectangle(200, 160, { x: 50, y: 40, width: 100, height: 80 }),
      200,
      160,
    );

    expect(bounds).toEqual({ x: 47, y: 38, width: 106, height: 84 });
  });

  it("reports an empty image instead of inventing visible product bounds", () => {
    expect(findVisibleBounds(new Uint8ClampedArray(10 * 10 * 4), 10, 10)).toBeNull();
  });

  it("centers the full product proportionally and keeps manual offsets inside the canvas", () => {
    const centered = calculateProductImageLayout({ x: 0, y: 0, width: 200, height: 100 });
    expect(centered).toEqual({ x: 40, y: 220, width: 720, height: 360 });

    const adjusted = calculateProductImageLayout(
      { x: 0, y: 0, width: 200, height: 100 },
      { scale: 1.1, offsetX: 100, offsetY: -100 },
    );
    expect(adjusted.width / adjusted.height).toBeCloseTo(2, 2);
    expect(adjusted.x).toBeGreaterThanOrEqual(16);
    expect(adjusted.y).toBeGreaterThanOrEqual(16);
    expect(adjusted.x + adjusted.width).toBeLessThanOrEqual(784);
    expect(adjusted.y + adjusted.height).toBeLessThanOrEqual(784);
  });
});
