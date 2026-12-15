import { beforeEach, describe, expect, it, vi } from "vitest";

const runtime = vi.hoisted(() => ({
  env: {
    useBrowserCache: false,
    useWasmCache: true,
    remoteHost: "",
    remotePathTemplate: "",
    fetch: vi.fn(),
    backends: { onnx: { wasm: { numThreads: 0, wasmPaths: { mjs: "", wasm: "" } } } },
  },
  pipeline: vi.fn(),
}));

vi.mock("@huggingface/transformers", () => runtime);

let inferMask: typeof import("./studio-image").inferMask;

describe("BiRefNet runtime lifecycle", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useRealTimers();
    Object.defineProperty(navigator, "gpu", { configurable: true, value: undefined });
    vi.resetModules();
    ({ inferMask } = await import("./studio-image"));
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

  it("releases a failed WebGPU session before trying WASM", async () => {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      value: { requestAdapter: vi.fn().mockResolvedValue({}) },
    });
    const failedWebGpuModel = Object.assign(
      vi.fn().mockRejectedValue(new Error("GPU allocation failed")),
      { dispose: vi.fn().mockResolvedValue(undefined) },
    );
    const wasmModel = Object.assign(
      vi.fn().mockResolvedValue({
        width: 1,
        height: 1,
        channels: 4,
        data: new Uint8Array([10, 20, 30, 200]),
      }),
      { dispose: vi.fn().mockResolvedValue(undefined) },
    );
    runtime.pipeline.mockResolvedValueOnce(failedWebGpuModel).mockResolvedValueOnce(wasmModel);
    const progress: string[] = [];

    const result = await inferMask(document.createElement("canvas"), (message) => {
      progress.push(message);
    });

    expect(result).toEqual({ mask: new Uint8Array([200]), backend: "wasm" });
    expect(failedWebGpuModel.dispose).toHaveBeenCalledOnce();
    expect(wasmModel.dispose).toHaveBeenCalledOnce();
    expect(runtime.pipeline.mock.calls.map((call) => call[2]?.device)).toEqual(["webgpu", "wasm"]);
    expect(progress.some((message) => message.includes("before WASM fallback"))).toBe(true);
  });

  it("serializes concurrent requests so only one model inference runs at a time", async () => {
    let activeInferences = 0;
    let maxActiveInferences = 0;
    let activeModels = 0;
    let maxActiveModels = 0;
    runtime.pipeline.mockImplementation(async () => {
      activeModels += 1;
      maxActiveModels = Math.max(maxActiveModels, activeModels);
      return Object.assign(
        vi.fn(async () => {
          activeInferences += 1;
          maxActiveInferences = Math.max(maxActiveInferences, activeInferences);
          await new Promise((resolve) => setTimeout(resolve, 5));
          activeInferences -= 1;
          return {
            width: 1,
            height: 1,
            channels: 4,
            data: new Uint8Array([1, 2, 3, 255]),
          };
        }),
        {
          dispose: vi.fn().mockImplementation(async () => {
            activeModels -= 1;
          }),
        },
      );
    });

    await Promise.all([
      inferMask(document.createElement("canvas")),
      inferMask(document.createElement("canvas")),
    ]);

    expect(maxActiveInferences).toBe(1);
    expect(maxActiveModels).toBe(1);
    expect(activeModels).toBe(0);
  });

  it("aborts pending model downloads when the load timeout expires", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetchMock);
    runtime.pipeline.mockReturnValue(new Promise(() => undefined));

    const result = inferMask(document.createElement("canvas"));
    const rejection = expect(result).rejects.toThrow("model loading timed out");
    await vi.advanceTimersByTimeAsync(120_000);
    await rejection;

    await runtime.env.fetch("https://model.test/weights.onnx");
    expect(fetchMock.mock.calls[0]?.[1]?.signal.aborted).toBe(true);
  });

  it("stops a hung inference and prevents an unsafe second backend attempt", async () => {
    vi.useFakeTimers();
    let completeInference:
      | ((image: { width: number; height: number; channels: number; data: Uint8Array }) => void)
      | undefined;
    const pendingInference = new Promise<{
      width: number;
      height: number;
      channels: number;
      data: Uint8Array;
    }>((resolve) => {
      completeInference = resolve;
    });
    const hungModel = Object.assign(
      vi.fn(() => pendingInference),
      { dispose: vi.fn().mockResolvedValue(undefined) },
    );
    runtime.pipeline.mockResolvedValue(hungModel);

    const canvas = document.createElement("canvas");
    const result = inferMask(canvas);
    const rejection = expect(result).rejects.toThrow("inference timed out");
    await vi.advanceTimersByTimeAsync(60_000);

    await rejection;
    expect(hungModel.dispose).toHaveBeenCalledOnce();
    expect(runtime.pipeline).toHaveBeenCalledOnce();
    expect(canvas.width).toBe(300);

    vi.useRealTimers();
    if (!completeInference) throw new Error("The test inference did not start.");
    completeInference({
      width: 1,
      height: 1,
      channels: 4,
      data: new Uint8Array([0, 0, 0, 255]),
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
