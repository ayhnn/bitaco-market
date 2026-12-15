import { describe, expect, it } from "vitest";
import { MAX_STUDIO_SAMPLE_PRODUCTS, toggleStudioSample } from "./studio-batch";

describe("five-product studio trial selection", () => {
  it("allows selecting no more than five products and supports deselection", () => {
    let selected: string[] = [];
    for (let index = 0; index < MAX_STUDIO_SAMPLE_PRODUCTS + 1; index += 1) {
      selected = toggleStudioSample(selected, `product-${index}`);
    }

    expect(selected).toEqual(["product-0", "product-1", "product-2", "product-3", "product-4"]);
    expect(toggleStudioSample(selected, "product-2")).toEqual([
      "product-0",
      "product-1",
      "product-3",
      "product-4",
    ]);
  });
});
