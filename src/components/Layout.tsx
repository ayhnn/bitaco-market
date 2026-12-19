import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowUp,
  ChevronDown,
  Heart,
  Home,
  LayoutGrid,
  Leaf,
  Menu,
  MessageCircle,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/ProductImage";
import { PWAInstallButton } from "@/components/PWAInstallBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  formatIqd,
  isProductOrderable,
  resolveProductImage,
  resolveProductVariant,
  type Product,
} from "@/data/products";
import { getAdminToken, subscribeAdminSession } from "@/lib/admin-session";
import { useCart } from "@/lib/cart";
import { getShopProducts } from "@/lib/catalog.functions";
import { localizeProductName, localizeUnit, useI18n, type Locale } from "@/lib/i18n";

const linkStyle =
  "whitespace-nowrap shrink-0 px-2 py-1.5 text-sm font-medium text-white/85 transition-colors hover:text-lime-300 hover:underline underline-offset-4 [&.active]:font-semibold [&.active]:text-lime-300";

const drawerLinkStyle =
  "rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground/80 transition-colors hover:bg-secondary hover:text-primary [&.active]:bg-secondary [&.active]:text-primary";

function BrandMark({ darkSurface = true }: { darkSurface?: boolean }) {
  const { t } = useI18n();
  return (
    <Link
      to="/"
      className="flex shrink-0 items-center gap-2 whitespace-nowrap"
      aria-label={t("market")}
    >
      <span className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-lime-400/15 text-lime-400 sm:h-9 sm:w-9">
        <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.3} />
        <Leaf className="absolute -end-0.5 -top-0.5 h-3 w-3 fill-lime-400 text-lime-400 sm:h-3.5 sm:w-3.5" />
      </span>
      <span
        className={`font-display text-base font-extrabold tracking-tight sm:text-lg ${
          darkSurface ? "text-white" : "text-foreground"
        }`}
      >
        Bitaco<span className="text-lime-400">Market</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const { itemCount, setIsOpen, addItem } = useCart();
  const { locale, direction, setLocale, t } = useI18n();
  const hasAdminSession = Boolean(
    useSyncExternalStore(subscribeAdminSession, getAdminToken, () => null),
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const desktopSearchRef = useRef<HTMLFormElement>(null);
  const mobileSearchRef = useRef<HTMLFormElement>(null);

  const urlSearchQuery = useRouterState({
    select: (state) => {
      if (state.location.pathname !== "/shop") return "";
      const q = (state.location.search as { q?: unknown } | undefined)?.q;
      return typeof q === "string" ? q : "";
    },
  });
  const [query, setQuery] = useState(urlSearchQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(urlSearchQuery.trim());

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setDebouncedQuery("");
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 320);
    return () => clearTimeout(timer);
  }, [query]);

  const suggestionsQuery = useQuery({
    queryKey: ["header-search-suggestions", debouncedQuery],
    queryFn: () =>
      getShopProducts({
        data: { query: debouncedQuery, sortBy: "featured", limit: 6, offset: 0 },
      }),
    enabled: dropdownOpen && debouncedQuery.length >= 2,
    staleTime: 5 * 60_000,
  });
  const navigate = useNavigate();

  useEffect(() => {
    setQuery(urlSearchQuery);
    setDebouncedQuery(urlSearchQuery.trim());
  }, [urlSearchQuery]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (desktopSearchRef.current?.contains(target) || mobileSearchRef.current?.contains(target)) {
        return;
      }
      setDropdownOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const searchSuggestions = suggestionsQuery.data?.products ?? [];

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDropdownOpen(false);
    void navigate({ to: "/shop", search: { category: undefined, q: query.trim() || undefined } });
  };

  const handleSuggestionQuickAdd = (product: Product) => {
    const variantId = product.variants?.[0]?.id;
    const resolved = variantId ? resolveProductVariant(product, variantId) : product;
    if (!isProductOrderable(resolved)) return;
    addItem(product, 1, variantId);
    const displayName = localizeProductName(product.id, product.name, locale);
    toast.success(`${displayName} · ${t("addToCart")}`);
  };

  const searchForm = (mobile = false) => {
    const trimmedQuery = query.trim();
    const isSearching =
      dropdownOpen &&
      trimmedQuery.length >= 2 &&
      (suggestionsQuery.isFetching || debouncedQuery !== trimmedQuery);
    const hasNoResults =
      dropdownOpen &&
      debouncedQuery.length >= 2 &&
      debouncedQuery === trimmedQuery &&
      !suggestionsQuery.isFetching &&
      searchSuggestions.length === 0;
    const showDropdown =
      dropdownOpen &&
      trimmedQuery.length >= 2 &&
      (searchSuggestions.length > 0 || isSearching || hasNoResults);
    return (
      <form
        ref={mobile ? mobileSearchRef : desktopSearchRef}
        role="search"
        onSubmit={submitSearch}
        className={
          mobile
            ? "relative mx-auto w-full max-w-2xl px-4 pb-2.5 md:hidden"
            : "relative hidden w-full max-w-sm flex-1 md:block lg:max-w-md"
        }
      >
        <div className="relative w-full">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onFocus={() => setDropdownOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setDropdownOpen(true);
            }}
            placeholder={t("search")}
            aria-label={t("search")}
            autoComplete="off"
            className="h-10 w-full appearance-none rounded-full border-0 bg-white ps-10 pe-10 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-lime-400 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {query.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setDropdownOpen(false);
              }}
              aria-label={t("clearSearch")}
              className="absolute end-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {showDropdown && (
          <div
            className={`absolute z-50 mt-1.5 overflow-hidden rounded-2xl border border-border bg-white text-foreground shadow-xl ${
              mobile ? "inset-x-4" : "inset-x-0"
            }`}
          >
            {searchSuggestions.length > 0 ? (
              <>
                <ul className="divide-y divide-border/70">
                  {searchSuggestions.map((product) => {
                    const defaultVariant = product.variants?.[0];
                    const active = defaultVariant
                      ? resolveProductVariant(product, defaultVariant.id)
                      : product;
                    const displayName = localizeProductName(product.id, product.name, locale);
                    const displayUnit = localizeUnit(active.unit, locale);
                    const orderable = isProductOrderable(active);
                    return (
                      <li
                        key={product.id}
                        className="flex items-center gap-2.5 px-3 py-2 hover:bg-surface/80"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setDropdownOpen(false);
                            void navigate({
                              to: "/shop",
                              search: { category: product.categoryId, q: product.name },
                            });
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-start"
                        >
                          <ProductImage
                            src={resolveProductImage(product.image)}
                            alt={displayName}
                            sizes="48px"
                            className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-inset ring-black/[0.04]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-foreground">
                              {displayName}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {displayUnit} ·{" "}
                              <span className="font-bold text-primary">
                                {formatIqd(active.priceIqd, locale)} {t("currencyIqd")}
                              </span>
                            </p>
                          </div>
                        </button>
                        {orderable ? (
                          <button
                            type="button"
                            onClick={() => handleSuggestionQuickAdd(product)}
                            aria-label={`${t("quickAdd")}: ${displayName}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-xs transition-transform hover:scale-105"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="shrink-0 text-[10px] font-semibold text-muted-foreground">
                            {t("unavailable")}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1 border-t border-border bg-surface px-3 py-2 text-xs font-bold text-primary hover:bg-secondary/70"
                >
                  {t("seeAllResults")} ({trimmedQuery})
                </button>
              </>
            ) : isSearching ? (
              <div className="space-y-2 p-3">
                <div className="h-8 animate-pulse rounded-lg bg-muted/60" />
                <div className="h-8 animate-pulse rounded-lg bg-muted/40" />
              </div>
            ) : (
              <div className="px-4 py-3 text-center">
                <p className="text-xs font-semibold text-foreground">{t("noProducts")}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{t("trySearch")}</p>
              </div>
            )}
          </div>
        )}
      </form>
    );
  };

  return (
    <>
      <header className="botanical-banner sticky top-0 z-40 border-b border-white/10 text-white shadow-md">
        <div className="mx-auto flex h-13 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 md:h-[4.25rem] lg:gap-6">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <div className="lg:hidden">
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("menu")}
                    className="-ms-1.5 h-9 w-9 shrink-0 rounded-full text-white hover:bg-white/10 hover:text-lime-300"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side={direction === "rtl" ? "right" : "left"}
                  className="w-[min(20rem,85vw)]"
                >
                  <SheetHeader className="text-start">
                    <SheetTitle>
                      <BrandMark darkSurface={false} />
                    </SheetTitle>
                  </SheetHeader>
                  <nav aria-label={t("moreNavigation")} className="mt-6 flex flex-col gap-1">
                    <Link
                      to="/"
                      activeOptions={{ exact: true }}
                      onClick={() => setMobileMenuOpen(false)}
                      className={drawerLinkStyle}
                    >
                      {t("home")}
                    </Link>
                    <Link
                      to="/shop"
                      search={{ category: undefined, q: undefined }}
                      onClick={() => setMobileMenuOpen(false)}
                      className={drawerLinkStyle}
                    >
                      {t("shop")}
                    </Link>
                    <Link
                      to="/categories"
                      onClick={() => setMobileMenuOpen(false)}
                      className={drawerLinkStyle}
                    >
                      {t("categories")}
                    </Link>
                    <Link
                      to="/favorites"
                      onClick={() => setMobileMenuOpen(false)}
                      className={drawerLinkStyle}
                    >
                      {t("favoritesPage")}
                    </Link>
                    <Link
                      to="/delivery"
                      onClick={() => setMobileMenuOpen(false)}
                      className={drawerLinkStyle}
                    >
                      {t("deliveryInfo")}
                    </Link>
                    <Link
                      to="/about"
                      onClick={() => setMobileMenuOpen(false)}
                      className={drawerLinkStyle}
                    >
                      {t("about")}
                    </Link>
                    <Link
                      to="/contact"
                      onClick={() => setMobileMenuOpen(false)}
                      className={drawerLinkStyle}
                    >
                      {t("contact")}
                    </Link>
                  </nav>
                  <div className="mt-4 border-t border-border pt-4">
                    <p className="mb-1.5 px-3 text-xs font-semibold text-muted-foreground">
                      {t("accountSection")}
                    </p>
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground/85 transition-colors hover:bg-secondary hover:text-primary [&.active]:bg-secondary [&.active]:text-primary"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                          {hasAdminSession ? (
                            <ShieldCheck className="h-4 w-4" />
                          ) : (
                            <UserRound className="h-4 w-4" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">
                            {t("adminPanelAccess")}
                          </span>
                          <span className="block truncate text-[11px] font-medium text-muted-foreground">
                            {hasAdminSession ? t("adminSignedInBadge") : t("adminSignInHint")}
                          </span>
                        </span>
                      </span>
                      {hasAdminSession && (
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                        />
                      )}
                    </Link>
                  </div>
                  <PWAInstallButton variant="drawer" />
                  <div className="mt-4 border-t border-border pt-4">
                    <label
                      htmlFor="mobile-site-language"
                      className="mb-2 block text-xs font-semibold text-muted-foreground"
                    >
                      {t("language")}
                    </label>
                    <select
                      id="mobile-site-language"
                      value={locale}
                      onChange={(event) => setLocale(event.target.value as Locale)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold text-foreground"
                    >
                      <option value="en">English</option>
                      <option value="ku">کوردی</option>
                      <option value="ar">العربية</option>
                    </select>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
            <BrandMark darkSurface />
          </div>

          <nav aria-label={t("mainNavigation")} className="hidden items-center gap-4 lg:flex">
            <Link to="/" activeOptions={{ exact: true }} className={linkStyle}>
              {t("home")}
            </Link>
            <Link to="/shop" search={{ category: undefined, q: undefined }} className={linkStyle}>
              {t("shop")}
            </Link>
            <Link to="/categories" className={linkStyle}>
              {t("categories")}
            </Link>
            <Link to="/favorites" className={linkStyle}>
              {t("favoritesPage")}
            </Link>
            <Link to="/delivery" className={linkStyle}>
              {t("delivery")}
            </Link>
            <Link to="/contact" className={linkStyle}>
              {t("contact")}
            </Link>
          </nav>

          <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
            {searchForm()}

            <PWAInstallButton variant="header" />

            <label className="sr-only" htmlFor="site-language">
              {t("language")}
            </label>
            <div className="relative shrink-0">
              <select
                id="site-language"
                value={locale}
                onChange={(event) => setLocale(event.target.value as Locale)}
                className="h-8 cursor-pointer appearance-none rounded-full border border-white/20 bg-white/10 ps-3 pe-7 text-xs font-bold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 sm:h-9"
              >
                <option value="en" className="bg-white text-foreground">
                  EN
                </option>
                <option value="ku" className="bg-white text-foreground">
                  کوردی
                </option>
                <option value="ar" className="bg-white text-foreground">
                  العربية
                </option>
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute end-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/80"
              />
            </div>

            <Link
              to="/admin"
              aria-label={t("adminPanelAccess")}
              title={t("adminPanelAccess")}
              className="relative hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 lg:flex"
            >
              {hasAdminSession ? (
                <ShieldCheck className="h-5 w-5 text-lime-300" />
              ) : (
                <UserRound className="h-5 w-5" />
              )}
              {hasAdminSession && (
                <span
                  aria-hidden="true"
                  className="absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-lime-400 ring-2 ring-green-950"
                />
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label={`${t("openCart")} (${itemCount})`}
              className="relative hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 lg:flex"
            >
              <ShoppingCart className="h-5 w-5" />
              <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-lime-400 px-1 text-[11px] font-extrabold tabular-nums text-green-950 shadow-sm">
                {itemCount}
              </span>
            </button>
          </div>
        </div>
        {searchForm(true)}
      </header>

      <nav
        aria-label={t("mobileNavigation")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-white/95 px-2 pt-1.5 shadow-[0_-8px_24px_rgba(12,45,19,0.10)] backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: "max(0.45rem, env(safe-area-inset-bottom))" }}
      >
        <div dir={direction} className="mx-auto grid max-w-lg grid-cols-4 items-center gap-1">
          <Link to="/" activeOptions={{ exact: true }} className="mobile-nav-link">
            <Home className="h-5 w-5 shrink-0" />
            <span className="truncate">{t("home")}</span>
          </Link>
          <Link to="/categories" className="mobile-nav-link">
            <LayoutGrid className="h-5 w-5 shrink-0" />
            <span className="truncate">{t("categories")}</span>
          </Link>
          <Link to="/favorites" className="mobile-nav-link">
            <Heart className="h-5 w-5 shrink-0" />
            <span className="truncate">{t("favoritesPage")}</span>
          </Link>

          <div className="flex items-center justify-center">
            <Link
              to="/cart"
              aria-label={`${t("cart")} (${itemCount})`}
              className="relative flex h-10 w-12 items-center justify-center rounded-full bg-primary text-white shadow-md transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="sr-only">{t("cart")}</span>
              {itemCount > 0 && (
                <span className="absolute -end-1.5 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-lime-400 px-1 text-[10px] font-extrabold tabular-nums text-green-950 ring-2 ring-white">
                  {itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </nav>
    </>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="botanical-banner pb-[calc(5.25rem+env(safe-area-inset-bottom))] text-brand-deep-foreground lg:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-lime-400/15 text-lime-400">
            <ShoppingCart className="h-5 w-5" strokeWidth={2.3} />
            <Leaf className="absolute -end-0.5 -top-0.5 h-3.5 w-3.5 fill-lime-400 text-lime-400" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold text-white">
              Bitaco<span className="text-lime-400">Market</span>
            </p>
            <p className="text-xs text-white/75">{t("footerTagline")}</p>
          </div>
        </div>

        <nav
          aria-label={t("footerNavigation")}
          className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85"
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
          <Link to="/admin" className="hover:text-lime-300">
            {t("accountSection")}
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 text-white/80">
          <Link
            to="/contact"
            aria-label={t("contact")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 transition-colors hover:border-lime-400/40 hover:text-lime-300"
          >
            <Send className="h-4 w-4" />
          </Link>
          <Link
            to="/delivery"
            aria-label={t("delivery")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 transition-colors hover:border-lime-400/40 hover:text-lime-300"
          >
            <MessageCircle className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-3 text-[11px] text-white/60 sm:px-6">
          © {new Date().getFullYear()} {t("footerCopyright")}
        </p>
      </div>
    </footer>
  );
}

export function BackToTopButton() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={t("backToTop")}
      title={t("backToTop")}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] end-3.5 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-border/80 bg-white/95 text-primary shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:bottom-6 lg:end-6"
    >
      <ArrowUp className="h-4 w-4" />
    </button>
  );
}
