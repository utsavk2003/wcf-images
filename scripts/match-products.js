import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';

const buf = fs.readFileSync(path.resolve('Book1.xlsx'));
const wb = XLSX.read(buf, { type: 'buffer' });
const excelProducts = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
const storeProducts = JSON.parse(fs.readFileSync('scripts/wonderchef_store_products.json', 'utf8'));

// Build various maps
const skuMap = new Map(); // clean sku -> product
const partialSkuMap = new Map(); // digits only -> product

storeProducts.forEach(p => {
  p.variants.forEach(v => {
    if (v.sku) {
      const raw = String(v.sku).trim();
      skuMap.set(raw.toLowerCase(), { p, v });
      const digits = raw.replace(/\D/g, '');
      if (digits.length >= 6) {
        partialSkuMap.set(digits, { p, v });
      }
    }
  });
});

const results = [];

excelProducts.forEach(ep => {
  const rawSku = String(ep.SKU).trim();
  const digits = rawSku.replace(/\D/g, '');
  
  // 1. Direct SKU
  if (skuMap.has(rawSku.toLowerCase())) {
    results.push({ ep, match: skuMap.get(rawSku.toLowerCase()), type: 'exact_sku' });
    return;
  }
  
  // 2. Digits match (e.g. 63155385 matching 63155385-prebook)
  if (digits && partialSkuMap.has(digits)) {
    results.push({ ep, match: partialSkuMap.get(digits), type: 'partial_sku' });
    return;
  }
  
  // 3. Substring in store variants
  let found = null;
  for (const [storeSku, data] of skuMap.entries()) {
    if (storeSku.includes(rawSku.toLowerCase()) || rawSku.toLowerCase().includes(storeSku)) {
      found = data;
      break;
    }
  }
  if (found) {
    results.push({ ep, match: found, type: 'substring_sku' });
    return;
  }

  results.push({ ep, match: null, type: 'unmatched' });
});

const matched = results.filter(r => r.match);
const unmatched = results.filter(r => !r.match);

console.log(`Matched: ${matched.length} / ${excelProducts.length}`);
console.log(`Unmatched: ${unmatched.length}`);

console.log('\n--- Unmatched Products ---');
unmatched.forEach(u => {
  console.log(`SKU: ${u.ep.SKU} | Category: ${u.ep.Category} | Name: ${u.ep.Product}`);
});
