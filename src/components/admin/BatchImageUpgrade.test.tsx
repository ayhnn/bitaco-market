import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BatchImageUpgrade } from "./BatchImageUpgrade";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  getPublicUrl: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: mocks.upload,
        getPublicUrl: mocks.getPublicUrl,
        remove: mocks.remove,
      }),
    },
    from: mocks.from,
  },
}));

vi.mock("@/components/admin/StudioPhotoEditor", () => ({
  StudioPhotoEditor: ({ onApprove }: { onApprove: (image: Blob) => Promise<void> }) => (
    <button
      type="button"
      onClick={() => void onApprove(new Blob(["edited"], { type: "image/webp" }))}
    >
      Approve sample
    </button>
  ),
}));

describe("BatchImageUpgrade preview approval", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.upload.mockResolvedValue({ error: null });
    mocks.getPublicUrl.mockReturnValue({
      data: { publicUrl: "https://storage.test/preview.webp" },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        blob: vi.fn().mockResolvedValue(new Blob(["source"], { type: "image/jpeg" })),
      }),
    );
  });

  it("saves an explicitly approved sample into preview storage without changing the catalog", async () => {
    const onImported = vi.fn().mockResolvedValue(undefined);
    render(
      <BatchImageUpgrade
        products={[
          { id: "sample-1", name: "Sample product", image: "https://storage.test/source.jpg" },
        ]}
        onImported={onImported}
        previewReadOnly
      />,
    );

    fireEvent.click(screen.getByRole("checkbox", { name: "Sample product" }));
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    fireEvent.click(await screen.findByRole("button", { name: "Approve sample" }));

    await waitFor(() => {
      expect(mocks.upload).toHaveBeenCalledOnce();
      expect(screen.getByText("Preview saved")).toBeTruthy();
    });
    expect(mocks.upload.mock.calls[0]?.[0]).toMatch(/^preview\/products\/.+\.webp$/);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(onImported).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "View image" }).getAttribute("href")).toBe(
      "https://storage.test/preview.webp",
    );
  });
});
