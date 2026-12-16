// Companions v2 C5 screenshots on the REAL build (dist/; run `npm run build` first). Own Chrome (port 9496) + own static server (4296); closes only what it opened.
//   node scripts/c5-shots.mjs <outDir> [nameFilter]
// For each hero (wren = Howie, elias = Flambé, hearthwarden = Ophimber) runs ?companion=1 (a debug run, never banked) and freezes on a companion beat:
//   views: desk 1280x720 (= true 640x360 x2), phone portrait 390x844 @2x, phone landscape 844x390 @2x (touch + mobile: the phone path)
//   tiers: high, low, saver (Battery saver = phone only; on desk it is the same as Low)
// plus close-ups (3x crop round the hero) of every locked pose on desk High.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const PORT = 9496, HTTP = 4296;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const VIEWS = { desk: [1280, 720, 1, false], portrait: [390, 844, 2, true], landscape: [844, 390, 2, true] };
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
  const dir = mkdtempSync(join(tmpdir(), 'hl-c5-'));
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

async function open(c, view, tier, hero) {
  const [w, h, dpr, mobile] = VIEWS[view];
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
  await c.send('Emulation.setUserAgentOverride', { userAgent: mobile ? UA : '' });
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/?companion=1&god=1&seed=3&debug=0&n=${Math.random()}` });
  for (let i = 0; i < 120; i++) { await sleep(250); try { if (await c.ev('!!(window.__app && window.__app.save && window.__app.startRun)')) break; } catch { /* loading */ } }
  await c.ev(`(()=>{const a=window.__app,s=a.save.data;s.chars=s.chars||{};s.chars[${JSON.stringify(hero)}]={xp:0,keep:0,woke:true};a.save.setSettings({quality:'${tier === 'saver' ? 'low' : tier}',batterySaver:${tier === 'saver'},reducedMotion:false});if(a.applySettings)a.applySettings();a.startRun(${JSON.stringify(hero)},'normal',null);return 1})()`);
  for (let i = 0; i < 160; i++) { await sleep(250); try { if (await c.ev('!!(window.__app.sim && window.__app.sim.companion && window.__app.scene && window.__app.scene.compView && window.__app.scene.compView.on && window.__app.sim.state==="running")')) return true; } catch { /* loading */ } }
  return false;
}
// keep the hero alive and the level-up cards away; foes come to her
const prep = (c) => c.ev(`(()=>{const s=window.__app.sim;s.xpNeeded=1e9;s.player.hp=s.player.maxHp;return s.characterId+':'+s.companion.def.job})()`);
const walk = (c, on, dir = 1) => c.ev(`(()=>{window.__mvOn=${on ? 1 : 0};window.__mvDir=${dir};if(!window.__mvLoop){window.__mvLoop=1;let t0=performance.now();const f=()=>{const n=performance.now(),d=Math.min(0.05,(n-t0)/1000);t0=n;if(window.__mvOn){const p=window.__app.sim.player;p.faceX=window.__mvDir;p.x+=window.__mvDir*78*d}requestAnimationFrame(f)};f()}return 1})()`);
const freezeWhen = (c, expr, ms = 25000) => c.ev(`new Promise((res)=>{const t0=performance.now();const f=()=>{let ok=false;try{ok=!!(${expr})}catch(e){}if(ok){window.__app.scene.game.loop.sleep();res(true)}else if(performance.now()-t0>${ms})res(false);else requestAnimationFrame(f)};f()})`);
const wake = (c) => c.ev('window.__app.scene.game.loop.wake(); true');
const shot = async (c, file, clip) => { const r = await c.send('Page.captureScreenshot', clip ? { format: 'png', clip: { ...clip, scale: clip.scale || 3 } } : { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); };
const around = (c, dx, dy, w, h) => c.ev(`(()=>{const sc=window.__app.scene,cv=sc.game.canvas,r=cv.getBoundingClientRect(),wv=sc.cameras.main.worldView,k=r.width/wv.width,p=window.__app.sim.player;return {x:Math.max(0,r.left+(p.x+${dx}-wv.x)*k-${w}/2),y:Math.max(0,r.top+(p.y+${dy}-wv.y)*k-${h}/2),width:${w},height:${h}}})()`);
const sleepMs = (c, ms) => c.ev(`new Promise((r)=>setTimeout(r,${ms}))`);
const V = 'window.__app.scene.compView', SIM = 'window.__app.sim';
// a small pack close by (on screen) so the companion's beat happens where the camera sees it; they hold still and soak hits
const PACK = (dx, dy) => `(()=>{const s=window.__app.sim,p=s.player;s.enemies.length=0;s.chapter={...s.chapter,waves:[],events:[]};s.spawnAcc=[];for(let i=0;i<7;i++){s.spawnEnemy('wolf',p.x+${dx}+(i%3)*7,p.y+${dy}+Math.floor(i/3)*7);const e=s.enemies[s.enemies.length-1];e.x=p.x+${dx}+(i%3)*7;e.y=p.y+${dy}+Math.floor(i/3)*7;e.hp=e.maxHp=1e6;e.speed=0;}return 1})()`;

// beat -> [setup js (optional), freeze condition]
const BEATS = {
  wren: {
    action: [PACK(50, 10), `${V}.st.pose==='bite' && ${V}.st.biteT>0.15`],
    idle: ['(()=>{const s=window.__app.sim;s.enemies.length=0;s.chapter={...s.chapter,waves:[],events:[]};s.spawnAcc=[];return 1})()', `${V}.st.pose==='idle' && ${V}.st.frame==='h_idle'`],
    trot: ['WALK', `${V}.st.pose==='trot'`],
    dart: [`${SIM}.useAbility()`, `${V}.st.pose==='dart'`],
    howl: [`${V}.howl()`, `${V}.st.pose==='howl' && ${V}.st.howlT>0.2`],
  },
  elias: {
    action: [`(()=>{const s=window.__app.sim;s.player.iframes=0;s.damagePlayer(6);return 1})()`, `${V}.st.pose==='ward' && ${V}.st.wardT>0.1`],
    idle: [null, `${V}.st.pose==='idle'`],
    follow: ['WALK', `${V}.st.pose==='follow'`],
    dim: [`(()=>{const s=window.__app.sim;s.player.iframes=0;s.damagePlayer(6);return 1})()`, `${V}.st.pose==='dim'`],
    relight: [`(()=>{const s=window.__app.sim;s.player.iframes=0;s.damagePlayer(6);s.companion.relT=0.6;return 1})()`, `${V}.st.pose==='relight' && ${V}.st.relT>0.25`],
    feed: [`(()=>{const s=window.__app.sim;s.ability.cdLeft=0;s.useAbility();return 1})()`, `${V}.st.pose==='feed' && ${V}.st.feedT>0.3`],
  },
  hearthwarden: {
    action: [PACK(80, 20), `${SIM}.companion.patches.some((q)=>q.live && ${SIM}.time-q.born>0.3 && q.ttl>0.6)`],
    spit: [PACK(80, 20), `${SIM}.time-${SIM}.companion.spitAt<0.2 && ${SIM}.companion.embers.length>0`],
    patch: [PACK(80, 20), `${SIM}.companion.patches.some((q)=>q.live && ${SIM}.time-q.born>0.3)`],
  },
};

async function one(c, out, view, tier, hero, beat, close) {
  const name = `${hero}-${beat}-${view}-${tier}${close ? '-close' : ''}`;
  if (ONLY && !ONLY.test(name)) return;
  if (!(await open(c, view, tier, hero))) { console.log(name, 'RUN DID NOT START'); return; }
  const job = await prep(c);
  const [setup, cond] = BEATS[hero][beat];
  await sleepMs(c, hero === 'hearthwarden' || beat === 'action' ? 6000 : 1500); // foes walk in
  await c.ev(`(()=>{const s=window.__app.sim;s.player.hp=s.player.maxHp;return 1})()`);
  if (setup === 'WALK') { await walk(c, true, 1); await sleepMs(c, 900); } else if (setup) await c.ev(setup);
  const ok = await freezeWhen(c, cond, 30000);
  await walk(c, false);
  if (!ok) { console.log(name, 'BEAT NOT REACHED', job); await wake(c); return; }
  await sleepMs(c, 150);
  if (close && hero === 'hearthwarden' && beat !== 'spit') await shot(c, join(out, name + '.png'), await c.ev(`(()=>{const sc=window.__app.scene,cv=sc.game.canvas,r=cv.getBoundingClientRect(),wv=sc.cameras.main.worldView,k=r.width/wv.width,s=window.__app.sim,p=s.player;let q=null;for(const x of s.companion.patches)if(x.live&&(!q||x.born>q.born))q=x;const mx=q?(q.x+p.x)/2:p.x,my=q?(q.y+p.y)/2:p.y;return {x:Math.max(0,r.left+(mx-wv.x)*k-160),y:Math.max(0,r.top+(my-wv.y)*k-100),width:320,height:200,scale:2}})()`));
  else if (close) { const off = await c.ev(`(()=>{const v=${V},p=window.__app.sim.player;return v.img?[(v.img.x-p.x)/2,(v.img.y-p.y)/2]:[0,0]})()`); await shot(c, join(out, name + '.png'), await around(c, off[0], off[1] - 2, Math.max(200, Math.abs(off[0]) * 6 + 160), 130)); }
  else await shot(c, join(out, name + '.png'));
  console.log(name, 'ok', job, await c.ev(`(()=>{const v=${V};return v.img?v.img.frame.name+' '+v.img.x.toFixed(1)+','+v.img.y.toFixed(1)+' d'+v.img.depth.toFixed(2):'fx'})()`));
  await wake(c);
}

const ONLY = process.argv[3] ? new RegExp(process.argv[3]) : null;
const out = resolve(process.argv[2] || 'docs/screenshots/companions-c5');
mkdirSync(out, { recursive: true });
const srv = await serve('dist');
const c = await launch();
// pose sheets: the baked atlases as PNG (every locked pose, both sets) on a dark ground
async function sheets(c) {
  if (ONLY && !ONLY.test('atlas')) return;
  if (!(await open(c, 'desk', 'high', 'wren'))) return;
  await c.ev('(()=>{const sc=window.__app.scene;return 1})()');
  for (const key of ['howie_rig', 'flambe_rig', 'comp_fx', 'ophimber_pet']) {
    const url = await c.ev(`(()=>{const sc=window.__app.scene;if(!sc.textures.exists('${key}')){const v=sc.compView;return ''}const src=sc.textures.get('${key}').getSourceImage();const cv=document.createElement('canvas');cv.width=src.width*2;cv.height=src.height*2;const x=cv.getContext('2d');x.fillStyle='#1d2433';x.fillRect(0,0,cv.width,cv.height);x.imageSmoothingEnabled=true;x.drawImage(src,0,0,cv.width,cv.height);return cv.toDataURL('image/png')})()`);
    if (url) writeFileSync(join(out, `atlas-${key}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}

try {
  await sheets(c);
  for (const hero of ['wren', 'elias', 'hearthwarden']) {
    for (const view of ['desk', 'portrait', 'landscape']) for (const tier of ['high', 'low', 'saver']) { if (tier === 'saver' && view === 'desk') continue; await one(c, out, view, tier, hero, 'action', false); }
    for (const beat of Object.keys(BEATS[hero])) await one(c, out, 'desk', 'high', hero, beat, true);
    await one(c, out, 'desk', 'low', hero, 'action', true);
  }
} finally { c.close(); srv.close(); }
