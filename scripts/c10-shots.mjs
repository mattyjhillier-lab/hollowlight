// C10 screenshots: Almanac companion pages (Howie / Flambé / an unmet Ophimber), a resting spirit page, the Characters page companion panel,
// hero cards with their companion line, the results Bond beat that names the companion, and the summons notice's retired-titles line.
// Needs a build made WITH both switches on (the shipped data keeps them off): a temporary `companions: true` + `retireSummons: true` build
// (never committed), then:   node scripts/c10-shots.mjs <distDirWithSwitchesOn>
// Own Chrome (port 9499) + own static server (4299). Seeds localStorage with the C8 f3 veteran fixture, made into a three-hero lantern.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { data } from '../tests/helpers.mjs';
import { bondCelebration } from '../src/ui/charcopy.js';

const DIST = process.argv[2];
if (!DIST || !existsSync(join(DIST, 'index.html'))) { console.error('usage: node scripts/c10-shots.mjs <distDirWithSwitchesOn>'); process.exit(1); }
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const PORT = 9499, HTTP = 4299;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const VIEWS = { desk: [1280, 720, 1, false], phone: [375, 812, 2, true], phoneland: [844, 390, 2, true] };
const OUT = 'docs/screenshots/c10';
mkdirSync(OUT, { recursive: true });
const FX = JSON.parse(readFileSync(new URL('../tests/fixtures/saves/c8-v6.json', import.meta.url), 'utf8')).saves;
const raw = JSON.parse(typeof FX.f3_veteran === 'string' ? FX.f3_veteran : JSON.stringify(FX.f3_veteran));
raw.chars = { wren: { xp: 8805, keep: 0, woke: true }, elias: { xp: 3705, keep: 0, woke: true }, hearthwarden: { xp: 0, keep: 0, woke: true } };
raw.stats = { ...raw.stats, charsUsed: { elias: 40, wren: 30 }, evolved: { phantom_stampede: 2, howling_legion: 1, dire_alpha: 1, spirit_tempest: 1 }, weaponsUsed: { ghost_wolves: 30, spirit_bolts: 4, holy_orbit: 40 } };
raw.titles = { got: ['friend_wolves', 'friend_glyphs'], pick: 'friend_wolves' };
const SAVE = JSON.stringify(raw);
const BEAT = [...bondCelebration({ hero: 'wren', from: 14, to: 16, gain: 120 }, data, { companions: true })]; // the real view model (real copy)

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
  const dir = mkdtempSync(join(tmpdir(), 'hl-c10-'));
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
async function boot(c, view) {
  const [w, h, dpr, mobile] = VIEWS[view];
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/seed.none` });
  await sleep(400);
  await c.ev(`(()=>{localStorage.clear();localStorage.setItem('hollowlight:save', ${JSON.stringify(SAVE)});return true})()`);
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/` });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if (await c.ev('!!(window.__app && window.__app.ui && window.__app.save && document.querySelector(".u3-title"))')) break; } catch { /* loading */ } }
  await sleep(600);
  await c.ev('(()=>{try{window.__app.treeApi().tourSeen()}catch(e){}return true})()');
}
const closeAlm = (c) => c.ev('(()=>{const u=window.__app.ui;if(u.codexView&&u.closeAlmanac)u.closeAlmanac();else if(u.codexView){u.hide("codex");u.codexView=null;}return true})()').then(() => sleep(300));
const log = [];
const srv = await serve(DIST);
const c = await launch();
try {
  for (const view of Object.keys(VIEWS).filter((v) => !process.env.ONLY || process.env.ONLY.split(',').includes(v))) {
    await boot(c, view);
    log.push({ view, state: await c.ev(`(()=>{const a=window.__app,s=a.save.data;return {comp:a.data.balance.companions,retire:a.data.balance.retireSummons,titles:s.titles,notice:(s.notes||{}).summonsNotice||null}})()`) });
    // the summons notice with the retired-titles line (tree home)
    await c.ev('window.__app.openTree(); true'); await sleep(700);
    await shot(c, `${OUT}/notice-titles-${view}.png`);
    await c.ev('(()=>{const t=window.__app.ui.tree;if(t&&t.dismissNotice)t.dismissNotice();return true})()');
    await c.ev('(()=>{window.__app.ui.showStart(window.__app.ui.onPick);return true})()'); await sleep(400);
    for (const [name, tab, focus] of [['howie', 'heroes', 'p:howie'], ['flambe', 'heroes', 'p:flambe'], ['ophimber-unmet', 'heroes', 'p:ophimber'], ['resting-wolves', 'spirits', 'e:phantom_stampede'], ['whirlwinds', 'spirits', 'e:eye_of_the_gale']]) {
      await c.ev(`(()=>{window.__app.ui.showAlmanac('title', ${JSON.stringify(tab)}, ${JSON.stringify(focus)});return true})()`); await sleep(500);
      if (VIEWS[view][3] && view === 'phone') await c.ev(`(()=>{const it=[...document.querySelectorAll('.cx-item')].find((b)=>(b.getAttribute('data-keys')||'').split(' ').includes(${JSON.stringify(focus)}));if(it)it.click();return true})()`);
      await shot(c, `${OUT}/almanac-${name}-${view}.png`);
      await closeAlm(c);
    }
    await c.ev('(()=>{const u=window.__app.ui;u.hideAll();u.showStart(u.onPick);u.showCharacters("wren");return true})()'); await shot(c, `${OUT}/characters-wren-${view}.png`);
    await c.ev('(()=>{const u=window.__app.ui;u.hideAll();u.showStart(u.onPick);u.showCharacters("elias");return true})()'); await shot(c, `${OUT}/characters-elias-${view}.png`);
    await c.ev('(()=>{const u=window.__app.ui;u.hideAll();u.showStart(u.onPick);u.showHeroSelect(true);return true})()'); await shot(c, `${OUT}/hero-cards-${view}.png`);
    await c.ev(`(()=>{window.__app.ui.celebrate(${JSON.stringify(BEAT)});return true})()`); await sleep(500);
    await shot(c, `${OUT}/results-bond-beat-${view}.png`);
  }
} finally { c.close(); srv.close(); }
writeFileSync(`${OUT}/state.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify(log, null, 0).slice(0, 1500));
