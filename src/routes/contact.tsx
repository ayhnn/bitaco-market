import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useStorefront } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact & Hours — Bitaco Market" },
      {
        name: "description",
        content: "Contact Bitaco Market in Duhok, Iraq, and view current store information.",
      },
      { property: "og:title", content: "Contact & Hours — Bitaco Market" },
      {
        property: "og:description",
        content: "Contact Bitaco Market in Duhok, Iraq, and view current store information.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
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
  const hasDetails =
    settings.storePhone || settings.whatsappNumber || storeAddressText || openingHoursText;

  return (
    <div className="bg-background py-10 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          {t("contactEyebrow")}
        </p>
        <h1 className="mt-3 text-3xl font-bold text-foreground sm:text-5xl">{t("contactTitle")}</h1>
        <p className="mt-4 text-base text-muted-foreground">{t("contactSubtitle")}</p>
        {hasDetails ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {settings.storePhone && (
              <section className="rounded-2xl border border-border bg-surface p-6">
                <h2 className="text-base font-bold text-foreground">{t("contactPhoneLabel")}</h2>
                <p className="mt-2 text-sm text-muted-foreground" dir="ltr">
                  {settings.storePhone}
                </p>
              </section>
            )}
            {settings.whatsappNumber && (
              <section className="rounded-2xl border border-border bg-surface p-6">
                <h2 className="text-base font-bold text-foreground">{t("contactWhatsappLabel")}</h2>
                <p className="mt-2 text-sm text-muted-foreground" dir="ltr">
                  +{settings.whatsappNumber}
                </p>
              </section>
            )}
            {storeAddressText && (
              <section className="rounded-2xl border border-border bg-surface p-6">
                <h2 className="text-base font-bold text-foreground">{t("contactAddressLabel")}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{storeAddressText}</p>
              </section>
            )}
            {openingHoursText && (
              <section className="rounded-2xl border border-border bg-surface p-6">
                <h2 className="text-base font-bold text-foreground">{t("contactHoursLabel")}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{openingHoursText}</p>
              </section>
            )}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-border bg-surface p-8 text-center">
            <h2 className="font-semibold text-foreground">{t("contactUpdatingTitle")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("contactUpdatingBody")}</p>
          </div>
        )}
        <div className="mt-8">
          <Button asChild variant="outline" className="rounded-full px-6">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              {t("returnToCatalog")}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
