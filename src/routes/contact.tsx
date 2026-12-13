import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useStorefront } from "@/lib/catalog";

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: [
    { title: "Contact & Hours — Bitaco Market" },
    { name: "description", content: "Contact Bitaco Market in Duhok, Iraq, and view current store information." },
    { property: "og:title", content: "Contact & Hours — Bitaco Market" },
    { property: "og:description", content: "Contact Bitaco Market in Duhok, Iraq, and view current store information." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ContactPage,
});

function ContactPage() {
  const { data } = useStorefront();
  const { settings } = data;
  const hasDetails = settings.storePhone || settings.whatsappNumber || settings.storeAddress || settings.openingHours;
  return <div className="bg-background py-12 sm:py-16"><div className="mx-auto max-w-4xl px-4 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Contact & Store Info</p><h1 className="mt-3 text-4xl font-bold text-foreground sm:text-5xl">Reach Bitaco Market in Duhok.</h1><p className="mt-4 text-base text-muted-foreground">Use the details below for order and delivery questions.</p>
    {hasDetails ? <div className="mt-10 grid gap-5 sm:grid-cols-2">{settings.storePhone && <section className="rounded-lg border border-border bg-surface p-6"><h2 className="text-base font-bold text-foreground">Phone</h2><p className="mt-2 text-sm text-muted-foreground">{settings.storePhone}</p></section>}{settings.whatsappNumber && <section className="rounded-lg border border-border bg-surface p-6"><h2 className="text-base font-bold text-foreground">WhatsApp</h2><p className="mt-2 text-sm text-muted-foreground">+{settings.whatsappNumber}</p></section>}{settings.storeAddress && <section className="rounded-lg border border-border bg-surface p-6"><h2 className="text-base font-bold text-foreground">Store address</h2><p className="mt-2 text-sm text-muted-foreground">{settings.storeAddress}</p></section>}{settings.openingHours && <section className="rounded-lg border border-border bg-surface p-6"><h2 className="text-base font-bold text-foreground">Business hours</h2><p className="mt-2 text-sm text-muted-foreground">{settings.openingHours}</p></section>}</div> : <div className="mt-10 rounded-lg border border-border bg-surface p-8 text-center"><h2 className="font-semibold text-foreground">Contact details are being updated</h2><p className="mt-2 text-sm text-muted-foreground">Please check back shortly for the market's current contact information.</p></div>}
    <div className="mt-8"><Button asChild variant="outline"><Link to="/shop" search={{ category: undefined, q: undefined }}>Return to catalog</Link></Button></div></div></div>;
}
