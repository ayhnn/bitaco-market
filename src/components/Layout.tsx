import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { STORE_PLACEHOLDERS } from "@/data/products";
import { useCart } from "@/lib/cart";

export function SiteHeader() {
  const { itemCount, setIsOpen } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass =
    "text-sm font-medium text-foreground/80 transition-colors hover:text-primary [&.active]:text-primary [&.active]:font-semibold";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="bg-ink text-ink-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6">
          <p className="font-medium">
            Demo store — Sample storefront for Bitaco Market (Duhok). No real orders or payments are
            processed.
          </p>
          <Link
            to="/about"
            className="hidden shrink-0 underline underline-offset-4 hover:opacity-80 sm:inline"
          >
            Demo details
          </Link>
        </div>
      </div>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 focus-visible:outline-none">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground"
            aria-hidden
          >
            B
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-bold tracking-tight text-foreground">
              Bitaco Market
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">Duhok, Iraq</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
          <Link to="/" className={navLinkClass}>
            Home
          </Link>
          <Link
            to="/shop"
            search={{ category: undefined, q: undefined }}
            className={navLinkClass}
          >
            Shop
          </Link>
          <Link to="/delivery" className={navLinkClass}>
            Delivery
          </Link>
          <Link to="/about" className={navLinkClass}>
            About
          </Link>
          <Link to="/contact" className={navLinkClass}>
            Contact
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsOpen(true)}
            className="relative gap-2 border-foreground/20 font-medium"
            aria-label={`Open shopping cart with ${itemCount} items`}
          >
            <ShoppingBag className="h-4 w-4 text-primary" />
            <span className="hidden sm:inline">Cart</span>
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
                className="md:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader className="text-left">
                <SheetTitle>Bitaco Market</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="mt-6 flex flex-col gap-4">
                <Link to="/" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                  Home
                </Link>
                <Link
                  to="/shop"
                  search={{ category: undefined, q: undefined }}
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  Shop
                </Link>
                <Link
                  to="/delivery"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  Delivery
                </Link>
                <Link to="/about" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                  About
                </Link>
                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  Contact
                </Link>
                <Link
                  to="/checkout"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  Checkout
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
  return (
    <footer className="border-t border-border bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-lg font-bold tracking-tight">Bitaco Market</p>
          <p className="mt-2 max-w-xs text-sm text-ink-foreground/75">
            Neighborhood grocery and household market serving {STORE_PLACEHOLDERS.city}. Cash on
            delivery only.
          </p>
          <p className="mt-4 inline-block rounded border border-ink-foreground/20 px-2.5 py-1 text-xs font-medium text-ink-foreground/85">
            Demo Store · Sample Inventory
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-foreground/60">
            Explore
          </p>
          <ul className="mt-3 space-y-2 text-sm text-ink-foreground/80">
            <li>
              <Link
                to="/shop"
                search={{ category: undefined, q: undefined }}
                className="hover:text-ink-foreground"
              >
                All Products
              </Link>
            </li>
            <li>
              <Link to="/delivery" className="hover:text-ink-foreground">
                Delivery Information
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-ink-foreground">
                About Bitaco Market
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-ink-foreground">
                Contact & Hours
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-foreground/60">
            Store Details (Placeholders)
          </p>
          <ul className="mt-3 space-y-2 text-sm text-ink-foreground/75">
            <li>Location: {STORE_PLACEHOLDERS.address}</li>
            <li>Phone: {STORE_PLACEHOLDERS.phoneDisplay}</li>
            <li>Hours: {STORE_PLACEHOLDERS.hours}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ink-foreground/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-ink-foreground/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Bitaco Market, Duhok. Visual demo storefront.</p>
          <p>Prices shown in Iraqi Dinar (IQD) are sample demo values.</p>
        </div>
      </div>
    </footer>
  );
}