import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudioPhotoEditor } from "./StudioPhotoEditor";
import type { StudioDraft } from "@/lib/studio-image";

const studioMocks = vi.hoisted(() => ({
  createStudioDraft: vi.fn(),
  drawStudioPreview: vi.fn(),
  exportStudioImage: vi.fn(),
  getStudioImageGeometry: vi.fn(),
  releaseStudioPreview: vi.fn(),
}));

vi.mock("@/lib/studio-image", () => studioMocks);

describe("StudioPhotoEditor approval flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const draft: StudioDraft = {
      width: 1,
      height: 1,
      pixels: {
        data: new Uint8ClampedArray(4),
        width: 1,
        height: 1,
        colorSpace: "srgb",
      },
      mask: new Uint8Array([255]),
      backend: "wasm",
    };
    studioMocks.createStudioDraft.mockResolvedValue(draft);
    studioMocks.exportStudioImage.mockResolvedValue(new Blob(["webp"], { type: "image/webp" }));
  });

  it("keeps the edit local when cancelled", async () => {
    const onCancel = vi.fn();
    const onApprove = vi.fn();
    render(
      <StudioPhotoEditor source={new Blob(["source"])} onApprove={onApprove} onCancel={onCancel} />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onApprove).not.toHaveBeenCalled();
  });

  it("exports and passes an image only after explicit approval", async () => {
    const onCancel = vi.fn();
    const onApprove = vi.fn().mockResolvedValue(undefined);
    render(
      <StudioPhotoEditor source={new Blob(["source"])} onApprove={onApprove} onCancel={onCancel} />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Approve & Save" }));

    await waitFor(() => expect(onApprove).toHaveBeenCalledOnce());
    expect(studioMocks.exportStudioImage).toHaveBeenCalledOnce();
    expect(onApprove).toHaveBeenCalledWith(expect.objectContaining({ type: "image/webp" }));
    expect(onCancel).not.toHaveBeenCalled();
  });
});
