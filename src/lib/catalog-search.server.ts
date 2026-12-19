import type { Product } from "@/data/products";
import { getCachedCatalogValue } from "@/lib/catalog-cache.server";
import type { D1Database } from "@/lib/cloudflare.server";
import { isNearMatch, normalizeSearchText, tokenizeSearchQuery } from "@/lib/catalog-search";
import { mapProductRow, type D1ProductRow } from "@/lib/db-mappers.server";
import { arBundle } from "@/lib/i18n/ar";
import { kuBundle } from "@/lib/i18n/ku";
import { signImagePaths } from "@/lib/images.server";

interface CorpusRow {
  id: string;
  category_id: string;
  name: string;
  unit: string;
  price_iqd: number;
  description: string;
  available: number;
  stock_quantity: number | null;
  featured: number;
  sort_order: number;
}

interface SearchCorpusEntry {
  id: string;
  categoryId: string;
  priceIqd: number;
  featured: boolean;
  sortOrder: number;
  orderable: boolean;
  primaryText: string;
  secondaryText: string;
  words: string[];
}

// Common everyday grocery concepts bridging Kurdish/Arabic queries to English product titles
// even for newly created admin products not present in the static 148-item translation dictionary.
const MULTILINGUAL_GLOSSARY: Array<[string, string[]]> = [
  ["tomato", ["طماطم", "طماطة", "بندورة", "تەماتە", "تماتە"]],
  ["potato", ["بطاطا", "بطاطس", "پەتاتە", "بتاتە"]],
  ["onion", ["بصل", "پیواز", "پیاز"]],
  ["garlic", ["ثوم", "سیر"]],
  ["cucumber", ["خيار", "خەیار"]],
  ["apple", ["تفاح", "سێو"]],
  ["banana", ["موز", "مۆز"]],
  ["orange", ["برتقال", "پرتەقاڵ"]],
  ["lemon", ["ليمون", "حامض", "لیمۆ"]],
  ["strawberry", ["فراولة", "شلیک", "فراولە"]],
  ["pomegranate", ["رمان", "هەنار"]],
  ["watermelon", ["بطيخ", "رقي", "شوتی", "شووتی"]],
  ["grape", ["عنب", "ترێ"]],
  ["carrot", ["جزر", "گێزەر"]],
  ["eggplant", ["باذنجان", "باینجان"]],
  ["pepper", ["فلفل", "بيبر", "بیبەر"]],
  ["milk", ["حليب", "لبن", "شیر"]],
  ["yogurt", ["زبادي", "لبن", "ماست"]],
  ["cheese", ["جبن", "جبنة", "پەنیر"]],
  ["butter", ["زبدة", "زبد", "کەرە"]],
  ["cream", ["قشطة", "كريمة", "قەشتە", "کرێم"]],
  ["egg", ["بيض", "بيضة", "هێلکە"]],
  ["bread", ["خبز", "صمون", "نان", "سەموون"]],
  ["rice", ["رز", "أرز", "تمن", "برنج"]],
  ["flour", ["طحين", "دقيق", "ئارد"]],
  ["sugar", ["سكر", "شەکر"]],
  ["salt", ["ملح", "خوێ"]],
  ["oil", ["زيت", "زەیت", "ڕۆن"]],
  ["olive", ["زيتون", "زەیتوون"]],
  ["honey", ["عسل", "هەنگوین"]],
  ["tea", ["شاي", "چا", "چای"]],
  ["coffee", ["قهوة", "نسكافيه", "قاوە", "نیسکافێ"]],
  ["water", ["ماء", "مياه", "ئاو"]],
  ["juice", ["عصير", "شەربەت"]],
  ["cola", ["كولا", "بيبسي", "مشروب", "کۆلا", "بیبسی"]],
  ["energy", ["طاقة", "تايغر", "ريد بول", "وزە"]],
  ["chocolate", ["شوكولاتة", "نوتيلا", "كندر", "چۆکلێت", "شوکولاتە"]],
  ["biscuit", ["بسكويت", "بسكوت", "بسکیت", "پسکیت"]],
  ["wafer", ["ويفر", "وەیفەر"]],
  ["chips", ["شيبس", "بطاطا مقرمشة", "چپس", "جبس"]],
  ["nuts", ["مكسرات", "جوز", "لوز", "فستق", "چەرەزات", "بادەم", "فستق"]],
  ["chicken", ["دجاج", "فروج", "مریشک"]],
  ["meat", ["لحم", "كباب", "گۆشت"]],
  ["fish", ["سمك", "تونة", "ماسی", "تونە"]],
  ["pasta", ["معكرونة", "سباغيتي", "مەعکەرۆنی"]],
  ["ketchup", ["كاتشب", "صلصة", "کەچەپ"]],
  ["mayonnaise", ["مايونيز", "مایۆنیز"]],
  ["ice cream", ["ايس كريم", "بوظة", "موطة", "ئایس کرێم", "دۆندرمە"]],
  ["soap", ["صابون", "سابوون"]],
  ["shampoo", ["شامبو", "شامپۆ"]],
  ["tissue", ["مناديل", "كلينكس", "كلینکس", "دەستەسڕ"]],
  ["diaper", ["حفاضات", "حفاض", "دایبی"]],
  ["detergent", ["مسحوق غسيل", "تايد", "تایید", "پاککەرەوە"]],
];

