import type { TranslationKey } from "@/lib/i18n/en";

export interface LocalizedTextEntry {
  name: string;
  description: string;
}

export interface LocaleBundle {
  ui: Record<TranslationKey, string>;
  categories: Record<string, LocalizedTextEntry>;
  products: Record<string, LocalizedTextEntry>;
  units: Record<string, string>;
}
