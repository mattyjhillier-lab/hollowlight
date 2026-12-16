// C10b screenshots on the REAL build (dist/; run `npm run build` first): Howie's pawprints, Fetch carry and Howl ring, Ophimber's sparks, at Bond 25.
// Own Chrome (port 9497) + own static server (4297); closes only what it opened.   node scripts/c10b-shots.mjs <outDir> [nameFilter]
// Based on scripts/c5-shots.mjs. Views: desk 1280x720, phone portrait 375x812 @2x. Tiers: high, low (desk + phone), saver (phone).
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
const PORT = 9497, HTTP = 4297;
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

async function open(c, view, tier, hero) {
  const [w, h, dpr, mobile] = VIEWS[view];
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
  await c.send('Emulation.setUserAgentOverride', { userAgent: mobile ? UA : '' });
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Page.navigate', { url: `http://127.0.0.1:${HTTP}/?companion=1&bond=25&god=1&seed=3&debug=0&n=${Math.random()}` });
  for (let i = 0; i < 120; i++) { await sleep(250); try { if (await c.ev('!!(window.__app && window.__app.save && window.__app.startRun)')) break; } catch { /* loading */ } }
  await c.ev(`(()=>{const a=window.__app,s=a.save.data;s.chars=s.chars||{};s.chars[${JSON.stringify(hero)}]={xp:0,keep:0,woke:true};a.save.setSettings({quality:'${tier === 'saver' ? 'low' : tier}',batterySaver:${tier === 'saver'},reducedMotion:false});if(a.applySettings)a.applySettings();a.startRun(${JSON.stringify(hero)},'normal',null);return 1})()`);
  for (let i = 0; i < 160; i++) { await sleep(250); try { if (await c.ev('!!(window.__app.sim && window.__app.sim.companion && window.__app.scene && window.__app.scene.compView && window.__app.scene.compView.on && window.__app.sim.state==="running")')) return true; } catch { /* loading */ } }
  return false;
}
// keep the hero alive and the level-up cards away; foes come to her
const prep = (c) => c.ev(`(()=>{const s=window.__app.sim;s.xpNeeded=1e9;s.player.hp=s.player.maxHp;return s.characterId+':'+s.companion.def.job})()`);
// walk: Wren moves on a slow curve through the real input (so the sim lays prints and her heading turns)
const walk = (c, on) => c.ev(`(()=>{const a=window.__app;window.__mvOn=${on ? 1 : 0};if(!window.__mvLoop){window.__mvLoop=1;window.__mvT=0;const f=()=>{if(window.__mvOn){window.__mvT+=1/60;const t=window.__mvT;a.__mvIn={x:Math.cos(t*0.9),y:Math.sin(t*0.9)}}else a.__mvIn=null;requestAnimationFrame(f)};f()}return 1})()`);
const freezeWhen = (c, expr, ms = 25000) => c.ev(`new Promise((res)=>{const t0=performance.now();const f=()=>{let ok=false;try{ok=!!(${expr})}catch(e){}if(ok){window.__app.scene.game.loop.sleep();res(true)}else if(performance.now()-t0>${ms})res(false);else requestAnimationFrame(f)};f()})`);
const wake = (c) => c.ev('window.__app.scene.game.loop.wake(); true');
const shot = async (c, file, clip) => { const r = await c.send('Page.captureScreenshot', clip ? { format: 'png', clip: { ...clip, scale: clip.scale || 3 } } : { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); };
const around = (c, dx, dy, w, h) => c.ev(`(()=>{const sc=window.__app.scene,cv=sc.game.canvas,r=cv.getBoundingClientRect(),wv=sc.cameras.main.worldView,k=r.width/wv.width,p=window.__app.sim.player;return {x:Math.max(0,r.left+(p.x+${dx}-wv.x)*k-${w}/2),y:Math.max(0,r.top+(p.y+${dy}-wv.y)*k-${h}/2),width:${w},height:${h}}})()`);
const sleepMs = (c, ms) => c.ev(`new Promise((r)=>setTimeout(r,${ms}))`);
const V = 'window.__app.scene.compView', SIM = 'window.__app.sim';
// a small pack close by (on screen) so the companion's beat happens where the camera sees it; they hold still and soak hits
const PACK = (dx, dy) => `(()=>{const s=window.__app.sim,p=s.player;s.enemies.length=0;s.chapter={...s.chapter,waves:[],events:[]};s.spawnAcc=[];for(let i=0;i<7;i++){s.spawnEnemy('wolf',p.x+${dx}+(i%3)*7,p.y+${dy}+Math.floor(i/3)*7);const e=s.enemies[s.enemies.length-1];e.x=p.x+${dx}+(i%3)*7;e.y=p.y+${dy}+Math.floor(i/3)*7;e.hp=e.maxHp=1e6;e.speed=0;}return 1})()`;


const CLEAR = '(()=>{const s=window.__app.sim;s.enemies.length=0;s.chapter={...s.chapter,waves:[],events:[]};s.spawnAcc=[];return 1})()';
// a loose gem 120 u out (beyond pickup range) so Fetch takes it; the fetch timer is set due
const GEM = `(()=>{const s=window.__app.sim,p=s.player;s.gems.length=0;s.addGem(p.x+120,p.y-30,2);s.companion.fetchT=0.01;return 1})()`;
const BEATS = {
  wren: {
    prints: [CLEAR, 'WALK', `${SIM}.companion.prints.filter((q)=>q.live).length>=10 && ${SIM}.time>12`],
    fetch: [CLEAR, GEM, `${V}.cs.phase===2 && ${V}.cs.t>0.18`],
    howl: [PACK(40, 10), `(()=>{const s=window.__app.sim;s.player.hp=s.player.maxHp*0.2;return 1})()`, `${SIM}.companion.howled && ${SIM}.time-${SIM}.companion.howlAt>0.25`],
  },
  hearthwarden: {
    sparks: [PACK(80, 20), null, `${SIM}.companion.patches.some((q)=>q.live && ${SIM}.time-q.born>0.08 && ${SIM}.time-q.born<0.16)`],
  },
};
// the hero's move input comes from the app's input read; the harness steers by patching the sim step input (render-side test only)
const HOOK = `(()=>{const a=window.__app,s=a.sim;if(s.__hooked)return 1;s.__hooked=1;const st=s.step.bind(s);s.step=(dt,inp)=>st(dt,a.__mvIn||inp);return 1})()`;

async function one(c, out, view, tier, hero, beat) {
  const name = `${hero}-${beat}-${view}-${tier}`;
  if (ONLY && !ONLY.test(name)) return;
  if (!(await open(c, view, tier, hero))) { console.log(name, 'RUN DID NOT START'); return; }
  const job = await prep(c);
  await c.ev(HOOK);
  const [pre, setup, cond] = BEATS[hero][beat];
  if (pre) await c.ev(pre);
  await sleepMs(c, hero === 'hearthwarden' ? 6000 : 2500);
  await c.ev(`(()=>{const s=window.__app.sim;s.player.hp=s.player.maxHp;return 1})()`);
  if (setup === 'WALK') await walk(c, true); else if (setup) await c.ev(setup);
  const ok = await freezeWhen(c, cond, 40000);
  await walk(c, false);
  if (!ok) { console.log(name, 'BEAT NOT REACHED', job); await wake(c); return; }
  await sleepMs(c, 150);
  await shot(c, join(out, name + '.png'));
  if (view === 'desk' && tier === 'high') { // close-up round the beat: Howie (prints / fetch), Wren (howl), the newest patch (sparks)
    const off = await c.ev(`(()=>{const v=${V},s=window.__app.sim,p=s.player;if('${beat}'==='sparks'){let q=null;for(const x of s.companion.patches)if(x.live&&(!q||x.born>q.born))q=x;return q?[q.x-p.x,q.y-p.y]:[0,0]}if('${beat}'==='howl')return [0,0];return [(v.img.x-p.x)/2,(v.img.y-p.y)/2]})()`);
    await shot(c, join(out, name + '-close.png'), await around(c, off[0], off[1], beat === 'howl' ? 560 : 300, beat === 'howl' ? 420 : 180));
  }
  console.log(name, 'ok', job, await c.ev(`(()=>{const v=${V};return (v.img?v.img.frame.name:'fx')+' prints '+v.prints.filter((i)=>i.visible).length+' waves '+v.waves.filter((i)=>i.visible).length+' sparks '+v.sparks.filter((i)=>i.visible).length+' carry '+(v.carry?1:0)})()`));
  await wake(c);
}

const ONLY = process.argv[3] ? new RegExp(process.argv[3]) : null;
const out = resolve(process.argv[2] || 'docs/screenshots/companion-art2');
mkdirSync(out, { recursive: true });
const srv = await serve('dist');
const c = await launch();
try {
  for (const hero of Object.keys(BEATS)) for (const beat of Object.keys(BEATS[hero])) {
    for (const [view, tier] of [['desk', 'high'], ['desk', 'low'], ['phone', 'high'], ['phone', 'saver']]) await one(c, out, view, tier, hero, beat);
  }
} finally { c.close(); srv.close(); }
