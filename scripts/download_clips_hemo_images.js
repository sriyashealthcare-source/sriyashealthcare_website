const fs = require('fs');
const path = require('path');

const targetDir = path.join(__dirname, '..', 'client', 'public', 'images', 'products', 'dolphin-sutures');

const downloads = [
  {
    url: 'https://www.dolphinsutures.com/_astro/polyloc.C1bkABzB_ZWa5Ir.webp',
    dest: 'polymer-clips.webp'
  },
  {
    url: 'https://www.dolphinsutures.com/_astro/tiloc-medium-large.CpKpc_nF_1el6fA.webp',
    dest: 'titanium-clips.webp'
  },
  {
    url: 'https://www.dolphinsutures.com/_astro/tiloc-small.vQOFFmH0_1KqEu.webp',
    dest: 'titanium-clips-appliers.webp'
  },
  {
    url: 'https://www.dolphinsutures.com/_astro/hemostax-standard-box.c0_0-AGT_1ufbLa.webp',
    dest: 'hemostax.webp'
  },
  {
    url: 'https://www.dolphinsutures.com/_astro/bone-wax-sterilised-af-tear.BvV92YC6_Z2agy3k.webp',
    dest: 'bone-wax-strip.webp'
  }
];

async function run() {
  for (const item of downloads) {
    const destPath = path.join(targetDir, item.dest);
    console.log(`Downloading ${item.url} -> ${item.dest} ...`);
    try {
      const res = await fetch(item.url, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(destPath, buf);
        console.log(`  ✓ Saved ${buf.length} bytes`);
      } else {
        console.log(`  ✗ Status: ${res.status}`);
      }
    } catch (e) {
      console.error(`  ✗ Error: ${e.message}`);
    }
  }
}

run();
