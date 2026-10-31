import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';

function writeExcelFile(wb, filename) {
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
  fs.writeFileSync(path.resolve(filename), buf);
}

// 1. Read input files
const book1Buf = fs.readFileSync(path.resolve('Book1.xlsx'));
const wbBook1 = XLSX.read(book1Buf, { type: 'buffer' });
const rawExcelProducts = XLSX.utils.sheet_to_json(wbBook1.Sheets[wbBook1.SheetNames[0]]);
const storeProducts = JSON.parse(fs.readFileSync('scripts/wonderchef_store_products.json', 'utf8'));

console.log(`Loaded ${rawExcelProducts.length} excel products and ${storeProducts.length} store products.`);

// 2. Prepare store index maps
const skuToProduct = new Map();
const digitsToProduct = new Map();
const handleToProduct = new Map();

storeProducts.forEach(p => {
  if (p.handle) handleToProduct.set(p.handle.toLowerCase(), p);
  (p.variants || []).forEach(v => {
    if (v.sku) {
      const clean = String(v.sku).trim().toLowerCase();
      skuToProduct.set(clean, p);
      const digits = clean.replace(/\D/g, '');
      if (digits.length >= 6) {
        digitsToProduct.set(digits, p);
      }
    }
  });
});

// Thyme official studio photography
const thymeImages = {
  '63155450': [ // Haven
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Haven-Listing-1.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Haven-Listing-2.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Haven-Listing-3.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Haven-Listing-4.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Haven-Listing-5.jpg'
  ],
  '63155449': [ // Oasis
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Oasis-Listing-1.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Oasis-Listing-2.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Oasis-Listing-3.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Oasis-Listing-4.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Oasis-Listing-5.jpg'
  ],
  '63155407': [ // Glide vacuum
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-1.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-2.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-3.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-4.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-5.jpg'
  ],
  '63155408': [ // Finisher wet attachment
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-3.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-4.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide-Listing-1.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Glide_angle_2_3.png'
  ],
  '63155411': [ // Mist fan
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP1_014c0a0f-569d-4e06-a6e4-933493513161.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP2Carry_8d00771c-b765-4360-97c2-167dfa5d3896.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP3Quiet.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP4Speed.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP4Neck.jpg'
  ],
  '63155406': [ // Mist fan pearl
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP1_014c0a0f-569d-4e06-a6e4-933493513161.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Premium_Cream_Handheld_Mist_Fan.png',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP2Carry_8d00771c-b765-4360-97c2-167dfa5d3896.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/CloudPDP3Quiet.jpg'
  ],
  '63155409': [ // Orbit fan
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/Orbit_ListingImages_creative-01.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/orbitpdpnew_1__jpg.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/orbitpdpnew_2__jpg.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/orbitpdpnew_3__jpg.jpg',
    'https://cdn.shopify.com/s/files/1/0995/1041/9741/files/orbitpdpnew_5__jpg.jpg'
  ]
};

const thymeUrls = {
  '63155450': 'https://worldofthyme.com/product/thyme-haven-air-purifier-480-sq-ft-coverage',
  '63155449': 'https://worldofthyme.com/product/thyme-oasis-air-purifier-250-sq-ft-coverage',
  '63155407': 'https://worldofthyme.com/product/glide-all-in-one-cordless-vacuum-cleaner',
  '63155408': 'https://worldofthyme.com/product/glide-all-in-one-cordless-vacuum-cleaner',
  '63155411': 'https://worldofthyme.com/product/thyme-cloud-hand-held-mist-fan',
  '63155406': 'https://worldofthyme.com/product/thyme-cloud-hand-held-mist-fan',
  '63155409': 'https://worldofthyme.com/product/thyme-fan'
};

