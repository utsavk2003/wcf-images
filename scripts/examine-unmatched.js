import * as fs from 'fs';
import * as XLSX from 'xlsx';

const wb = XLSX.read(fs.readFileSync('Book1.xlsx'), { type: 'buffer' });
const excelProducts = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
const storeProducts = JSON.parse(fs.readFileSync('scripts/wonderchef_store_products.json', 'utf8'));

const skuMap = new Map();
storeProducts.forEach(p => {
  p.variants.forEach(v => {
    if (v.sku) skuMap.set(String(v.sku).trim().toLowerCase(), p);
  });
});

const unmatched = excelProducts.filter(ep => !skuMap.has(String(ep.SKU).trim().toLowerCase()));

console.log('Total unmatched:', unmatched.length);
unmatched.forEach((u, i) => {
  console.log(`${i+1}. SKU: ${u.SKU} | Cat: ${u.Category} | Name: ${u.Product}`);
});
