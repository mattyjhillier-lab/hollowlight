// C12a screenshots on the REAL build (dist/; run `npm run build` first): Update B ON by default. A fresh profile starts Wren with NO URL params
// (Howie + Spirit Bolts expected), then the explicit switch-off (?companion=0&retire=0: Ghost Wolves, no companion) for comparison.
// Own Chrome (port 9498) + own static server (4298); closes only what it opened.   node scripts/c12a-shots.mjs <outDir>
// Views: desk 1280x720 (= true 640x360 x2), phone portrait 375x812 @2x.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const PORT = 9498, HTTP = 4298;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const VIEWS = { desk: [1280, 720, 1, false], phone: [375, 812, 2, true] };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

function serve(dir) {
  const root = resolve(dir);
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = resolve(join(root, p));
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise((r) => srv.listen(HTTP, '127.0.0.1', () => r(srv)));
}
async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'hl-c10b-'));
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-first-run', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch { /* retry */ } await sleep(250); }
  const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') console.error('PAGE EXC', d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; const to = setTimeout(() => { pending.delete(i); rej(new Error('cdp timeout: ' + method)); }, 90000); pending.set(i, { res: (v) => { clearTimeout(to); res(v); }, rej: (e) => { clearTimeout(to); rej(e); } }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '')); return r.result.value; };
  const close = () => { try { ws.close(); } catch { /* ignore */ } try { proc.kill(); } catch { /* ignore */ } setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }, 1500); };
  return { send, ev, close };
}

async function shotRun(c, out, view, hero, query) {
  const [w, h, dpr, mobile] = VIEWS[view];
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
  await c.send('Emulation.setUserAgentOverride', { userAgent: mobile ? UA : '' });
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/${query}` });
  for (let i = 0; i < 120; i++) { await sleep(250); try { if (await c.ev('!!(window.__app && window.__app.save && window.__app.startRun)')) break; } catch { /* loading */ } }
  await c.ev(`(()=>{const a=window.__app,s=a.save.data;s.chars=s.chars||{};s.chars[${JSON.stringify(hero)}]={...(s.chars[${JSON.stringify(hero)}]||{}),woke:true};a.startRun(${JSON.stringify(hero)},'normal',null);return 1})()`); // a fresh profile: wake the hero (Elias sleeps until earned)
  for (let i = 0; i < 160; i++) { await sleep(250); try { if (await c.ev('!!(window.__app.sim && window.__app.sim.state==="running" && window.__app.sim.time>4)')) break; } catch { /* loading */ } }
  const info = await c.ev(`(()=>{const s=window.__app.sim;s.player.hp=s.player.maxHp;return {weapons:s.weapons.map((w)=>w.id),companion:s.companion?s.companion.id:null,retire:s.retireOn,debug:window.__app.isDebugRun()}})()`);
  await sleep(1500);
  const name = `${hero}-${query ? 'switch-off' : 'default'}-${view}`;
  const r = await c.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, name + '.png'), Buffer.from(r.data, 'base64'));
  console.log(name, JSON.stringify(info));
}

const out = resolve(process.argv[2] || 'docs/screenshots/c12a');
mkdirSync(out, { recursive: true });
const srv = await serve('dist');
const c = await launch();
try {
  for (const view of ['desk', 'phone']) {
    await shotRun(c, out, view, 'wren', '');
    await shotRun(c, out, view, 'elias', '');
  }
  await shotRun(c, out, 'desk', 'wren', '?companion=0&retire=0');
} finally { c.close(); srv.close(); }
