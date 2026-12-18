import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  I18nContext,
  isLocale,
  isLocaleLoaded,
  loadLocaleBundle,
  LOCALE_STORAGE_KEY,
  subscribeLocaleBundles,
  translateUi,
  type I18nContextValue,
  type Locale,
} from "@/lib/i18n";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [, setBundleRevision] = useState(0);

  useEffect(() => {
    return subscribeLocaleBundles(() => {
      setBundleRevision((prev) => prev + 1);
    });
  }, []);

  const applyLocale = useCallback((nextLocale: Locale, persist: boolean) => {
    setLocaleState(nextLocale);
    if (persist) {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
      } catch {
        // Language selection remains available for the current page.
      }
    }
    document.documentElement.lang = nextLocale === "ku" ? "ku-Arab" : nextLocale;
    document.documentElement.dir = nextLocale === "en" ? "ltr" : "rtl";

    if (nextLocale !== "en" && !isLocaleLoaded(nextLocale)) {
      void loadLocaleBundle(nextLocale).then(() => {
        setBundleRevision((prev) => prev + 1);
      });
    }
  }, []);

  const setLocale = useCallback(
    (nextLocale: Locale) => {
      applyLocale(nextLocale, true);
    },
    [applyLocale],
  );

  useEffect(() => {
    let savedLocale: string | null = null;
    try {
      savedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    } catch {
      // Use English when browser storage is unavailable.
    }
    if (isLocale(savedLocale)) {
      applyLocale(savedLocale, false);
    } else {
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
    }
  }, [applyLocale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      direction: locale === "en" ? "ltr" : "rtl",
      setLocale,
      t: (key) => translateUi(locale, key),
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
