// First-launch full-screen card overlap check: node scripts/fs-card-shots.mjs <outDir> [baseUrl] [prefix] (needs `npx vite --port 5193`)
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
const VIEWS = [['375x812',375,812,2,true],['390x844',390,844,2,true],['844x390',844,390,2,true],['768x1024',768,1024,1,true],['1280x720',1280,720,1,false],['667x375',667,375,1,true],['932x430',932,430,1,true],['375x667',375,667,1,true]];
const MEAS = `(()=>{const c=document.querySelector('.pwa-card');if(!c)return {card:false};const R=(e)=>{const r=e.getBoundingClientRect();return{x:r.left,y:r.top,r:r.right,b:r.bottom}};const k=R(c);const hit=[];document.querySelectorAll('.overlay.layer-start button, .overlay.layer-start .lg-btn, .overlay.layer-start .u3-orient').forEach(e=>{if(c.contains(e))return;const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return;const r=R(e);if(r.r-r.x<2)return;if(r.x<k.r&&r.r>k.x&&r.y<k.b&&r.b>k.y)hit.push((e.textContent||e.className).trim().slice(0,24))});return {card:true,box:k,hit}})()`;
try {
  for (const [n, w, h, d, m] of VIEWS) {
    const url = `${base}/${m ? '?touch=1' : ''}`;
    await open(url, w, h, d, m); await ev('localStorage.clear()'); await open(url, w, h, d, m); await sleep(1800); await ev('window.__cover&&window.__cover.skip&&window.__cover.skip()'); await sleep(900);
    mkdirSync(out, { recursive: true }); writeFileSync(join(out, `${pre}${n}.png`), await png());
    console.log(n, JSON.stringify(await ev(MEAS)), await ev("(()=>{const s=document.querySelector('.pwa-slot'),c=document.querySelector('.pwa-card');const g=getComputedStyle(s);return [g.width,g.left,g.right,g.position,c.offsetWidth,c.scrollWidth].join(' ')})()"));
  }
} finally { proc.kill(); }
process.exit(0);