const GLOSSARY_SYNONYMS_BY_ENGLISH = MULTILINGUAL_GLOSSARY.map(([en, aliases]) => ({
  en: normalizeSearchText(en),
  aliases: aliases.map(normalizeSearchText).filter(Boolean),
}));

function buildMultilingualKeywords(
  id: string,
  categoryId: string,
  englishName: string,
  englishDesc: string,
): string {
  const parts: string[] = [];
  const kuProd = kuBundle.products[id];
  const arProd = arBundle.products[id];
  if (kuProd) {
    parts.push(kuProd.name, kuProd.description);
  }
  if (arProd) {
    parts.push(arProd.name, arProd.description);
  }
  const kuCat = kuBundle.categories[categoryId];
  const arCat = arBundle.categories[categoryId];
  if (kuCat) parts.push(kuCat.name);
  if (arCat) parts.push(arCat.name);

  const normalizedCombined = normalizeSearchText(`${englishName} ${englishDesc}`);
  for (const entry of GLOSSARY_SYNONYMS_BY_ENGLISH) {
    if (normalizedCombined.includes(entry.en)) {
      parts.push(...entry.aliases);
    }
  }
  return parts.join(" ");
}

async function getSearchCorpus(
  db: D1Database,
  categoryNames: Map<string, string>,
): Promise<SearchCorpusEntry[]> {
  return getCachedCatalogValue(
    "search-corpus:v1",
    async () => {
      const res = await db
        .prepare(
          `SELECT id, category_id, name, unit, price_iqd, description,
            available, stock_quantity, featured, sort_order
           FROM products`,
        )
        .all<CorpusRow>();

      return res.results.map((row): SearchCorpusEntry => {
        const categoryName = categoryNames.get(row.category_id) ?? "";
        const multilingualKeywords = buildMultilingualKeywords(
          row.id,
          row.category_id,
          row.name,
          row.description,
        );
        const primaryText = normalizeSearchText(
          `${row.name} ${categoryName} ${row.unit} ${multilingualKeywords}`,
        );
        const secondaryText = normalizeSearchText(`${row.description} ${row.id}`);
        const words = Array.from(
          new Set(`${primaryText} ${secondaryText}`.split(/\s+/).filter(Boolean)),
        );
        const orderable =
          Boolean(row.available) && (row.stock_quantity === null || row.stock_quantity > 0);
        return {
          id: row.id,
          categoryId: row.category_id,
          priceIqd: row.price_iqd,
          featured: Boolean(row.featured),
          sortOrder: row.sort_order,
          orderable,
          primaryText,
          secondaryText,
          words,
        };
      });
    },
    { memoryTtlMs: 15 * 60_000, edgeTtlSeconds: 3600 },
  );
}

function expandGlossaryEnglishTerms(tokens: string[]): string[][] {
  return tokens.map((token) => {
    const expansions = new Set<string>([token]);
    for (const entry of GLOSSARY_SYNONYMS_BY_ENGLISH) {
      if (
        entry.aliases.some(
          (alias) => alias.includes(token) || token.includes(alias) || isNearMatch(token, alias),
        )
      ) {
        expansions.add(entry.en);
      }
    }
    return Array.from(expansions);
  });
}

