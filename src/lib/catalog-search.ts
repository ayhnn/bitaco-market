import type { Product } from "@/data/products";
import { localizeCategoryName, localizeProductName } from "@/lib/i18n";

function normalizeSearchText(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىي]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function isNearMatch(term: string, word: string) {
  if (word.includes(term) || term.includes(word)) return true;
  if (term.length < 4 || word.length < 4 || Math.abs(term.length - word.length) > 1) return false;

  let previousRow = Array.from({ length: word.length + 1 }, (_, index) => index);
  for (let row = 1; row <= term.length; row += 1) {
    const currentRow = [row];
    for (let column = 1; column <= word.length; column += 1) {
      currentRow[column] = Math.min(
        currentRow[column - 1]! + 1,
        previousRow[column]! + 1,
        previousRow[column - 1]! + (term[row - 1] === word[column - 1] ? 0 : 1),
      );
    }
    if (Math.min(...currentRow) > 1) return false;
    previousRow = currentRow;
  }
  return (previousRow[word.length] ?? Number.POSITIVE_INFINITY) <= 1;
}

export function matchesCatalogSearch(product: Product, query: string) {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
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
