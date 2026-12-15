import { describe, expect, it } from "vitest";
import { getScaledDimensions, getStudioImageGeometry, type StudioDraft } from "./studio-image";

describe("studio photo geometry", () => {
  it("downscales large phone photos without exceeding the inference limit", () => {
    expect(getScaledDimensions(4032, 3024)).toEqual({ width: 1024, height: 768 });
    expect(getScaledDimensions(640, 480)).toEqual({ width: 640, height: 480 });
  });

  it("trims transparent margins and centers the visible product with padding", () => {
    const mask = new Uint8Array(100);
    for (let y = 2; y <= 7; y += 1) {
      for (let x = 3; x <= 6; x += 1) {
        mask[y * 10 + x] = 255;
      }
    }
    const draft: StudioDraft = {
      width: 10,
      height: 10,
      pixels: {
        data: new Uint8ClampedArray(10 * 10 * 4),
        width: 10,
        height: 10,
        colorSpace: "srgb",
      },
      mask,
      backend: "wasm",
    };

    expect(getStudioImageGeometry(draft, mask)).toEqual({
      crop: { x: 3, y: 2, width: 4, height: 6 },
      draw: { x: 192, y: 88, width: 416, height: 624 },
    });
  });
});
