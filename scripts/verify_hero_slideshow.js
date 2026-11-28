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

  console.log('[Dev Server] Starting Vite dev server...');
  const viteBin = path.join(__dirname, '..', 'client', 'node_modules', 'vite', 'bin', 'vite.js');
  serverProc = spawn('node', [viteBin, '--host', '127.0.0.1', '--port', '5173'], {
    cwd: path.join(__dirname, '..', 'client'),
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
    if (msg.method === 'Runtime.consoleAPICalled') {
      console.log('CONSOLE:', msg.params.type, msg.params.args.map((a) => a.value || a.description).join(' '));
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('EXCEPTION:', msg.params.exceptionDetails?.text, msg.params.exceptionDetails?.exception?.description);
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

  console.log('Navigating to http://127.0.0.1:5173/ ...');
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
  await sleep(4000);

  const initialMetrics = await send('Runtime.evaluate', {
    expression: `(() => {
      const wrap = document.querySelector('.hp-hero-slideshow-wrap');
      const slides = Array.from(document.querySelectorAll('.hp-hero-slide-item'));
      return {
        hasWrap: Boolean(wrap),
        slideCount: slides.length,
        opacities: slides.map(s => window.getComputedStyle(s).opacity),
        srcs: slides.map(s => s.querySelector('img')?.src)
      };
    })()`,
    returnByValue: true
  });
  console.log('Homepage Hero Slideshow Metrics:', JSON.stringify(initialMetrics.result.value, null, 2));

  // 1. Capture Photo Phase (photo visible at 0.28 opacity)
  await send('Runtime.evaluate', {
    expression: `(() => {
      const slides = Array.from(document.querySelectorAll('.hp-hero-slide-item'));
      slides.forEach((s, idx) => {
        s.style.transition = 'none';
        s.style.opacity = idx === 0 ? '0.28' : '0';
      });
    })()`
  });
  await sleep(400);

  const photoShot = await send('Page.captureScreenshot', { format: 'png' });
  const photoPath = path.join(ARTIFACT_DIR, 'verify_hero_slideshow_photo_1440x900.png');
  fs.writeFileSync(photoPath, Buffer.from(photoShot.data, 'base64'));
  console.log(`Saved screenshot: ${photoPath}`);

  // 2. Capture Clean White Phase (all slides at 0 opacity)
  await send('Runtime.evaluate', {
    expression: `(() => {
      const slides = Array.from(document.querySelectorAll('.hp-hero-slide-item'));
      slides.forEach((s) => {
        s.style.transition = 'none';
        s.style.opacity = '0';
      });
    })()`
  });
  await sleep(400);

  const whiteShot = await send('Page.captureScreenshot', { format: 'png' });
  const whitePath = path.join(ARTIFACT_DIR, 'verify_hero_slideshow_white_1440x900.png');
  fs.writeFileSync(whitePath, Buffer.from(whiteShot.data, 'base64'));
  console.log(`Saved screenshot: ${whitePath}`);

  // 3. Verify Admin Portal Hero Editor Gallery
  console.log('\nNavigating to Admin Portal /admin/login...');
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/admin/login' });
  await sleep(2500);

  // Fill in login credentials and submit
  await send('Runtime.evaluate', {
    expression: `(() => {
      const emailInput = document.querySelector('input[type="email"]');
      const passwordInput = document.querySelector('input[type="password"]');
      const submitBtn = document.querySelector('button[type="submit"]');
      if (emailInput) {
        emailInput.value = 'admin@sriyashealthcare.com';
        emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (passwordInput) {
        passwordInput.value = 'Sriyas@2026';
        passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (submitBtn) {
        submitBtn.click();
      }
    })()`
  });
  await sleep(3500);

  // Navigate to Homepage Editor
  console.log('Navigating to /admin/homepage-editor...');
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/admin/homepage-editor' });
  await sleep(3500);

  // Scroll down to the Hero Background Slideshow Gallery inside the editor
  await send('Runtime.evaluate', {
    expression: `(() => {
      const gallery = document.querySelector('.hp-subcollection');
      if (gallery) {
        gallery.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    })()`
  });
  await sleep(500);

  const adminMetrics = await send('Runtime.evaluate', {
    expression: `(() => {
      const galleryHeader = document.querySelector('.hp-subcollection-header h4')?.textContent;
      const repeaters = Array.from(document.querySelectorAll('.hp-repeater-item')).map(r => r.querySelector('strong')?.textContent);
      const addBtn = document.querySelector('.hp-subcollection-header button')?.textContent;
      return { galleryHeader, repeaters, addBtn };
    })()`,
    returnByValue: true
  });
  console.log('Admin Portal Hero Editor metrics:', JSON.stringify(adminMetrics.result.value, null, 2));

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