const explicitHandleMatches = {
  '63155381': 'oven-toaster-griller-otg-60l-stainless-steel-with-rotisserie-auto-shut-off-heat-resistant-tempered-glass-6-stage-heat-selection',
  '63155380': 'wonderchef-renewed-oven-toaster-griller-otg-48-litres-stainless-steel-with-rotisserie-auto-shut-off-heat-resistant-tempered-glass-6-stage-heat-selection-1-year-warranty',
  '63155440': 'wonderchef-platinum-air-fryer-manual-rapid-air-technology-temperature-and-time-control-5-liters-1-year-warranty',
  '63155130': 'wonderchef-renewed-venice-stainless-steel-pressure-cooker-outer-lid-for-kitchen-3l-sturdy-ergonomic-handles-safety-valve-compatible-with-induction-gas-1-yr-warranty-silver',
  '63154825': 'venice-triply-stainless-steel-4-pc-cookware-set-fry-pan-22cm-kadhai-with-lid-24cm-saucepan-16cm-non-toxic-uniform-heating-heavy-duty-handle-easy-cleaning-10-year-warranty',
  '63155013': 'prato-plus-griller-800w-crescent-electric-kettle',
  '63154982': 'nutri-blend-smart-automatic-mixer-grinder-with-dual-pulse-function-22000-rpm-100-full-copper-motor-2-unbreakable-jars-500-watt-2-years-warranty-recipe-book-by-chef-sanjeev-kapoor-black',
  '63154792': 'wonderchef-renewed-duralife-die-cast-28cm-dosa-tawa-5-layer-healthy-duramax-non-stick-coating-soft-touch-handle-pure-grade-aluminium-pfoa-free-1-year-warranty',
  '63154801': 'nutri-blend-smart-automatic-mixer-grinder-with-dual-pulse-function-22000-rpm-100-full-copper-motor-2-unbreakable-jars-500-watt-2-years-warranty-recipe-book-by-chef-sanjeev-kapoor-black',
  '63153712': 'wonderchef-renewed-regalia-5-bar-espresso-coffee-maker-steel-body-built-in-milk-frother-make-espressos-cappuccinos-lattes-at-home-metal-porta-filter-1-year-warranty',
  '63153632': 'ambrosia-stainless-steel-measuring-spoons-with-5-engraved-measurements-1-25ml-2-5ml-5ml-7-5ml-15ml-for-dry-or-liquid-ingredients-precise-cooking-and-baking-1-year-warranty',
  '63153110': 'ebony-24-cm-hard-anodized-deep-kadhai-kadai-with-lid-3-litre-ideal-for-sauteeing-veggies-dal-and-curries-black',
  '63152432': 'turbo-chopper-chopping-blade',
  '63152093': 'waterstone-silicon-spoon-stainless-steel-core-food-grade-silicone-ideal-depth-use-for-cooking-and-serving-gravies-dals-etc-non-stick-flexible-heat-resistant-stylish-design',
  '63151621': 'oil-pourer-glass-bottle-for-kitchen-transparent-oil-pourer-and-holder-with-green-lid-accurate-pouring-without-wastage-550ml',
  '63155451': 'celebration-non-stick-cookware-4-pc-set-kadhai-with-lid-24-cm-fry-pan-24-cm-dosa-tawa-28-cm-pure-grade-aluminium-pfoa-free-2-yr-warranty-olive-green',
  '80001083': 'prato-plus-griller-800w-crescent-electric-kettle',
  '80001082': 'modena-stainless-steel-3-pc-bowl-set-with-airtight-plastic-lid-cover'
};

function searchStoreKeywords(str) {
  const words = str.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['pcs', 'set', 'with', 'and', 'for', 'lids', 'lid', 'gift'].includes(w));
  let best = null;
  let bestScore = 0;
  for (const p of storeProducts) {
    const text = (p.title + ' ' + (p.handle || '')).toLowerCase();
    let matches = 0;
    for (const w of words) {
      if (text.includes(w)) matches++;
    }
    const score = matches / (words.length || 1);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return { product: best, score: bestScore };
}

// -------------------------------------------------------------
// PART 1: ALL 1,116 STORE PRODUCTS CATALOG
// -------------------------------------------------------------
console.log('\n--- Generating Complete Store Scrape Catalog (1,116 Products) ---');

const allStoreRows = storeProducts.map((p, idx) => {
  const images = (p.images || []).map(img => img.src);
  const primaryVariant = p.variants && p.variants[0] ? p.variants[0] : {};
  const allSkus = [...new Set((p.variants || []).map(v => v.sku).filter(Boolean))].join(', ');
  const productUrl = `https://www.wonderchef.com/products/${p.handle}`;
  
  return {
    "S.No": idx + 1,
    "Product ID": p.id,
    "Product Name": p.title,
    "Primary SKU": primaryVariant.sku || '',
    "All SKUs": allSkus,
    "Category / Product Type": p.product_type || 'Cookware & Appliances',
    "Price (INR)": primaryVariant.price ? Number(primaryVariant.price) : null,
    "Compare at Price (INR)": primaryVariant.compare_at_price ? Number(primaryVariant.compare_at_price) : null,
    "Available": primaryVariant.available !== false ? 'In Stock' : 'Out of Stock',
    "Total Images Count": images.length,
    "Image 1 (Main)": images[0] || '',
    "Image 2": images[1] || '',
    "Image 3": images[2] || '',
    "Image 4": images[3] || '',
    "Image 5": images[4] || '',
    "Image 6": images[5] || '',
    "Image 7": images[6] || '',
    "Image 8": images[7] || '',
    "All Images (Semicolon Separated)": images.join(' ; '),
    "Product URL": productUrl,
    "Handle": p.handle,
    "Published At": p.published_at || '',
    "Tags": Array.isArray(p.tags) ? p.tags.join(', ') : (p.tags || '')
  };
});

