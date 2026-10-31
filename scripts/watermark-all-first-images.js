import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

function createBadgeSvg(scale) {
  const cardWidth = Math.round(410 * scale);
  const cardHeight = Math.round(112 * scale);
  const cornerRadius = Math.round(16 * scale);
  const titleSize = Math.round(26 * scale);
  const phoneSize = Math.round(23 * scale);

  return `
  <svg width="${cardWidth}" height="${cardHeight}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f172a" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#1e293b" stop-opacity="0.95"/>
      </linearGradient>
      <linearGradient id="redAccent" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#e11d48"/>
        <stop offset="100%" stop-color="#f43f5e"/>
      </linearGradient>
      <filter id="shadow" x="-10%" y="-10%" width="125%" height="135%">
        <feDropShadow dx="0" dy="${4 * scale}" stdDeviation="${6 * scale}" flood-color="#000000" flood-opacity="0.3"/>
      </filter>
    </defs>

    <!-- Main Card Body -->
    <rect x="${4 * scale}" y="${4 * scale}" width="${cardWidth - 8 * scale}" height="${cardHeight - 8 * scale}" 
          rx="${cornerRadius}" ry="${cornerRadius}" 
          fill="url(#cardGrad)" stroke="#334155" stroke-width="${1.5 * scale}" filter="url(#shadow)"/>
    
    <!-- Top red accent bar -->
    <rect x="${4 * scale + cornerRadius}" y="${4 * scale}" width="${cardWidth - 8 * scale - 2 * cornerRadius}" height="${4 * scale}" fill="url(#redAccent)" rx="${2 * scale}"/>

    <!-- Left accent pill -->
    <rect x="${20 * scale}" y="${26 * scale}" width="${6 * scale}" height="${26 * scale}" rx="${3 * scale}" fill="url(#redAccent)"/>

    <!-- Company Name -->
    <text x="${34 * scale}" y="${47 * scale}" 
          font-family="Arial, Helvetica, sans-serif" 
          font-size="${titleSize}" font-weight="900" fill="#ffffff" letter-spacing="1">
      DG ENTERPRISE
    </text>

    <!-- Phone Icon & Number -->
    <g transform="translate(${22 * scale}, ${64 * scale}) scale(${scale * 1.1})">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" 
            fill="#38bdf8"/>
    </g>

    <text x="${56 * scale}" y="${87 * scale}" 
          font-family="Arial, Helvetica, sans-serif" 
          font-size="${phoneSize}" font-weight="700" fill="#f8fafc" letter-spacing="0.8">
      9229656003
    </text>
  </svg>`;
}

async function watermarkFolder(folderPath) {
  const files = fs.readdirSync(folderPath);
  const firstFile = files.find(f => /^image_0?1\.(jpg|jpeg|png|webp)$/i.test(f));
  if (!firstFile) return { success: false, reason: 'No image_01 found' };

  const inputPath = path.join(folderPath, firstFile);
  const tempPath = path.join(folderPath, `temp_branded_${firstFile}`);

  try {
    const metadata = await sharp(inputPath).metadata();
    const width = metadata.width || 1200;
    const scale = width / 1200;
    const padding = Math.round(36 * scale);

    const svgBadge = createBadgeSvg(scale);

    let pipeline = sharp(inputPath).composite([
      {
        input: Buffer.from(svgBadge),
        top: padding,
        left: padding,
      }
    ]);

    if (firstFile.endsWith('.png')) {
      pipeline = pipeline.png({ quality: 92 });
    } else {
      pipeline = pipeline.jpeg({ quality: 92 });
    }

    await pipeline.toFile(tempPath);

    // Atomically replace original
    fs.unlinkSync(inputPath);
    fs.renameSync(tempPath, inputPath);

    return { success: true, file: firstFile };
  } catch (err) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    return { success: false, error: err.message, file: firstFile };
  }
}

async function main() {
  const root = path.resolve('product_images');
  const folders = fs.readdirSync(root).filter(f => fs.statSync(path.join(root, f)).isDirectory());

  console.log(`Starting watermarking for ${folders.length} products...`);
  const startTime = Date.now();

  let successCount = 0;
  let failCount = 0;
  const failures = [];

  // Concurrency pool of 16
  const CONCURRENCY = 16;
  let index = 0;

  async function worker() {
    while (true) {
      const i = index++;
      if (i >= folders.length) break;

      const folderName = folders[i];
      const folderPath = path.join(root, folderName);
      const res = await watermarkFolder(folderPath);

      if (res.success) {
        successCount++;
      } else {
        failCount++;
        failures.push({ folder: folderName, error: res.error || res.reason });
      }

      if ((successCount + failCount) % 50 === 0 || (successCount + failCount) === folders.length) {
        console.log(`[${successCount + failCount}/${folders.length}] Processed... (Success: ${successCount}, Failed: ${failCount})`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n========================================`);
  console.log(`WATERMARKING COMPLETE!`);
  console.log(`Total Products Processed: ${folders.length}`);
  console.log(`Successfully Watermarked: ${successCount}`);
  console.log(`Failed: ${failCount}`);
  console.log(`Elapsed Time: ${elapsed} seconds`);
  console.log(`========================================`);

  if (failures.length > 0) {
    console.error('Failures encountered:', failures);
  }
}

main().catch(console.error);
