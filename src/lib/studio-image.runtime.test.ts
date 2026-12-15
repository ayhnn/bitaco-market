import { beforeEach, describe, expect, it, vi } from "vitest";
import { inferMask } from "./studio-image";

const runtime = vi.hoisted(() => ({
  env: {
    useBrowserCache: false,
    useWasmCache: true,
    remoteHost: "",
    remotePathTemplate: "",
    backends: { onnx: { wasm: { numThreads: 0, wasmPaths: { mjs: "", wasm: "" } } } },
  },
  pipeline: vi.fn(),
}));

vi.mock("@huggingface/transformers", () => runtime);

describe("BiRefNet runtime lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "gpu", { configurable: true, value: undefined });
  });

  it("uses the WASM model output and disposes the model session after inference", async () => {
    const remover = Object.assign(
      vi.fn().mockResolvedValue({
        width: 2,
        height: 1,
        channels: 4,
        data: new Uint8Array([12, 14, 16, 255, 22, 24, 26, 64]),
      }),
      { dispose: vi.fn().mockResolvedValue(undefined) },
    );
    runtime.pipeline.mockResolvedValue(remover);

    const result = await inferMask(document.createElement("canvas"));

    expect(result).toEqual({ mask: new Uint8Array([255, 64]), backend: "wasm" });
    expect(runtime.pipeline).toHaveBeenCalledWith(
      "background-removal",
      "onnx-community/BiRefNet_lite-ONNX",
      expect.objectContaining({ device: "wasm", dtype: "q8" }),
    );
    expect(remover.dispose).toHaveBeenCalledOnce();
    expect(runtime.env.useBrowserCache).toBe(true);
    expect(runtime.env.useWasmCache).toBe(false);
    expect(runtime.env.backends.onnx.wasm.numThreads).toBe(1);
    expect(runtime.env.backends.onnx.wasm.wasmPaths.wasm).toContain(
      "/studio-assets/runtime/ort-wasm-simd-threaded.asyncify.wasm",
    );
  });
});
