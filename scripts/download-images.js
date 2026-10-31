import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';

// Sanitize folder names for Windows file systems
function sanitizeFolderName(name) {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_') // Replace illegal Windows characters
    .replace(/\s+/g, ' ')                  // Normalize whitespace
    .trim()
    .replace(/[. ]+$/, '');                // Remove trailing dots and spaces
}

function getExtension(url) {
  try {
    const pathname = new URL(url).pathname;
    const ext = path.extname(pathname).toLowerCase();
    if (ext === '.png' || ext === '.webp' || ext === '.jpeg' || ext === '.jpg' || ext === '.gif') {
      return ext === '.jpeg' ? '.jpg' : ext;
    }
  } catch (e) {}
  return '.jpg';
}

async function downloadFileWithRetry(url, destPath, retries = 3) {
  // If file already exists and has size > 0, skip
  if (fs.existsSync(destPath)) {
    try {
      const stat = fs.statSync(destPath);
      if (stat.size > 0) {
        return { success: true, skipped: true, bytes: stat.size };
      }
    } catch (e) {}
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000); // 20s timeout

      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(destPath, buffer);
      return { success: true, skipped: false, bytes: buffer.length };
    } catch (err) {
      if (attempt === retries) {
        return { success: false, error: err.message };
      }
      // Wait before retry
      await new Promise(r => setTimeout(r, attempt * 1000));
    }
  }
  return { success: false, error: 'Max retries exceeded' };
}

async function main() {
  const startTime = Date.now();
  const rootDir = path.resolve('product_images');

  if (!fs.existsSync(rootDir)) {
    fs.mkdirSync(rootDir, { recursive: true });
  }

  const excelPath = path.resolve('Wonderchef_401_Products_With_Images.xlsx');
  const buf = fs.readFileSync(excelPath);
  const wb = XLSX.read(buf, { type: 'buffer' });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

  console.log(`Starting download for ${rows.length} products...`);
  console.log(`Target Directory: ${rootDir}\n`);

  // Build task queue
  const downloadTasks = [];
  const productFolders = new Set();

  rows.forEach((row, productIdx) => {
    const rawName = String(row['Product'] || `Product_${productIdx + 1}`).trim();
    const folderName = sanitizeFolderName(rawName);
    const productFolderPath = path.join(rootDir, folderName);
    productFolders.add(productFolderPath);

    if (!fs.existsSync(productFolderPath)) {
      fs.mkdirSync(productFolderPath, { recursive: true });
    }

    const rawList = row['All_Images_List'] ? String(row['All_Images_List']) : '';
    const urls = [...new Set(rawList.split(' ; ').map(s => s.trim()).filter(Boolean))];

    urls.forEach((url, imgIdx) => {
      const ext = getExtension(url);
      const paddedIdx = String(imgIdx + 1).padStart(2, '0');
      const filename = `image_${paddedIdx}${ext}`;
      const destPath = path.join(productFolderPath, filename);

      downloadTasks.push({
        productName: rawName,
        folderName,
        url,
        destPath,
        imgIdx: imgIdx + 1,
        totalForProduct: urls.length
      });
    });
  });

  const totalTasks = downloadTasks.length;
  console.log(`Created ${productFolders.size} product folders.`);
  console.log(`Total images to download: ${totalTasks}\n`);

  // Concurrent worker pool
  const CONCURRENCY = 18;
  let completedCount = 0;
  let successCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  let totalBytes = 0;
  const failedTasks = [];

  let taskIndex = 0;

  async function worker(workerId) {
    while (true) {
      const currentIndex = taskIndex++;
      if (currentIndex >= totalTasks) break;

      const task = downloadTasks[currentIndex];
      const res = await downloadFileWithRetry(task.url, task.destPath);

      completedCount++;
      if (res.success) {
        successCount++;
        totalBytes += res.bytes || 0;
        if (res.skipped) skippedCount++;
      } else {
        failedCount++;
        failedTasks.push({ ...task, error: res.error });
      }

      if (completedCount % 100 === 0 || completedCount === totalTasks) {
        const percent = ((completedCount / totalTasks) * 100).toFixed(1);
        const mb = (totalBytes / (1024 * 1024)).toFixed(1);
        const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(0);
        console.log(`[${completedCount}/${totalTasks}] ${percent}% | Success: ${successCount} | Failed: ${failedCount} | Downloaded: ${mb} MB | Time: ${elapsedSec}s`);
      }
    }
  }

  const workers = Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1));
  await Promise.all(workers);

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);

  console.log(`\n========================================`);
  console.log(`DOWNLOAD COMPLETE!`);
  console.log(`Total Products Folders: ${productFolders.size}`);
  console.log(`Total Images Processed: ${completedCount}`);
  console.log(`Successfully Downloaded: ${successCount} (${skippedCount} already existed)`);
  console.log(`Failed Downloads: ${failedCount}`);
  console.log(`Total Data Size: ${totalMB} MB`);
  console.log(`Total Elapsed Time: ${durationSec} seconds`);
  console.log(`Root Folder: ${rootDir}`);
  console.log(`========================================\n`);

  if (failedTasks.length > 0) {
    console.log(`Retrying ${failedTasks.length} failed images with single connection...`);
    let reSuccess = 0;
    for (const task of failedTasks) {
      const res = await downloadFileWithRetry(task.url, task.destPath, 5);
      if (res.success) {
        reSuccess++;
        totalBytes += res.bytes || 0;
      } else {
        console.error(`Persistent failure: [${task.productName}] ${task.url} -> ${res.error}`);
      }
    }
    console.log(`Retry recovered: ${reSuccess} / ${failedTasks.length}`);
  }
}

main().catch(err => {
  console.error('Fatal error in downloader:', err);
  process.exit(1);
});
