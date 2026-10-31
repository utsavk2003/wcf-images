import * as XLSX from 'xlsx';
import * as fs from 'fs';

const filePath = fs.existsSync('ProductMaster.xls.xlsx') ? 'ProductMaster.xls.xlsx' : 'ProductMaster.xls';
console.log('Reading file:', filePath);

const buf = fs.readFileSync(filePath);
const wb = XLSX.read(buf, { type: 'buffer' });

console.log('Sheet Names:', wb.SheetNames);
const sheetName = wb.SheetNames[0];
const sheet = wb.Sheets[sheetName];

const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
console.log('Total raw rows:', rawRows.length);
console.log('Header row:', JSON.stringify(rawRows[0]));
console.log('Row 1:', JSON.stringify(rawRows[1]));
console.log('Row 2:', JSON.stringify(rawRows[2]));

const records = XLSX.utils.sheet_to_json(sheet);
console.log('Records count:', records.length);
if (records.length > 0) {
  console.log('First record keys:', Object.keys(records[0]));
  console.log('First record sample:', JSON.stringify(records[0], null, 2));
}

// Find image column name
const firstRec = records[0] || {};
const keys = Object.keys(firstRec);
const imageKeys = keys.filter(k => /image|pic|photo|url|link|img/i.test(k));
console.log('Potential image keys:', imageKeys);

// Check image values
let imageCount = 0;
const sampleImages = [];
records.forEach((r, idx) => {
  for (const k of imageKeys) {
    if (r[k]) {
      imageCount++;
      if (sampleImages.length < 5) {
        sampleImages.push({ sku: r['SKU'] || r['Item Code'] || r['Sku Code'], key: k, url: r[k] });
      }
    }
  }
});

console.log(`Found ${imageCount} total image references across ${records.length} records.`);
console.log('Sample images:', sampleImages);

// Compare with our 401 seed products
const seedProducts = JSON.parse(fs.readFileSync('src/data/seedProducts.json', 'utf8'));
const pmSkus = new Map();
records.forEach(r => {
  const skuKey = Object.keys(r).find(k => /sku|item\s*code|code/i.test(k));
  if (skuKey && r[skuKey]) {
    pmSkus.set(String(r[skuKey]).trim(), r);
  }
});

let matched = 0;
seedProducts.forEach(sp => {
  if (pmSkus.has(sp.sku)) matched++;
});
console.log(`Matching SKUs with our 401 seed products: ${matched} / ${seedProducts.length}`);
