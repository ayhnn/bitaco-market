import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, Home, LayoutGrid, Leaf, Menu, Search, ShoppingCart, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useCart } from "@/lib/cart";
import { useStorefront } from "@/lib/catalog";
import { useI18n, type Locale } from "@/lib/i18n";

const linkStyle =
  "rounded-full px-3 py-2 text-sm font-semibold text-foreground/70 transition-colors hover:bg-secondary hover:text-primary [&.active]:bg-secondary [&.active]:text-primary";

function BrandMark() {
  const { t } = useI18n();
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label={t("market")}>
      <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
        <ShoppingCart className="h-5 w-5" strokeWidth={2.5} />
        <Leaf className="absolute -end-1 -top-1 h-3.5 w-3.5 fill-lime-400 text-lime-400" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-base font-extrabold tracking-tight text-foreground sm:text-lg">
          Bitaco<span className="text-primary">Market</span>
        </span>
        <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Fresh · Healthy · Local
        </span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const { data } = useStorefront();
  const { itemCount, setIsOpen } = useCart();
  const { locale, setLocale, t } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void navigate({ to: "/shop", search: { category: undefined, q: query.trim() || undefined } });
  };

  const searchForm = (mobile = false) => (
    <form
      role="search"
      onSubmit={submitSearch}
      className={`relative ${mobile ? "mx-auto w-full max-w-2xl px-4 pb-3 md:hidden" : "hidden w-full max-w-xl md:block"}`}
    >
      <Search
        className={`pointer-events-none absolute start-3 ${mobile ? "top-[1.375rem]" : "top-1/2"} h-4 w-4 -translate-y-1/2 text-muted-foreground`}
      />
      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("search")}
        aria-label={t("search")}
        className="h-11 rounded-full border-transparent bg-surface ps-10 shadow-inner focus-visible:bg-white"
      />
      <button
        type="submit"
        className={`absolute end-1.5 ${mobile ? "top-[1.375rem]" : "top-1/2"} h-8 -translate-y-1/2 rounded-full bg-primary px-3 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90`}
      >
        {t("searchButton")}
      </button>
    </form>
  );

  return (
    <>
      {data.catalogMode === "demo" && (
        <div
          role="status"
          className="bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
        >
          Preview catalog: sample products and prices only. Live ordering is disabled until Supabase is connected.
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/95 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center gap-3 px-4 sm:px-6 lg:gap-6">
          <div className="flex min-w-0 flex-1 items-center gap-3 lg:flex-none">
            <div className="md:hidden">
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label={t("menu")}>
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[min(20rem,85vw)]">
                  <SheetHeader className="text-left">
                    <SheetTitle>
                      <BrandMark />
                    </SheetTitle>
                  </SheetHeader>
                  <nav aria-label="More navigation" className="mt-6 flex flex-col gap-1">
                    <Link
                      to="/delivery"
                      onClick={() => setMobileMenuOpen(false)}
                      className={linkStyle}
                    >
                      {t("deliveryInfo")}
                    </Link>
                    <Link
                      to="/about"
                      onClick={() => setMobileMenuOpen(false)}
                      className={linkStyle}
                    >
                      {t("about")}
                    </Link>
                    <Link
                      to="/contact"
                      onClick={() => setMobileMenuOpen(false)}
                      className={linkStyle}
                    >
                      {t("contact")}
                    </Link>
                  </nav>
                </SheetContent>
              </Sheet>
            </div>
            <BrandMark />
          </div>

          {searchForm()}

          <nav aria-label="Main navigation" className="hidden items-center gap-1 xl:flex">
            <Link to="/" className={linkStyle}>
              {t("home")}
            </Link>
            <Link to="/shop" search={{ category: undefined, q: undefined }} className={linkStyle}>
              {t("categories")}
            </Link>
            <Link to="/favorites" className={linkStyle}>
              {t("favoritesPage")}
            </Link>
            <Link to="/account" className={linkStyle}>
              {t("account")}
            </Link>
          </nav>

          <label className="sr-only" htmlFor="site-language">
            {t("language")}
          </label>
          <select
            id="site-language"
            value={locale}
            onChange={(event) => setLocale(event.target.value as Locale)}
            className="hidden h-10 rounded-full border border-input bg-background px-2 text-xs font-semibold text-foreground sm:block"
          >
            <option value="en">EN</option>
            <option value="ku">کوردی</option>
            <option value="ar">العربية</option>
          </select>

          <Button
            type="button"
            onClick={() => setIsOpen(true)}
            className="relative h-10 shrink-0 gap-2 rounded-full px-3 sm:px-4"
            aria-label={`${t("openCart")} ${itemCount}`}
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">{t("cart")}</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-lime-400 px-1 text-[11px] font-extrabold text-green-950">
              {itemCount}
            </span>
          </Button>
        </div>
        {searchForm(true)}
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-white/95 px-2 pt-2 shadow-[0_-8px_24px_rgba(12,45,19,0.10)] backdrop-blur-xl xl:hidden"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          <Link to="/" className="mobile-nav-link">
            <Home className="h-5 w-5" />
            <span>{t("home")}</span>
          </Link>
          <Link
            to="/shop"
            search={{ category: undefined, q: undefined }}
            className="mobile-nav-link"
          >
            <LayoutGrid className="h-5 w-5" />
            <span>{t("categories")}</span>
          </Link>
          <Link to="/cart" className="mobile-nav-link">
            <span className="relative">
              <ShoppingCart className="h-5 w-5" />
              {itemCount > 0 && (
                <span className="absolute -end-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-white">
                  {itemCount}
                </span>
              )}
            </span>
            <span>{t("cart")}</span>
          </Link>
          <Link to="/favorites" className="mobile-nav-link">
            <Heart className="h-5 w-5" />
            <span>{t("favoritesPage")}</span>
          </Link>
          <Link to="/account" className="mobile-nav-link">
            <UserRound className="h-5 w-5" />
            <span>{t("account")}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="bg-brand-deep pb-[calc(5rem+env(safe-area-inset-bottom))] text-brand-deep-foreground xl:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-display text-lg font-extrabold">
            Bitaco<span className="text-lime-400">Market</span>
          </p>
          <p className="mt-1 text-xs text-white/70">Fresh · Healthy · Local</p>
          <p className="mt-2 text-xs text-white/70">Duhok, Iraq · Cash on delivery</p>
        </div>
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-white/80"
        >
          <Link
            to="/shop"
            search={{ category: undefined, q: undefined }}
            className="hover:text-lime-300"
          >
            {t("shop")}
          </Link>
          <Link to="/delivery" className="hover:text-lime-300">
            {t("delivery")}
          </Link>
          <Link to="/about" className="hover:text-lime-300">
            {t("about")}
          </Link>
          <Link to="/contact" className="hover:text-lime-300">
            {t("contact")}
          </Link>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-3 text-[11px] text-white/60 sm:px-6">
          © {new Date().getFullYear()} Bitaco Market
        </p>
      </div>
    </footer>
  );
}
