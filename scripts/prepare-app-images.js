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

async function main() {
  const startTime = Date.now();
  const rootDir = path.resolve('product_images');
  const targetDir = path.resolve('public', 'products');

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const excelPath = path.resolve('Wonderchef_401_Products_With_Images.xlsx');
  const buf = fs.readFileSync(excelPath);
  const wb = XLSX.read(buf, { type: 'buffer' });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

  console.log(`Preparing web-optimized branded images for ${rows.length} products...`);
  console.log(`Target Directory: ${targetDir}`);

  let successCount = 0;
  let failCount = 0;
  let totalBytes = 0;

  const CONCURRENCY = 18;
  let index = 0;

  async function worker() {
    while (true) {
      const i = index++;
      if (i >= rows.length) break;

      const row = rows[i];
      const sku = String(row.SKU).trim();
      const rawName = String(row.Product).trim();

      let folderName = sanitizeFolderName(rawName);
      if (sku === '63152432') {
        folderName = 'Wonderchef Turbo Chopper (63152432)';
      }

      const folderPath = path.join(rootDir, folderName);
      const destFile = path.join(targetDir, `${sku}.jpg`);

      let srcFile = null;
      if (fs.existsSync(folderPath)) {
        const files = fs.readdirSync(folderPath);
        const f1 = files.find(f => /^image_0?1\.(jpg|jpeg|png|webp)$/i.test(f));
        if (f1) srcFile = path.join(folderPath, f1);
      }

      if (!srcFile) {
        console.error(`Missing source image for SKU ${sku} in ${folderName}`);
        failCount++;
        continue;
      }

      try {
        const optimizedBuffer = await sharp(srcFile)
          .resize(1080, 1080, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 86, mozjpeg: true })
          .toBuffer();

        fs.writeFileSync(destFile, optimizedBuffer);
        totalBytes += optimizedBuffer.length;
        successCount++;
      } catch (err) {
        console.error(`Error processing SKU ${sku}:`, err.message);
        failCount++;
      }

      if ((successCount + failCount) % 50 === 0 || (successCount + failCount) === rows.length) {
        console.log(`[${successCount + failCount}/${rows.length}] Optimized (Size so far: ${(totalBytes / (1024*1024)).toFixed(1)} MB)...`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(`\n========================================`);
  console.log(`IMAGE PREPARATION COMPLETE!`);
  console.log(`Successfully Generated: ${successCount} web-optimized images in public/products/`);
  console.log(`Total App Image Assets Size: ${totalMB} MB (Average: ${(totalBytes/successCount/1024).toFixed(0)} KB per image)`);
  console.log(`Failed: ${failCount}`);
  console.log(`Elapsed Time: ${elapsed} seconds`);
  console.log(`========================================\n`);

  // Update src/data/seedProducts.json
  console.log('Updating src/data/seedProducts.json with local branded images...');
  const seedProducts = JSON.parse(fs.readFileSync('src/data/seedProducts.json', 'utf8'));

  const updatedSeed = seedProducts.map(sp => {
    const sku = String(sp.sku).trim();
    const localPrimary = `/products/${sku}.jpg`;
    
    // Existing additional angles
    let existingOtherImages = [];
    if (Array.isArray(sp.images)) {
      // Keep any images from index 1 onwards
      existingOtherImages = sp.images.filter(img => !img.startsWith('/products/'));
      if (existingOtherImages.length > 0 && existingOtherImages[0] === sp.primaryImage) {
        existingOtherImages = existingOtherImages.slice(1);
      }
    }

    return {
      ...sp,
      primaryImage: localPrimary,
      images: [localPrimary, ...existingOtherImages]
    };
  });

  fs.writeFileSync('src/data/seedProducts.json', JSON.stringify(updatedSeed, null, 2), 'utf8');
  console.log(`Updated seedProducts.json (${updatedSeed.length} products).`);
}

main().catch(console.error);
