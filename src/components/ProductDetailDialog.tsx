import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  Heart,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  ShoppingCart,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DEFAULT_STORE_WHATSAPP,
  formatIqd,
  getDiscountPercentage,
  isProductOrderable,
  maxProductQuantity,
  resolveProductImage,
  resolveProductVariant,
  type Product,
} from "@/data/products";
import { useAdminEdit } from "@/lib/admin-edit";
import { storefrontQueryOptions } from "@/lib/catalog";
import { useCartActions } from "@/lib/cart";
import { ProductImage } from "@/components/ProductImage";
import {
  localizeCategoryName,
  localizeProductDescription,
  localizeProductName,
  localizeUnit,
  useI18n,
} from "@/lib/i18n";
import { useFavorites } from "@/lib/favorites";
import { isValidWhatsappNumber, normalizeWhatsappNumber } from "@/lib/whatsapp";

interface ProductDetailDialogProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailDialog({ product, onClose }: ProductDetailDialogProps) {
  const { addItem } = useCartActions();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { locale, t } = useI18n();
  const { isAdmin, busyId, ta, openProductEditor, quickToggleProductFlag, requestDeleteProduct } =
    useAdminEdit();
  const { data: storefront } = useQuery(storefrontQueryOptions);

  const [overrideProduct, setOverrideProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);

  useEffect(() => {
    setOverrideProduct(null);
    setQuantity(1);
    setSelectedVariantId(product?.variants?.[0]?.id);
  }, [product]);

  const currentBase = overrideProduct ?? product;

  if (!currentBase) return null;

  const variants = currentBase.variants ?? [];
  const activeVariantId =
    variants.length > 0
      ? variants.some((v) => v.id === selectedVariantId)
        ? selectedVariantId
        : variants[0].id
      : undefined;
  const activeProduct = activeVariantId
    ? resolveProductVariant(currentBase, activeVariantId)
    : currentBase;

  const orderable = isProductOrderable(activeProduct);
  const discountPercentage = getDiscountPercentage(activeProduct);
  const displayName = localizeProductName(currentBase.id, currentBase.name, locale);
  const displayCategory = localizeCategoryName(
    currentBase.categoryId,
    currentBase.category,
    locale,
  );
  const displayUnit = localizeUnit(activeProduct.unit, locale);
  const displayDescription = localizeProductDescription(
    currentBase.id,
    currentBase.description,
    locale,
  );
  const favorite = isFavorite(currentBase.id);

  const alternatives =
    !orderable && storefront?.products
      ? storefront.products
          .filter(
            (candidate) =>
              candidate.id !== currentBase.id &&
              candidate.categoryId === currentBase.categoryId &&
              isProductOrderable(candidate),
          )
          .slice(0, 3)
      : [];

  const whatsappRaw = storefront?.settings.whatsappNumber || DEFAULT_STORE_WHATSAPP;
  const whatsappClean = normalizeWhatsappNumber(whatsappRaw);
  const askStockHref = isValidWhatsappNumber(whatsappClean)
    ? `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
        `${t("askWhatsappStock")}: ${displayName} (${displayUnit})`,
      )}`
    : null;

  const handleAdd = () => {
    if (!orderable) return;
    addItem(currentBase, quantity, activeVariantId);
    toast.success(`${quantity} × ${displayName} (${displayUnit}) · ${t("addToCart")}`);
    onClose();
  };

  const selectVariant = (variantId: string) => {
    setSelectedVariantId(variantId);
    setQuantity(1);
  };

