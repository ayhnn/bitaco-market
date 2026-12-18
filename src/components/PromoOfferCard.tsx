import { ArrowRight } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import {
  formatIqd,
  getDiscountPercentage,
  resolveProductImage,
  type Product,
  type PromoAccentColor,
  type PromoOffer,
} from "@/data/products";
import { localizeProductName, useI18n } from "@/lib/i18n";

const ACCENT_STYLES: Record<
  PromoAccentColor,
  { eyebrow: string; price: string; currency: string; pill: string }
> = {
  lime: {
    eyebrow: "text-lime-300",
    price: "text-lime-400",
    currency: "text-lime-200",
    pill: "bg-lime-400 text-green-950",
  },
  amber: {
    eyebrow: "text-amber-200",
    price: "text-amber-300",
    currency: "text-amber-100",
    pill: "bg-amber-300 text-amber-950",
  },
  emerald: {
    eyebrow: "text-emerald-200",
    price: "text-emerald-300",
    currency: "text-emerald-100",
    pill: "bg-emerald-300 text-emerald-950",
  },
};

export function PromoOfferCard({
  offer,
  product,
  onSelect,
  interactive = true,
}: {
  offer: PromoOffer;
  product: Product;
  onSelect?: (product: Product) => void;
  interactive?: boolean;
}) {
  const { locale, t } = useI18n();
  const styles = ACCENT_STYLES[offer.accentColor] ?? ACCENT_STYLES.lime;
  const discount = getDiscountPercentage(product);
  const localizedProductName = localizeProductName(product.id, product.name, locale);
  const displayTitle = offer.customTitle.trim() || localizedProductName;
  const displayEyebrow =
    offer.eyebrow === "Fresh picks"
      ? t("freshPicks")
      : offer.eyebrow === "Market favorite"
        ? t("marketFavorite")
        : offer.eyebrow;
  const displayCta =
    !offer.ctaLabel.trim() || offer.ctaLabel === "Shop now" ? t("shopNow") : offer.ctaLabel;

  const content = (
    <>
      <div className="relative z-10 min-w-0">
        {displayEyebrow && (
          <p className={`truncate text-[11px] font-semibold leading-tight ${styles.eyebrow}`}>
            {displayEyebrow}
          </p>
        )}
        <h3 className="mt-0.5 line-clamp-1 text-sm font-extrabold leading-tight sm:text-base">
          {displayTitle}
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <p className={`text-base font-black tabular-nums sm:text-lg ${styles.price}`}>
            {formatIqd(product.priceIqd, locale)}{" "}
            <span className={`text-[10px] font-bold ${styles.currency}`}>{t("currencyIqd")}</span>
          </p>
          {discount !== null && (
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${styles.pill}`}>
              -{discount}%
            </span>
          )}
        </div>
        <span
          className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 ${styles.pill}`}
        >
          {displayCta} <ArrowRight className="h-3 w-3 rtl:rotate-180" />
        </span>
      </div>
      <div className="relative z-10 aspect-square w-full overflow-hidden rounded-lg bg-white p-1 shadow-md ring-1 ring-inset ring-black/[0.04] sm:rounded-xl sm:p-1.5">
        <ProductImage
          src={resolveProductImage(product.image)}
          alt={displayTitle}
          width={160}
          height={160}
          sizes="96px"
          loading="lazy"
          className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    </>
  );

  const cardClassName =
    "botanical-banner promo-card group relative grid w-full grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-3 overflow-hidden rounded-xl p-3 text-start text-white shadow-sm sm:grid-cols-[minmax(0,1fr)_5.5rem] sm:rounded-2xl sm:p-4";

  if (!interactive) {
    return <div className={cardClassName}>{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={() => onSelect?.(product)}
      className={`${cardClassName} cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md`}
    >
      {content}
    </button>
  );
}
