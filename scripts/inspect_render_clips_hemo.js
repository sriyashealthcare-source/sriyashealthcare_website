const https = require('https');

const RENDER_BASE = 'https://sriyashealthcare-website.onrender.com/api';

function requestApi(endpoint, method = 'GET', data = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(RENDER_BASE + endpoint);
    const bodyStr = data ? JSON.stringify(data) : null;
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
    if (bodyStr) headers['Content-Length'] = Buffer.byteLength(bodyStr);
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = https.request(url, { method, headers, timeout: 35000 }, (res) => {
      let resData = '';
      res.on('data', chunk => resData += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(resData);
          resolve({ status: res.statusCode, data: json });
        } catch (e) {
          resolve({ status: res.statusCode, raw: resData });
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout ' + endpoint));
    });

    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function main() {
  console.log('1. Fetching categories from Render...');
  const catRes = await requestApi('/categories', 'GET');
  const cats = catRes.data?.categories || [];
  console.log(`Found ${cats.length} total categories.`);
  
  const futuraCats = cats.filter(c => {
    const b = c.brandId || c.brand;
    const bSlug = (b && typeof b === 'object') ? b.slug : '';
    return bSlug === 'futura-medtech' || (c.brand === 'futura-medtech') || (c.brand?._id === '6b071de9ff5454ef1b76921c');
  });

  console.log('\nFutura Medtech categories:');
  futuraCats.forEach(c => {
    console.log(`- ID: ${c._id}, Name: "${c.name}", Slug: "${c.slug}", hasSub: ${c.hasSubcategories}, parent: ${c.parentCategory || c.parentCategoryId}`);
  });

  console.log('\n2. Fetching products under futura-medtech from Render...');
  const prodRes = await requestApi('/products?brand=futura-medtech&limit=250', 'GET');
  const prods = prodRes.data?.products || [];
  console.log(`Found ${prods.length} products under futura-medtech.`);

  const clipsAndHemoProds = prods.filter(p => {
    const name = (p.name || '').toLowerCase();
    const slug = (p.slug || '').toLowerCase();
    return slug.includes('clip') || slug.includes('tiloc') || slug.includes('polyloc') ||
           slug.includes('hemo') || slug.includes('wax') ||
           name.includes('clip') || name.includes('tiloc') || name.includes('polyloc') ||
           name.includes('hemo') || name.includes('wax');
  });

  console.log('\nClips and Hemostats related products on Render:');
  clipsAndHemoProds.forEach(p => {
    console.log(`- ID: ${p._id}, Name: "${p.name}", Slug: "${p.slug}", Cat: ${p.category?._id || p.category}, Subcat: ${p.subcategory?._id || p.subcategory}`);
  });
}

main().catch(console.error);
