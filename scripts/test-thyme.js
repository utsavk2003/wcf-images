async function run() {
  const res = await fetch('https://worldofthyme.com');
  const html = await res.text();
  console.log('Shopify cdn:', html.includes('cdn.shopify.com'));
  const links = [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  console.log('Sample links:', links.filter(l => l.includes('/product') || l.includes('/collection')).slice(0, 10));
}
run();