function scoreEntry(entry: SearchCorpusEntry, termGroups: string[][]): number {
  let totalScore = 0;

  for (const group of termGroups) {
    let bestTermScore = 0;

    for (const variant of group) {
      if (entry.primaryText.includes(variant)) {
        const isWholeWord = entry.words.includes(variant);
        bestTermScore = Math.max(bestTermScore, isWholeWord ? 120 : 95);
        continue;
      }
      if (entry.secondaryText.includes(variant)) {
        bestTermScore = Math.max(bestTermScore, 65);
        continue;
      }
      if (entry.words.some((word) => isNearMatch(variant, word))) {
        bestTermScore = Math.max(bestTermScore, 45);
      }
    }

    if (bestTermScore === 0) {
      return 0;
    }
    totalScore += bestTermScore;
  }

  if (entry.orderable) totalScore += 12;
  if (entry.featured) totalScore += 6;
  return totalScore;
}

export function hasNonAsciiCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    if (value.charCodeAt(i) > 127) return true;
  }
  return false;
}

export async function searchCatalogFallback(options: {
  db: D1Database;
  query: string;
  categoryId?: string;
  activeCategoryIds?: Set<string>;
  categoryNames: Map<string, string>;
  sortBy: "featured" | "price-asc" | "price-desc";
  limit: number;
  offset: number;
  excludeIds?: Set<string>;
}): Promise<{ products: Product[]; total: number }> {
  const tokens = tokenizeSearchQuery(options.query);
  if (tokens.length === 0) {
    return { products: [], total: 0 };
  }

  const corpus = await getSearchCorpus(options.db, options.categoryNames);
  const termGroups = expandGlossaryEnglishTerms(tokens);

  const scored: Array<{ entry: SearchCorpusEntry; score: number }> = [];
  for (const entry of corpus) {
    if (options.categoryId && entry.categoryId !== options.categoryId) continue;
    if (
      !options.categoryId &&
      options.activeCategoryIds &&
      !options.activeCategoryIds.has(entry.categoryId)
    ) {
      continue;
    }
    if (options.excludeIds?.has(entry.id)) continue;

    const score = scoreEntry(entry, termGroups);
    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  if (scored.length === 0) {
    return { products: [], total: 0 };
  }

  scored.sort((a, b) => {
    if (options.sortBy === "price-asc") {
      if (a.entry.orderable !== b.entry.orderable) return a.entry.orderable ? -1 : 1;
      if (a.entry.priceIqd !== b.entry.priceIqd) return a.entry.priceIqd - b.entry.priceIqd;
    } else if (options.sortBy === "price-desc") {
      if (a.entry.orderable !== b.entry.orderable) return a.entry.orderable ? -1 : 1;
      if (a.entry.priceIqd !== b.entry.priceIqd) return b.entry.priceIqd - a.entry.priceIqd;
    }
    if (b.score !== a.score) return b.score - a.score;
    return a.entry.sortOrder - b.entry.sortOrder;
  });

  const pageSlice = scored.slice(options.offset, options.offset + options.limit);
  if (pageSlice.length === 0) {
    return { products: [], total: scored.length };
  }

  const ids = pageSlice.map((item) => item.entry.id);
  const placeholders = ids.map(() => "?").join(", ");
  const rowsRes = await options.db
    .prepare(
      `SELECT id, category_id, name, unit, price_iqd, original_price_iqd, description, image,
        available, stock_quantity, featured, sort_order, variants_json, created_at
       FROM products
       WHERE id IN (${placeholders})`,
    )
    .bind(...ids)
    .all<D1ProductRow>();

  const rowById = new Map(rowsRes.results.map((row) => [row.id, row]));
  const orderedProducts: Product[] = [];
  for (const id of ids) {
    const row = rowById.get(id);
    if (!row) continue;
    orderedProducts.push(mapProductRow(row, options.categoryNames.get(row.category_id) ?? ""));
  }

  const signed = await signImagePaths(orderedProducts);
  return { products: signed, total: scored.length };
}
