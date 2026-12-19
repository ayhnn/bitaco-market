import { useEffect, useState } from "react";
import { ShoppingBag } from "lucide-react";

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
  width?: number;
  height?: number;
  sizes?: string;
  draggable?: boolean;
}

function buildResponsiveSrcSet(src: string): string | undefined {
  if (
    !src.startsWith("/api/images/") ||
    src.includes("?") ||
    src.startsWith("/api/images/products/bm-")
  ) {
    return undefined;
  }
  return `${src}?w=360 360w, ${src} 800w`;
}

export function ProductImage({
  src,
  alt,
  className,
  loading = "lazy",
  width,
  height,
  sizes = "(max-width: 640px) 34vw, 220px",
  draggable = false,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-surface text-muted-foreground/60 ${className ?? ""}`}
      >
        <ShoppingBag className="h-7 w-7" aria-hidden="true" />
      </div>
    );
  }

  const srcSet = buildResponsiveSrcSet(src);

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding="async"
      draggable={draggable}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${loaded ? "" : "bg-muted/40"} ${className ?? ""}`}
    />
  );
}
