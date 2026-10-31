import * as fs from 'fs';

const storeProducts = JSON.parse(fs.readFileSync('scripts/wonderchef_store_products.json', 'utf8'));

console.log('--- OTG Products ---');
storeProducts.filter(p => p.title.toLowerCase().includes('otg') || p.title.toLowerCase().includes('oven toaster')).forEach(p => {
  console.log(`Title: ${p.title} | Handle: ${p.handle} | SKUs: ${p.variants.map(v => v.sku).join(', ')} | Imgs: ${p.images.length}`);
});

console.log('\n--- Platinum Air Fryer ---');
storeProducts.filter(p => p.title.toLowerCase().includes('platinum') || (p.title.toLowerCase().includes('air fryer') && p.title.toLowerCase().includes('4.5'))).forEach(p => {
  console.log(`Title: ${p.title} | Handle: ${p.handle} | SKUs: ${p.variants.map(v => v.sku).join(', ')} | Imgs: ${p.images.length}`);
});
