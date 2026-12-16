import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { formatIqd } from "@/data/products";
import { useStorefront } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/delivery")({
  head: () => ({
    meta: [
      { title: "Delivery Information — Bitaco Market" },
      {
        name: "description",
        content:
          "Cash on delivery, WhatsApp ordering, and delivery information for Bitaco Market in Duhok.",
      },
      { property: "og:title", content: "Delivery Information — Bitaco Market" },
      {
        property: "og:description",
        content:
          "Cash on delivery, WhatsApp ordering, and delivery information for Bitaco Market in Duhok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeliveryPage,
});

function DeliveryPage() {
  const { data } = useStorefront();
  const { locale, t } = useI18n();
  const { settings } = data;
  const deliveryZonesText =
    settings.deliveryZones === "Duhok city neighborhoods"
      ? t("deliveryZonesDuhokValue")
      : settings.deliveryZones || t("deliveryZonesFallback");
  const deliveryWindowText =
    settings.deliveryWindow === "Same-day local delivery"
      ? t("deliveryWindowSameDayValue")
      : settings.deliveryWindow || t("deliveryWindowFallback");

  return (
    <div className="bg-background py-10 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          {t("deliveryEyebrow")}
        </p>
        <h1 className="mt-3 text-3xl font-bold text-foreground sm:text-5xl">
          {t("deliveryTitle")}
        </h1>
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">{t("deliverySubtitle")}</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">{t("deliveryZones")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{deliveryZonesText}</p>
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">{t("deliveryFee")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {settings.deliveryFeeIqd === null
                ? t("deliveryFeeConfirmFallback")
                : `${formatIqd(settings.deliveryFeeIqd, locale)} ${t("currencyIqd")}`}
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-foreground">{t("deliveryWindow")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{deliveryWindowText}</p>
          </section>
        </div>
        {settings.minimumOrderIqd > 0 && (
          <p className="mt-5 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
            {t("minimumOrderBeforeFees")}{" "}
            <strong>
              {formatIqd(settings.minimumOrderIqd, locale)} {t("currencyIqd")}
            </strong>
          </p>
        )}
        <div className="mt-8 rounded-2xl border border-border p-6">
          <h2 className="text-lg font-bold text-foreground">{t("howOrderingWorks")}</h2>
          <ol className="mt-4 list-decimal space-y-2.5 ps-5 text-sm text-muted-foreground">
            <li>{t("deliveryStep1")}</li>
            <li>{t("deliveryStep2")}</li>
            <li>{t("deliveryStep3")}</li>
            <li>{t("deliveryStep4")}</li>
            <li>{t("deliveryStep5")}</li>
          </ol>
        </div>
        <div className="mt-8">
          <Button asChild className="rounded-full px-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              {t("startShopping")}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
