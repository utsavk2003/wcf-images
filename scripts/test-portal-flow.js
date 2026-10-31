import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';

async function testFullDownload() {
  const downloadDir = path.resolve('./downloads');
  if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    acceptDownloads: true,
  });
  const page = await context.newPage();

  console.log('Stage 1: Connecting to Wonderchef...');
  await page.goto('http://apps.wonderchef.in:81/Distributor/Login.html', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  console.log('Stage 2: Logging in...');
  await page.fill('input[name="username"]', 'F00530');
  await page.fill('input[name="pwd"]', 'HFLP6003');

  await Promise.all([
    page.waitForURL(/Distributor\.html/, { timeout: 30000 }),
    page.click('#btnlogin'),
  ]);

  // Wait for initial dashboard load
  await page.waitForTimeout(2500);

  // Dismiss any popups that intercept clicks
  await page.evaluate(() => {
    const modal = document.querySelector('#pageload-model');
    if (modal) {
      modal.classList.remove('in');
      modal.style.display = 'none';
    }
    document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
    document.body.classList.remove('modal-open');
  });

  console.log('Stage 3: Opening Inventory Manager...');
  await page.locator('a:has-text("Inventory Manager")').first().click();

  // Wait for table to load
  await page.waitForSelector('table.table-bordered', { timeout: 20000 });
  await page.waitForTimeout(2000);

  console.log('Stage 4: Changing pagination to 500 records...');
  const paginationInput = page.locator('input[ng-model="ItemsperPage"]');
  await paginationInput.fill('500');
  // Dispatch input event for AngularJS
  await paginationInput.dispatchEvent('input');
  await paginationInput.dispatchEvent('change');

  // Wait for table rows to render
  await page.waitForTimeout(3000);
  const rowCount = await page.$$eval('table.table-bordered tr', trs => trs.length);
  console.log(`Rendered rows in table: ${rowCount}`);

  console.log('Stage 5: Downloading Excel...');
  const excelBtn = page.locator('img[ng-click="SOWardExportToExcel()"], img[src*="excel"]');
  await excelBtn.scrollIntoViewIfNeeded();

  // Listen for Playwright download event
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    excelBtn.click(),
  ]);

  const suggestedFilename = download.suggestedFilename() || 'ProductMaster.xls';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const savedFilename = `Wonderchef_Inventory_${timestamp}.xls`;
  const savedPath = path.join(downloadDir, savedFilename);

  await download.saveAs(savedPath);
  console.log(`Excel saved to: ${savedPath}`);

  console.log('Stage 6: Validating Excel...');
  const stats = fs.statSync(savedPath);
  console.log(`File size: ${stats.size} bytes`);

  if (stats.size === 0) {
    throw new Error('Downloaded Excel file is empty');
  }

  // Parse workbook
  const workbook = XLSX.readFile(savedPath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(sheet);

  console.log(`Sheet name: ${sheetName}`);
  console.log(`Parsed records count: ${data.length}`);
  console.log('First 2 records:', JSON.stringify(data.slice(0, 2), null, 2));

  if (data.length === 0) {
    throw new Error('Excel workbook has 0 data records');
  }

  console.log('Stage 7: Inventory sync completed successfully!');

  await browser.close();
}

testFullDownload().catch(err => {
  console.error('Download workflow failed:', err);
  process.exit(1);
});
