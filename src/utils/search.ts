import { Product, ProductWithOffer } from '../types';

// Common phonetic / variation dictionary for kitchen & appliance searches
const SYNONYMS_MAP: Record<string, string[]> = {
  fryer: ['frier', 'airfryer', 'air fryer'],
  frier: ['fryer', 'airfryer', 'air fryer'],
  airfryer: ['fryer', 'air fryer', 'air-fryer'],
  kettle: ['ketle', 'ketel', 'electric kettle'],
  grinder: ['grindr', 'mixie', 'mixer', 'mixer grinder', 'mg'],
  mixer: ['mixie', 'grinder', 'mg'],
  cooktop: ['induction', 'infrared', 'stove'],
  induction: ['cooktop', 'stove', 'chulha'],
  cooker: ['pressure cooker', 'coker'],
  pan: ['panv', 'frying pan', 'frypan'],
  panv: ['pan', 'frying pan', 'frypan'],
  tawa: ['tawaa', 'roti tawa', 'dosa tawa'],
  purifier: ['purefier', 'filter', 'water purifier', 'air purifier'],
  blender: ['nutri-blend', 'nutriblend', 'blendr'],
  nutriblend: ['blender', 'nutri-blend'],
  chimney: ['hood', 'exhaust'],
  flask: ['bottle', 'thermos', 'vacuum flask'],
  bottle: ['flask', 'sipper'],
  chopper: ['cutter', 'dicer'],
  toaster: ['toster', 'pop-up toaster', 'grill'],
};

/**
 * Expands query tokens with common variations and synonyms
 */
function expandTokens(tokens: string[]): string[][] {
  return tokens.map(token => {
    const list = [token];
    if (SYNONYMS_MAP[token]) {
      list.push(...SYNONYMS_MAP[token]);
    }
    // Also check if token is plural / singular
    if (token.endsWith('s') && token.length > 3) {
      list.push(token.slice(0, -1));
    } else if (token.length > 3) {
      list.push(token + 's');
    }
    return list;
  });
}

/**
 * Calculate match score for a product given search query
 */
export function scoreProduct(product: Product, rawQuery: string, expandedTokensGroup: string[][]): number {
  const cleanQuery = rawQuery.trim().toLowerCase();
  if (!cleanQuery) return 0;

  const sku = product.sku.toLowerCase();
  const name = product.name.toLowerCase();
  const category = (product.category || '').toLowerCase();
  const cleanSkuQuery = cleanQuery.replace(/\s+/g, '');

  // 1. Exact SKU match (highest priority)
  if (sku === cleanSkuQuery) {
    return 100000;
  }

  // 2. SKU starts with query
  if (sku.startsWith(cleanSkuQuery)) {
    return 50000 + (cleanSkuQuery.length / sku.length) * 1000;
  }

  // 3. SKU contains query
  if (sku.includes(cleanSkuQuery)) {
    return 30000;
  }

  // 4. Exact product name full match
  if (name === cleanQuery) {
    return 20000;
  }

  // 5. Product name starts with full query
  if (name.startsWith(cleanQuery)) {
    return 15000;
  }

  // 6. Product name contains exact query phrase
  if (name.includes(cleanQuery)) {
    return 10000;
  }

  // 7. Token matching across name, category, and SKU
  let score = 0;
  const targetText = `${sku} ${name} ${category}`;

  let matchedTokensCount = 0;
  for (const tokenGroup of expandedTokensGroup) {
    const hasMatch = tokenGroup.some(t => {
      return targetText.includes(t);
    });

    if (hasMatch) {
      matchedTokensCount++;
      score += 1000;
    }
  }

  // Strict requirement: All tokens of the user's query must match somewhere in the product!
  if (matchedTokensCount === expandedTokensGroup.length) {
    score += 5000; // Bonus for complete match
    return score;
  }

  // For multi-word queries, do not return false-positives matching only 1 of 2+ words
  return 0;
}

/**
 * Filter and sort products ultra-fast
 */
export function filterProducts<T extends Product | ProductWithOffer>(
  products: T[],
  query: string,
  categoryFilter?: string,
  sortBy: 'relevance' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc' = 'relevance'
): T[] {
  let list = products;

  // 1. Apply category filter if provided
  if (categoryFilter && categoryFilter !== 'All') {
    const catLower = categoryFilter.toLowerCase();
    list = list.filter(p => (p.category || '').toLowerCase() === catLower);
  }

  const cleanQuery = query.trim();
  if (!cleanQuery) {
    // If no search query, apply standard sorting
    return sortProducts(list, sortBy);
  }

  const rawTokens = cleanQuery.toLowerCase().split(/\s+/).filter(t => t.length > 0);
  const expandedTokensGroup = expandTokens(rawTokens);

  // Score each product
  const scored: Array<{ item: T; score: number }> = [];

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const score = scoreProduct(p, cleanQuery, expandedTokensGroup);
    if (score > 0) {
      scored.push({ item: p, score });
    }
  }

  if (sortBy === 'relevance') {
    scored.sort((a, b) => b.score - a.score);
    return scored.map(s => s.item);
  } else {
    const filteredList = scored.map(s => s.item);
    return sortProducts(filteredList, sortBy);
  }
}

function sortProducts<T extends Product | ProductWithOffer>(
  items: T[],
  sortBy: 'relevance' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc'
): T[] {
  const result = [...items];
  switch (sortBy) {
    case 'name-asc':
      return result.sort((a, b) => a.name.localeCompare(b.name));
    case 'name-desc':
      return result.sort((a, b) => b.name.localeCompare(a.name));
    case 'price-asc':
      return result.sort((a, b) => (a.mrp ?? 0) - (b.mrp ?? 0));
    case 'price-desc':
      return result.sort((a, b) => (b.mrp ?? 0) - (a.mrp ?? 0));
    case 'relevance':
    default:
      return result;
  }
}
