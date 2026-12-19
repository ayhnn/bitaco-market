import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  resolveProductImage,
  type HeroAccentColor,
  type HeroOverlayStrength,
  type HeroSlide,
} from "@/data/products";
import { SEED_HERO_SLIDES } from "@/data/storefront-defaults";
import { useI18n } from "@/lib/i18n";

const ACCENT_TEXT_CLASSES: Record<HeroAccentColor, string> = {
  lime: "text-lime-400",
  amber: "text-amber-300",
  emerald: "text-emerald-300",
  white: "text-white/95",
};

const ACCENT_BUTTON_CLASSES: Record<HeroAccentColor, string> = {
  lime: "bg-lime-400 text-green-950 hover:bg-lime-300",
  amber: "bg-amber-300 text-amber-950 hover:bg-amber-200",
  emerald: "bg-emerald-300 text-emerald-950 hover:bg-emerald-200",
  white: "bg-white text-green-950 hover:bg-white/90",
};

function getOverlayGradient(strength: HeroOverlayStrength, centered: boolean): string {
  if (centered) {
    if (strength === "light") return "bg-black/35";
    if (strength === "dark") return "bg-black/68";
    return "bg-black/52";
  }
  if (strength === "light") {
    return "bg-gradient-to-r from-[oklch(0.16_0.075_142/0.82)] via-[oklch(0.18_0.078_142/0.55)] to-transparent rtl:bg-gradient-to-l";
  }
  if (strength === "dark") {
    return "bg-gradient-to-r from-[oklch(0.13_0.075_142/0.98)] via-[oklch(0.16_0.078_142/0.9)] to-[oklch(0.16_0.075_142/0.35)] rtl:bg-gradient-to-l";
  }
  return "hero-overlay rtl:[background:linear-gradient(265deg,oklch(0.16_0.075_142/0.95)_0%,oklch(0.18_0.078_142/0.82)_48%,oklch(0.16_0.075_142/0.18)_100%)]";
}

function useLocalizedDefaultSlide(slide: HeroSlide): HeroSlide {
  const { locale, t } = useI18n();
  if (locale === "en") return slide;

  const seed = SEED_HERO_SLIDES.find((item) => item.id === slide.id);
  if (!seed) return slide;

  if (slide.id === "fresh-products-better-life") {
    return {
      ...slide,
      titleTop: slide.titleTop === seed.titleTop ? t("heroSlide1Top") : slide.titleTop,
      titleAccent:
        slide.titleAccent === seed.titleAccent ? t("heroSlide1Accent") : slide.titleAccent,
      subtitle: slide.subtitle === seed.subtitle ? t("heroSlide1Lead") : slide.subtitle,
      ctaLabel: slide.ctaLabel === seed.ctaLabel ? t("shopNow") : slide.ctaLabel,
    };
  }

  if (slide.id === "duhok-daily-harvest") {
    return {
      ...slide,
      titleTop: slide.titleTop === seed.titleTop ? t("heroSlide2Top") : slide.titleTop,
      titleAccent:
        slide.titleAccent === seed.titleAccent ? t("heroSlide2Accent") : slide.titleAccent,
      subtitle: slide.subtitle === seed.subtitle ? t("heroSlide2Lead") : slide.subtitle,
    };
  }

  if (slide.id === "pantry-home-fast-delivery") {
    return {
      ...slide,
      titleTop: slide.titleTop === seed.titleTop ? t("heroSlide3Top") : slide.titleTop,
      titleAccent:
        slide.titleAccent === seed.titleAccent ? t("heroSlide3Accent") : slide.titleAccent,
      subtitle: slide.subtitle === seed.subtitle ? t("heroSlide3Lead") : slide.subtitle,
    };
  }

  return slide;
}

function SlideCta({
  ctaHref,
  ctaLabel,
  accentColor,
  interactive,
}: {
  ctaHref: string;
  ctaLabel: string;
  accentColor: HeroAccentColor;
  interactive: boolean;
}) {
  const buttonClass = `mt-3 h-9 rounded-full px-4 text-xs font-extrabold shadow-md transition-transform hover:scale-[1.02] sm:mt-4 sm:h-10 sm:px-5 sm:text-sm ${ACCENT_BUTTON_CLASSES[accentColor]}`;

  if (!interactive) {
    return (
      <span className={`inline-flex items-center gap-1.5 ${buttonClass}`}>
        {ctaLabel} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
      </span>
    );
  }

  if (ctaHref.startsWith("http://") || ctaHref.startsWith("https://")) {
    return (
      <Button asChild size="sm" className={buttonClass}>
        <a href={ctaHref} target="_blank" rel="noopener noreferrer">
          {ctaLabel} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
        </a>
      </Button>
    );
  }

  return (
    <Button asChild size="sm" className={buttonClass}>
      <Link to={ctaHref as "/"}>
        {ctaLabel} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
      </Link>
    </Button>
  );
}

