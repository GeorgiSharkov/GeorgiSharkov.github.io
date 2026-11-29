// Run with Node 22+ and an installed Chromium: node tests/layout-audit.mjs <browser path>
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const binary = process.argv[2] || process.env.CHROMIUM_PATH;
if (!binary) throw new Error('Pass the path to your Chromium executable.');
const pages = (await readdir(root)).filter((name) => name.endsWith('.html') &&
  (!process.env.LAYOUT_PAGE || name.includes(process.env.LAYOUT_PAGE)));
const widths = (process.env.LAYOUT_WIDTHS || '320,390,600,768,1024,1440').split(',').map(Number);
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' };

const server = createServer(async (req, res) => {
  const route = new URL(req.url, 'http://localhost').pathname;
  if (!/^\/[\w.-]+$/.test(route)) { res.writeHead(404).end(); return; }
  try {
    const bytes = await readFile(join(root, route.slice(1)));
    res.writeHead(200, { 'Content-Type': mime[extname(route)] || 'application/octet-stream' }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const profile = await mkdtemp(join(tmpdir(), 'cybershark-layout-'));
const browser = spawn(binary, ['--headless', '--disable-gpu', '--disable-extensions', '--no-first-run',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore', windowsHide: true });

function inspectLayout() {
  const viewport = document.documentElement.clientWidth;
  const issues = [];
  const selectors = 'h1,h1 span,h2,h3,h4,p,summary,label,.button,.brand-copy,.topnav a,article,main > section,thead,code';
  // Horizontal scrolling is intentional for code blocks, data tables and news tickers.
  const exception = 'pre,.php-table-wrap,.binance-table-wrap,.outage-table-wrap,.guidance-table,[aria-hidden=true],.news-ticker';
  for (const element of document.querySelectorAll(selectors)) {
    if (!element.getClientRects().length || element.closest(exception)) continue;
    const box = element.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) continue;
    const range = document.createRange();
    const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const clipped = text.some((node) => {
      range.selectNodeContents(node);
      return [...range.getClientRects()].some((rect) => rect.right > Math.min(viewport, box.right) + 3 || rect.left < Math.max(0, box.left) - 3);
    });
    if (clipped || box.right > viewport + 3 || box.left < -3) {
      const label = (element.id || element.textContent.trim().replace(/\s+/g, ' ')).slice(0, 65);
      issues.push(`${element.tagName.toLowerCase()} ${label} (${Math.round(box.left)}..${Math.round(box.right)})`);
    }
  }
  for (const grid of document.querySelectorAll('.shift-grid')) {
    const rowBottoms = new Map();
    for (const card of grid.children) {
      const box = card.getBoundingClientRect();
      const action = card.querySelector(':scope > a');
      if (!action) continue;
      const row = Math.round(box.top);
      const bottom = action.getBoundingClientRect().bottom;
      if (rowBottoms.has(row) && Math.abs(rowBottoms.get(row) - bottom) > 3) {
        issues.push('Shift card actions are not aligned within the row');
      }
      rowBottoms.set(row, bottom);
    }
  }
  return { viewport, documentWidth: document.documentElement.scrollWidth, issues };
}

async function inspectPage(target, page, width) {
  const ws = new WebSocket(target);
  await once(ws, 'open');
  let seq = 0;
  const waiting = new Map();
  const events = new Map();
  ws.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message);
    events.get(message.method)?.();
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    const timeout = setTimeout(() => {
      waiting.delete(id);
      reject(Error(`${method} timed out on ${page} at ${width}px`));
    }, 15000);
    waiting.set(id, ({ result, error }) => {
      clearTimeout(timeout);
      waiting.delete(id);
      error ? reject(Error(error.message)) : resolve(result);
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
  try {
    await send('Page.enable');
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['*googletagmanager.com/*', '*secureprivacy.ai/*', '*google-analytics.com/*'] });
    await send('Emulation.setDeviceMetricsOverride', { width, height: 880, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const loaded = new Promise((resolve) => events.set('Page.domContentEventFired', resolve));
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/${page}` });
    await Promise.race([loaded, delay(4000, undefined, { ref: false })]);
    const { result, exceptionDetails } = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true,
      expression: `(async () => { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))]); return (${inspectLayout})(); })()` });
    if (exceptionDetails || !result.value) throw Error(`Layout inspection failed: ${page}`);
    return result.value;
  } finally { ws.close(); }
}

try {
  let port;
  for (let attempt = 0; attempt < 80 && !port; attempt += 1) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0].trim(); }
    catch { if (browser.exitCode !== null) throw Error(`Chromium exited with ${browser.exitCode}`); await delay(125); }
  }
  if (!port) throw Error('Chromium remote debugging did not start.');
  const endpoint = `http://127.0.0.1:${port}`;
  const tasks = pages.flatMap((page) => widths.map((width) => [page, width]));
  let failures = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    const tab = await (await fetch(`${endpoint}/json/new?about:blank`, { method: 'PUT' })).json();
    for (let task = tasks.shift(); task; task = tasks.shift()) {
      const [page, width] = task;
      const result = await inspectPage(tab.webSocketDebuggerUrl, page, width);
      if (result.documentWidth > result.viewport + 3 || result.issues.length) {
        failures += 1;
        console.log(`${page} @ ${width}px (${result.documentWidth}px document): ${result.issues.slice(0, 10).join('; ')}`);
      }
    }
  }));
  console.log(`${pages.length * widths.length} layouts checked; ${failures} flagged.`);
  if (failures) process.exitCode = 1;
} finally {
  browser.kill();
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
