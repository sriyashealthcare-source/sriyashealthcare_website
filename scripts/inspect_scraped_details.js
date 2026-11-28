const fs = require('fs');

async function scrapePage(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  });
  const html = await res.text();
  console.log(`\n================== ${url} ==================`);
  console.log('HTML size:', html.length);

  // Extract Title, Meta description, H1, H2
  const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const metaDesc = (html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || [])[1] || '';
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]?.replace(/<[^>]+>/g, '').trim() || '';

  console.log('Title:', title.trim());
  console.log('H1:', h1);
  console.log('Meta Desc:', metaDesc.trim());

  // Extract images
  const imgRegex = /<img\s+[^>]*src=["']([^"']+)["'][^>]*>/gi;
  const imgs = [];
  let m;
  while ((m = imgRegex.exec(html)) !== null) {
    const src = m[1];
    if (!src.includes('logo') && !src.includes('icon') && !src.includes('avatar') && !src.includes('.svg') && !src.includes('flag')) {
      imgs.push(src);
    }
  }
  console.log('Product images (sample):', imgs.slice(0, 5));

  // Extract table rows if any
  const tableRows = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  console.log(`Table rows count: ${tableRows.length}`);
}

async function run() {
  await scrapePage('https://www.dolphinsutures.com/polymer-clips/');
  await scrapePage('https://www.dolphinsutures.com/titanium-clips/');
  await scrapePage('https://www.dolphinsutures.com/hemostax/');
  await scrapePage('https://www.dolphinsutures.com/bone-wax/');
}

run().catch(console.error);
