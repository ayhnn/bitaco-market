import { describe, expect, it } from "vitest";
import { calculateProductImageLayout, findVisibleBounds } from "@/lib/image-processing";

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
  it("finds transparent image bounds and preserves a safety pad", () => {
    const bounds = findVisibleBounds(
      pixelsWithVisibleRectangle(20, 16, { x: 5, y: 4, width: 10, height: 8 }),
      20,
      16,
    );

    expect(bounds).toEqual({ x: 4, y: 3, width: 12, height: 10 });
  });

  it("reports an empty image instead of inventing visible product bounds", () => {
    expect(findVisibleBounds(new Uint8ClampedArray(10 * 10 * 4), 10, 10)).toBeNull();
  });

  it("centers the full product proportionally and keeps manual offsets inside the canvas", () => {
    const centered = calculateProductImageLayout({ x: 0, y: 0, width: 200, height: 100 });
    expect(centered).toEqual({ x: 64, y: 232, width: 672, height: 336 });

    const adjusted = calculateProductImageLayout(
      { x: 0, y: 0, width: 200, height: 100 },
      { scale: 1.1, offsetX: 100, offsetY: -100 },
    );
    expect(adjusted.width / adjusted.height).toBeCloseTo(2, 2);
    expect(adjusted.x).toBeGreaterThanOrEqual(24);
    expect(adjusted.y).toBeGreaterThanOrEqual(24);
    expect(adjusted.x + adjusted.width).toBeLessThanOrEqual(776);
    expect(adjusted.y + adjusted.height).toBeLessThanOrEqual(776);
  });
});
