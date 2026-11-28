async function test() {
  const pageRes = await fetch('http://127.0.0.1:9222/json/new?http://127.0.0.1:5173/', { method: 'PUT' });
  const page = await pageRes.json();
  const WebSocket = global.WebSocket || require('ws');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 1;
  const send = (m, p = {}) => new Promise((resolve) => {
    const curId = id++;
    const handler = (msg) => {
      const resp = JSON.parse(msg);
      if (resp.id === curId) { ws.removeListener('message', handler); resolve(resp.result); }
    };
    ws.on('message', handler);
    ws.send(JSON.stringify({ id: curId, method: m, params: p }));
  });
  ws.on('message', (msg) => {
    const data = JSON.parse(msg);
    if (data.method === 'Runtime.consoleAPICalled') {
      console.log('CONSOLE:', data.params.type, data.params.args.map(a => a.value || a.description));
    }
    if (data.method === 'Runtime.exceptionThrown') {
      console.log('EXCEPTION:', JSON.stringify(data.params.exceptionDetails, null, 2));
    }
  });
  await new Promise(r => ws.onopen = r);
  await send('Page.enable');
  await send('Runtime.enable');
  await new Promise(r => setTimeout(r, 4000));
  const html = await send('Runtime.evaluate', { expression: 'document.querySelector("#root")?.innerHTML?.slice(0, 500)' });
  console.log('ROOT HTML:', html.result.value);
  ws.close();
  await fetch(`http://127.0.0.1:9222/json/close/${page.id}`);
}

test().catch(console.error);
