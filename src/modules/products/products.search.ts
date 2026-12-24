import type { CatalogProduct } from "./products.interface.ts";

/** Words that say nothing about which product is wanted. */
const FILLER_WORDS = new Set(
  "a an and any buy can find for from get give i in is looking me my need of on or please show some the to want with".split(" "),
);

function toWords(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
}

/** Lets "tomato" meet "tomatoes" and "berry" meet "berries". */
function singular(word: string): string {
  if (word.length <= 3) return word;
  return word.replace(/ies$/, "y").replace(/oes$/, "o").replace(/([^s])s$/, "$1");
}

/** Letters added, removed, replaced or swapped to turn one word into the other. */
export function editDistance(a: string, b: string): number {
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, beforePrevious[j - 2]! + 1);
      }
      current.push(best);
    }
    beforePrevious = previous;
    previous = current;
  }
  return previous[b.length]!;
}

/** Longer words may contain more mistakes; very short ones must start correctly. */
function looksLike(typed: string, word: string): boolean {
  if (typed.length < 3) return false;
  if (typed.length === 3 && typed[0] !== word[0]) return false;
  const allowed = typed.length >= 7 ? 2 : 1;
  if (editDistance(typed, word) <= allowed) return true;
  // Also accept a misspelled beginning, such as "vegit" for "vegetable".
  return typed.length >= 5 && word.length > typed.length && editDistance(typed, word.slice(0, typed.length)) <= 1;
}

interface SearchText {
  name: string[];
  category: string[];
  store: string[];
  description: string[];
}

/** How well one typed word fits a product; 0 means not at all. */
function scoreWord(typed: string, text: SearchText, allowTypos: boolean): number {
  if (text.name.includes(typed)) return 10;
  if (text.name.some((word) => word.startsWith(typed))) return 8;
  if (text.category.some((word) => word.startsWith(typed))) return 7;
  if (text.name.some((word) => word.includes(typed))) return 6;
  if (allowTypos) {
    if (text.name.some((word) => looksLike(typed, word))) return 5;
    if (text.category.some((word) => looksLike(typed, word))) return 4;
  }
  if (text.store.some((word) => word.startsWith(typed))) return 2;
  if (text.description.some((word) => word.startsWith(typed))) return 1;
  return allowTypos && text.store.some((word) => looksLike(typed, word)) ? 1 : 0;
}

export interface SearchResult {
  items: CatalogProduct[];
  /** False when the products are only close to what was typed. */
  exact: boolean;
}

/**
 * Finds products for what a shopper typed, best match first. Products with
 * every word win; then the same with spelling mistakes allowed; then products
 * that fit at least one of the words.
 */
export function searchProducts(products: CatalogProduct[], search: string): SearchResult {
  const all = toWords(search);
  const useful = all.filter((word) => !FILLER_WORDS.has(word));
  const typed = (useful.length > 0 ? useful : all).map(singular);
  if (typed.length === 0) return { items: [], exact: true };

  const texts = products.map((product): SearchText => {
    const words = (text: string) => toWords(text).map(singular);
    return {
      name: words(product.name),
      category: words(product.categoryName),
      store: words(product.storeName),
      description: words(product.description),
    };
  });
  const rank = (allowTypos: boolean, needEveryWord: boolean): CatalogProduct[] =>
    products
      .map((product, index) => {
        // A store name or description alone is too weak when words are missing.
        const text = needEveryWord ? texts[index]! : { ...texts[index]!, store: [], description: [] };
        const scores = typed.map((word) => scoreWord(word, text, allowTypos));
        const fits = needEveryWord ? scores.every(Boolean) : scores.some(Boolean);
        return { product, score: fits ? scores.reduce((sum, score) => sum + score, 0) : 0 };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ product }) => product);

  const exact = rank(false, true);
  if (exact.length > 0) return { items: exact, exact: true };
  const misspelled = rank(true, true);
  return { items: misspelled.length > 0 ? misspelled : rank(true, false), exact: false };
}
