import * as XLSX from 'xlsx';
import * as fs from 'fs';

const buf = fs.readFileSync('Book1.xlsx');
const wb = XLSX.read(buf, { type: 'buffer' });
const records = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

let missingMop = 0, missingDistributor = 0, missingMember = 0, withRemarks = 0;
const sampleWithRemarks = [];

records.forEach(r => {
  if (r['MOP'] === undefined || r['MOP'] === null || r['MOP'] === '') missingMop++;
  if (r['DistributorAmount'] === undefined || r['DistributorAmount'] === null) missingDistributor++;
  if (r['MemberAmount'] === undefined || r['MemberAmount'] === null) missingMember++;
  if (r['Remarks']) {
    withRemarks++;
    if (sampleWithRemarks.length < 5) sampleWithRemarks.push({ sku: r['SKU'], remarks: r['Remarks'] });
  }
});

console.log({
  missingMop,
  missingDistributor,
  missingMember,
  withRemarks,
  sampleWithRemarks
});
