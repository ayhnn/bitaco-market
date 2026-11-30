import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { STORE_PLACEHOLDERS } from "@/data/products";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact & Hours — Bitaco Market" },
      {
        name: "description",
        content: "Placeholder contact details and store hours for Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:title", content: "Contact & Hours — Bitaco Market" },
      {
        property: "og:description",
        content: "Placeholder contact details and store hours for Bitaco Market in Duhok, Iraq.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <div className="bg-background py-12 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Contact & Store Info
        </p>
        <h1 className="mt-3 text-4xl font-bold text-foreground sm:text-5xl">
          Reach Bitaco Market in Duhok.
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          All business-specific contact details below are clearly marked placeholders. Update{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
            STORE_PLACEHOLDERS
          </code>{" "}
          with your real store information before sharing with customers.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-base font-bold text-foreground">Phone</h2>
            <p className="mt-2 text-sm text-muted-foreground">{STORE_PLACEHOLDERS.phoneDisplay}</p>
          </section>

          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-base font-bold text-foreground">WhatsApp</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {STORE_PLACEHOLDERS.whatsappDisplay}
            </p>
          </section>

          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-base font-bold text-foreground">Store address</h2>
            <p className="mt-2 text-sm text-muted-foreground">{STORE_PLACEHOLDERS.address}</p>
          </section>

          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="text-base font-bold text-foreground">Business hours</h2>
            <p className="mt-2 text-sm text-muted-foreground">{STORE_PLACEHOLDERS.hours}</p>
          </section>
        </div>

        <div className="mt-8">
          <Button asChild variant="outline">
            <Link to="/shop" search={{ category: undefined, q: undefined }}>
              Return to catalog
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}