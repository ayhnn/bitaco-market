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
  if (term.length < 3 || word.length < 3 || Math.abs(term.length - word.length) > 1) {
    return false;
  }

  let previousRow = Array.from({ length: word.length + 1 }, (_, index) => index);
  for (let row = 1; row <= term.length; row += 1) {
    const currentRow = [row];
    let rowMin = row;
    for (let column = 1; column <= word.length; column += 1) {
      const cost = term[row - 1] === word[column - 1] ? 0 : 1;
      const value = Math.min(
        currentRow[column - 1]! + 1,
        previousRow[column]! + 1,
        previousRow[column - 1]! + cost,
      );
      currentRow[column] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > 1) return false;
    previousRow = currentRow;
  }
  return (previousRow[word.length] ?? Number.POSITIVE_INFINITY) <= 1;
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
