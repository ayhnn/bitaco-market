import { describe, expect, it, vi } from "vitest";
import { handleStudioAssetRequest } from "./studio-assets";

describe("same-origin BiRefNet model assets", () => {
  it("proxies allowlisted model files and applies cache headers", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("model", {
        status: 200,
        headers: { "content-type": "application/octet-stream" },
      }),
    );
    const response = await handleStudioAssetRequest(
      new Request(
        "https://market.test/studio-assets/onnx-community/BiRefNet_lite-ONNX/resolve/main/onnx/model_fp16.onnx",
      ),
      fetcher,
    );

    expect(fetcher).toHaveBeenCalledWith(
      new URL(
        "onnx-community/BiRefNet_lite-ONNX/resolve/main/onnx/model_fp16.onnx",
        "https://huggingface.co/",
      ),
      { method: "GET", redirect: "follow" },
    );
    expect(response?.status).toBe(200);
    expect(response?.headers.get("content-type")).toBe("application/octet-stream");
    expect(response?.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(await response?.text()).toBe("model");
  });

  it("proxies only the required ONNX Runtime WASM files", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("runtime", { status: 200 }));
    const response = await handleStudioAssetRequest(
      new Request("https://market.test/studio-assets/runtime/ort-wasm-simd-threaded.asyncify.wasm"),
      fetcher,
    );

    expect(fetcher).toHaveBeenCalledWith(
      new URL(
        "ort-wasm-simd-threaded.asyncify.wasm",
        "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/",
      ),
      { method: "GET", redirect: "follow" },
    );
    expect(response?.headers.get("cache-control")).toBe("public, max-age=86400");

    const rejected = await handleStudioAssetRequest(
      new Request("https://market.test/studio-assets/runtime/other.wasm"),
      fetcher,
    );
    expect(rejected?.status).toBe(404);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("rejects other model repositories, paths, and methods without fetching", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const methodResponse = await handleStudioAssetRequest(
      new Request("https://market.test/studio-assets/model.onnx", { method: "POST" }),
      fetcher,
    );
    const traversalResponse = await handleStudioAssetRequest(
      new Request(
        "https://market.test/studio-assets/onnx-community/BiRefNet_lite-ONNX/resolve/main/onnx/%2e%2e%2fsecret.onnx",
      ),
      fetcher,
    );
    const repositoryResponse = await handleStudioAssetRequest(
      new Request("https://market.test/studio-assets/other/model/resolve/main/config.json"),
      fetcher,
    );

    expect(methodResponse?.status).toBe(405);
    expect(traversalResponse?.status).toBe(400);
    expect(repositoryResponse?.status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