export function HeroSlideCard({
  slide,
  priority = false,
  interactive = true,
  compactPreview = false,
}: {
  slide: HeroSlide;
  priority?: boolean;
  interactive?: boolean;
  compactPreview?: boolean;
}) {
  const { t } = useI18n();
  const display = useLocalizedDefaultSlide(slide);
  const centered = display.textAlign === "center";
  const imageUrl = resolveProductImage(display.image || "local:hero-basket.jpg");

  return (
    <div
      className={`botanical-banner relative flex w-full items-center overflow-hidden text-white ${
        compactPreview ? "h-[180px] rounded-2xl shadow-md" : "h-[196px] sm:h-[248px] lg:h-[292px]"
      } ${centered ? "justify-center text-center" : "justify-start text-start"}`}
    >
      <img
        src={imageUrl}
        alt={display.titleTop || t("heroImageAlt")}
        width={1600}
        height={640}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
        referrerPolicy="no-referrer"
        draggable={false}
        className="absolute inset-0 h-full w-full select-none object-cover object-center"
      />
      <div
        className={`absolute inset-0 ${getOverlayGradient(display.overlayStrength, centered)}`}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 flex w-full flex-col ${
          centered
            ? "mx-auto max-w-lg items-center px-5"
            : "max-w-lg items-start px-5 sm:px-10 lg:px-14"
        } ${compactPreview ? "py-4" : "pb-7 pt-4 sm:py-6"}`}
      >
        {display.badgeText && (
          <span className="mb-1.5 inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white backdrop-blur-xs sm:text-xs">
            {display.badgeText}
          </span>
        )}
        <h2
          className={`font-extrabold leading-[1.08] tracking-tight text-balance ${
            compactPreview ? "text-xl sm:text-2xl" : "text-2xl sm:text-4xl lg:text-[2.75rem]"
          }`}
        >
          {display.titleTop}
          {display.titleAccent && (
            <span className={`block italic ${ACCENT_TEXT_CLASSES[display.accentColor]}`}>
              {display.titleAccent}
            </span>
          )}
        </h2>
        {display.subtitle && (
          <p
            className={`mt-1.5 line-clamp-2 max-w-md font-medium leading-snug text-white/90 ${
              compactPreview ? "text-xs" : "text-xs sm:text-sm lg:text-base"
            }`}
          >
            {display.subtitle}
          </p>
        )}
        <SlideCta
          ctaHref={display.ctaHref || "/shop"}
          ctaLabel={display.ctaLabel || t("shopNow")}
          accentColor={display.accentColor}
          interactive={interactive}
        />
      </div>
    </div>
  );
}

export function HeroCarousel({ slides }: { slides: readonly HeroSlide[] }) {
  const { direction, t } = useI18n();
  const activeSlides = slides.length > 0 ? slides : SEED_HERO_SLIDES.slice(0, 1);
  const canSlide = activeSlides.length > 1;
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: canSlide,
    direction,
    align: "start",
    dragFree: false,
  });

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
    };
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi || !canSlide || isPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      emblaApi.scrollNext();
    }, 5500);
    return () => window.clearInterval(timer);
  }, [emblaApi, canSlide, isPaused]);

  const scrollTo = useCallback(
    (index: number) => {
      emblaApi?.scrollTo(index);
    },
    [emblaApi],
  );

  const scrollPrev = useCallback(() => {
    emblaApi?.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    emblaApi?.scrollNext();
  }, [emblaApi]);

  return (
    <section className="px-3 pt-2.5 sm:px-6 sm:pt-4" aria-label={t("heroHighlights")}>
      <div
        className="group relative mx-auto max-w-7xl overflow-hidden rounded-[1.5rem] shadow-lg"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        <div
          ref={emblaRef}
          className="overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing"
        >
          <div className="flex">
            {activeSlides.map((slide, index) => (
              <div key={slide.id} className="min-w-0 shrink-0 grow-0 basis-full">
                <HeroSlideCard slide={slide} priority={index === 0} />
              </div>
            ))}
          </div>
        </div>

        {canSlide && (
          <>
            <button
              type="button"
              onClick={scrollPrev}
              aria-label={t("previousSlide")}
              className="absolute start-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur-xs transition-all hover:bg-black/55 group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={scrollNext}
              aria-label={t("nextSlide")}
              className="absolute end-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur-xs transition-all hover:bg-black/55 group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronRight className="h-5 w-5 rtl:rotate-180" />
            </button>

            <div
              className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex justify-center"
              role="tablist"
              aria-label={t("heroHighlights")}
            >
              <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-1 backdrop-blur-xs">
                {activeSlides.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedIndex === index}
                    aria-label={`${t("heroSlideLabel")} ${index + 1}`}
                    onClick={() => scrollTo(index)}
                    className={`h-2 rounded-full transition-all ${
                      selectedIndex === index
                        ? "w-6 bg-lime-400"
                        : "w-2 bg-white/60 hover:bg-white/90"
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
