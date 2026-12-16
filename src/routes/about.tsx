import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useStorefront } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Bitaco Market — Duhok, Iraq" },
      {
        name: "description",
        content: "Learn about Bitaco Market's online grocery ordering service in Duhok, Iraq.",
      },
      { property: "og:title", content: "About Bitaco Market — Duhok, Iraq" },
      {
        property: "og:description",
        content: "Learn about Bitaco Market's online grocery ordering service in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  const { data } = useStorefront();
  const { t } = useI18n();
  const { settings } = data;
  const openingHoursText =
    settings.openingHours === "Daily, 8:00 AM - 11:00 PM"
      ? t("openingHoursDailyValue")
      : settings.openingHours;
  const storeAddressText =
    settings.storeAddress === "Duhok, Kurdistan Region, Iraq"
      ? t("cityDuhok")
      : settings.storeAddress;

  return (
    <div className="bg-background py-10 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          {t("aboutEyebrow")}
        </p>
        <h1 className="mt-3 text-3xl font-bold text-foreground sm:text-5xl">{t("aboutTitle")}</h1>
        <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
          {t("aboutSubtitle")}
        </p>
        <div className="mt-8 grid gap-6 border-t border-border pt-8 sm:grid-cols-2">
          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-lg font-bold text-foreground">{t("easyLocalOrdering")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t("easyLocalOrderingBody")}
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-lg font-bold text-foreground">{t("currentMarketCatalog")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {data.products.length} {t("currentMarketCatalogProducts")} {data.categories.length}{" "}
              {t("currentMarketCatalogCategories")}
            </p>
          </section>
        </div>
        <div className="mt-8 rounded-2xl border border-border p-6">
          <h2 className="text-lg font-bold text-foreground">{t("storeDetails")}</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">{t("cityLabel")}</dt>
              <dd className="mt-0.5 font-medium text-foreground">{t("cityDuhok")}</dd>
            </div>
            {storeAddressText && (
              <div>
                <dt className="text-xs text-muted-foreground">{t("streetAddress")}</dt>
                <dd className="mt-0.5 text-foreground">{storeAddressText}</dd>
              </div>
            )}
            {openingHoursText && (
              <div>
                <dt className="text-xs text-muted-foreground">{t("openingHours")}</dt>
                <dd className="mt-0.5 text-foreground">{openingHoursText}</dd>
              </div>
            )}
            {settings.storePhone && (
              <div>
                <dt className="text-xs text-muted-foreground">{t("contactPhone")}</dt>
                <dd className="mt-0.5 text-foreground" dir="ltr">
                  {settings.storePhone}
                </dd>
              </div>
            )}
          </dl>
        </div>
        <div className="mt-8">
          <Button asChild className="rounded-full px-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              {t("exploreCatalog")}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
