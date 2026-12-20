import { useState } from "react";
import { Eye, EyeOff, Heart, Minus, Pencil, Plus, ShoppingCart, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  formatIqd,
  getDiscountPercentage,
  getProductCartKey,
  isProductOrderable,
  maxProductQuantity,
  resolveProductImage,
  resolveProductVariant,
  type Product,
} from "@/data/products";
import { useAdminEdit } from "@/lib/admin-edit";
import { getCartItemQuantity, useCart } from "@/lib/cart";
import { ProductImage } from "@/components/ProductImage";
import { localizeProductName, localizeUnit, useI18n } from "@/lib/i18n";
import { useFavorites } from "@/lib/favorites";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { items, addItem, updateQuantity } = useCart();
  const { locale, t } = useI18n();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { editMode, busyId, ta, openProductEditor, quickToggleProductFlag, requestDeleteProduct } =
    useAdminEdit();

  const variants = product.variants ?? [];
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    variants.length > 0 ? variants[0].id : undefined,
  );
  const activeVariantId =
    variants.length > 0
      ? variants.some((v) => v.id === selectedVariantId)
        ? selectedVariantId
        : variants[0].id
      : undefined;

  const activeProduct = activeVariantId ? resolveProductVariant(product, activeVariantId) : product;
  const cartKey = getProductCartKey(product.id, activeVariantId);
  const cartQuantity = getCartItemQuantity(items, product.id, activeVariantId);

  const favorite = isFavorite(product.id);
  const orderable = isProductOrderable(activeProduct);
  const maxQty = maxProductQuantity(activeProduct);
  const discountPercentage = getDiscountPercentage(activeProduct);
  const displayName = localizeProductName(product.id, product.name, locale);
  const displayUnit = localizeUnit(activeProduct.unit, locale);
  const isBusy = busyId === product.id;

  const handleCardSelect = () => {
    if (editMode) {
      openProductEditor(product);
      return;
    }
    onSelect(product);
  };

  const handleQuickAdd = () => {
    addItem(product, 1, activeVariantId);
    toast.success(`${displayName} (${displayUnit}) · ${t("addToCart")}`);
  };

  return (
    <article
      className={`group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        editMode
          ? "border-primary/50 ring-1 ring-primary/30"
          : "border-border/60 hover:border-primary/35"
      } ${orderable ? "" : "opacity-80"}`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-card sm:aspect-[5/4]">
        <button
          type="button"
          onClick={handleCardSelect}
          className="block h-full w-full p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-2.5"
          aria-label={
            editMode
              ? `${ta("editProduct")}: ${displayName}`
              : `${t("viewDetailsFor")} ${displayName}`
          }
        >
          <ProductImage
            src={resolveProductImage(product.image)}
            alt={`${displayName} (${displayUnit})`}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 220px"
            loading="lazy"
            className={`h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105 ${
              orderable ? "" : "grayscale-[30%]"
            }`}
          />
        </button>

        {editMode ? (
          <>
            <div className="pointer-events-none absolute inset-x-1 top-1 z-10 flex items-center justify-between gap-1 sm:inset-x-1.5 sm:top-1.5">
              <div className="pointer-events-auto flex items-center gap-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void quickToggleProductFlag(product, "featured")}
                  aria-label={ta("toggleFeaturedLabel", { name: displayName })}
                  aria-pressed={product.featured}
                  title={ta("featuredBadge")}
                  className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white/95 text-muted-foreground shadow-sm ring-1 ring-black/10 backdrop-blur-xs transition-transform hover:scale-105 disabled:opacity-50 sm:h-7 sm:w-7"
                >
                  <Star
                    className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                      product.featured ? "fill-amber-400 text-amber-500" : ""
                    }`}
                  />
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void quickToggleProductFlag(product, "available")}
                  aria-label={ta("toggleAvailableLabel", { name: displayName })}
                  aria-pressed={product.available}
                  title={product.available ? ta("available") : ta("unavailable")}
                  className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white/95 text-muted-foreground shadow-sm ring-1 ring-black/10 backdrop-blur-xs transition-transform hover:scale-105 disabled:opacity-50 sm:h-7 sm:w-7"
                >
                  {product.available ? (
                    <Eye className="h-3 w-3 text-primary sm:h-3.5 sm:w-3.5" />
                  ) : (
                    <EyeOff className="h-3 w-3 text-rose-600 sm:h-3.5 sm:w-3.5" />
                  )}
                </button>
              </div>

              <div className="pointer-events-auto flex items-center gap-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => openProductEditor(product)}
                  aria-label={`${ta("edit")}: ${displayName}`}
                  title={ta("edit")}
                  className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-primary text-white shadow-sm ring-1 ring-black/10 transition-transform hover:scale-105 disabled:opacity-50 sm:h-7 sm:w-7"
                >
                  <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => requestDeleteProduct(product)}
                  aria-label={ta("deleteTargetLabel", { name: displayName })}
                  title={ta("confirmDelete")}
                  className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white/95 text-destructive shadow-sm ring-1 ring-black/10 backdrop-blur-xs transition-transform hover:scale-105 hover:bg-destructive hover:text-white disabled:opacity-50 sm:h-7 sm:w-7"
                >
                  <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </button>
              </div>
            </div>

            {discountPercentage !== null && (
              <span className="absolute bottom-1.5 start-1.5 rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-none text-white shadow-xs">
                -{discountPercentage}%
              </span>
            )}
          </>
        ) : (
          <>
            {discountPercentage !== null && (
              <span className="pointer-events-none absolute start-2 top-2 rounded-md bg-primary/95 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white shadow-2xs">
                -{discountPercentage}%
              </span>
            )}

            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
              aria-pressed={favorite}
              className="absolute end-1 top-1 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-muted-foreground shadow-2xs ring-1 ring-black/[0.05] backdrop-blur-xs transition-colors hover:text-primary sm:end-1.5 sm:top-1.5 sm:h-7.5 sm:w-7.5"
            >
              <Heart className={`h-3.5 w-3.5 ${favorite ? "fill-primary text-primary" : ""}`} />
            </button>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col border-t border-border/40 p-2 sm:p-2.5">
        <button
          type="button"
          onClick={handleCardSelect}
          className="line-clamp-2 text-start text-xs font-semibold leading-tight text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline sm:min-h-[2.1rem] sm:text-[13px] sm:leading-snug"
        >
          {displayName}
        </button>

        {variants.length > 1 ? (
          <div
            className="mt-1.5 flex flex-wrap gap-1"
            role="group"
            aria-label={t("selectPackSize")}
          >
            {variants.slice(0, 3).map((variant) => {
              const selected = variant.id === activeVariantId;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  aria-pressed={selected}
                  className={`inline-flex rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-tight transition-colors ${
                    selected
                      ? "border-primary/60 bg-secondary text-primary"
                      : "border-border/70 bg-surface/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {localizeUnit(variant.unit, locale)}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{displayUnit}</p>
        )}

        <div className="mt-auto flex items-end justify-between gap-1.5 pt-1.5 sm:pt-2">
          <div className="min-w-0 leading-none">
            <div className="flex flex-wrap items-baseline gap-1">
              <span className="text-[13px] font-bold tabular-nums text-foreground sm:text-sm">
                {formatIqd(activeProduct.priceIqd, locale)}
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                {t("currencyIqd")}
              </span>
            </div>
            {discountPercentage !== null && (
              <del className="mt-0.5 block text-[11px] font-normal tabular-nums text-muted-foreground/80">
                {formatIqd(activeProduct.originalPriceIqd ?? activeProduct.priceIqd, locale)}
                <span className="hidden sm:inline"> {t("currencyIqd")}</span>
              </del>
            )}
          </div>

          {!orderable ? (
            <span className="truncate text-[11px] font-medium text-muted-foreground">
              {t("unavailable")}
            </span>
          ) : cartQuantity > 0 ? (
            <div
              className="inline-flex h-8 shrink-0 items-center rounded-full bg-primary text-white shadow-xs sm:h-8.5"
              aria-label={`${displayName} ${t("quantity")}: ${cartQuantity}`}
            >
              <button
                type="button"
                onClick={() => updateQuantity(cartKey, cartQuantity - 1)}
                aria-label={`${t("decreaseQuantity")}: ${displayName}`}
                className="flex h-8 w-6.5 items-center justify-center rounded-s-full transition-colors hover:bg-black/15 sm:h-8.5 sm:w-7"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-4.5 text-center text-xs font-bold tabular-nums sm:min-w-5">
                {cartQuantity}
              </span>
              <button
                type="button"
                onClick={() => updateQuantity(cartKey, cartQuantity + 1)}
                disabled={cartQuantity >= maxQty}
                aria-label={`${t("increaseQuantity")}: ${displayName}`}
                className="flex h-8 w-6.5 items-center justify-center rounded-e-full transition-colors hover:bg-black/15 disabled:opacity-40 sm:h-8.5 sm:w-7"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-secondary text-primary shadow-2xs transition-all hover:scale-105 hover:border-primary hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8.5 sm:w-8.5"
              aria-label={`${t("addItemToCart")}: ${displayName}`}
            >
              <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
