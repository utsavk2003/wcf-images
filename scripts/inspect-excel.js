import * as XLSX from 'xlsx';
import * as fs from 'fs';

const buf = fs.readFileSync('Book1.xlsx');
const wb = XLSX.read(buf, { type: 'buffer' });

console.log('Sheet Names:', wb.SheetNames);
const sheetName = wb.SheetNames[0];
const sheet = wb.Sheets[sheetName];

const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
console.log('Total raw rows:', data.length);
console.log('Header row (row 0):', JSON.stringify(data[0]));
console.log('Row 1:', JSON.stringify(data[1]));
console.log('Row 2:', JSON.stringify(data[2]));

// Let's also check objects with headers
const records = XLSX.utils.sheet_to_json(sheet);
console.log('Records count (with header):', records.length);
if (records.length > 0) {
  console.log('First record:', JSON.stringify(records[0], null, 2));
  console.log('Keys of first record:', Object.keys(records[0]));
}

// Let's inspect unique categories and duplicate SKUs
const skus = new Map();
const duplicates = [];
const categories = new Set();
let missingSkuCount = 0;
let missingNameCount = 0;

records.forEach((r, idx) => {
  const sku = r['SKU'] ? String(r['SKU']).trim() : '';
  const product = r['Product'] ? String(r['Product']).trim() : '';
  const category = r['Category'] ? String(r['Category']).trim() : 'Uncategorized';

  if (category) categories.add(category);
  if (!sku) missingSkuCount++;
  if (!product) missingNameCount++;

  if (sku) {
    if (skus.has(sku)) {
      duplicates.push({ sku, idx: idx + 2, firstIdx: skus.get(sku) });
    } else {
      skus.set(sku, idx + 2);
    }
  }
});

console.log('Total categories:', categories.size);
console.log('Categories:', Array.from(categories));
console.log('Unique SKUs:', skus.size);
console.log('Duplicates found:', duplicates.length, duplicates.slice(0, 5));
console.log('Missing SKUs:', missingSkuCount);
console.log('Missing Names:', missingNameCount);

// Price ranges
let minMrp = Infinity, maxMrp = -Infinity;
records.forEach(r => {
  const mrp = Number(r['MRP']);
  if (!isNaN(mrp)) {
    if (mrp < minMrp) minMrp = mrp;
    if (mrp > maxMrp) maxMrp = mrp;
  }
});
console.log('MRP range:', minMrp, 'to', maxMrp);
