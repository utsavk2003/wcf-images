// Vercel Serverless Function to look up missing Wonderchef product images & store URLs
// from the official Wonderchef Shopify storefront by SKU or product name.

const WONDERCHEF_BASE = 'https://www.wonderchef.com';

const NOISE_WORDS = new Set([
  'wonderchef', 'new', 'combo', 'set', 'pc', 'pcs', 'with', 'of', 'the',
  'and', 'for', 'in', 'a', 'an', 'lid', 'pot', 'jar', 'jars', 'cm',
]);

function normalizeUrl(url) {
  if (!url) return '';
  const s = String(url).trim();
  if (s.startsWith('//')) return `https:${s}`;
  return s;
}

function cleanTitle(name) {
  return String(name || '')
    .replace(/@\s*\d+.*$/i, '')
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)'?\s*\d{2,4}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitParts(name) {
  const cleaned = cleanTitle(name)
    .replace(/\b(kadhai|fp|pan|wok|casserole|bowl|tawa)\s*\+\s*(lid|gl)\b/gi, '$1 $2')
    .replace(/\b(dutch\s+oven)\s*\+\s*lid\b/gi, '$1 lid')
    .replace(/\bchef\s*\+\s*utility\s*\+\s*paring\b/gi, 'chef utility paring')
    .replace(/\bigniter\s*&\s*knife\b/gi, 'igniter knife');

  const parts = cleaned.split(/\s*(?:\+|&)\s*/).map(s => s.trim()).filter(s => s.length >= 3);
  return parts.length > 0 ? parts : [cleaned].filter(Boolean);
}

function meaningfulTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(t => t.length > 1 && !NOISE_WORDS.has(t));
}

function scoreTitleMatch(query, candidateTitle) {
  const qTokens = meaningfulTokens(query);
  const cTokens = meaningfulTokens(candidateTitle);
  const cSet = new Set(cTokens);
  if (qTokens.length === 0 || cSet.size === 0) return 0;

  const qSpecs = qTokens.filter(t => /\d/.test(t));
  const cSpecs = new Set(cTokens.filter(t => /\d/.test(t)));

  let hits = 0;
  for (const t of qTokens) {
    if (cSet.has(t)) hits++;
  }
  if (hits < Math.min(2, qTokens.length)) return 0;

  let score = hits / qTokens.length;
  if (qSpecs.length > 0 && cSpecs.size > 0) {
    for (const s of qSpecs) {
      score += cSpecs.has(s) ? 0.12 : -0.18;
    }
  }
  return Math.max(0, score);
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  return await res.json();
}

async function fetchSuggestProducts(query) {
  const url = `${WONDERCHEF_BASE}/search/suggest.json?q=${encodeURIComponent(query)}&resources[type]=product&resources[limit]=5`;
  const data = await fetchJson(url);
  return data?.resources?.results?.products || [];
}

async function fetchProductGallery(handle) {
  if (!handle) return [];
  const data = await fetchJson(`${WONDERCHEF_BASE}/products/${encodeURIComponent(handle)}.js`);
  const imgs = Array.isArray(data?.images) ? data.images.map(normalizeUrl).filter(Boolean) : [];
  return imgs.slice(0, 6);
}

async function lookupSingleItem({ sku, name }) {
  const cleanSku = String(sku || '').trim();
  const cleanName = String(name || '').trim();

  // 1. Try exact SKU lookup first
  if (cleanSku) {
    const bySku = await fetchSuggestProducts(cleanSku);
    if (bySku.length > 0) {
      const first = bySku[0];
      const handle = first.handle || '';
      const gallery = await fetchProductGallery(handle);
      const featured = normalizeUrl(first.featured_image?.url || first.image);
      const images = gallery.length > 0 ? gallery : (featured ? [featured] : []);
      if (images.length > 0) {
        return {
          images,
          primaryImage: images[0],
          productUrl: handle ? `${WONDERCHEF_BASE}/products/${handle}` : '',
        };
      }
    }
  }

  // 2. Fallback to product name / combo component lookup
  if (!cleanName) return null;
  const parts = splitParts(cleanName);
  const collectedImages = [];
  const seen = new Set();
  let productUrl = '';

  for (const part of parts.slice(0, 3)) {
    const suggestions = await fetchSuggestProducts(part);
    let best = null;
    let bestScore = 0;

    for (const s of suggestions) {
      const sc = scoreTitleMatch(part, s.title || '');
      if (sc > bestScore) {
        bestScore = sc;
        best = s;
      }
    }

    if (best && bestScore >= 0.45) {
      const handle = best.handle || '';
      if (!productUrl && handle) {
        productUrl = `${WONDERCHEF_BASE}/products/${handle}`;
      }
      if (parts.length === 1) {
        const gallery = await fetchProductGallery(handle);
        const featured = normalizeUrl(best.featured_image?.url || best.image);
        const imgs = gallery.length > 0 ? gallery : (featured ? [featured] : []);
        for (const img of imgs) {
          if (img && !seen.has(img)) {
            seen.add(img);
            collectedImages.push(img);
          }
        }
      } else {
        const featured = normalizeUrl(best.featured_image?.url || best.image);
        if (featured && !seen.has(featured)) {
          seen.add(featured);
          collectedImages.push(featured);
        }
      }
    }
  }

  if (collectedImages.length === 0) return null;

  return {
    images: collectedImages,
    primaryImage: collectedImages[0],
    productUrl,
  };
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  try {
    let items = [];
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      items = Array.isArray(body.items) ? body.items.slice(0, 15) : [];
    } else if (req.method === 'GET') {
      const { sku, name } = req.query || {};
      if (sku || name) items = [{ sku, name }];
    } else {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const results = {};
    const settled = await Promise.allSettled(
      items.map(async item => {
        const skuKey = String(item?.sku || '').trim();
        if (!skuKey) return;
        const found = await lookupSingleItem(item);
        if (found) {
          results[skuKey] = found;
        }
      })
    );

    void settled;
    return res.status(200).json({ results });
  } catch (err) {
    return res.status(200).json({ results: {}, error: err?.message || 'Lookup failed' });
  }
}
