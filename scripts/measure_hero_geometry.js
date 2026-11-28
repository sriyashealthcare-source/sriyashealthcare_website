const { spawn } = require('child_process');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CHROME_DEV_PROFILE = 'C:\\Users\\surya\\AppData\\Local\\Google\\Chrome\\DevSession_OrbitVerification';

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

async function measure(width, height) {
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
    mobile: false
  });
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
  await sleep(1500);

  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const getB = sel => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          left: Math.round(r.left),
          right: Math.round(r.right),
          width: Math.round(r.width),
          height: Math.round(r.height),
          cx: Math.round(r.left + r.width / 2),
          cy: Math.round(r.top + r.height / 2)
        };
      };
      return {
        section: getB('.hp-hero-section'),
        inner: getB('.hp-hero-inner'),
        emblemWrap: getB('.hp-hero-emblem-wrap'),
        emblemSlot: getB('.hp-hero-emblem-slot'),
        innerOrbit: getB('.sriyas-two-stage-orbital-wrap'),
        outerOrbit: getB('.sriyas-outer-orbital-wrap'),
        brandName: getB('.hp-hero-brand-name'),
        tagline: getB('.hp-hero-tagline'),
        copy: getB('.hp-hero-copy')
      };
    })()`,
    returnByValue: true
  });

  console.log(`\n=== Resolution ${width}x${height} ===`);
  const v = res.result.value;
  console.log('Section cy:', v.section.cy, 'Inner cy:', v.inner.cy, 'Delta inner-section cy:', v.inner.cy - v.section.cy);
  console.log('EmblemSlot cx, cy:', v.emblemSlot.cx, v.emblemSlot.cy);
  console.log('InnerOrbit cx, cy:', v.innerOrbit.cx, v.innerOrbit.cy, 'Delta Inner-Emblem cx, cy:', v.innerOrbit.cx - v.emblemSlot.cx, v.innerOrbit.cy - v.emblemSlot.cy);
  console.log('OuterOrbit cx, cy:', v.outerOrbit.cx, v.outerOrbit.cy, 'Delta Outer-Inner cx, cy:', v.outerOrbit.cx - v.inner.cx, v.outerOrbit.cy - v.inner.cy);
  console.log('OuterOrbit cy relative to section cy:', v.outerOrbit.cy - v.section.cy);
  console.log('OuterOrbit cy relative to Emblem cy:', v.outerOrbit.cy - v.emblemSlot.cy);
  console.log('OuterOrbit dimensions:', v.outerOrbit.width, 'x', v.outerOrbit.height);
  console.log('InnerOrbit dimensions:', v.innerOrbit.width, 'x', v.innerOrbit.height);
  console.log('EmblemSlot dimensions:', v.emblemSlot.width, 'x', v.emblemSlot.height);

  ws.close();
  await fetch('http://127.0.0.1:9222/json/close/' + page.id);
}

async function run() {
  await startServers();
  await startChrome();

  await measure(1440, 900);
  await measure(1366, 768);
  await measure(1920, 1080);
  await measure(1024, 768);
  await measure(390, 844);

  if (serverProc) serverProc.kill();
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  if (serverProc) serverProc.kill();
  process.exit(1);
});