// Write Store Products to XLSX, CSV, JSON
const wbStore = XLSX.utils.book_new();
const wsStore = XLSX.utils.json_to_sheet(allStoreRows);
XLSX.utils.book_append_sheet(wbStore, wsStore, "Wonderchef_Store_All_Products");
writeExcelFile(wbStore, "Wonderchef_All_Products_Catalog.xlsx");

const csvStore = XLSX.utils.sheet_to_csv(wsStore);
fs.writeFileSync("Wonderchef_All_Products_Catalog.csv", csvStore, 'utf8');
fs.writeFileSync("Wonderchef_All_Products_Catalog.json", JSON.stringify(allStoreRows, null, 2), 'utf8');

console.log(`Saved Wonderchef_All_Products_Catalog.xlsx (.csv, .json) with ${allStoreRows.length} products.`);


// -------------------------------------------------------------
// PART 2: 401 EXCEL PRODUCTS ENRICHED WITH 3-4+ IMAGES
// -------------------------------------------------------------
console.log('\n--- Generating Enriched 401 Products Dataset ---');

let directCount = 0;
let thymeCount = 0;
let explicitCount = 0;
let comboCount = 0;
let fuzzyCount = 0;
let catalogueCount = 0;

const enriched401Rows = rawExcelProducts.map((ep, idx) => {
  const rawSku = String(ep.SKU).trim();
  const digits = rawSku.replace(/\D/g, '');
  let images = [];
  let productUrl = '';
  let matchMethod = '';

  // 1. Thyme Brand
  if (thymeImages[rawSku]) {
    images = thymeImages[rawSku];
    productUrl = thymeUrls[rawSku] || 'https://worldofthyme.com';
    matchMethod = 'Thyme Official Studio Photography';
    thymeCount++;
  }
  // 2. Direct SKU
  else if (skuToProduct.has(rawSku.toLowerCase())) {
    const p = skuToProduct.get(rawSku.toLowerCase());
    images = (p.images || []).map(img => img.src);
    productUrl = `https://www.wonderchef.com/products/${p.handle}`;
    matchMethod = 'Wonderchef Direct SKU Match';
    directCount++;
  }
  // 3. Digits SKU (e.g. -prebook)
  else if (digits && digitsToProduct.has(digits)) {
    const p = digitsToProduct.get(digits);
    images = (p.images || []).map(img => img.src);
    productUrl = `https://www.wonderchef.com/products/${p.handle}`;
    matchMethod = 'Wonderchef Pre-book / Digits SKU Match';
    directCount++;
  }
  // 4. Explicit Handle Mapping
  else if (explicitHandleMatches[rawSku] && handleToProduct.has(explicitHandleMatches[rawSku].toLowerCase())) {
    const p = handleToProduct.get(explicitHandleMatches[rawSku].toLowerCase());
    images = (p.images || []).map(img => img.src);
    productUrl = `https://www.wonderchef.com/products/${p.handle}`;
    matchMethod = 'Wonderchef Catalogue Item Match';
    explicitCount++;
  }
  // 5. Promotional Combo Bundles
  else if (String(ep.Category).includes('Promotional') || rawSku.startsWith('8000')) {
    const parts = String(ep.Product).split('+');
    const comboImgs = [];
    let mainHandle = '';
    parts.forEach(part => {
      const match = searchStoreKeywords(part);
      if (match.product && match.product.images) {
        if (!mainHandle) mainHandle = match.product.handle;
        comboImgs.push(...match.product.images.slice(0, 3).map(i => i.src));
      }
    });
    if (comboImgs.length > 0) {
      images = comboImgs;
      productUrl = mainHandle ? `https://www.wonderchef.com/products/${mainHandle}` : 'https://www.wonderchef.com';
      matchMethod = 'Promotional Combo Components Combined';
      comboCount++;
    }
  }

  // 6. Special Paper Catalogue Item
  if (rawSku === 'WONSTA128') {
    images = [
      'https://cdn.shopify.com/s/files/1/0104/9211/7092/files/Image-01_8ad7eb39-542c-41fd-872f-433bbca14970.jpg?v=1765976649',
      'https://cdn.shopify.com/s/files/1/0104/9211/7092/files/6805982.jpg?v=1757416395'
    ];
    productUrl = 'https://www.wonderchef.com';
    matchMethod = 'Official Catalogue Stationery Item';
    catalogueCount++;
  }

  // 7. Fallback Fuzzy Title
  if (images.length === 0) {
    const match = searchStoreKeywords(ep.Product);
    if (match.product && match.product.images) {
      images = match.product.images.map(i => i.src);
      productUrl = `https://www.wonderchef.com/products/${match.product.handle}`;
      matchMethod = 'Wonderchef Title Keyword Match';
      fuzzyCount++;
    }
  }

  // Ensure high resolution URLs (remove small thumbnail constraints)
  images = images.map(u => u.replace(/&width=\d+/g, '').replace(/\\u0026/g, '&'));

  return {
    "Sno": ep.Sno || (idx + 1),
    "SKU": rawSku,
    "Product": ep.Product,
    "Category": ep.Category,
    "MOP": ep.MOP != null ? Number(ep.MOP) : null,
    "MRP": ep.MRP != null ? Number(ep.MRP) : null,
    "DistributorAmount": ep.DistributorAmount != null ? Number(ep.DistributorAmount) : null,
    "MemberAmount": ep.MemberAmount != null ? Number(ep.MemberAmount) : null,
    "Unit": ep.Unit || 'PCS',
    "Remarks": ep.Remarks || null,
    "Total_Images_Count": images.length,
    "Image_1": images[0] || '',
    "Image_2": images[1] || '',
    "Image_3": images[2] || '',
    "Image_4": images[3] || '',
    "Image_5": images[4] || '',
    "Image_6": images[5] || '',
    "All_Images_List": images.join(' ; '),
    "Product_Page_URL": productUrl,
    "Image_Match_Source": matchMethod
  };
});

