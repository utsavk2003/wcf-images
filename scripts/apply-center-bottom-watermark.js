import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';

function sanitizeFolderName(name) {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');
}

function createBadgeSvg(scale) {
  const cardWidth = Math.round(660 * scale);
  const cardHeight = Math.round(162 * scale);
  const cornerRadius = Math.round(24 * scale);
  const titleSize = Math.round(38 * scale);
  const phoneSize = Math.round(33 * scale);

  return `
  <svg width="${cardWidth}" height="${cardHeight}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="wcfRed" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#be123c"/>
        <stop offset="45%" stop-color="#c8102e"/>
        <stop offset="100%" stop-color="#881337"/>
      </linearGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="${8 * scale}" stdDeviation="${12 * scale}" flood-color="#000000" flood-opacity="0.32"/>
      </filter>
    </defs>

    <!-- Outer Card with Shadow -->
    <rect x="${6 * scale}" y="${6 * scale}" width="${cardWidth - 12 * scale}" height="${cardHeight - 12 * scale}" 
          rx="${cornerRadius}" ry="${cornerRadius}" 
          fill="url(#wcfRed)" 
          stroke="#fffbeb" stroke-width="${3.5 * scale}" 
          filter="url(#shadow)"/>

    <!-- Subtle inner golden/cream pinstripe border -->
    <rect x="${12 * scale}" y="${12 * scale}" width="${cardWidth - 24 * scale}" height="${cardHeight - 24 * scale}" 
          rx="${cornerRadius - 5 * scale}" ry="${cornerRadius - 5 * scale}" 
          fill="none" 
          stroke="#fef3c7" stroke-width="${1.2 * scale}" stroke-opacity="0.45"/>

    <!-- Top decorative accent dot -->
    <circle cx="${cardWidth / 2}" cy="${22 * scale}" r="${2.5 * scale}" fill="#fef3c7"/>

    <!-- Brand Name: DG ENTERPRISE -->
    <text x="${cardWidth / 2}" y="${65 * scale}" 
          text-anchor="middle"
          font-family="Arial, Helvetica, sans-serif" 
          font-size="${titleSize}" font-weight="900" fill="#fffdf7" letter-spacing="${2.2 * scale}">
      DG ENTERPRISE
    </text>

    <!-- Cream decorative divider with diamond -->
    <line x1="${cardWidth * 0.16}" y1="${84 * scale}" x2="${cardWidth * 0.44}" y2="${84 * scale}" 
          stroke="#fef3c7" stroke-width="${1.5 * scale}" stroke-opacity="0.6"/>
    <polygon points="${cardWidth / 2},${80 * scale} ${cardWidth / 2 + 5 * scale},${84 * scale} ${cardWidth / 2},${88 * scale} ${cardWidth / 2 - 5 * scale},${84 * scale}" fill="#fef3c7"/>
    <line x1="${cardWidth * 0.56}" y1="${84 * scale}" x2="${cardWidth * 0.84}" y2="${84 * scale}" 
          stroke="#fef3c7" stroke-width="${1.5 * scale}" stroke-opacity="0.6"/>

    <!-- Phone Icon & Number in Rich Cream -->
    <g transform="translate(${cardWidth / 2 - 145 * scale}, ${103 * scale}) scale(${scale * 1.4})">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" 
            fill="#fef08a"/>
    </g>

    <text x="${cardWidth / 2 + 15 * scale}" y="${133 * scale}" 
          text-anchor="middle"
          font-family="Arial, Helvetica, sans-serif" 
          font-size="${phoneSize}" font-weight="800" fill="#fef9c3" letter-spacing="${1.8 * scale}">
      9229656003
    </text>
  </svg>`;
}

async function processProduct(row, rootDir) {
  const rawName = String(row['Product']).trim();
  let folderName = sanitizeFolderName(rawName);

  // Handle the specific Turbo Chopper collision
  if (String(row.SKU) === '63152432') {
    folderName = 'Wonderchef Turbo Chopper (63152432)';
  }

  const folderPath = path.join(rootDir, folderName);
  if (!fs.existsSync(folderPath)) {
    return { success: false, reason: `Folder not found: ${folderName}` };
  }

  const files = fs.readdirSync(folderPath);
  const firstFile = files.find(f => /^image_0?1\.(jpg|jpeg|png|webp)$/i.test(f)) || 'image_01.jpg';
  const targetPath = path.join(folderPath, firstFile);
  const tempPath = path.join(folderPath, `temp_branding_${firstFile}`);

  const cleanUrl = row['Image_1'] || (row['All_Images_List'] ? String(row['All_Images_List']).split(' ; ')[0] : null);
  if (!cleanUrl) {
    return { success: false, reason: 'No Image_1 URL available' };
  }

  try {
    // 1. Fetch pristine original image from CDN (clean, no prior watermark)
    let imageBuffer;
    try {
      const res = await fetch(cleanUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      imageBuffer = Buffer.from(await res.arrayBuffer());
    } catch (fetchErr) {
      // Fallback: read existing file from disk
      imageBuffer = fs.readFileSync(targetPath);
    }

    const metadata = await sharp(imageBuffer).metadata();
    const width = metadata.width || 1200;
    const height = metadata.height || 1200;
    const scale = width / 1200;

    const cardWidth = Math.round(660 * scale);
    const cardHeight = Math.round(162 * scale);
    const left = Math.round((width - cardWidth) / 2); // Center horizontally
    const top = Math.round(height - cardHeight - 36 * scale); // Center bottom

    const svgBadge = createBadgeSvg(scale);

    let pipeline = sharp(imageBuffer).composite([
      {
        input: Buffer.from(svgBadge),
        top,
        left,
      }
    ]);

    if (firstFile.endsWith('.png')) {
      pipeline = pipeline.png({ quality: 94 });
    } else {
      pipeline = pipeline.jpeg({ quality: 94 });
    }

    await pipeline.toFile(tempPath);

    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    fs.renameSync(tempPath, targetPath);

    return { success: true, folder: folderName, file: firstFile };
  } catch (err) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    return { success: false, error: err.message, folder: folderName };
  }
}

async function main() {
  const startTime = Date.now();
  const rootDir = path.resolve('product_images');

  const excelPath = path.resolve('Wonderchef_401_Products_With_Images.xlsx');
  const buf = fs.readFileSync(excelPath);
  const wb = XLSX.read(buf, { type: 'buffer' });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

  console.log(`Starting Center-Bottom Wonderchef Red & Cream branding on ${rows.length} products...`);

  const CONCURRENCY = 18;
  let successCount = 0;
  let failCount = 0;
  const failures = [];
  let index = 0;

  async function worker() {
    while (true) {
      const i = index++;
      if (i >= rows.length) break;

      const row = rows[i];
      const res = await processProduct(row, rootDir);

      if (res.success) {
        successCount++;
      } else {
        failCount++;
        failures.push({ sku: row.SKU, name: row.Product, error: res.error || res.reason });
      }

      if ((successCount + failCount) % 50 === 0 || (successCount + failCount) === rows.length) {
        console.log(`[${successCount + failCount}/${rows.length}] Processed... (Success: ${successCount}, Failed: ${failCount})`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n========================================`);
  console.log(`CENTER-BOTTOM BRANDING COMPLETE!`);
  console.log(`Total Products: ${rows.length}`);
  console.log(`Successfully Branded: ${successCount}`);
  console.log(`Failed: ${failCount}`);
  console.log(`Elapsed Time: ${elapsed} seconds`);
  console.log(`========================================`);

  if (failures.length > 0) {
    console.error('Failures encountered:', failures);
  }
}

main().catch(console.error);
