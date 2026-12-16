// C9: choose-your-new-spirit + summons notice screenshots, in-game tree shots with the retire switch ON (C8 had SVG drawings only), and the
// in-browser persistence check (pick -> reload -> still picked, flag cleared). Needs a build made WITH the switch on (the shipped data keeps
// it off): copy dist from a temporary `retireSummons: true` build (never committed), then:
//   node scripts/c9-shots.mjs <distDirWithSwitchOn>
// Own Chrome (port 9498) + own static server (4298). Seeds localStorage with the C8 v6 fixtures (tests/fixtures/saves/c8-v6.json).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const DIST = process.argv[2];
if (!DIST || !existsSync(join(DIST, 'index.html'))) { console.error('usage: node scripts/c9-shots.mjs <distDirWithSwitchOn>'); process.exit(1); }
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const PORT = 9498, HTTP = 4298;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const VIEWS = { desk: [1280, 720, 1, false], phone: [375, 812, 2, true], phoneland: [844, 390, 2, true] };
const FX = JSON.parse(readFileSync(new URL('../tests/fixtures/saves/c8-v6.json', import.meta.url), 'utf8')).saves;
const OUT = 'docs/screenshots/c9', TREE = 'docs/screenshots/c8-tree';
mkdirSync(OUT, { recursive: true }); mkdirSync(TREE, { recursive: true });

function serve(dir) {
  const root = resolve(dir);
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = resolve(join(root, p));
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404, { 'content-type': 'text/html' }); res.end('<!doctype html><title>x</title>'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise((r) => srv.listen(HTTP, '127.0.0.1', () => r(srv)));
}
async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'hl-c9-'));
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-first-run', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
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
const shot = async (c, file) => { await sleep(700); const r = await c.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); console.log('wrote', file); };
async function boot(c, view, fx) {
  const [w, h, dpr, mobile] = VIEWS[view];
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/seed.none` });
  await sleep(400);
  if (fx !== null) await c.ev(`(()=>{localStorage.clear();${fx ? `localStorage.setItem('hollowlight:save', ${JSON.stringify(FX[fx])});` : ''}return true})()`);
  await reload(c);
}
async function reload(c) {
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/` });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if (await c.ev('!!(window.__app && window.__app.ui && window.__app.save && document.querySelector(".u3-title"))')) break; } catch { /* loading */ } }
  await sleep(600);
  await c.ev('(()=>{try{window.__app.treeApi().tourSeen()}catch(e){}return true})()'); // the first-visit tour card would cover the shots
}
const state = (c) => c.ev(`(()=>{const a=window.__app,n=a.save.data.notes||{};return {retire:a.data.balance.retireSummons,respirit:n.respirit||null,starter:n.starter||null,notice:n.summonsNotice||null,needs:a.needsRespirit(),screen:a.ui.screen&&a.ui.screen.id,cls:document.querySelector('.layer-hero')&&document.querySelector('.layer-hero').className,treeV:(JSON.parse(localStorage.getItem(a.save.keys.save)||'{}').tree||{}).v}})()`);
// the first-visit hint card ('The Lantern Web', Got it) covers the tree: close it for the tree shots (never the C9 notice)
const hint = (c) => c.ev(`(()=>{[...document.querySelectorAll('button')].filter((b)=>b.textContent.trim()==='Got it'&&!b.closest('.ts-notice')&&b.offsetParent).forEach((b)=>b.click());return true})()`).then(() => sleep(400));
const key = (c, k) => c.ev(`(()=>{const s=window.__app.ui.screen;const v=s&&s.hero;if(v&&v.onKey)v.onKey({key:${JSON.stringify(k)},preventDefault(){}});return true})()`);

const log = [];
const srv = await serve(DIST);
const c = await launch();
try {
  for (const view of Object.keys(VIEWS)) {
    // 1. Wren's wolves starter (free heart only): no refund note; title, then Begin -> the blocking screen; pick 2; Enter; reload = still picked
    await boot(c, view, 'f1_wolves_starter');
    log.push({ view, fx: 'f1', boot: await state(c) });
    await c.ev('window.__app.openTree(); true'); await sleep(300);
    log.push({ view, fx: 'f1', open: await state(c) });
    await shot(c, `${OUT}/respirit-${view}.png`);
    await key(c, '2');
    await shot(c, `${OUT}/respirit-picked-${view}.png`);
    await key(c, 'Enter'); await sleep(600);
    log.push({ view, fx: 'f1', afterPick: await state(c) });
    await hint(c); await shot(c, `${TREE}/tree-on-new-spirit-${view}.png`);
    await reload(c);
    log.push({ view, fx: 'f1', afterReload: await state(c) });
    // 2. a veteran who started with wolves: the screen (lit hearts say so), the tree notice after the pick; switch-on tree shots
    await boot(c, view, 'f3b_wolves_veteran');
    log.push({ view, fx: 'f3b', boot: await state(c) });
    await c.ev('window.__app.openTree(); true'); await sleep(300);
    await shot(c, `${OUT}/respirit-veteran-${view}.png`);
    await key(c, '1'); await key(c, ' '); await sleep(900);
    log.push({ view, fx: 'f3b', afterPick: await state(c) });
    await shot(c, `${OUT}/notice-tree-${view}.png`);
    await c.ev(`(()=>{const t=window.__app.ui.tree;if(t&&t.dismissNotice)t.dismissNotice();return true})()`);
    await hint(c); await shot(c, `${TREE}/tree-on-veteran-${view}.png`);
    await c.ev(`window.__app.openTree('gt_whirlwinds'); true`); await sleep(500);
    await hint(c); await shot(c, `${TREE}/tree-on-wind-heart-${view}.png`);
    await reload(c);
    log.push({ view, fx: 'f3b', afterReload: await state(c) });
  }
} finally { c.close(); srv.close(); }
writeFileSync(`${OUT}/persistence.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify(log.filter((x) => x.afterReload || x.afterPick), null, 0));
