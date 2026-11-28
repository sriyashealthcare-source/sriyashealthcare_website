const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_DEV_PROFILE = 'C:\\Users\\surya\\AppData\\Local\\Google\\Chrome\\DevSession_OrbitVerification';
const ARTIFACT_DIR = 'C:\\Users\\surya\\.gemini\\antigravity\\brain\\12cb1919-e846-449e-ac74-8ab8159fca5b';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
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

async function captureViewport(name, width, height, isMobile = false) {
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
    width,
    height,
    deviceScaleFactor: 1,
    mobile: isMobile
  });

  await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
  await sleep(1500);

  // 1. Capture Inner Orbit Active (Stage 2)
  await send('Runtime.evaluate', {
    expression: `(() => {
      const innerGroup = document.querySelector('.sriyas-stage-inner-group');
      const outerGroup = document.querySelector('.sriyas-stage-outer-group');
      const innerDot = document.querySelector('.sriyas-inner-dot-rotator');
      if (innerGroup) {
        innerGroup.style.animation = 'none';
        innerGroup.style.opacity = '1';
        innerGroup.style.transform = 'scale(1)';
        innerGroup.style.visibility = 'visible';
      }
      if (outerGroup) {
        outerGroup.style.animation = 'none';
        outerGroup.style.opacity = '0';
        outerGroup.style.visibility = 'hidden';
      }
      if (innerDot) {
        innerDot.style.animation = 'none';
        innerDot.style.transform = 'rotate(120deg)';
      }
    })()`
  });
  await sleep(400);

  const innerShot = await send('Page.captureScreenshot', { format: 'png' });
  const innerPath = path.join(ARTIFACT_DIR, `responsive_inner_${name}_${width}x${height}.png`);
  fs.writeFileSync(innerPath, Buffer.from(innerShot.data, 'base64'));
  console.log(`Saved: ${innerPath}`);

  // 2. Capture Outer Orbit Active (Stage 4)
  await send('Runtime.evaluate', {
    expression: `(() => {
      const innerGroup = document.querySelector('.sriyas-stage-inner-group');
      const outerGroup = document.querySelector('.sriyas-stage-outer-group');
      const outerDot = document.querySelector('.sriyas-outer-dot-rotator');
      if (innerGroup) {
        innerGroup.style.opacity = '0';
        innerGroup.style.visibility = 'hidden';
      }
      if (outerGroup) {
        outerGroup.style.animation = 'none';
        outerGroup.style.opacity = '1';
        outerGroup.style.transform = 'scale(1)';
        outerGroup.style.visibility = 'visible';
      }
      if (outerDot) {
        outerDot.style.animation = 'none';
        outerDot.style.transform = 'rotate(240deg)';
      }
    })()`
  });
  await sleep(400);

  const outerShot = await send('Page.captureScreenshot', { format: 'png' });
  const outerPath = path.join(ARTIFACT_DIR, `responsive_outer_${name}_${width}x${height}.png`);
  fs.writeFileSync(outerPath, Buffer.from(outerShot.data, 'base64'));
  console.log(`Saved: ${outerPath}`);

  ws.close();
  await fetch('http://127.0.0.1:9222/json/close/' + page.id);
}

async function run() {
  await startServers();
  await startChrome();

  await captureViewport('laptop_1366', 1366, 768, false);
  await captureViewport('laptop_1440', 1440, 900, false);
  await captureViewport('desktop_1920', 1920, 1080, false);
  await captureViewport('tablet_1024', 1024, 768, false);
  await captureViewport('mobile_390', 390, 844, true);

  if (serverProc) serverProc.kill();
  console.log('All responsive screenshots captured successfully!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  if (serverProc) serverProc.kill();
  process.exit(1);
});
