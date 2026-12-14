import { useEffect, useState } from "react";

const trimmedImageCache = new Map<string, Promise<string>>();

function trimWhiteMargins(src: string): Promise<string> {
  const cached = trimmedImageCache.get(src);
  if (cached) return cached;

  const result = new Promise<string>((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const sampleSize = 160;
        const ratio = Math.min(1, sampleSize / Math.max(image.naturalWidth, image.naturalHeight));
        const width = Math.max(1, Math.round(image.naturalWidth * ratio));
        const height = Math.max(1, Math.round(image.naturalHeight * ratio));
        const sample = document.createElement("canvas");
        sample.width = width;
        sample.height = height;
        const context = sample.getContext("2d", { willReadFrequently: true });
        if (!context) return resolve(src);
        context.drawImage(image, 0, 0, width, height);

        const pixels = context.getImageData(0, 0, width, height).data;
        let left = width;
        let top = height;
        let right = -1;
        let bottom = -1;

        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            const offset = (y * width + x) * 4;
            const alpha = pixels[offset + 3];
            const red = pixels[offset];
            const green = pixels[offset + 1];
            const blue = pixels[offset + 2];
            const isVisibleProductPixel =
              alpha > 16 && (red < 252 || green < 252 || blue < 252);
            if (!isVisibleProductPixel) continue;
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x);
            bottom = Math.max(bottom, y);
          }
        }

        if (right < left || bottom < top) return resolve(src);

        const boxWidth = right - left + 1;
        const boxHeight = bottom - top + 1;
        if (boxWidth >= width * 0.96 && boxHeight >= height * 0.96) {
          return resolve(src);
        }

        // Keep a generous safety margin so light-colored packaging and thin product edges remain visible.
        const padX = Math.max(8, Math.round(boxWidth * 0.24));
        const padY = Math.max(8, Math.round(boxHeight * 0.24));
        const cropLeft = Math.max(0, Math.floor((left - padX) / ratio));
        const cropTop = Math.max(0, Math.floor((top - padY) / ratio));
        const cropRight = Math.min(image.naturalWidth, Math.ceil((right + padX + 1) / ratio));
        const cropBottom = Math.min(image.naturalHeight, Math.ceil((bottom + padY + 1) / ratio));
        const cropWidth = cropRight - cropLeft;
        const cropHeight = cropBottom - cropTop;

        if (cropWidth <= 0 || cropHeight <= 0) return resolve(src);
        const output = document.createElement("canvas");
        output.width = cropWidth;
        output.height = cropHeight;
        const outputContext = output.getContext("2d");
        if (!outputContext) return resolve(src);
        outputContext.drawImage(
          image,
          cropLeft,
          cropTop,
          cropWidth,
          cropHeight,
          0,
          0,
          cropWidth,
          cropHeight,
        );
        resolve(output.toDataURL("image/webp", 0.92));
      } catch {
        // If a remote image disallows canvas access, preserve the original photo.
        resolve(src);
      }
    };
    image.onerror = () => resolve(src);
    image.src = src;
  });

  trimmedImageCache.set(src, result);
  return result;
}

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
}

export function ProductImage({ src, alt, className, loading = "lazy" }: ProductImageProps) {
  const [displaySrc, setDisplaySrc] = useState(src);

  useEffect(() => {
    setDisplaySrc(src);
  }, [src]);

  const handleLoad = () => {
    if (displaySrc !== src) return;
    void trimWhiteMargins(src).then(setDisplaySrc);
  };

  return (
    <img
      src={displaySrc}
      alt={alt}
      loading={loading}
      crossOrigin="anonymous"
      onLoad={handleLoad}
      className={className}
    />
  );
}
