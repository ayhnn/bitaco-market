import { useState } from "react";
import { Download, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatIqd, resolveProductImage, type Product } from "@/data/products";
import { supabase } from "@/integrations/supabase/client";

const POSTER_WIDTH = 1080;
const POSTER_HEIGHT = 1920;

function loadPosterImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("A product photo could not be loaded for the poster."));
    image.src = src.startsWith("local:")
      ? resolveProductImage(src)
      : src.startsWith("http://") || src.startsWith("https://")
        ? src
        : supabase.storage.from("product-images").getPublicUrl(src).data.publicUrl;
  });
}

export function PromoPosterGenerator({ products }: { products: Product[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const toggleProduct = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : current.length < 4
          ? [...current, id]
          : current,
    );
    setMessage("");
  };

  const downloadPoster = async () => {
    if (selectedIds.length < 3 || selectedIds.length > 4 || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const selected = selectedIds
        .map((id) => products.find((product) => product.id === id))
        .filter((product): product is Product => product !== undefined);
      if (selected.length !== selectedIds.length) {
        throw new Error("One or more selected products are no longer available.");
      }

      const images = await Promise.all(selected.map((product) => loadPosterImage(product.image)));
      const canvas = document.createElement("canvas");
      canvas.width = POSTER_WIDTH;
      canvas.height = POSTER_HEIGHT;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser could not create the promotional poster.");

      context.fillStyle = "#f7f8f6";
      context.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
      context.fillStyle = "#123c2a";
      context.fillRect(0, 0, POSTER_WIDTH, 390);
      context.fillStyle = "#ffffff";
      context.font = "700 42px Arial, sans-serif";
      context.fillText("BITACO MARKET", 76, 100);
      context.font = "700 76px Arial, sans-serif";
      context.fillText("Fresh picks in Duhok", 76, 220);
      context.font = "400 34px Arial, sans-serif";
      context.fillText("Groceries delivered to your door · Cash on delivery", 76, 300);

      const cardTop = selected.length === 3 ? 470 : 420;
      const cardHeight = selected.length === 3 ? 370 : 305;
      const cardGap = selected.length === 3 ? 24 : 18;
      selected.forEach((product, index) => {
        const top = cardTop + index * (cardHeight + cardGap);
        const image = images[index]!;
        context.fillStyle = "#ffffff";
        context.shadowColor = "rgba(12, 35, 24, 0.1)";
        context.shadowBlur = 18;
        context.shadowOffsetY = 6;
        context.beginPath();
        context.roundRect(56, top, POSTER_WIDTH - 112, cardHeight, 28);
        context.fill();
        context.shadowColor = "transparent";
        context.shadowBlur = 0;
        context.shadowOffsetY = 0;

        const imageSize = cardHeight - 40;
        const scale = Math.min(imageSize / image.width, imageSize / image.height);
        const imageWidth = image.width * scale;
        const imageHeight = image.height * scale;
        context.drawImage(
          image,
          76 + (imageSize - imageWidth) / 2,
          top + 20 + (imageSize - imageHeight) / 2,
          imageWidth,
          imageHeight,
        );

        const textX = 76 + imageSize + 28;
        const textWidth = POSTER_WIDTH - textX - 76;
        context.fillStyle = "#66736b";
        context.font = "500 28px Arial, sans-serif";
        context.fillText(product.category.slice(0, 34), textX, top + cardHeight * 0.29, textWidth);
        context.fillStyle = "#18241d";
        context.font = "700 38px Arial, sans-serif";
        context.fillText(product.name.slice(0, 30), textX, top + cardHeight * 0.47, textWidth);
        context.fillStyle = "#66736b";
        context.font = "400 26px Arial, sans-serif";
        context.fillText(product.unit.slice(0, 30), textX, top + cardHeight * 0.63, textWidth);
        context.fillStyle = "#17633d";
        context.font = "700 36px Arial, sans-serif";
        context.fillText(formatIqd(product.priceIqd), textX, top + cardHeight * 0.84, textWidth);
      });

      context.fillStyle = "#123c2a";
      context.font = "700 32px Arial, sans-serif";
      context.textAlign = "center";
      context.fillText("BITACO MARKET · DUHOK", POSTER_WIDTH / 2, POSTER_HEIGHT - 116);
      context.font = "400 24px Arial, sans-serif";
      context.fillText(
        "Fresh groceries · Trusted local delivery",
        POSTER_WIDTH / 2,
        POSTER_HEIGHT - 72,
      );
      context.textAlign = "start";

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The poster could not be exported.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "bitaco-market-duhok-promo.png";
      link.click();
      URL.revokeObjectURL(url);
      setMessage("Promotional poster downloaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The poster could not be created.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <ImageIcon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-foreground">Social promo poster</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose 3–4 products to generate a vertical 1080 × 1920 image for WhatsApp Status and
            Instagram Stories.
          </p>
        </div>
      </div>

      <div className="mt-4 grid max-h-64 gap-1 overflow-y-auto sm:grid-cols-2">
        {products
          .filter((product) => product.available)
          .map((product) => (
            <label
              key={product.id}
              className="flex min-h-11 items-center gap-2 rounded-md px-2 hover:bg-muted"
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(product.id)}
                onChange={() => toggleProduct(product.id)}
                disabled={!selectedIds.includes(product.id) && selectedIds.length === 4}
                className="h-4 w-4 accent-primary"
              />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                {product.name}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {formatIqd(product.priceIqd)}
              </span>
            </label>
          ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={() => void downloadPoster()}
          disabled={busy || selectedIds.length < 3}
        >
          <Download className="h-4 w-4" />
          {busy ? "Creating poster…" : "Generate & download"}
        </Button>
        <span className="text-xs text-muted-foreground">{selectedIds.length}/4 selected</span>
      </div>
      {message && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          {message}
        </p>
      )}
    </section>
  );
}
