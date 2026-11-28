const fs = require('fs');
const path = require('path');

async function main() {
  console.log('Fetching https://www.dolphinsutures.com/products/ ...');
  const res = await fetch('https://www.dolphinsutures.com/products/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  });
  const html = await res.text();
  console.log('Fetched HTML, length:', html.length);

  // Check what links exist in general
  const allLinks = [];
  const linkRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = linkRegex.exec(html)) !== null) {
    const url = m[1].trim();
    const text = m[2].replace(/<[^>]+>/g, '').trim().replace(/\s+/g, ' ');
    allLinks.push({ url, text });
  }
  console.log(`Total links found: ${allLinks.length}`);
  const matching = allLinks.filter(l => {
    const combined = (l.url + ' ' + l.text).toLowerCase();
    return combined.includes('clip') || combined.includes('applier') || combined.includes('hemostat') || combined.includes('wax') || combined.includes('polyloc') || combined.includes('tiloc');
  });
  console.log('Matching links (first 30):', matching.slice(0, 30));

  // Check section headings in the HTML
  const headings = html.match(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi) || [];
  console.log('\nHeadings sample:');
  headings.forEach(h => {
    const clean = h.replace(/<[^>]+>/g, '').trim();
    if (clean.toLowerCase().includes('clip') || clean.toLowerCase().includes('hemostat') || clean.toLowerCase().includes('suture') || clean.toLowerCase().includes('mesh')) {
      console.log(' - ' + clean);
    }
  });
}

main().catch(console.error);
