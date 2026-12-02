import { Product } from '../types';

export interface MediaInfo {
  images: string[];
  primaryImage: string;
  imageUrl?: string;
  productUrl: string;
}

const NOISE_WORDS = new Set([
  'wonderchef', 'new', 'combo', 'set', 'pc', 'pcs', 'with', 'of', 'the',
  'and', 'for', 'in', 'a', 'an', 'lid', 'pot', 'jar', 'jars', 'cm',
]);

/**
 * Strips pricing suffixes (@ 5240) and monthly offer tags (Nov'26, Dec 2026) from product names.
 */
export function cleanPromoTitle(name: string): string {
  return name
    .replace(/@\s*\d+.*$/i, '')
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)'?\s*\d{2,4}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits a promotional combo title into individual component product names
 * while preserving internal '+'/'&' phrases such as 'Kadhai+Lid' or 'Chef+Utility+Paring'.
 */
export function splitComboParts(name: string): string[] {
  const cleaned = cleanPromoTitle(name)
    .replace(/\b(kadhai|fp|pan|wok|casserole|bowl|tawa)\s*\+\s*(lid|gl)\b/gi, '$1 $2')
    .replace(/\b(dutch\s+oven)\s*\+\s*lid\b/gi, '$1 lid')
    .replace(/\bchef\s*\+\s*utility\s*\+\s*paring\b/gi, 'chef utility paring')
    .replace(/\bigniter\s*&\s*knife\b/gi, 'igniter knife');

  const parts = cleaned
    .split(/\s*(?:\+|&)\s*/)
    .map(p => p.trim())
    .filter(p => p.length >= 3);

  return parts.length > 0 ? parts : [cleaned].filter(Boolean);
}

/**
 * Tokenizes a product string and separates numeric/measurement specs (e.g. '3', '24cm', '500w', '1.5l')
 * from descriptive words so mismatched capacities/burners can be penalized.
 */
function tokenize(text: string): { words: string[]; specs: Set<string> } {
  const normalized = text
    .toLowerCase()
    .replace(/(\d+)\s*(cm|mm|ltr|l|w|burner|burners|slice|pc|pcs|jar|jars)\b/gi, '$1$2')
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim();

  const rawTokens = normalized.split(/\s+/).filter(Boolean);
  const words: string[] = [];
  const specs = new Set<string>();

  for (const t of rawTokens) {
    if (NOISE_WORDS.has(t)) continue;
    if (/^\d+(\.\d+)?[a-z]*$/.test(t)) {
      specs.add(t);
    }
    if (t.length > 1 || /^\d+$/.test(t)) {
      words.push(t);
    }
  }

  return { words, specs };
}

/**
 * Computes a weighted similarity score [0..1] between a query component and a catalog candidate.
 * Penalizes conflicting numeric specs (e.g., 3-burner vs 4-burner, 52L vs 60L, 20cm vs 24cm).
 */
export function scoreNameMatch(queryPart: string, candidateName: string): number {
  const q = tokenize(queryPart);
  const c = tokenize(candidateName);

  if (q.words.length === 0 || c.words.length === 0) return 0;

  const cWordSet = new Set(c.words);
  const qWordSet = new Set(q.words);

  let matchedWords = 0;
  for (const w of qWordSet) {
    if (cWordSet.has(w)) {
      matchedWords++;
    } else if (w === 'silicone' && cWordSet.has('silicon')) {
      matchedWords++;
    } else if (w === 'silicon' && cWordSet.has('silicone')) {
      matchedWords++;
    } else if (w === 'frypan' && cWordSet.has('fry') && cWordSet.has('pan')) {
      matchedWords++;
    }
  }

  // Require at least 2 matching non-noise tokens (or 1 if query only had 1 token >= 5 chars)
  const minHits = qWordSet.size <= 1 ? 1 : 2;
  if (matchedWords < minHits) return 0;

  const recall = matchedWords / qWordSet.size;
  const precision = matchedWords / cWordSet.size;
  let score = 0.72 * recall + 0.28 * precision;

  // Penalize mismatched numbers/specs when both specify numeric tokens
  if (q.specs.size > 0 && c.specs.size > 0) {
    let specConflict = 0;
    let specExact = 0;
    for (const s of q.specs) {
      if (c.specs.has(s)) {
        specExact++;
      } else {
        specConflict++;
      }
    }
    score += specExact * 0.08;
    score -= specConflict * 0.22;
  }

  return Math.max(0, Math.min(1, score));
}

/**
 * Matches a new product (single variant or '+' promotional combo) against a list of
 * reference products that already have verified images.
 */
export function matchCatalogMedia(
  productName: string,
  referenceCatalog: Array<Partial<Product>>,
  minScore = 0.62
): MediaInfo | null {
  const withMedia = referenceCatalog.filter(
    item => (item.images && item.images.length > 0) || Boolean(item.primaryImage && item.primaryImage.trim())
  );
  if (withMedia.length === 0 || !productName.trim()) return null;

  const parts = splitComboParts(productName);
  const collectedImages: string[] = [];
  const seenImages = new Set<string>();
  let fallbackUrl = '';

  const addCandidateMedia = (cand: Partial<Product>) => {
    const imgs = (cand.images && cand.images.length > 0)
      ? cand.images
      : (cand.primaryImage ? [cand.primaryImage] : []);
    // For multi-item combos, pick each component's hero photo; for single products, include full gallery
    const selected = parts.length > 1
      ? [cand.primaryImage || imgs[0]].filter((v): v is string => Boolean(v))
      : imgs.slice(0, 6);

    for (const img of selected) {
      if (img && !seenImages.has(img)) {
        seenImages.add(img);
        collectedImages.push(img);
      }
    }
    if (!fallbackUrl && cand.productUrl) {
      fallbackUrl = cand.productUrl;
    }
  };

  for (const part of parts) {
    let bestCand: Partial<Product> | null = null;
    let bestScore = 0;

    for (const cand of withMedia) {
      if (!cand.name || String(cand.sku || '').startsWith('8000')) continue;
      const score = scoreNameMatch(part, cand.name);
      if (score > bestScore) {
        bestScore = score;
        bestCand = cand;
      }
    }

    if (bestCand && bestScore >= minScore) {
      addCandidateMedia(bestCand);
    }
  }

  if (collectedImages.length === 0) return null;

  return {
    images: collectedImages,
    primaryImage: collectedImages[0],
    productUrl: fallbackUrl,
  };
}