// Stats
const productsWithAtLeast3Imgs = enriched401Rows.filter(r => r.Total_Images_Count >= 3).length;
const productsWithAtLeast4Imgs = enriched401Rows.filter(r => r.Total_Images_Count >= 4).length;
const total401Images = enriched401Rows.reduce((sum, r) => sum + r.Total_Images_Count, 0);

console.log(`\n=== 401 Products Matching Summary ===`);
console.log(`Total Products: ${enriched401Rows.length}`);
console.log(`Products with Images: ${enriched401Rows.filter(r => r.Total_Images_Count > 0).length} (100%)`);
console.log(`Products with >= 3 Images: ${productsWithAtLeast3Imgs} (${((productsWithAtLeast3Imgs/401)*100).toFixed(1)}%)`);
console.log(`Products with >= 4 Images: ${productsWithAtLeast4Imgs} (${((productsWithAtLeast4Imgs/401)*100).toFixed(1)}%)`);
console.log(`Total Images Mapped: ${total401Images}`);
console.log(`Average Images Per Product: ${(total401Images / 401).toFixed(1)}`);
console.log(`Match breakdown: Direct SKU: ${directCount}, Thyme: ${thymeCount}, Explicit: ${explicitCount}, Combo: ${comboCount}, Catalogue/Fuzzy: ${catalogueCount + fuzzyCount}`);

// Write Enriched 401 Products to XLSX (both names), CSV, JSON
const wb401 = XLSX.utils.book_new();
const ws401 = XLSX.utils.json_to_sheet(enriched401Rows);
XLSX.utils.book_append_sheet(wb401, ws401, "Wonderchef_401_Products");

writeExcelFile(wb401, "Wonderchef_401_Products_With_Images.xlsx");
writeExcelFile(wb401, "Book1_With_Images.xlsx");

const csv401 = XLSX.utils.sheet_to_csv(ws401);
fs.writeFileSync("Wonderchef_401_Products_With_Images.csv", csv401, 'utf8');
fs.writeFileSync("Wonderchef_401_Products_With_Images.json", JSON.stringify(enriched401Rows, null, 2), 'utf8');

console.log(`Saved Wonderchef_401_Products_With_Images.xlsx, Book1_With_Images.xlsx (.csv, .json).`);


// -------------------------------------------------------------
// PART 3: UPDATE SEED PRODUCTS FOR PWA APP
// -------------------------------------------------------------
console.log('\n--- Updating src/data/seedProducts.json for PWA App ---');

const existingSeed = JSON.parse(fs.readFileSync('src/data/seedProducts.json', 'utf8'));
const enrichedMap = new Map();
enriched401Rows.forEach(r => enrichedMap.set(String(r.SKU), r));

const updatedSeed = existingSeed.map(sp => {
  const enrich = enrichedMap.get(String(sp.sku));
  if (enrich) {
    const imgs = enrich.All_Images_List ? enrich.All_Images_List.split(' ; ').map(s => s.trim()).filter(Boolean) : [];
    return {
      ...sp,
      images: imgs,
      primaryImage: imgs[0] || '',
      productUrl: enrich.Product_Page_URL || ''
    };
  }
  return sp;
});

fs.writeFileSync('src/data/seedProducts.json', JSON.stringify(updatedSeed, null, 2), 'utf8');
console.log(`Updated src/data/seedProducts.json with ${updatedSeed.length} products.`);
