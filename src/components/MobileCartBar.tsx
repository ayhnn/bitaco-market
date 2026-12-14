import { Link } from "@tanstack/react-router";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { formatIqd } from "@/data/products";
import { useCart } from "@/lib/cart";
import { useI18n } from "@/lib/i18n";

export function MobileCartBar() {
  const { itemCount, subtotalIqd, setIsOpen } = useCart();
  const { locale, t } = useI18n();

  if (itemCount === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-start"
          aria-label={`${t("openCart")} ${itemCount}`}
        >
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
            <ShoppingBag className="h-5 w-5" />
            <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {itemCount}
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs text-muted-foreground">{t("cart")}</span>
            <span className="block truncate text-sm font-bold text-foreground">
              {formatIqd(subtotalIqd, locale)}
            </span>
          </span>
        </button>
        <Link
          to="/checkout"
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {t("checkout")}
          <ArrowRight className="h-4 w-4 rtl:rotate-180" />
        </Link>
      </div>
    </div>
  );
}
