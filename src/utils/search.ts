import { Product, ProductWithOffer } from '../types';

/**
 * Common multi-word phrase normalizations for kitchenware and appliances.
 * Maps common search phrases to their canonical indexed tokens before word splitting.
 */
const PHRASE_NORMALIZATION = [
  { pattern: /\bwater\s+bottle\b/gi, replacement: 'bottle flask' },
  { pattern: /\bwater\s+purifier\b/gi, replacement: 'purifier filter' },
  { pattern: /\bgas\s+stove\b/gi, replacement: 'cooktop stove burner' },
  { pattern: /\bgas\s+hob\b/gi, replacement: 'hob cooktop' },
  { pattern: /\bgas\s+lighter\b/gi, replacement: 'gas igniter' },
  { pattern: /\bgas\s+igniter\b/gi, replacement: 'gas igniter' },
  { pattern: /\bstainless\s+steel\b/gi, replacement: 'ss steel' },
  { pattern: /\bfrying\s+pan\b/gi, replacement: 'frying pan panv' },
  { pattern: /\bfry\s+pan\b/gi, replacement: 'frying pan panv' },
  { pattern: /\bsauce\s+pan\b/gi, replacement: 'saucepan pan' },
  { pattern: /\bgrill\s+pan\b/gi, replacement: 'grill pan' },
  { pattern: /\bpop\s*up\s*toaster\b/gi, replacement: 'toaster pop up' },
  { pattern: /\bsandwich\s*maker\b/gi, replacement: 'toaster grill griller' },
  { pattern: /\bcold\s*press\s*slow\s*juicer\b/gi, replacement: 'cpsj juicer slow' },
  { pattern: /\bcold\s*press(\s*juicer)?\b/gi, replacement: 'cpsj juicer cold press' },
  { pattern: /\bslow\s*juicer\b/gi, replacement: 'cpsj juicer slow' },
  { pattern: /\bpressure\s+cooker\b/gi, replacement: 'pressure cooker' },
  { pattern: /\bhand\s+blender\b/gi, replacement: 'hand blender' },
  { pattern: /\bmixer\s+grinder\b/gi, replacement: 'mixer grinder mg mixie' },
  { pattern: /\bchopping\s+board\b/gi, replacement: 'chopping board' },
  { pattern: /\broti\s+tawa\b/gi, replacement: 'roti tawa' },
  { pattern: /\bdosa\s+tawa\b/gi, replacement: 'dosa tawa' },
  { pattern: /\bcast\s+iron\b/gi, replacement: 'cast iron forza ferro' },
  { pattern: /\btri\s*ply\b/gi, replacement: 'triply tri ply 3 ply' },
  { pattern: /\bdie\s*cast\b/gi, replacement: 'diecast die cast' },
];

/**
 * Phonetic & domain-specific symmetric synonyms dictionary for Wonderchef kitchenware & appliances.
 */
