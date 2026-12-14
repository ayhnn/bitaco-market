import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatIqd, resolveProductImage, type Product } from "@/data/products";
import { useCartActions } from "@/lib/cart";
import { ProductImage } from "@/components/ProductImage";
import { useI18n } from "@/lib/i18n";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { addItem } = useCartActions();
  const { locale, t } = useI18n();

  const handleQuickAdd = () => {
    addItem(product, 1);
    toast.success(`${product.name} · ${t("addToCart")}`);
  };

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow duration-200 hover:shadow-sm">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-square w-full overflow-hidden bg-white text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={"View details for " + product.name}
      >
        <ProductImage
          src={resolveProductImage(product.image)}
          alt={product.name + " (" + product.unit + ")"}
          loading="lazy"
          className="studio-product-image h-full w-full object-contain p-3 sm:p-4"
        />
      </button>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
          {product.category}
        </p>
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1 line-clamp-2 min-h-10 text-start text-sm font-semibold leading-snug text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline sm:text-base"
        >
          {product.name}
        </button>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{product.unit}</p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <span className="text-sm font-bold tabular-nums text-foreground sm:text-base">
            {formatIqd(product.priceIqd, locale)}
          </span>
          <Button
            type="button"
            size="sm"
            onClick={handleQuickAdd}
            className="h-10 gap-1.5 px-2.5"
            aria-label={"Add " + product.name + " to cart"}
          >
            <Plus className="h-3.5 w-3.5" />
            {t("add")}
          </Button>
        </div>
      </div>
    </article>
  );
}