  const selectAlternative = (alt: Product) => {
    setOverrideProduct(alt);
    setQuantity(1);
    setSelectedVariantId(alt.variants?.[0]?.id);
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideCloseButton
        onCloseAutoFocus={(event) => event.preventDefault()}
        className="w-[calc(100%-1.5rem)] max-w-sm gap-0 overflow-hidden rounded-3xl border-border/70 p-0 shadow-2xl sm:grid sm:max-w-xl sm:grid-cols-[0.95fr_1.05fr]"
      >
        <div className="relative h-48 w-full overflow-hidden border-b border-border/60 bg-white p-3 min-[400px]:h-52 sm:h-full sm:min-h-[21rem] sm:border-b-0 sm:border-e sm:p-4">
          <ProductImage
            src={resolveProductImage(currentBase.image)}
            alt={displayName}
            sizes="(max-width: 640px) 92vw, 360px"
            loading="eager"
            className={`h-full w-full object-contain mix-blend-multiply ${orderable ? "" : "grayscale-[30%]"}`}
          />
          {discountPercentage !== null && (
            <span className="absolute start-3 top-3 rounded-md bg-primary px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
              -{discountPercentage}%
            </span>
          )}

          <div className="absolute end-3 top-3 z-20 flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => toggleFavorite(currentBase.id)}
              aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
              aria-pressed={favorite}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-foreground shadow-md ring-1 ring-black/10 backdrop-blur-xs transition-transform hover:scale-105 hover:text-primary"
            >
              <Heart className={`h-4 w-4 ${favorite ? "fill-primary text-primary" : ""}`} />
            </button>
            <DialogClose
              aria-label="Close"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/95 text-foreground shadow-md ring-1 ring-black/10 backdrop-blur-xs transition-transform hover:scale-105 hover:bg-white"
            >
              <X className="h-5 w-5 stroke-[2.25]" />
            </DialogClose>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-col justify-between p-4 sm:p-5">
          <div className="hidden items-center gap-2 self-end sm:flex">
            <button
              type="button"
              onClick={() => toggleFavorite(currentBase.id)}
              aria-label={`${favorite ? t("removeFavorite") : t("addFavorite")}: ${displayName}`}
              aria-pressed={favorite}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Heart className={`h-4 w-4 ${favorite ? "fill-primary text-primary" : ""}`} />
            </button>
            <DialogClose
              aria-label="Close"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-2xs transition-colors hover:bg-muted"
            >
              <X className="h-4 w-4 stroke-[2.25]" />
            </DialogClose>
          </div>

          <div>
            <DialogHeader className="text-start">
              <p className="text-xs font-semibold text-primary">
                {displayCategory} · {displayUnit}
              </p>
              <DialogTitle className="mt-0.5 line-clamp-2 text-lg font-extrabold leading-snug sm:text-xl">
                {displayName}
              </DialogTitle>
              <DialogDescription className="sr-only">{displayUnit}</DialogDescription>
            </DialogHeader>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-xl font-extrabold tabular-nums text-primary sm:text-2xl">
                  {formatIqd(activeProduct.priceIqd, locale)}{" "}
                  <span className="text-xs font-bold text-primary/80 sm:text-sm">
                    {t("currencyIqd")}
                  </span>
                </p>
                {discountPercentage !== null && (
                  <del className="text-xs font-semibold tabular-nums text-muted-foreground sm:text-sm">
                    {formatIqd(activeProduct.originalPriceIqd ?? activeProduct.priceIqd, locale)}{" "}
                    {t("currencyIqd")}
                  </del>
                )}
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {!orderable
                  ? t("unavailable")
                  : activeProduct.stockQuantity !== null && activeProduct.stockQuantity <= 10
                    ? `${activeProduct.stockQuantity} ${t("leftInStock")}`
                    : t("inStock")}
              </span>
            </div>

            {variants.length > 1 && (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t("selectPackSize")}
                </p>
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label={t("selectPackSize")}
                >
                  {variants.map((variant) => {
                    const selected = variant.id === activeVariantId;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => selectVariant(variant.id)}
                        aria-pressed={selected}
                        className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                          selected
                            ? "border-primary bg-primary text-white shadow-xs"
                            : "border-border bg-surface text-foreground hover:border-primary/40"
                        }`}
                      >
                        {localizeUnit(variant.unit, locale)} · {formatIqd(variant.priceIqd, locale)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {displayDescription && (
              <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {displayDescription}
              </p>
            )}

            {isAdmin && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-2xl border border-primary/20 bg-emerald-50/60 p-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onClose();
                    openProductEditor(currentBase);
                  }}
                  className="h-8 flex-1 rounded-full px-3 text-xs font-bold"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {ta("editProduct")}
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  disabled={busyId === currentBase.id}
                  onClick={() => void quickToggleProductFlag(currentBase, "featured")}
                  aria-label={ta("toggleFeaturedLabel", { name: displayName })}
                  aria-pressed={currentBase.featured}
                  title={ta("featuredBadge")}
                  className="h-8 w-8 rounded-full bg-white"
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      currentBase.featured
                        ? "fill-amber-400 text-amber-500"
                        : "text-muted-foreground"
                    }`}
                  />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  disabled={busyId === currentBase.id}
                  onClick={() => void quickToggleProductFlag(currentBase, "available")}
                  aria-label={ta("toggleAvailableLabel", { name: displayName })}
                  aria-pressed={currentBase.available}
                  title={currentBase.available ? ta("available") : ta("unavailable")}
                  className="h-8 w-8 rounded-full bg-white"
                >
                  {currentBase.available ? (
                    <Eye className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 text-rose-600" />
                  )}
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  disabled={busyId === currentBase.id}
                  onClick={() => {
                    onClose();
                    requestDeleteProduct(currentBase);
                  }}
                  aria-label={ta("deleteTargetLabel", { name: displayName })}
                  title={ta("confirmDelete")}
                  className="h-8 w-8 rounded-full bg-white text-destructive hover:bg-destructive hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>

          {orderable ? (
            <div className="mt-3.5 flex flex-col gap-2.5 sm:mt-4">
              <div className="flex items-center justify-between rounded-full border border-border bg-surface px-3 py-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full bg-white shadow-2xs"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label={t("decreaseQuantity")}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <span className="text-sm font-bold tabular-nums sm:text-base">{quantity}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full bg-white shadow-2xs"
                  onClick={() =>
                    setQuantity((q) => Math.min(maxProductQuantity(activeProduct), q + 1))
                  }
                  aria-label={t("increaseQuantity")}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <Button
                onClick={handleAdd}
                className="h-11 w-full rounded-full text-sm font-bold shadow-sm"
              >
                <ShoppingCart className="h-4 w-4" />
                {`${t("addToCart")} · ${formatIqd(activeProduct.priceIqd * quantity, locale)} ${t("currencyIqd")}`}
              </Button>
            </div>
          ) : (
            <div className="mt-3.5 space-y-3 sm:mt-4">
              {askStockHref && (
                <Button
                  asChild
                  variant="outline"
                  className="h-10 w-full rounded-full text-xs font-bold"
                >
                  <a href={askStockHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4 text-primary" />
                    {t("askWhatsappStock")}
                  </a>
                </Button>
              )}

              {alternatives.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t("similarAvailable")}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {alternatives.map((alt) => {
                      const altName = localizeProductName(alt.id, alt.name, locale);
                      return (
                        <button
                          key={alt.id}
                          type="button"
                          onClick={() => selectAlternative(alt)}
                          className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface p-1 text-start transition-colors hover:border-primary/40 hover:bg-white"
                        >
                          <ProductImage
                            src={resolveProductImage(alt.image)}
                            alt={altName}
                            sizes="96px"
                            className="aspect-square w-full rounded-lg bg-white object-contain p-1 mix-blend-multiply ring-1 ring-inset ring-black/[0.04]"
                          />
                          <span className="mt-1 line-clamp-1 text-[10px] font-semibold text-foreground">
                            {altName}
                          </span>
                          <span className="text-[10px] font-extrabold tabular-nums text-primary">
                            {formatIqd(alt.priceIqd, locale)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
