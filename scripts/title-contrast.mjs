// Title/front-door text contrast (WCAG): node scripts/title-contrast.mjs <outDir> [baseUrl] [prefix]  (needs `npx vite --port 5193`). Own Chrome, temp profile.
// Per visible text element: text colour (alpha + ancestor opacity applied) vs the real rendered pixels behind it (text hidden in a second capture; text-shadow ignored = conservative).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
const out = process.argv[2] || 'docs/screenshots/title-contrast'; const base = process.argv[3] || 'http://localhost:5193'; const pre = process.argv[4] || '';
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 49396; const dir = mkdtempSync(join(tmpdir(), 'wk-tc-'));
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch { /* retry */ } await sleep(250); }
const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } });
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
const open = async (url, w, h, dpr, mobile) => {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await send('Emulation.setTouchEmulationEnabled', mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  await send('Page.enable'); await send('Runtime.enable'); await send('Page.navigate', { url });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if (await ev('!!(window.__app && window.__app.ui && window.__app.ui.screen)')) break; } catch { /* loading */ } }
  await ev('document.fonts.ready.then(()=>1)'); await sleep(900); };
const png = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
function decode(buf) { // minimal PNG decoder (8-bit RGB/RGBA, non-interlaced)
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8); const d = buf.subarray(p + 8, p + 8 + len); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (type === 'IDAT') idat.push(d); p += 12 + len; }
  const bpp = ct === 6 ? 4 : 3; const raw = inflateSync(Buffer.concat(idat)); const stride = w * bpp; const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)]; for (let x = 0; x < stride; x++) { const v = raw[y * (stride + 1) + 1 + x]; const a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0; let r = v; if (f === 1) r = v + a; else if (f === 2) r = v + b; else if (f === 3) r = v + ((a + b) >> 1); else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); } px[y * stride + x] = r & 255; } }
  return { w, h, bpp, px }; }
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const LIST = `(()=>{const root=document.querySelector('.overlay.layer-start'); const res=[]; const vis=(e)=>{for(let n=e;n&&n!==document.body;n=n.parentElement){const s=getComputedStyle(n); if(s.visibility==='hidden'||s.display==='none')return false;} const r=e.getBoundingClientRect(); return r.width>1&&r.height>1&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;};
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); const seen=new Set(); let n; while((n=w.nextNode())){ if(!n.textContent.trim())continue; const e=n.parentElement; if(seen.has(e)||!vis(e))continue; seen.add(e); const s=getComputedStyle(e); let op=1; for(let a=e;a&&a!==document.body;a=a.parentElement) op*=parseFloat(getComputedStyle(a).opacity); const rg=document.createRange(); rg.selectNodeContents(n); const r=rg.getBoundingClientRect(); res.push({t:n.textContent.trim().slice(0,28),cls:String(e.className.baseVal??e.className).slice(0,26),color:s.color,op,fs:parseFloat(s.fontSize),fw:parseInt(s.fontWeight)||400,x:r.left,y:r.top,w:r.width,h:r.height}); } return res;})()`;
const HIDE = `(()=>{const e=document.createElement('style');e.id='tchide';e.textContent='.overlay.layer-start *{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}';document.head.appendChild(e);return 1})()`;
const VIEWS = [['desktop-1280x720', 1280, 720, 1, false], ['phone-portrait-375x812', 375, 812, 2, true]];
const ST = process.env.STATES ? process.env.STATES.split(',') : ['wren', 'lucinda', 'first'];
const seed = (s) => `(()=>{const A=__app,d=A.save.data;d.gold=1240;d.shards=6;d.stats.runs=14;d.stats.charsUsed={wren:10,elias:4,hearthwarden:2};d.chars={wren:{xp:0,keep:0,woke:true},elias:{xp:0,keep:0,woke:true},hearthwarden:{xp:0,keep:0,woke:true}};d.notes=d.notes||{};d.notes.loadout={hero:'${s === 'lucinda' ? 'hearthwarden' : 'wren'}',weapon:'ghost_wolves'};${s === 'first' ? "d.stats.runs=0;d.gold=0;d.shards=0;d.chars={wren:{xp:0,keep:0,woke:true}};delete d.notes.loadout;" : ''}A.save.saveNow(true);return 1})()`;
let bad = 0; const rows = [];
try {
  for (const st of ST) for (const [n, w, h, d, m] of VIEWS) {
    const url = `${base}/${m ? '?touch=1' : ''}`;
    await open(url, w, h, d, m); await ev('localStorage.clear()'); await open(url, w, h, d, m); await ev(seed(st)); await open(url, w, h, d, m);
    await ev("(()=>{const b=document.querySelector('.pwa-no');if(b)b.click();return 1})()"); await sleep(1800); await ev('window.__cover&&window.__cover.skip&&window.__cover.skip()'); await sleep(900);
    mkdirSync(out, { recursive: true }); const a = await png(); writeFileSync(join(out, `${pre}${st}-${n}.png`), a);
    const els = await ev(LIST); await ev(HIDE); await sleep(300); const bgp = decode(await png()); await ev("document.getElementById('tchide').remove()");
    for (const e of els) {
      const m2 = e.color.match(/[\d.]+/g).map(Number); const al = (m2[3] ?? 1) * e.op; const x0 = Math.max(0, Math.floor(e.x * d)), y0 = Math.max(0, Math.floor(e.y * d)), x1 = Math.min(bgp.w, Math.ceil((e.x + e.w) * d)), y1 = Math.min(bgp.h, Math.ceil((e.y + e.h) * d)); if (x1 - x0 < 2 || y1 - y0 < 2) continue;
      const cs = []; for (let y = y0; y < y1; y += Math.max(1, d)) for (let x = x0; x < x1; x += Math.max(1, d)) { const i = (y * bgp.w + x) * bgp.bpp; const br = bgp.px[i], bg = bgp.px[i + 1], bb = bgp.px[i + 2]; cs.push(cr(L(m2[0] * al + br * (1 - al), m2[1] * al + bg * (1 - al), m2[2] * al + bb * (1 - al)), L(br, bg, bb))); }
      cs.sort((p, q) => p - q); const med = cs[Math.floor(cs.length / 2)], p10 = cs[Math.floor(cs.length * 0.1)]; const large = e.fs >= 24 || (e.fs >= 18.66 && e.fw >= 700); const need = large ? 3 : 4.5; const fail = p10 < need; if (fail) bad++;
      rows.push({ st, view: n, t: e.t, cls: e.cls, fs: e.fs, large, med: +med.toFixed(2), p10: +p10.toFixed(2), need, fail }); }
  }
} finally { proc.kill(); }
for (const r of rows) console.log(`${r.fail ? 'FAIL' : 'ok  '} ${r.st} ${r.view} | ${r.cls} "${r.t}" ${r.fs}px${r.large ? ' L' : ''} med ${r.med} p10 ${r.p10} (need ${r.need})`);
console.log('failing elements:', bad, 'of', rows.length); writeFileSync(join(out, pre + 'ratios.json'), JSON.stringify(rows, null, 1));
process.exit(0);
