const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_DEV_PROFILE = 'C:\\Users\\surya\\AppData\\Local\\Google\\Chrome\\DevSession_BackBtnVerify';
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

  console.log('[Dev Server] Starting Vite dev server...');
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
  console.log('=== VERIFYING BACK BUTTON SINGLE ARROW ACROSS APPLICATION ===\n');

  await startServers();
  await startChrome();

  const { ws, send, page } = await createCdpSession();

  try {
    // 1. Direct Category View: /products/futura-medtech/dolphin-clips
    console.log('--- 1. Testing Category Page: /products/futura-medtech/dolphin-clips ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/products/futura-medtech/dolphin-clips' });
    await waitForCondition(send, `(() => !document.querySelector('.spinner') && document.querySelector('.drilldown-back-btn') !== null)()`);
    await sleep(500);

    const btn1 = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.drilldown-back-btn');
        const hasSvg = Boolean(btn?.querySelector('svg'));
        const spanText = btn?.querySelector('span')?.innerText?.trim() || '';
        const fullText = btn?.innerText?.trim() || '';
        return { hasSvg, spanText, fullText };
      })()`,
      returnByValue: true
    });
    console.log('   Category Drilldown Back Button:', btn1.result.value);
    if (btn1.result.value.spanText.includes('←')) {
      throw new Error('Duplicate left arrow found in Category drilldown back button!');
    }
    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_back_btn_category.png'));

    // 2. Subcategory Picker View: /products/futura-medtech/futura-medtech-dolphin-mesh
    console.log('\n--- 2. Testing Subcategory Picker: /products/futura-medtech/futura-medtech-dolphin-mesh ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/products/futura-medtech/futura-medtech-dolphin-mesh' });
    await waitForCondition(send, `(() => !document.querySelector('.spinner') && document.querySelector('.drilldown-back-btn') !== null)()`);
    await sleep(500);

    const btn2 = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.drilldown-back-btn');
        const hasSvg = Boolean(btn?.querySelector('svg'));
        const spanText = btn?.querySelector('span')?.innerText?.trim() || '';
        const fullText = btn?.innerText?.trim() || '';
        return { hasSvg, spanText, fullText };
      })()`,
      returnByValue: true
    });
    console.log('   Subcategory Picker Back Button:', btn2.result.value);
    if (btn2.result.value.spanText.includes('←')) {
      throw new Error('Duplicate left arrow found in Subcategory Picker back button!');
    }
    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_back_btn_subcat_picker.png'));

    // 3. Subcategory Product Grid View: /products/futura-medtech/futura-medtech-dolphin-mesh/polypropylene-mesh
    console.log('\n--- 3. Testing Subcategory Product Grid: /products/futura-medtech/futura-medtech-dolphin-mesh/polypropylene-mesh ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/products/futura-medtech/futura-medtech-dolphin-mesh/polypropylene-mesh' });
    await waitForCondition(send, `(() => !document.querySelector('.spinner') && document.querySelector('.drilldown-back-btn') !== null)()`);
    await sleep(500);

    const btn3 = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.drilldown-back-btn');
        const hasSvg = Boolean(btn?.querySelector('svg'));
        const spanText = btn?.querySelector('span')?.innerText?.trim() || '';
        const fullText = btn?.innerText?.trim() || '';
        return { hasSvg, spanText, fullText };
      })()`,
      returnByValue: true
    });
    console.log('   Subcategory Product Grid Back Button:', btn3.result.value);
    if (btn3.result.value.spanText.includes('←')) {
      throw new Error('Duplicate left arrow found in Subcategory Product Grid back button!');
    }
    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_back_btn_subcat_grid.png'));

    // 4. Contact Office Lightbox: /contact
    console.log('\n--- 4. Testing Contact Page Lightbox: /contact ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:5173/contact' });
    await waitForCondition(send, `(() => document.querySelector('.office-portrait-frame') !== null)()`);
    await sleep(500);

    // Open lightbox
    await send('Runtime.evaluate', {
      expression: `(() => {
        const frame = document.querySelector('.office-portrait-frame');
        if (frame) frame.click();
      })()`
    });
    await waitForCondition(send, `(() => document.querySelector('.office-lightbox-back-btn') !== null)()`);
    await sleep(500);

    const btn4 = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.office-lightbox-back-btn');
        const hasSvg = Boolean(btn?.querySelector('svg'));
        const spanText = btn?.querySelector('span')?.innerText?.trim() || '';
        const fullText = btn?.innerText?.trim() || '';
        return { hasSvg, spanText, fullText };
      })()`,
      returnByValue: true
    });
    console.log('   Contact Lightbox Back Button:', btn4.result.value);
    if (btn4.result.value.spanText.includes('←')) {
      throw new Error('Duplicate left arrow found in Contact Lightbox back button!');
    }
    await captureScreenshot(send, path.join(ARTIFACT_DIR, 'verify_back_btn_contact_lightbox.png'));

    console.log('\n══════════════════════════════════════════════════════════════════');
    console.log('   ALL BACK BUTTONS CONFIRMED DISPLAYING SINGLE ARROW!');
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
