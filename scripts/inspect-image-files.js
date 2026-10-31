import * as XLSX from 'xlsx';
import * as fs from 'fs';

const files = [
  'Book1_With_Images.xlsx',
  'Wonderchef_401_Products_With_Images.xlsx',
  'Wonderchef_All_Products_Catalog.xlsx',
];

for (const f of files) {
  if (fs.existsSync(f)) {
    console.log(`\n=================== FILE: ${f} ===================`);
    const wb = XLSX.read(fs.readFileSync(f), { type: 'buffer' });
    console.log('Sheets:', wb.SheetNames);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const records = XLSX.utils.sheet_to_json(sheet);
    console.log('Record count:', records.length);
    if (records.length > 0) {
      console.log('Keys:', Object.keys(records[0]));
      console.log('Sample record 0:', JSON.stringify(records[0], null, 2));
      console.log('Sample record 1:', JSON.stringify(records[1], null, 2));
    }
  }
}
