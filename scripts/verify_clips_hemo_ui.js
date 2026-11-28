const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_DEV_PROFILE = 'C:\\Users\\surya\\AppData\\Local\\Google\\Chrome\\DevSession_ClipsHemoVerify';
const ARTIFACT_DIR = 'C:\\Users\\surya\\.gemini\\antigravity\\brain\\12cb1919-e846-449e-ac74-8ab8159fca5b';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

let serverProc = null;
let chromeProc = null;

async function startServers() {
  try {
    const res = await fetch('http://127.0.0.1:5173/');
    if (res.ok) {
      console.log('[Dev Server] Already running on port 5173.');
      return;
    }
  } catch (_) {}

  console.log('[Dev Server] Starting Vite dev server with proxy to Render...');
  const viteBin = path.join(__dirname, '..', 'client', 'node_modules', 'vite', 'bin', 'vite.js');
  serverProc = spawn('node', [viteBin, '--host', '127.0.0.1', '--port', '5173'], {
    cwd: path.join(__dirname, '..', 'client'),
    env: {
      ...process.env,
      VITE_BACKEND_PROXY: 'https://sriyashealthcare-website.onrender.com'
    },
    stdio: 'pipe'
  });

  for (let i = 0; i < 30; i++) {
    await sleep(500);
    try {
      const res = await fetch('http://127.0.0.1:5173/');
      if (res.ok) {
        console.log('[Dev Server] Ready.');
        break;
      }
    } catch (_) {}
  }
}

async function startChrome() {
  try {
    const res = await fetch('http://127.0.0.1:9222/json/version');
    if (res.ok) {
      console.log('[Chrome] Already running on port 9222.');
      return;
    }
  } catch (_) {}

  console.log('[Chrome] Launching Chrome...');
  chromeProc = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--remote-debugging-port=9222',
      '--remote-allow-origins=*',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      `--user-data-dir=${CHROME_DEV_PROFILE}`
    ],
    { stdio: 'ignore' }
  );

  for (let i = 0; i < 30; i++) {
    await sleep(500);
    try {
      const res = await fetch('http://127.0.0.1:9222/json/version');
      if (res.ok) {
        console.log('[Chrome] Ready.');
        break;
      }
    } catch (_) {}
  }
}

async function createCdpSession() {
  const pageRes = await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' });
  const page = await pageRes.json();
  const WebSocket = global.WebSocket || require('ws');
  const ws = new WebSocket(page.webSocketDebuggerUrl);

  let nextId = 1;
  const callbacks = new Map();
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      callbacks.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = (msg.params.args || []).map(a => a.value || a.description || '').join(' ');
      if (msg.params.type === 'error' || msg.params.type === 'warning') {
        console.log(`[Browser Console] [${msg.params.type}] ${text}`);
      }
    }
    if (msg.id && callbacks.has(msg.id)) {
      const cb = callbacks.get(msg.id);
      callbacks.delete(msg.id);
      if (msg.error) cb.reject(new Error(msg.error.message));
      else cb.resolve(msg.result);
    }
  };

  await new Promise((r) => (ws.onopen = r));
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });

  return { ws, send, page };
}

async function captureScreenshot(send, filePath) {
  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  const buffer = Buffer.from(screenshot.data, 'base64');
  fs.writeFileSync(filePath, buffer);
  console.log(`   [Screenshot] Saved: ${path.basename(filePath)}`);
}

async function waitForCondition(send, checkExpr, maxSeconds = 20) {
  for (let i = 0; i < maxSeconds * 2; i++) {
    const res = await send('Runtime.evaluate', { expression: checkExpr, returnByValue: true });
    if (res.result && res.result.value) {
      return res.result.value;
    }
    await sleep(500);
  }
  throw new Error(`Timeout waiting for expression: ${checkExpr}`);
}

