// Takes Frostline Curling's screenshots with the VM Chromium over CDP.
// Usage: node shot-curling.mjs
// Serves game/ on localhost, then writes screenshots/1-play.jpg,
// 2-aim.jpg, 3-end.jpg, 4-start.jpg (1280x720 JPEGs).
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync, statSync } from 'node:fs';

const CHROME = '/opt/meta-chromium/chrome';
const PORT = 9223;
const GAME = 'file:///home/hatch/workspace/makefun/curling-build/game/index.html';
const OUT = '/home/hatch/workspace/makefun/curling-build/screenshots';
const SHOTS = [
  ['1-play.jpg', 'play'],
  ['2-aim.jpg', 'aim'],
  ['3-end.jpg', 'end'],
  ['4-start.jpg', 'start'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(url, tries = 60) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error(`never came up: ${url}`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const server = null;
  // This Chromium build refuses to start without a WebGL domain policy.
  writeFileSync('/tmp/webgl-policy.txt', 'hatch-webgl-allowed-domains-v1\nexample.com\n');
  const sha = execSync('sha256sum /tmp/webgl-policy.txt', { encoding: 'utf8' }).split(' ')[0];
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--no-sandbox',
    '--no-proxy-server',
    '--allow-file-access-from-files', // ES modules over file:// need this in Chrome
    '--disable-gpu',
    '--user-data-dir=/tmp/chrome-profile-curling',
    '--hatch-webgl-allowed-domains-file=/tmp/webgl-policy.txt',
    `--hatch-webgl-allowed-domains-sha256=${sha}`,
    '--window-size=1280,720',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });
  try {
    await waitFor(`http://127.0.0.1:${PORT}/json/version`);
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = list.find((t) => t.type === 'page');
    if (!page) throw new Error('no page target found');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });
    let id = 0;
    const pending = new Map();
    const consoleErrors = [];
    const failedRequests = [];
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(`exception: ${JSON.stringify(msg.params.exceptionDetails).slice(0, 400)}`);
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        consoleErrors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400)}`);
      }
      if (msg.method === 'Network.loadingFailed') {
        failedRequests.push(`${msg.params.errorText}`);
      }
      if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
        failedRequests.push(`${msg.params.response.status} ${msg.params.response.url}`);
      }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    for (const [file, shot] of SHOTS) {
      consoleErrors.length = 0;
      failedRequests.length = 0;
      await send('Page.navigate', { url: `${GAME}?shot=${shot}&seed=1` });
      let ready = false;
      for (let i = 0; i < 120; i += 1) {
        await sleep(500);
        const { result } = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
        if (result?.value) { ready = true; break; }
      }
      if (!ready) throw new Error(`shot ${shot} never became ready`);
      await sleep(300);
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
      const path = `${OUT}/${file}`;
      writeFileSync(path, Buffer.from(data, 'base64'));
      const size = statSync(path).size;
      console.log(`wrote ${file} (${size} bytes)${consoleErrors.length ? ` — console issues: ${consoleErrors.join(' | ')}` : ' — no console errors'}${failedRequests.length ? ` — failed requests: ${failedRequests.join(' | ')}` : ' — no failed requests'}`);
    }
    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    if (server) server.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