const SYNONYMS_MAP: Record<string, string[]> = {
  // Air fryers
  fryer: ['frier', 'airfryer', 'air fryer', 'air-fryer', 'af'],
  frier: ['fryer', 'airfryer', 'air fryer', 'af'],
  airfryer: ['fryer', 'air fryer', 'air-fryer', 'frier', 'af'],
  af: ['air fryer', 'airfryer', 'fryer'],

  // Kettles
  kettle: ['ketle', 'ketel', 'electric kettle'],

  // Mixers & Grinders
  grinder: ['grindr', 'mixie', 'mixer', 'mixer grinder', 'mg'],
  mixer: ['mixie', 'grinder', 'mg', 'mixer grinder'],
  mg: ['mixer', 'grinder', 'mixer grinder', 'mixie'],
  mixie: ['mixer', 'grinder', 'mg', 'mixer grinder'],
  sm: ['stand mixer', 'mixer'],

  // Cooktops, Stoves & Hobs
  cooktop: ['induction', 'infrared', 'stove', 'gas stove', 'burner', 'burners', 'hob', 'cook top', 'cook-top'],
  stove: ['cooktop', 'induction', 'gas stove', 'burner', 'cook top', 'hob'],
  gas: ['cooktop', 'stove', 'gas stove', 'burner', 'hob', 'igniter'],
  hob: ['cooktop', 'stove', 'gas hob', 'burner', 'hob top'],
  induction: ['cooktop', 'stove', 'chulha', 'infrared', 'inducta'],
  chulha: ['stove', 'cooktop', 'induction'],

  // Cookers
  cooker: ['pressure cooker', 'coker'],
  coker: ['cooker', 'pressure cooker'],

  // Cookware, Pans, Woks & Tawas
  pan: ['panv', 'frying pan', 'frypan', 'sauce pan', 'grill pan', 'wok', 'kadai', 'kadhai'],
  panv: ['pan', 'frying pan', 'frypan'],
  frypan: ['pan', 'frying pan', 'panv'],
  wok: ['kadai', 'kadhai', 'pan', 'wok with lid'],
  kadai: ['wok', 'pan', 'kadhai'],
  kadhai: ['wok', 'pan', 'kadai'],
  tawa: ['tawaa', 'roti tawa', 'dosa tawa', 'flat tawa', 'pan'],
  casserole: ['casserol', 'pot', 'hot pot'],
  casserol: ['casserole', 'pot'],
  hotpot: ['casserole', 'pot'],
  pot: ['casserole', 'hot pot'],

  // Blenders & Food Processors
  blender: ['nutri-blend', 'nutriblend', 'blendr', 'nutri blend', 'hand blender', 'juicer'],
  nutriblend: ['blender', 'nutri-blend', 'nutri blend', 'nb'],
  nb: ['nutri-blend', 'nutriblend', 'blender'],
  fp: ['food processor', 'processor'],

  // Chimneys & Purifiers
  chimney: ['hood', 'exhaust'],
  hood: ['chimney', 'exhaust'],
  exhaust: ['chimney', 'hood'],
  purifier: ['purefier', 'filter', 'water purifier', 'air purifier'],
  filter: ['purifier', 'purefier'],

  // Bottles & Flasks
  flask: ['bottle', 'thermos', 'vacuum flask', 'bot'],
  bottle: ['flask', 'sipper', 'water bottle', 'bot', 'thermos'],
  thermos: ['flask', 'bottle', 'vacuum flask', 'bot'],
  bot: ['bottle', 'flask', 'thermos'],
  sipper: ['bottle', 'flask'],

  // Choppers & Cutters
  chopper: ['cutter', 'dicer', 'chopping', 'chopping board'],
  chopping: ['chopper', 'cutter', 'board', 'chopping board'],
  cutter: ['chopper', 'dicer'],
  dicer: ['chopper', 'cutter'],
  knife: ['chopper', 'knife combo', 'ambrosia'],

  // Igniters & Lighters
  igniter: ['lighter', 'gas igniter'],
  lighter: ['igniter', 'gas igniter'],

  // Toasters & Grillers
  toaster: ['toster', 'pop-up toaster', 'pop up toaster', 'grill', 'griller', 'sandwich'],
  grill: ['griller', 'toaster', 'sandwich'],
  griller: ['grill', 'toaster', 'sandwich maker'],
  sandwich: ['toaster', 'grill', 'griller'],

  // Burner & Ignition keywords
  burner: ['burners', 'cooktop', 'stove', 'b'],
  burners: ['burner', 'cooktop', 'stove', 'b'],
  b: ['burner', 'burners'],
  auto: ['automatic', 'auto ignition'],
  manual: ['manual ignition'],

  // Materials & Specs
  ss: ['stainless steel', 'stainless', 'steel'],
  stainless: ['ss', 'stainless steel', 'steel'],
  steel: ['ss', 'stainless steel', 'stainless'],
  triply: ['tri ply', 'tri-ply', '3 ply', '3ply', '3-ply'],
  diecast: ['die cast', 'die-cast'],
  castiron: ['cast iron', 'cast-iron', 'forza', 'ferro'],
  forza: ['cast iron', 'cast-iron', 'forza'],
  ferro: ['cast iron', 'enameled', 'ferro'],

  // Coffee & Juicing
  espresso: ['coffee', 'coffee maker', 'espresso machine'],
  coffee: ['espresso', 'coffee maker', 'brew'],
  juicer: ['cpsj', 'cold press', 'slow juicer', 'extractor'],
  cpsj: ['cold press slow juicer', 'juicer', 'cold press', 'slow juicer'],
};

/**
 * Fast Levenshtein distance calculation for typo tolerance
 */
