import * as XLSX from 'xlsx';
import * as fs from 'fs';

const wb = XLSX.read(fs.readFileSync('Book1_With_Images.xlsx'), { type: 'buffer' });
const records = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

let withImage = 0;
let withoutImage = 0;
const samplesWithImage = [];
const samplesWithout = [];

records.forEach(r => {
  const img = r['Image_1'] || r['Image 1 (Main)'];
  if (img && typeof img === 'string' && img.trim().length > 0) {
    withImage++;
    if (samplesWithImage.length < 5) samplesWithImage.push({ sku: r['SKU'], name: r['Product'], img });
  } else {
    withoutImage++;
    if (samplesWithout.length < 5) samplesWithout.push({ sku: r['SKU'], name: r['Product'] });
  }
});

console.log(`Total records: ${records.length}`);
console.log(`With Image_1: ${withImage}`);
console.log(`Without Image_1: ${withoutImage}`);
console.log('Sample with images:', samplesWithImage);
console.log('Sample without:', samplesWithout);
