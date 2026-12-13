// Chunk W: Whirlwinds screenshots + draw-cost probe on the REAL build (dist/; run `npm run build` first). Own Chrome (port 9497) + own static server (4297).
//   node scripts/wind-shots.mjs shots [nameFilter]   base + 3 evolutions: desk 1280x720 (= true 640x360 x2) + phone 375x812 @2x; base also Medium / Low / Calm
//   node scripts/wind-shots.mjs cost                  ms per WindLayer.update and per frame at 10:00 (art on vs off; headless software GL: relative only)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const PORT = 9497, HTTP = 4297;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const VIEWS = { desk: [1280, 720, 1], phone: [375, 812, 2] };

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
  const dir = mkdtempSync(join(tmpdir(), 'hl-wind-'));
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

const G = (evo) => 'whirlwinds:count=5,power=5,area=5,speed=5' + (evo ? ':' + evo : '');
async function open(c, view, tier, calm, grant, t = 120) {
  const [w, h, dpr] = VIEWS[view];
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: view === 'phone' });
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/?style=a&auto=wren&seed=3&god=1&debug=0&retire=1&t=${t}&grant=${grant}` });
  for (let i = 0; i < 80; i++) {
    await sleep(250);
    try { if (await c.ev('!!(window.__app && window.__app.sim && window.__app.scene && window.__app.scene.pools)')) { await c.ev(`window.__app.save.setSettings({quality:'${tier}',reducedMotion:${!!calm}}); true`); return; } } catch { /* loading */ }
  }
  throw new Error('run did not start');
}
// a still hero with a ring of slow immortal small foes (they walk in and the whirls carry them); `tough` adds Root Crawlers + a Bramble Hart (Dust Devils' prey)
const stage = (c, n, tough) => c.ev(`(()=>{const a=window.__app,s=a.sim,p=s.player;s.enemies.length=0;s.xpNeeded=1e9;s.chapter={...s.chapter,waves:[],events:[],bossAt:1e9};s.spawnAcc=[];
  const mk=(t,x,y)=>{const e=s.spawnEnemy(t,x,y);e.hp=e.maxHp=1e9;e.speed=Math.min(e.speed,30);};
  for(let k=0;k<${n};k++){const th=k*2.399,d=70+((k*37)%110);mk(k%2?'wolf':'crow',p.x+Math.cos(th)*d*1.4,p.y+Math.sin(th)*d*0.9);}
  if(${tough ? 1 : 0}){mk('root_crawler',p.x+90,p.y-20);mk('root_crawler',p.x-80,p.y+30);mk('bramble_hart',p.x+20,p.y+80);}
  p.hp=p.maxHp;return s.enemies.length})()`);
const wep = "window.__app.sim.weapons.find(w=>w.id==='whirlwinds')";
const freezeWhen = (c, expr, ms = 25000) => c.ev(`new Promise((res)=>{const t0=performance.now();const f=()=>{let ok=false;try{ok=!!(${expr})}catch(e){}if(ok){window.__app.scene.game.loop.sleep();res(true)}else if(performance.now()-t0>${ms})res(false);else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
const wake = (c) => c.ev('window.__app.scene.game.loop.wake(); true');
const shot = async (c, file, clip) => { const r = await c.send('Page.captureScreenshot', clip ? { format: 'jpeg', quality: 76, clip: { ...clip, scale: 2 } } : { format: 'jpeg', quality: 76 }); writeFileSync(file, Buffer.from(r.data, 'base64')); };
const around = (c, wx, wy, w, h) => c.ev(`(()=>{const sc=window.__app.scene,cv=sc.game.canvas,r=cv.getBoundingClientRect(),wv=sc.cameras.main.worldView,k=r.width/wv.width;return {x:Math.max(0,r.left+(${wx}-wv.x)*k-${w}/2),y:Math.max(0,r.top+(${wy}-wv.y)*k-${h}/2),width:${w},height:${h}}})()`);
const STATES = {
  base: `(()=>{const w=${wep};return w&&w.rt.whirls&&w.rt.whirls.length>=3&&w.rt.whirls.some(x=>x.carried.length>=2&&x.t>0.6)})()`,
  eye: `(()=>{const w=${wep};return w&&w.rt.gale&&w.rt.gale.t>0.8&&w.rt.gale.pulled>=3})()`,
  toss: `(()=>{const w=${wep};return w&&w.rt.toss&&w.rt.toss.length>=1&&window.__app.sim.fx.some(f=>f.kind==='whirlLand')})()`,
  devils: `(()=>{const w=${wep};return w&&w.rt.whirls&&w.rt.whirls.filter(x=>x.dv&&x.t>0.9).length>=2})()`,
};
const focus = (c, st) => c.ev(`(()=>{const w=${wep},st=${JSON.stringify(st)};if(st==='eye'&&w.rt.gale)return [w.rt.gale.x,w.rt.gale.y];if(st==='toss'&&w.rt.toss[0])return [w.rt.toss[0].e.x,w.rt.toss[0].e.y];if(st==='devils'){const x=w.rt.whirls.find(q=>q.dv);return x?[x.x,x.y]:null}const x=w.rt.whirls.find(q=>q.carried.length);return x?[x.x,x.y]:null})()`);
const EVO = { base: '', eye: 'eye_of_the_gale', toss: 'gale_toss', devils: 'dust_devils' };
const ONLY = process.argv[3] ? new RegExp(process.argv[3]) : null;
async function one(c, out, view, tier, calm, state) {
  const name = `${view}-${tier}${calm ? '-calm' : ''}-${state}`;
  if (ONLY && !ONLY.test(name)) return;
  await open(c, view, tier, calm, G(EVO[state])); await stage(c, 34, state === 'devils');
  const ok = await freezeWhen(c, STATES[state]);
  if (!ok) { console.log(name, 'STATE NOT REACHED'); await wake(c); return; }
  await shot(c, join(out, name + '.jpg'));
  const f = await focus(c, state);
  if (f && view === 'desk') await shot(c, join(out, name + '-zoom.jpg'), await around(c, f[0], f[1], 330, 190));
  console.log(name, JSON.stringify(await c.ev('({sprites:window.__app.scene.wind.sprites})')));
  await wake(c);
}
async function shots(out) {
  mkdirSync(out, { recursive: true });
  const srv = await serve('dist'); const c = await launch();
  try {
    for (const st of ['base', 'eye', 'toss', 'devils']) for (const [view, tier, calm] of [['desk', 'high', 0], ['phone', 'high', 0]]) await one(c, out, view, tier, calm, st);
    for (const [view, tier, calm] of [['desk', 'med', 0], ['desk', 'low', 0], ['desk', 'high', 1]]) await one(c, out, view, tier, calm, 'base');
  } finally { c.close(); srv.close(); }
}
// perf at 10:00: a live run (t=600, real waves, no god), Whirlwinds maxed + an evolution; ms per WindLayer.update and per frame, art on vs off
async function cost() {
  const srv = await serve('dist'); const c = await launch();
  try {
    for (const st of ['base', 'eye', 'toss', 'devils']) for (const tier of ['high', 'low']) {
      await open(c, 'desk', tier, 0, G(EVO[st]), 600);
      await c.ev(`(()=>{const s=window.__app.sim;s.xpNeeded=1e9;s.player.iframes=1e9;s.player.hp=s.player.maxHp=1e9;return 1})()`);
      await sleep(3000);
      const run = (art) => c.ev(`new Promise((res)=>{const sc=window.__app.scene,m=sc.wind,o=Object.getPrototypeOf(m).update;
        let ms=0,calls=0;m.update=function(x){const t=performance.now();${art ? 'o.call(this,x)' : 'void 0'};ms+=performance.now()-t;calls++};
        let frames=0;const t0=performance.now();const f=()=>{frames++;if(performance.now()-t0>6000){delete m.update;res({art:${art},frameMs:+((performance.now()-t0)/frames).toFixed(2),layerMs:+(ms/Math.max(1,calls)).toFixed(4),sprites:m.sprites,foes:window.__app.sim.enemies.length,whirls:(${wep}.rt.whirls||[]).length})}else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
      const on = await run(true), off = await run(false);
      console.log(st, tier, JSON.stringify({ on, off }));
    }
  } finally { c.close(); srv.close(); }
}
const mode = process.argv[2];
if (mode === 'shots') await shots(process.argv[4] || 'docs/screenshots/wind'); else if (mode === 'cost') await cost(); else console.log('usage: shots [filter] [outDir] | cost');
process.exit(0);
