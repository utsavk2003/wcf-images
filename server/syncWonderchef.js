import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';

/**
 * Stages of the inventory sync process
 */
export const SYNC_STAGES = [
  { id: 1, label: 'Connecting to Wonderchef...' },
  { id: 2, label: 'Logging in...' },
  { id: 3, label: 'Opening Inventory Manager...' },
  { id: 4, label: 'Loading 500 records...' },
  { id: 5, label: 'Downloading Excel...' },
  { id: 6, label: 'Validating Excel...' },
  { id: 7, label: 'Inventory sync completed.' },
];

/**
 * Executes the complete automated Wonderchef inventory download
 * 
 * @param {Object} options
 * @param {string} [options.username] Distributor Code (default: env.WONDERCHEF_USERNAME)
 * @param {string} [options.password] Password (default: env.WONDERCHEF_PASSWORD)
 * @param {string} [options.downloadDir] Destination directory for downloaded Excel files
 * @param {boolean} [options.headless] Run browser headless (default: true)
 * @param {Function} [options.onProgress] Callback receiving (stageId, message, details)
 */
export async function syncWonderchefInventory(options = {}) {
  const username = options.username || process.env.WONDERCHEF_USERNAME;
  const password = options.password || process.env.WONDERCHEF_PASSWORD;
  const downloadDir = options.downloadDir || path.resolve('./downloads');
  const headless = options.headless !== undefined ? options.headless : true;
  const onProgress = options.onProgress || (() => {});

  if (!username || !password) {
    throw new Error('Distributor credentials (WONDERCHEF_USERNAME and WONDERCHEF_PASSWORD) are not configured.');
  }

  if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
  }

  let browser = null;

  try {
    // -------------------------------------------------------------------------
    // Stage 1: Connecting to Wonderchef...
    // -------------------------------------------------------------------------
    onProgress(1, 'Connecting to Wonderchef...', { url: 'http://apps.wonderchef.in:81/Distributor/Login.html' });

    browser = await chromium.launch({
      headless,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const context = await browser.newContext({
      acceptDownloads: true,
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    });

    const page = await context.newPage();
    page.setDefaultTimeout(30000);

    try {
      await page.goto('http://apps.wonderchef.in:81/Distributor/Login.html', {
        waitUntil: 'networkidle',
        timeout: 25000,
      });
    } catch (navErr) {
      throw new Error(`Unable to reach Wonderchef Portal (network timeout): ${navErr.message}`);
    }

    // -------------------------------------------------------------------------
    // Stage 2: Logging in...
    // -------------------------------------------------------------------------
    onProgress(2, 'Logging in...', { username });

    await page.waitForSelector('input[name="username"]', { state: 'visible', timeout: 10000 });
    await page.fill('input[name="username"]', username);
    await page.fill('input[name="pwd"]', password);

    // Click submit and wait for navigation or login error
    const [loginResult] = await Promise.allSettled([
      page.waitForURL(/Distributor\.html/, { timeout: 20000 }),
      page.click('#btnlogin'),
    ]);

    if (loginResult.status === 'rejected') {
      // Check for alertify error or validation message
      const alertMsg = await page.evaluate(() => {
        const alertBox = document.querySelector('.alertify-message, .alertify-inner, .validation_info');
        return alertBox ? alertBox.innerText.trim() : null;
      });

      if (alertMsg) {
        throw new Error(`Login rejected by portal: ${alertMsg}`);
      }

      throw new Error('Login failed: Invalid distributor credentials or portal response timeout.');
    }

    // Wait for AngularJS dashboard to initialize
    await page.waitForTimeout(2500);

    // Dismiss any announcement / popup modals that intercept clicks
    await page.evaluate(() => {
      const modal = document.querySelector('#pageload-model');
      if (modal) {
        modal.classList.remove('in');
        modal.style.display = 'none';
      }
      document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
      document.body.classList.remove('modal-open');
    });

    // -------------------------------------------------------------------------
    // Stage 3: Opening Inventory Manager...
    // -------------------------------------------------------------------------
    onProgress(3, 'Opening Inventory Manager...', { menu: 'Inventory Manager' });

    const invMenu = page.locator('a:has-text("Inventory Manager")').first();
    await invMenu.waitFor({ state: 'attached', timeout: 15000 });
    await invMenu.click({ force: true });

    // Wait for Product Master table to render
    try {
      await page.waitForSelector('table.table-bordered', { state: 'visible', timeout: 25000 });
    } catch (tblErr) {
      // Direct angular route fallback if click failed to navigate
      await page.goto('http://apps.wonderchef.in:81/Distributor/Distributor.html#/41', {
        waitUntil: 'networkidle',
        timeout: 20000,
      });
      await page.waitForSelector('table.table-bordered', { state: 'visible', timeout: 20000 });
    }

    await page.waitForTimeout(2000);

    // -------------------------------------------------------------------------
    // Stage 4: Loading 500 records...
    // -------------------------------------------------------------------------
    onProgress(4, 'Loading 500 records...', { recordsPerPage: 500 });

    const paginationInput = page.locator('input[ng-model="ItemsperPage"]');
    await paginationInput.waitFor({ state: 'visible', timeout: 10000 });
    await paginationInput.fill('500');
    await paginationInput.dispatchEvent('input');
    await paginationInput.dispatchEvent('change');

    // Wait for the table rows to populate (approx 400+ rows)
    await page.waitForTimeout(3000);
    const initialRows = await page.$$eval('table.table-bordered tr', trs => trs.length);
    
    // Ensure we have loaded more than the default 10 records
    if (initialRows <= 12) {
      // Wait up to another 5 seconds for angular digest
      await page.waitForTimeout(3000);
    }
    const finalRowCount = await page.$$eval('table.table-bordered tr', trs => trs.length);

    // -------------------------------------------------------------------------
    // Stage 5: Downloading Excel...
    // -------------------------------------------------------------------------
    onProgress(5, 'Downloading Excel...', { rowCount: finalRowCount - 1 });

    const excelBtn = page.locator('img[ng-click="SOWardExportToExcel()"], img[src*="excel"]');
    await excelBtn.scrollIntoViewIfNeeded();

    // Setup download listener before clicking
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 35000 }),
      excelBtn.click(),
    ]);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `Wonderchef_Inventory_${timestamp}.xls`;
    const savedPath = path.join(downloadDir, filename);

    await download.saveAs(savedPath);

    // -------------------------------------------------------------------------
    // Stage 6: Validating Excel...
    // -------------------------------------------------------------------------
    onProgress(6, 'Validating Excel...', { filename, path: savedPath });

    if (!fs.existsSync(savedPath)) {
      throw new Error(`Downloaded file not found at ${savedPath}`);
    }

    const stat = fs.statSync(savedPath);
    if (stat.size === 0) {
      throw new Error('Downloaded file size is 0 bytes.');
    }

    // Read and parse with SheetJS
    const fileBuffer = fs.readFileSync(savedPath);
    const workbook = XLSX.read(fileBuffer, { type: 'buffer' });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error('Excel workbook contains no sheets.');
    }

    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const records = XLSX.utils.sheet_to_json(sheet);

    if (records.length === 0) {
      throw new Error('Excel file contains 0 product records.');
    }

    // -------------------------------------------------------------------------
    // Stage 7: Inventory sync completed.
    // -------------------------------------------------------------------------
    const summary = {
      success: true,
      filename,
      filepath: savedPath,
      fileSize: stat.size,
      recordCount: records.length,
      timestamp: new Date().toISOString(),
      sample: records.slice(0, 3),
      records: records,
    };

    onProgress(7, 'Inventory sync completed.', summary);

    return summary;
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch (closeErr) {
        console.warn('Error closing browser:', closeErr);
      }
    }
  }
}
