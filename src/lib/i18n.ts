import { createContext, useContext } from "react";
import { enTranslations, type TranslationKey } from "@/lib/i18n/en";
import type { LocaleBundle } from "@/lib/i18n-types";
import type { Locale } from "@/lib/locale-types";

export type { Locale } from "@/lib/locale-types";
export type { TranslationKey } from "@/lib/i18n/en";

export const LOCALE_STORAGE_KEY = "bitaco-market-language";

const localeBundles: Partial<Record<"ku" | "ar", LocaleBundle>> = {};
const inflightLoads: Partial<Record<"ku" | "ar", Promise<LocaleBundle>>> = {};
const bundleListeners = new Set<() => void>();

export function registerLocaleBundle(locale: "ku" | "ar", bundle: LocaleBundle): void {
  localeBundles[locale] = bundle;
  for (const listener of bundleListeners) {
    listener();
  }
}

export function subscribeLocaleBundles(listener: () => void): () => void {
  bundleListeners.add(listener);
  return () => {
    bundleListeners.delete(listener);
  };
}

export function isLocaleLoaded(locale: Locale): boolean {
  if (locale === "en") return true;
  return Boolean(localeBundles[locale]);
}

export async function loadLocaleBundle(locale: Locale): Promise<void> {
  if (locale === "en" || localeBundles[locale]) return;
  let pending = inflightLoads[locale];
  if (!pending) {
    pending =
      locale === "ku"
        ? import("@/lib/i18n/ku").then((mod) => {
            registerLocaleBundle("ku", mod.kuBundle);
            return mod.kuBundle;
          })
        : import("@/lib/i18n/ar").then((mod) => {
            registerLocaleBundle("ar", mod.arBundle);
            return mod.arBundle;
          });
    inflightLoads[locale] = pending;
  }
  try {
    await pending;
  } finally {
    delete inflightLoads[locale];
  }
}

export async function preloadAllLocales(): Promise<void> {
  await Promise.all([loadLocaleBundle("ku"), loadLocaleBundle("ar")]);
}

export function getLoadedCatalogBundle(locale: "ku" | "ar"): LocaleBundle | undefined {
  return localeBundles[locale];
}

export function translateUi(locale: Locale, key: TranslationKey): string {
  if (locale === "en") return enTranslations[key];
  return localeBundles[locale]?.ui[key] ?? enTranslations[key];
}

export function localizeCategoryName(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return localeBundles[locale]?.categories[id]?.name ?? fallback;
}

export function localizeCategoryDescription(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return localeBundles[locale]?.categories[id]?.description ?? fallback;
}

export function localizeProductName(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return localeBundles[locale]?.products[id]?.name ?? fallback;
}

export function localizeProductDescription(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return localeBundles[locale]?.products[id]?.description ?? fallback;
}

const KURDISH_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

function toKurdishDigits(value: string): string {
  return value.replace(/\d/g, (digit) => KURDISH_DIGITS[Number(digit)] ?? digit);
}

const DYNAMIC_UNIT_LABELS: Record<string, { ku: string; arSingular: string; arPlural: string }> = {
  kg: { ku: "کگم", arSingular: "كغم", arPlural: "كغم" },
  g: { ku: "گم", arSingular: "غ", arPlural: "غ" },
  mg: { ku: "مگم", arSingular: "ملغ", arPlural: "ملغ" },
  ml: { ku: "مل", arSingular: "مل", arPlural: "مل" },
  l: { ku: "لیتر", arSingular: "لتر", arPlural: "لتر" },
  pcs: { ku: "دانە", arSingular: "قطعة", arPlural: "قطع" },
  pack: { ku: "پاکەت", arSingular: "عبوة", arPlural: "عبوات" },
  rolls: { ku: "ڕۆڵ", arSingular: "لفة", arPlural: "لفات" },
  cm: { ku: "سم", arSingular: "سم", arPlural: "سم" },
  m: { ku: "م", arSingular: "م", arPlural: "م" },
};

function localizeSingleUnitToken(token: string, locale: Locale): string {
  if (locale !== "en") {
    const exact = localeBundles[locale]?.units[token];
    if (exact) return exact;
  }
  const match = /^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/.exec(token.trim());
  if (!match) return token;
  const amount = match[1]!;
  const suffix = match[2]!.toLowerCase();
  const labels = DYNAMIC_UNIT_LABELS[suffix];
  if (!labels) return token;
  if (locale === "ku") {
    return `${toKurdishDigits(amount)} ${labels.ku}`;
  }
  const numericAmount = Number(amount);
  const arLabel = numericAmount >= 3 && numericAmount <= 10 ? labels.arPlural : labels.arSingular;
  return `${amount} ${arLabel}`;
}

export function localizeUnit(unit: string, locale: Locale): string {
  if (locale === "en") return unit;
  const exact = localeBundles[locale]?.units[unit];
  if (exact) return exact;
  if (unit.includes("·")) {
    return unit
      .split("·")
      .map((part) => localizeSingleUnitToken(part.trim(), locale))
      .join(" · ");
  }
  return localizeSingleUnitToken(unit, locale);
}

export interface I18nContextValue {
  locale: Locale;
  direction: "ltr" | "rtl";
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

export function isLocale(value: string | null): value is Locale {
  return value === "en" || value === "ku" || value === "ar";
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within an I18nProvider");
  return context;
}