export function levenshteinDistance(a: string, b: string): number {
  const an = a ? a.length : 0;
  const bn = b ? b.length : 0;
  if (an === 0) return bn;
  if (bn === 0) return an;
  const matrix: number[][] = [];
  for (let i = 0; i <= bn; i++) matrix[i] = [i];
  for (let j = 0; j <= an; j++) matrix[0][j] = j;
  for (let i = 1; i <= bn; i++) {
    for (let j = 1; j <= an; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[bn][an];
}

export interface TokenizedQuery {
  rawTokens: string[];
  expandedTokens: string[][];
  originalClean: string;
}

/**
 * Tokenize and normalize query strings, decomposing compound patterns (e.g. 4burner -> 4 burner)
 * and handling brand words appropriately.
 */
export function tokenizeQuery(rawQuery: string): TokenizedQuery {
  let clean = rawQuery.trim().toLowerCase();
  if (!clean) {
    return { rawTokens: [], expandedTokens: [], originalClean: '' };
  }

  // 1. Apply multi-word phrase normalizations (e.g. "water bottle" -> "bottle flask")
  for (const item of PHRASE_NORMALIZATION) {
    clean = clean.replace(item.pattern, item.replacement);
  }

  // 2. Decompose compound alphanumeric patterns (e.g. "4burner" -> "4 burner", "750w" -> "750 w")
  const decomposed = clean
    .replace(/(\d+)\s*(burner|burners|b|jar|jars|j|watt|w|l|ltr|litre|litres|kg|cm|mm|bar)\b/gi, '$1 $2')
    .replace(/\b(burner|burners|b|jar|jars|j|watt|w|l|ltr|litre|litres|kg|cm|mm|bar)\s*(\d+)\b/gi, '$1 $2')
    .replace(/[-+/@&,._()]/g, ' ');

  const words = decomposed.split(/\s+/).filter(w => w.length > 0);

  // If query contains "wonderchef" alongside other keywords (e.g. "wonderchef galaxy"),
  // treat "wonderchef" as brand context so it doesn't disqualify products whose titles omit the brand.
  const isMultiWord = words.length > 1;
  const filteredWords = isMultiWord ? words.filter(w => w !== 'wonderchef') : words;
  const effectiveWords = filteredWords.length > 0 ? filteredWords : words;

  const expandedTokens = effectiveWords.map(word => {
    const list = new Set<string>([word]);
    if (SYNONYMS_MAP[word]) {
      SYNONYMS_MAP[word].forEach(s => list.add(s));
    }
    // Plural / singular variations
    if (word.endsWith('s') && word.length > 3) {
      list.add(word.slice(0, -1));
    } else if (word.length > 3) {
      list.add(word + 's');
    }
    // Number + unit variations (e.g. 750w -> 750)
    if (/^\d+w$/.test(word)) {
      list.add(word.replace('w', ''));
    }
    return Array.from(list);
  });

  return {
    rawTokens: effectiveWords,
    expandedTokens,
    originalClean: clean,
  };
}

/**
 * Extract normalized word tokens from product text, decomposing compound patterns
 * (e.g. 750W -> 750, w, 750w; 4B -> 4, b, 4b; 4-Jar -> 4, jar)
 */
export function extractNormalizedWords(text: string): string[] {
  let lower = text.toLowerCase();
  for (const item of PHRASE_NORMALIZATION) {
    lower = lower.replace(item.pattern, item.replacement);
  }

  const decomposed = lower
    .replace(/(\d+)\s*(burner|burners|b|jar|jars|j|watt|w|l|ltr|litre|litres|kg|cm|mm|bar)\b/gi, '$1 $2')
    .replace(/\b(burner|burners|b|jar|jars|j|watt|w|l|ltr|litre|litres|kg|cm|mm|bar)\s*(\d+)\b/gi, '$1 $2')
    .replace(/[-+/@&,._()]/g, ' ');

  const words = decomposed.split(/\s+/).filter(Boolean);
  const origWords = text.toLowerCase().replace(/[-+/@&,._()]/g, ' ').split(/\s+/).filter(Boolean);
  return Array.from(new Set([...words, ...origWords]));
}

/**
 * Check if a token matches within normalized words or full text
 */
function matchesTokenInText(textWords: string[], textFull: string, token: string): boolean {
  // Single-character tokens or 1-2 digit numbers must match as standalone word in textWords
  // (Prevents matching single letters like 'b' inside 'board' or 'ambrosia', or single digits inside SKU)
  if (token.length <= 1 || /^\d{1,2}$/.test(token)) {
    return textWords.includes(token);
  }

  // Exact substring in full text
  if (textFull.includes(token)) {
    return true;
  }

  // Fuzzy match against individual words in text (for tokens >= 4 chars)
  if (token.length >= 4) {
    const maxDist = token.length <= 5 ? 1 : 2;
    for (const w of textWords) {
      if (Math.abs(w.length - token.length) <= maxDist) {
        if (levenshteinDistance(w, token) <= maxDist) {
          return true;
        }
      }
    }
  }

  return false;
}

export interface ScoreResult {
  score: number;
  isFullMatch: boolean;
}

/**
 * Calculate match score for a product given search query
 */
export function scoreProductDetails(product: Product, queryInfo: TokenizedQuery): ScoreResult {
  const { rawTokens, expandedTokens, originalClean } = queryInfo;
  if (rawTokens.length === 0) return { score: 0, isFullMatch: false };

  const sku = product.sku.toLowerCase();
  const name = product.name.toLowerCase();
  const category = (product.category || '').toLowerCase();

  const cleanSkuOnly = originalClean.replace(/[^a-z0-9]/gi, '');

  // 1. Exact SKU match (highest priority)
  if (sku === cleanSkuOnly) {
    return { score: 100000, isFullMatch: true };
  }

  // 2. SKU starts with query (at least 3 characters)
  if (cleanSkuOnly.length >= 3 && sku.startsWith(cleanSkuOnly)) {
    return { score: 50000 + (cleanSkuOnly.length / sku.length) * 1000, isFullMatch: true };
  }

  // 3. SKU contains query (at least 4 characters to prevent 1-digit false positives)
  if (cleanSkuOnly.length >= 4 && sku.includes(cleanSkuOnly)) {
    return { score: 30000, isFullMatch: true };
  }

  // 4. Exact product name full match
  if (name === originalClean) {
    return { score: 20000, isFullMatch: true };
  }

  // 5. Product name starts with query
  if (name.startsWith(originalClean)) {
    return { score: 15000, isFullMatch: true };
  }

  // 6. Product name contains exact query phrase
  if (name.includes(originalClean)) {
    return { score: 12000, isFullMatch: true };
  }

  // Token matching across name and category with decomposed words
  const nameWords = extractNormalizedWords(name);
  const catWords = extractNormalizedWords(category);

  let matchedTokensCount = 0;
  let nameMatchesCount = 0;
  let score = 0;

  for (const tokenGroup of expandedTokens) {
    let groupMatched = false;
    for (const t of tokenGroup) {
      if (matchesTokenInText(nameWords, name, t)) {
        groupMatched = true;
        nameMatchesCount++;
        score += 1500;
        break;
      }
      if (matchesTokenInText(catWords, category, t)) {
        groupMatched = true;
        score += 800;
        break;
      }
    }
    if (groupMatched) {
      matchedTokensCount++;
    }
  }

  const isFullMatch = matchedTokensCount === expandedTokens.length;

  if (isFullMatch) {
    score += 5000;
    // Extra bonus if all tokens matched directly inside the product name
    if (nameMatchesCount === expandedTokens.length) {
      score += 3000;
    }
    // Brand bonus if user searched "wonderchef"
    if (originalClean.includes('wonderchef') && name.includes('wonderchef')) {
      score += 500;
    }
    return { score, isFullMatch: true };
  }

  // Partial match: for >= 3 tokens, matching all-but-one
  if (expandedTokens.length >= 3 && matchedTokensCount >= expandedTokens.length - 1 && matchedTokensCount >= 2) {
    return { score: score + 1000, isFullMatch: false };
  }

  return { score: 0, isFullMatch: false };
}

/**
 * Compatible wrapper for scoreProduct
 */
export function scoreProduct(product: Product, rawQuery: string, expandedTokensGroup?: string[][]): number {
  const queryInfo = tokenizeQuery(rawQuery);
  if (expandedTokensGroup && expandedTokensGroup.length > 0) {
    queryInfo.expandedTokens = expandedTokensGroup;
  }
  return scoreProductDetails(product, queryInfo).score;
}

/**
 * Filter and sort products ultra-fast with smart tokenization, typo tolerance, and category awareness
 */
export function filterProducts<T extends Product | ProductWithOffer>(
  products: T[],
  query: string,
  categoryFilter?: string,
  sortBy: 'relevance' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc' = 'relevance'
): T[] {
  let list = products;

  // 1. Apply category filter if provided and not 'All'
  if (categoryFilter && categoryFilter !== 'All') {
    const catLower = categoryFilter.toLowerCase();
    list = list.filter(p => (p.category || '').toLowerCase() === catLower);
  }

  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return sortProducts(list, sortBy);
  }

  const queryInfo = tokenizeQuery(cleanQuery);
  if (!queryInfo.originalClean) {
    return sortProducts(list, sortBy);
  }

  // Score each product
  const scored: Array<{ item: T; score: number; isFullMatch: boolean }> = [];

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const { score, isFullMatch } = scoreProductDetails(p, queryInfo);
    if (score > 0) {
      scored.push({ item: p, score, isFullMatch });
    }
  }

  // Prioritize full matches if any exist
  const fullMatches = scored.filter(s => s.isFullMatch);
  const targetList = fullMatches.length > 0 ? fullMatches : scored;

  if (sortBy === 'relevance') {
    targetList.sort((a, b) => b.score - a.score);
    return targetList.map(s => s.item);
  } else {
    const filteredList = targetList.map(s => s.item);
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
