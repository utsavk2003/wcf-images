async function inspectImages() {
  const res = await fetch('https://worldofthyme.com/product/thyme-haven-air-purifier-480-sq-ft-coverage');
  const html = await res.text();
  const rawMatches = html.match(/https:\/\/cdn\.shopify\.com\/s\/files\/[^"'\s\\]+/g) || [];
  const cleanMatches = [...new Set(rawMatches.map(m => m.split('?')[0]))];
  console.log('Total unique base image URLs:', cleanMatches.length);
  cleanMatches.slice(0, 15).forEach(m => console.log(m));
}
inspectImages();
