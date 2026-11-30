import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatIqd, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { addItem } = useCart();

  const handleQuickAdd = () => {
    addItem(product, 1);
    toast.success(`Added ${product.name} to cart`);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-shadow duration-200 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-square w-full overflow-hidden bg-surface text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`View details for ${product.name}`}
      >
        <img
          src={product.image}
          alt={`${product.name} (${product.unit})`}
          width={816}
          height={816}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </button>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium text-muted-foreground">{product.category}</p>
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1 text-left font-semibold leading-snug text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline"
        >
          {product.name}
        </button>
        <p className="mt-0.5 text-xs text-muted-foreground">{product.unit}</p>
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{product.description}</p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="text-base font-bold tabular-nums text-foreground">
            {formatIqd(product.priceIqd)}
          </span>
          <Button size="sm" onClick={handleQuickAdd} aria-label={`Add ${product.name} to cart`}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </div>
      </div>
    </article>
  );
}