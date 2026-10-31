import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';

const buf = fs.readFileSync(path.resolve('Book1.xlsx'));
const wb = XLSX.read(buf, { type: 'buffer' });
const excelProducts = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
const storeProducts = JSON.parse(fs.readFileSync('scripts/wonderchef_store_products.json', 'utf8'));

// Test title searching for some unmatched items
const queries = [
  'Venice Mini Kadhai 16cm',
  'Nutri Blend Smart',
  'REGALIA ESPRESSO COFFEE MAKER',
  'Ebony Deep Kadhai',
  'Turbo Chopper',
  'Waterstone Silicone ladle',
  'Oil Pourer Red',
  'Duralife Dosa Tawa',
  'NutriBlend NEO',
  'Crescent Kettle',
  'Ambrosia Steel Measuring Spoons',
  'OTG 60L',
  'OTG 52L',
  'Platinum 4.5L Manual Air Fryer',
  'Harmony Healthy Non-Stick'
];

queries.forEach(q => {
  const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const candidates = storeProducts.map(p => {
    const titleLower = p.title.toLowerCase();
    const matches = words.filter(w => titleLower.includes(w)).length;
    return { title: p.title, handle: p.handle, matches, score: matches / words.length, skus: p.variants.map(v => v.sku) };
  }).filter(c => c.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  
  console.log(`\nQuery: "${q}"`);
  candidates.forEach(c => console.log(`   [score ${(c.score*100).toFixed(0)}%] ${c.title} (SKUs: ${c.skus.join(', ')})`));
});
