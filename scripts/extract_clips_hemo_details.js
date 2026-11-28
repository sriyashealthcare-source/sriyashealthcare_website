const fs = require('fs');

async function parse() {
  const urls = [
    'https://www.dolphinsutures.com/polymer-clips/',
    'https://www.dolphinsutures.com/titanium-clips/',
    'https://www.dolphinsutures.com/hemostax/',
    'https://www.dolphinsutures.com/bone-wax/'
  ];
  for (const url of urls) {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await res.text();
    console.log('\n======================================================');
    console.log('URL:', url);
    console.log('======================================================');

    // Find all headings and following text
    const blocks = html.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>([\s\S]*?)(?=<h[23]|$)/gi) || [];
    blocks.forEach((b) => {
      const h = (b.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i) || [])[1]?.replace(/<[^>]+>/g, '').trim();
      const content = b
        .replace(/<h[23][^>]*>[\s\S]*?<\/h[23]>/i, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (h && content.length > 5 && !h.includes('Newsletter') && !h.includes('Related') && !h.includes('Products') && !h.includes('Frequently')) {
        console.log(`\n--- [${h}] ---`);
        console.log(content.slice(0, 300));
      }
    });

    // Check for tables
    const tables = html.match(/<table[^>]*>[\s\S]*?<\/table>/gi) || [];
    console.log(`\nTables count: ${tables.length}`);
    tables.forEach((t, i) => {
      console.log(`Table #${i + 1}:`);
      const rows = t.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
      rows.slice(0, 8).forEach((r) => {
        const cells = r.match(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi) || [];
        const rowText = cells.map((c) => c.replace(/<[^>]+>/g, '').trim()).join(' | ');
        console.log('  ' + rowText);
      });
      if (rows.length > 8) console.log(`  ... and ${rows.length - 8} more rows`);
    });
  }
}

parse().catch(console.error);
