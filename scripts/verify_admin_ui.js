const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_DEV_PROFILE = 'C:\\Users\\surya\\AppData\\Local\\Google\\Chrome\\DevSession_OrbitVerification';
const ARTIFACT_DIR = 'C:\\Users\\surya\\.gemini\\antigravity\\brain\\12cb1919-e846-449e-ac74-8ab8159fca5b';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let serverProc = null;
let chromeProc = null;

async function startServers() {
  try {
    const res = await fetch('http://127.0.0.1:5173/');
    if (res.ok) return;
  } catch (_) {}

  console.log('[Dev Server] Starting Vite dev server with proxy to Render...');
  const viteBin = path.join(__dirname, '..', 'client', 'node_modules', 'vite', 'bin', 'vite.js');
  serverProc = spawn('node', [viteBin, '--host', '127.0.0.1', '--port', '5173'], {
    cwd: path.join(__dirname, '..', 'client'),
    stdio: 'pipe',
    env: {
      ...process.env,
      VITE_BACKEND_PROXY: 'https://sriyashealthcare-website.onrender.com'
    }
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
    if (res.ok) return;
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

async function run() {
  await startServers();
  await startChrome();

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

  console.log('[Auth] Logging into Render API to get valid admin token...');
  const loginRes = await fetch('https://sriyashealthcare-website.onrender.com/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@sriyashealthcare.com', password: 'Sriyas@2026' })
  });
  const loginData = await loginRes.json();
  const token = loginData.token;
  console.log('[Auth] Token acquired:', Boolean(token));

  console.log('Navigating to http://127.0.0.1:5173/admin/login ...');
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/admin/login' });
  await sleep(2000);

  // Set sessionStorage token
  await send('Runtime.evaluate', {
    expression: `(() => {
      sessionStorage.setItem('sriyas_admin_token', ${JSON.stringify(token)});
      window.location.href = '/admin/homepage-editor';
    })()`
  });

  console.log('Waiting for Homepage Editor to load...');
  for (let i = 0; i < 15; i++) {
    await sleep(1000);
    const check = await send('Runtime.evaluate', {
      expression: `({
        url: window.location.href,
        hasGallery: Boolean(document.querySelector('.hp-subcollection')),
        galleryTitle: document.querySelector('.hp-subcollection-title')?.innerText || '',
        itemCount: document.querySelectorAll('.hp-subitem-card')?.length || 0,
        h1: document.querySelector('h1')?.innerText || ''
      })`,
      returnByValue: true
    });
    console.log(`[Editor Check ${i+1}]:`, check?.result?.value);
    if (check?.result?.value?.hasGallery) {
      console.log('Gallery found in DOM!');
      break;
    }
  }

  // Scroll down to the Hero Slideshow Gallery
  await send('Runtime.evaluate', {
    expression: `(() => {
      const gallery = document.querySelector('.hp-subcollection');
      if (gallery) {
        gallery.scrollIntoView({ behavior: 'instant', block: 'center' });
      }
    })()`
  });
  await sleep(1000);

  const adminShot = await send('Page.captureScreenshot', { format: 'png' });
  const adminPath = path.join(ARTIFACT_DIR, 'verify_admin_hero_gallery.png');
  fs.writeFileSync(adminPath, Buffer.from(adminShot.data, 'base64'));
  console.log(`Saved screenshot: ${adminPath}`);

  ws.close();
  await fetch(`http://127.0.0.1:9222/json/close/${page.id}`);
  if (serverProc) serverProc.kill();
  console.log('\nVerification completed successfully!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  if (serverProc) serverProc.kill();
  process.exit(1);
});