async function run() {
  console.log('=== STARTING E2E VERIFICATION FOR DOLPHIN CLIPS & DOLPHIN HEMOSTATS ===\n');

  await startServers();
  await startChrome();

  const { ws, send, page } = await createCdpSession();

  try {
    // ══════════════════════════════════════════════════════════════════
    // TEST 1: Futura Medtech Category Grid (/products/futura-medtech)
    // ══════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 1: Browse Futura Medtech Categories ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/products/futura-medtech' });
    
    // Wait until loading spinner is gone and cards are rendered
    await waitForCondition(
      send,
      `(() => !document.querySelector('.spinner') && document.querySelectorAll('.drilldown-category-card').length >= 3)()`
    );

    const test1Eval = await send('Runtime.evaluate', {
      expression: `(() => {
        const cards = Array.from(document.querySelectorAll('.drilldown-category-card'));
        return cards.map(c => {
          const title = c.querySelector('.drilldown-category-title')?.innerText?.trim() || '';
          const count = c.querySelector('.drilldown-count-badge')?.innerText?.trim() || '';
          const href = c.getAttribute('href') || '';
          return { title, count, href };
        });
      })()`,
      returnByValue: true
    });

    console.log('Found Category Cards on Futura Medtech page:');
    const cards = test1Eval.result.value || [];
    cards.forEach(c => console.log(`   - "${c.title}" | Count Badge: "${c.count}" | Link: "${c.href}"`));

    const clipsCard = cards.find(c => c.title.toLowerCase().includes('clip'));
    const hemoCard = cards.find(c => c.title.toLowerCase().includes('hemostat'));

    if (!clipsCard) throw new Error('Dolphin Clips card NOT found on Futura Medtech page!');
    if (!hemoCard) throw new Error('Dolphin Hemostats card NOT found on Futura Medtech page!');

    console.log(`   ✓ Dolphin Clips Card Count: "${clipsCard.count}"`);
    console.log(`   ✓ Dolphin Hemostats Card Count: "${hemoCard.count}"`);

    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_futura_medtech_categories.png'));

    // ══════════════════════════════════════════════════════════════════
    // TEST 2: Dolphin Clips Category Detail Page
    // ══════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 2: Dolphin Clips Category Page (/products/futura-medtech/dolphin-clips) ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/products/futura-medtech/dolphin-clips' });
    
    // Wait until loading spinner is gone and products or empty state is rendered
    await waitForCondition(
      send,
      `(() => !document.querySelector('.spinner') && (document.querySelectorAll('.prod-card').length > 0 || (document.querySelector('.drilldown-title') !== null && !document.querySelector('.state-title'))))()`
    );
    await sleep(1000);

    const test2Eval = await send('Runtime.evaluate', {
      expression: `(() => {
        const title = document.querySelector('.drilldown-title')?.innerText?.trim() || '';
        const eyebrow = document.querySelector('.drilldown-eyebrow')?.innerText?.trim() || '';
        const prodCards = Array.from(document.querySelectorAll('.prod-card'));
        const products = prodCards.map(p => ({
          name: p.querySelector('.prod-title')?.innerText?.trim() || '',
          tag: p.querySelector('.prod-category-tag')?.innerText?.trim() || '',
          spec: p.querySelector('.prod-spec-preview')?.innerText?.trim() || ''
        }));
        return { title, eyebrow, count: prodCards.length, products };
      })()`,
      returnByValue: true
    });

    const clipsData = test2Eval.result.value;
    console.log(`   Page Title: "${clipsData.title}" (${clipsData.eyebrow})`);
    console.log(`   Rendered Products Count: ${clipsData.count}`);
    clipsData.products.forEach(p => console.log(`   ✓ Product: "${p.name}" | Tag: "${p.tag}"`));

    if (clipsData.count !== 2) {
      throw new Error(`Expected exactly 2 products under Dolphin Clips, found ${clipsData.count}!`);
    }

    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_dolphin_clips_page.png'));

    // ══════════════════════════════════════════════════════════════════
    // TEST 3: Dolphin Hemostats Category Detail Page
    // ══════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 3: Dolphin Hemostats Category Page (/products/futura-medtech/dolphin-hemostats) ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/products/futura-medtech/dolphin-hemostats' });
    
    // Wait until loading spinner is gone
    await waitForCondition(
      send,
      `(() => !document.querySelector('.spinner') && (document.querySelectorAll('.prod-card').length > 0 || (document.querySelector('.drilldown-title') !== null && !document.querySelector('.state-title'))))()`
    );
    await sleep(1000);

    const test3Eval = await send('Runtime.evaluate', {
      expression: `(() => {
        const title = document.querySelector('.drilldown-title')?.innerText?.trim() || '';
        const eyebrow = document.querySelector('.drilldown-eyebrow')?.innerText?.trim() || '';
        const prodCards = Array.from(document.querySelectorAll('.prod-card'));
        const products = prodCards.map(p => ({
          name: p.querySelector('.prod-title')?.innerText?.trim() || '',
          tag: p.querySelector('.prod-category-tag')?.innerText?.trim() || '',
          spec: p.querySelector('.prod-spec-preview')?.innerText?.trim() || ''
        }));
        return { title, eyebrow, count: prodCards.length, products };
      })()`,
      returnByValue: true
    });

    const hemoData = test3Eval.result.value;
    console.log(`   Page Title: "${hemoData.title}" (${hemoData.eyebrow})`);
    console.log(`   Rendered Products Count: ${hemoData.count}`);
    hemoData.products.forEach(p => console.log(`   ✓ Product: "${p.name}" | Tag: "${p.tag}"`));

    if (hemoData.count !== 2) {
      throw new Error(`Expected exactly 2 products under Dolphin Hemostats, found ${hemoData.count}!`);
    }

    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_dolphin_hemostats_page.png'));

    // ══════════════════════════════════════════════════════════════════
    // TEST 4: Product Detail Modal Inspection
    // ══════════════════════════════════════════════════════════════════
    console.log('\n--- TEST 4: Product Detail Modal (Polyloc®) ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/products/futura-medtech/dolphin-clips' });
    await waitForCondition(send, `(() => !document.querySelector('.spinner') && document.querySelectorAll('.prod-card').length >= 2)()`);
    await sleep(1000);

    // Click on the first product card (Polyloc)
    await send('Runtime.evaluate', {
      expression: `(() => {
        const firstCard = document.querySelector('.prod-card');
        if (firstCard) firstCard.click();
      })()`
    });
    await sleep(1500);

    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_polyloc_product_detail.png'));
    console.log('   ✓ Polyloc modal captured.');

    console.log('\n══════════════════════════════════════════════════════════════════');
    console.log('   ALL E2E VERIFICATIONS PASSED SUCCESSFULLY!');
    console.log('══════════════════════════════════════════════════════════════════\n');

  } finally {
    try {
      await fetch(`http://127.0.0.1:9222/json/close/${page.id}`, { method: 'PUT' });
      ws.close();
    } catch (_) {}
    if (serverProc) serverProc.kill();
    if (chromeProc) chromeProc.kill();
  }
}

run().catch((err) => {
  console.error('Verification failed:', err);
  if (serverProc) serverProc.kill();
  if (chromeProc) chromeProc.kill();
  process.exit(1);
});
