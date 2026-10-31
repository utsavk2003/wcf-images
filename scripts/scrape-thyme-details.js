async function getThymeImages() {
  const products = [
    { sku: '63155450', slug: 'thyme-haven-air-purifier-480-sq-ft-coverage', name: 'Thyme Haven Air Purifier - Large Space' },
    { sku: '63155449', slug: 'thyme-oasis-air-purifier-250-sq-ft-coverage', name: 'Thyme Oasis Air Purifier - Small Room' },
    { sku: '63155407', slug: 'glide-all-in-one-cordless-vacuum-cleaner', name: 'Thyme Glide All-in-One Vacuum Cleaner' },
    { sku: '63155408', slug: 'glide-all-in-one-cordless-vacuum-cleaner', name: 'Thyme The Finisher Wet Attachment for Vacuum Cleaner' },
    { sku: '63155411', slug: 'thyme-cloud-hand-held-mist-fan', name: 'Thyme Cloud Handheld Mist Fan' },
    { sku: '63155406', slug: 'thyme-cloud-hand-held-mist-fan', name: 'Thyme Cloud Handheld Mist Fan Pearl' },
    { sku: '63155409', slug: 'thyme-fan', name: 'Thyme Orbit Air Circulatory Fan Frost' }
  ];

  for (const item of products) {
    try {
      const res = await fetch(`https://worldofthyme.com/product/${item.slug}`);
      const text = await res.text();
      // Match high resolution cdn.shopify.com images
      // Exclude tiny icons or video thumbnails if possible, keep files/...
      const imgMatches = [...text.matchAll(/https:\/\/cdn\.shopify\.com\/s\/files\/1\/0995\/1041\/9741\/files\/[^\s"'\\]+/g)].map(m => m[0]);
      const validImgs = [...new Set(imgMatches)]
        .filter(url => !url.includes('item-1.png') && !url.includes('.svg') && !url.includes('icon'))
        .map(url => url.replace(/\\u0026/g, '&').split('?')[0]);
      
      console.log(`\n=== ${item.name} (${item.sku}) ===`);
      console.log(`Found ${validImgs.length} images:`);
      validImgs.slice(0, 5).forEach((img, i) => console.log(`  [${i+1}] ${img}`));
    } catch (e) {
      console.error(`Error for ${item.slug}:`, e.message);
    }
  }
}

getThymeImages();
