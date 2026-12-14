import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useCart } from "@/lib/cart";
import { useI18n, type Locale } from "@/lib/i18n";

export function SiteHeader() {
  const { itemCount, setIsOpen } = useCart();
  const { locale, setLocale, t } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass =
    "rounded-md px-3 py-2 text-sm font-medium text-foreground/75 transition-colors hover:bg-secondary hover:text-primary [&.active]:text-primary";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2.5 focus-visible:outline-none">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
            aria-hidden="true"
          >
            B
          </span>
          <span className="truncate font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
            {t("market")}
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          <Link to="/shop" search={{ category: undefined, q: undefined }} className={navLinkClass}>
            {t("shop")}
          </Link>
          <Link to="/delivery" className={navLinkClass}>
            {t("delivery")}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <label className="sr-only" htmlFor="site-language">
            {t("language")}
          </label>
          <select
            id="site-language"
            value={locale}
            onChange={(event) => setLocale(event.target.value as Locale)}
            className="h-11 max-w-[5.5rem] rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground sm:max-w-none sm:text-sm"
          >
            <option value="en">English</option>
            <option value="ku">کوردی</option>
            <option value="ar">العربية</option>
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsOpen(true)}
            className="relative h-11 gap-2 px-3"
            aria-label={`${t("openCart")} ${itemCount}`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">{t("cart")}</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground">
              {itemCount}
            </span>
          </Button>

          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 md:hidden"
                aria-label={t("menu")}
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader className="text-left">
                <SheetTitle>Bitaco Market</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="mt-5 flex flex-col gap-1">
                <Link
                  to="/shop"
                  search={{ category: undefined, q: undefined }}
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  {t("shopProducts")}
                </Link>
                <Link
                  to="/delivery"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  {t("deliveryInfo")}
                </Link>
                <Link to="/about" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                  {t("about")}
                </Link>
                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  {t("contact")}
                </Link>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-display text-sm font-bold text-foreground">{t("market")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Duhok, Iraq · Prices in IQD · Cash on delivery
          </p>
        </div>
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground"
        >
          <Link
            to="/shop"
            search={{ category: undefined, q: undefined }}
            className="hover:text-primary"
          >
            {t("shop")}
          </Link>
          <Link to="/delivery" className="hover:text-primary">
            {t("delivery")}
          </Link>
          <Link to="/about" className="hover:text-primary">
            {t("about")}
          </Link>
          <Link to="/contact" className="hover:text-primary">
            {t("contact")}
          </Link>
        </nav>
      </div>
      <div className="border-t border-border/70">
        <p className="mx-auto max-w-6xl px-4 py-3 text-[11px] text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} Bitaco Market
        </p>
      </div>
    </footer>
  );
}
