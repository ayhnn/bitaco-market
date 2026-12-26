import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import type { Product } from "@/data/products";
import { useI18n } from "@/lib/i18n";
import { useHorizontalDragScroll } from "@/lib/use-horizontal-drag-scroll";

interface HomeProductShelfProps {
  title: string;
  icon: ReactNode;
  badge?: string;
  viewAllTo?: "/shop" | "/categories";
  viewAllCategory?: string;
  viewAllLabel: string;
  products: Product[];
  onSelect: (product: Product) => void;
  keyPrefix: string;
}

export function HomeProductShelf({
  title,
  icon,
  badge,
  viewAllTo = "/shop",
  viewAllCategory,
  viewAllLabel,
  products,
  onSelect,
  keyPrefix,
}: HomeProductShelfProps) {
  const { direction } = useI18n();
  const { containerRef, scrollProps } = useHorizontalDragScroll(true);

  if (products.length === 0) return null;

  const scrollByStep = (dir: -1 | 1) => {
    const node = containerRef.current;
    if (!node) return;
    const step = Math.max(280, Math.round(node.clientWidth * 0.75));
    const delta = direction === "rtl" ? -dir * step : dir * step;
    node.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <section className="mx-auto max-w-7xl px-3.5 pb-5 sm:px-6 sm:pb-7">
      <div className="mb-2.5 flex items-center justify-between gap-3 sm:mb-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-primary sm:h-7 sm:w-7">
            {icon}
          </span>
          <h2 className="truncate text-[15px] font-extrabold text-foreground sm:text-lg">
            {title}
          </h2>
          {badge && (
            <span className="hidden shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-primary sm:inline-flex">
              {badge}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={() => scrollByStep(-1)}
              aria-label={`Scroll ${title} back`}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-border/80 bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => scrollByStep(1)}
              aria-label={`Scroll ${title} forward`}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-border/80 bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
          {viewAllTo === "/shop" ? (
            <Link
              to="/shop"
              search={{ category: viewAllCategory, q: undefined }}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-primary hover:underline sm:text-sm"
            >
              {viewAllLabel} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180 sm:h-4 sm:w-4" />
            </Link>
          ) : (
            <Link
              to="/categories"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-primary hover:underline sm:text-sm"
            >
              {viewAllLabel} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180 sm:h-4 sm:w-4" />
            </Link>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        {...scrollProps}
        className="scroll-fade-x -mx-3.5 flex gap-2.5 overflow-x-auto px-3.5 pb-1.5 pe-8 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:gap-3 sm:px-0 sm:pe-6 [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product) => (
          <div
            key={`${keyPrefix}-${product.id}`}
            className="flex w-[42vw] min-w-[146px] max-w-[172px] shrink-0 flex-col sm:w-[192px] sm:max-w-none lg:w-[202px]"
          >
            <div className="flex h-full flex-col [&>article]:h-full">
              <ProductCard product={product} onSelect={onSelect} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
