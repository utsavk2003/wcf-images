async function scrapeThyme() {
  const slugs = [
    'thyme-haven-air-purifier-480-sq-ft-coverage',
    'thyme-oasis-air-purifier-250-sq-ft-coverage',
    'glide-all-in-one-cordless-vacuum-cleaner',
    'thyme-cloud-hand-held-mist-fan',
    'thyme-fan'
  ];

  for (const slug of slugs) {
    const url = `https://worldofthyme.com/product/${slug}`;
    const res = await fetch(url);
    const html = await res.text();
    // extract images from cdn.shopify.com
    const imgMatches = [...html.matchAll(/https:\/\/cdn\.shopify\.com\/s\/files\/[^"'\s\\]+/g)].map(m => m[0]);
    // clean query parameters or keep them
    const uniqueImgs = [...new Set(imgMatches.map(img => img.replace(/\\u0026/g, '&')))];
    console.log(`\nProduct: ${slug} (${uniqueImgs.length} images)`);
    uniqueImgs.slice(0, 5).forEach(img => console.log('  ', img));
  }
}

scrapeThyme();
