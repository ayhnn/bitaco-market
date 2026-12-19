import type { Product } from "@/data/products";
import { localizeCategoryName, localizeProductName } from "@/lib/i18n";

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىيئ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ة]/g, "ه")
    .replace(/[ە]/g, "ه")
    .replace(/[ۆؤ]/g, "و")
    .replace(/ڕ/g, "ر")
    .replace(/ڵ/g, "ل")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function tokenizeSearchQuery(value: string): string[] {
  const normalized = normalizeSearchText(value);
  return normalized ? normalized.split(/\s+/).filter(Boolean) : [];
}

export function isNearMatch(term: string, word: string): boolean {
  if (!term || !word) return false;
  if (word.includes(term) || term.includes(word)) return true;

  const lenA = term.length;
  const lenB = word.length;
  const diff = lenA - lenB;
  if (lenA < 3 || lenB < 3 || diff > 1 || diff < -1) {
    return false;
  }

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < lenA && j < lenB) {
    if (term.charCodeAt(i) === word.charCodeAt(j)) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (lenA > lenB) {
      i += 1;
    } else if (lenB > lenA) {
      j += 1;
    } else {
      i += 1;
      j += 1;
    }
  }

  if (i < lenA || j < lenB) {
    edits += 1;
  }
  return edits <= 1;
}

export function matchesCatalogSearch(product: Product, query: string) {
  const terms = tokenizeSearchQuery(query);
  if (terms.length === 0) return true;

  const searchableFields = [
    product.name,
    localizeProductName(product.id, product.name, "ku"),
    localizeProductName(product.id, product.name, "ar"),
    product.description,
    product.category,
    localizeCategoryName(product.categoryId, product.category, "ku"),
    localizeCategoryName(product.categoryId, product.category, "ar"),
    product.unit,
    product.id,
  ].map(normalizeSearchText);
  const words = searchableFields.flatMap((field) => field.split(/\s+/).filter(Boolean));

  return terms.every(
    (term) =>
      searchableFields.some((field) => field.includes(term)) ||
      words.some((word) => isNearMatch(term, word)),
  );
}
