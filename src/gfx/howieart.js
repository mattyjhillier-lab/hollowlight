// Howie, Wren's companion (The Tracker), LOCKED look 'TRACKER PUP LOOK' (2026-11-15): A Lantern Scruff. A scrappy moon-blue ghost-wolf pup, scruffy
// coat, cheek ruff, low bushy tail, ear tips + tail tip glowing Wren amber. Ported from the approved sandbox (wip/pup-look, docs/mockups/pup-look/art.js,
// option A only, drawing unchanged) onto the real Wren helpers. Same design units as Wren (1 du = DU world units), origin = ground under the paws, faces +x.
// Baked once into ONE atlas ('howie_rig') of whole-pose frames: idle sit (+ blink), trot x4, dart x2, bite-snap x3, howl x2. The soft under-glow and the
// trailing motes are NOT baked (the view adds them on Med/High only, so Low / Battery saver drop them and keep the readable body).
import { shape, S, E, CAP, stroke, fillP, glowAt, dot, ell, mix } from './wrenart.js';

const F = (n) => (+n).toFixed(2);
const INK = '#2a0f30';
const TAU = Math.PI * 2;
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// closed outline through points; a point [x,y,1] is a sharp corner (fur tuft tip), others are smoothed (quadratic through midpoints)
function outline(pts) {
  const n = pts.length; const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let p = mid(pts[n - 1], pts[0]); let d = `M${F(p[0])} ${F(p[1])}`;
  for (let i = 0; i < n; i++) {
    const v = pts[i]; const m = mid(v, pts[(i + 1) % n]);
    d += v[2] ? ` L${F(v[0])} ${F(v[1])} L${F(m[0])} ${F(m[1])}` : ` Q${F(v[0])} ${F(v[1])} ${F(m[0])} ${F(m[1])}`;
  }
  return d + 'Z';
}
// fur tufts between a and b (clockwise outline => outward normal = (dy,-dx)); n tufts, depth h; returns points incl. a, excl. b
function jag(a, b, n, h, lean = 0.25) {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; const nx = dy / l; const ny = -dx / l;
  const out = [[a[0], a[1]]];
  for (let i = 0; i < n; i++) {
    const t0 = (i + 0.5 + lean) / n; const t1 = (i + 1) / n;
    out.push([a[0] + dx * t0 + nx * h, a[1] + dy * t0 + ny * h, 1]);
    if (i < n - 1) out.push([a[0] + dx * t1 - nx * h * 0.15, a[1] + dy * t1 - ny * h * 0.15]);
  }
  return out;
}
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const bz = (p, t) => { const u = 1 - t; return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6], u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]]; };
function taper(p, wf, n = 20) {
  const L = []; const R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n; const q = bz(p, t); const a = bz(p, Math.max(0, t - 0.02)); const b = bz(p, Math.min(1, t + 0.02));
    const dx = b[0] - a[0]; const dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; const w = wf(t);
    L.push([q[0] - (dy / l) * w, q[1] + (dx / l) * w]); R.push([q[0] + (dy / l) * w, q[1] - (dx / l) * w]);
  }
  return L.concat(R.reverse());
}

// palette (moon-blue wolf-light family) and body plan of option A Lantern Scruff (du)
export const HOWIE_PAL = { fur: '#bcdcf4', saddle: '#7fa4d0', light: '#eef8ff', inner: '#a9c2e4', nose: '#26304a', eye: '#1b2740', tip: '#ffb84a', tipHot: '#ffe2a0', glow: '#9fd8ff' };
const P = HOWIE_PAL;
const G = { L: 27, cr: 10.5, hr: 9.5, leg: 13, lw: 3.4, paw: 4.2, R: 14.5, mz: 1.05, ear: 1.0, earW: 0.62 };

// ---- pose solver: joints (du) for a pose at time t (unchanged from the sandbox) ------------------------------------------------------
export function solveHowie(pose, t) {
  const { L, cr, hr, leg, R } = G;
  const o = { ears: 0, mouth: 0, eyes: 1, tailA: 0, lean: 0, stretch: 1 };
  const sitH = leg + cr * 0.7;
  if (pose === 'idle' || pose === 'howl') {
    const howl = pose === 'howl';
    o.sit = true;
    o.hip = [-L * 0.32, -hr * 0.95];
    o.sh = [L * 0.22, -sitH - cr * 0.35];
    o.head = [L * 0.3 + R * 0.12, o.sh[1] - cr * 0.55 - R * 0.75]; o.headA = howl ? -0.95 : Math.sin(t * 1.3) * 0.06 + (Math.sin(t * 0.4) > 0.85 ? 0.18 : 0);
    o.feet = [[L * 0.36, 0], [L * 0.2, 0], [-L * 0.02, 0], [-L * 0.16, 0]];
    o.tailRoot = [-L * 0.32 - hr * 0.7, -hr * 0.5]; o.tailA = howl ? 0.15 : Math.sin(t * 5) * 0.25;
    o.ears = howl ? -0.45 : (Math.sin(t * 0.9 + 1) > 0.9 ? -0.25 : 0);
    o.eyes = howl ? 0 : (t % 3.2 < 0.12 ? 0 : 1);
    o.mouth = howl ? 0.75 + Math.sin(t * 6) * 0.08 : 0;
    o.howl = howl;
    return o;
  }
  if (pose === 'trot') {
    const ph = (t * 2.6) % 1; const s = Math.sin(ph * TAU); const bob = -Math.abs(Math.cos(ph * TAU)) * 1.8;
    const by = -leg * 0.72 - cr * 0.62 + bob;
    o.hip = [-L / 2, by + 1]; o.sh = [L / 2, by - 1];
    o.head = [L / 2 + R * 0.62, by - cr * 0.55 - R * 0.55]; o.headA = Math.sin(ph * TAU * 2) * 0.04;
    const sw = leg * 0.55; const lift = leg * 0.35;
    const f = (x, phase) => { const q = Math.sin(ph * TAU + phase); return [x + sw * q, -Math.max(0, Math.cos(ph * TAU + phase)) * lift * (q > 0 ? 1 : 0.3)]; };
    o.feet = [f(L / 2 + 1, 0), f(L / 2 - 1, Math.PI), f(-L / 2, Math.PI), f(-L / 2 + 1, 0)];
    o.tailRoot = [-L / 2 - hr * 0.8, by - hr * 0.3]; o.tailA = 0.2 + s * 0.12;
    o.mouth = 0.18;
    return o;
  }
  if (pose === 'dart') {
    const ph = (t * 4) % 1; const k = Math.sin(ph * TAU);
    const by = -leg * 1.05 - cr * 0.45 + k * 1.2;
    o.stretch = 1.18;
    o.hip = [-L * 0.6, by + 1.5]; o.sh = [L * 0.6, by];
    o.head = [L * 0.6 + R * 0.95, by - cr * 0.2 - R * 0.55]; o.headA = 0.12;
    const reach = leg * (0.9 + 0.25 * k);
    o.feet = [[L * 0.6 + reach, -leg * 0.62], [L * 0.6 + reach * 0.8, -leg * 0.5], [-L * 0.6 - reach, -leg * 0.42], [-L * 0.6 - reach * 0.85, -leg * 0.3]];
    o.tailRoot = [-L * 0.6 - hr * 0.8, by - hr * 0.2]; o.tailA = 0.95;
    o.ears = -0.85; o.mouth = 0.25; o.speed = true;
    return o;
  }
  // bite: braced, head thrust forward-down, jaws snap open/shut (0.35 s cycle)
  const ph = (t / 0.35) % 1; const open = ph < 0.55 ? sm(ph / 0.55) : 1 - sm((ph - 0.55) / 0.2);
  const by = -leg * 0.66 - cr * 0.62;
  o.hip = [-L * 0.5, by - 2.5]; o.sh = [L * 0.45, by + 1.5];
  o.head = [L * 0.45 + R * 1.0 + open * 2.5, by + cr * 0.05 - R * 0.35]; o.headA = 0.22 - open * 0.12;
  o.feet = [[L * 0.45 + leg * 0.75, 0], [L * 0.45 + leg * 0.45, 0], [-L * 0.5 - leg * 0.15, 0], [-L * 0.5 + leg * 0.15, 0]];
  o.tailRoot = [-L * 0.5 - hr * 0.8, by - hr * 0.5]; o.tailA = -0.35;
  o.ears = -0.35; o.mouth = 0.15 + open * 0.95; o.snap = open; o.bite = true;
  return o;
}

// small parts drawn at k x resolution so Wren's fixed rim offset stays proportionate on thin legs / ears (outline width unchanged)
const shapeK = (c, k, mk, col, o = {}) => { c.save(); c.scale(1 / k, 1 / k); shape(c, mk(k), col, { ...o, w: (o.w ?? 1) * k, x: o.x ? (q) => { q.save(); q.scale(k, k); o.x(q); q.restore(); } : null }); c.restore(); };

function leg(c, j, f, near) {
  const col = near ? P.fur : mix(P.fur, P.saddle, 0.55);
  shapeK(c, 2, (k) => CAP(j[0] * k, j[1] * k, f[0] * k, (f[1] - G.paw * 0.4) * k, G.lw * k, G.lw * 0.85 * k), col, { w: 0.5 });
  const pr = G.paw;
  shapeK(c, 2, (k) => E((f[0] + pr * 0.35) * k, (f[1] - pr * 0.42) * k, pr * k, pr * 0.62 * k), near ? P.light : mix(P.light, P.saddle, 0.45), { w: 0.45 });
}

function tail(c, o, t) {
  const [x, y] = o.tailRoot; const a = o.tailA;
  // wolf tail: bushy, hangs LOW / streams straight back (never curled over the back like a dog)
  const len = 27; const wav = Math.sin(t * 7) * (o.sit ? 0 : 1.5);
  let p;
  if (o.sit) p = [x, y, x - 8, y + 4, x - len * 0.7, y + 6 - a * 6, x - len * 0.95, y + 3 - a * 10];
  else { const [dx, dy] = rot(-len, 0, -a * 0.55); p = [x, y, x + dx * 0.35, y + dy * 0.35 - 3, x + dx * 0.7, y + dy * 0.7 + wav, x + dx, y + dy + wav]; }
  const wmax = 5.4;
  const pts = taper(p, (u) => (u < 0.15 ? 2.6 + u * 18 : wmax * (1 - Math.pow(Math.max(0, u - 0.55) / 0.45, 1.6) * 0.75)) + (u > 0.97 ? -1 : 0), 14);
  const tp = pts.map((q, i) => (i % 3 === 1 && i > 3 && i < pts.length - 3 ? [q[0], q[1], 1] : q));
  shape(c, S(outline(tp)), mix(P.fur, P.saddle, 0.35), { w: 0.6, x: (k) => {
    const end = bz(p, 1); const e2 = bz(p, 0.8);
    fillP(k, `M${F(e2[0])} ${F(e2[1] - 7)} L${F(end[0] - 5)} ${F(end[1] - 7)} L${F(end[0] - 5)} ${F(end[1] + 7)} L${F(e2[0])} ${F(e2[1] + 7)}Z`, P.light, 0.9);
    stroke(k, `M${F(p[0])} ${F(p[1] - 1)} C${F(p[2])} ${F(p[3] - 1.5)} ${F(p[4])} ${F(p[5] - 1.5)} ${F(e2[0])} ${F(e2[1] - 1.5)}`, P.saddle, 1.6, { a: 0.6 });
  } });
  const end = bz(p, 0.96); glowAt(c, end[0], end[1], 11, P.tip, 0.85); dot(c, end[0], end[1], 2.8, P.tip); dot(c, end[0] - 0.4, end[1] - 0.5, 1.3, '#fff4c8');
}

// head at its centre, facing +x. o: ears (rad, - = pinned back), mouth 0..1, eyes 1 open / 0 closed
function head(c, o) {
  const R = G.R; const mz = G.mz;
  const ear = (bx, by, h, wb, lean, col, inner, near) => {
    c.save(); c.translate(bx, by); c.rotate(o.ears + lean);
    const d = (k) => S(`M${F(-wb * k)} 0 Q${F(-wb * 0.8 * k)} ${F(-h * 0.6 * k)} ${F(-wb * 0.2 * k)} ${F(-h * 0.97 * k)} Q${F(0)} ${F(-h * 1.04 * k)} ${F(wb * 0.18 * k)} ${F(-h * 0.95 * k)} Q${F(wb * 0.65 * k)} ${F(-h * 0.5 * k)} ${F(wb * k)} 0Z`);
    shapeK(c, 2, d, col, { w: 0.55, x: (k) => {
      if (inner) {
        fillP(k, `M${F(-wb * 0.55)} 1 Q${F(-wb * 0.45)} ${F(-h * 0.45)} ${F(-wb * 0.12)} ${F(-h * 0.78)} Q${F(wb * 0.3)} ${F(-h * 0.42)} ${F(wb * 0.5)} 1Z`, inner, 0.95);
        for (const q of [-0.25, 0.05, 0.3]) stroke(k, `M${F(wb * q)} 0 l${F(-wb * 0.12)} ${F(-h * 0.3)}`, P.light, 1, { a: 0.9 });
      }
    } });
    if (near !== null) { glowAt(c, 0, -h * 0.98, 6.5, P.tip, 0.65); dot(c, 0, -h * 0.98, 1.5, P.tip); dot(c, -0.3, -h * 1.0, 0.7, P.tipHot); }
    c.restore();
  };
  const eh = R * 0.9 * G.ear; const ew = R * G.earW;
  ear(-R * 0.36, -R * 0.6, eh * 0.95, ew * 0.85, -0.28, mix(P.fur, P.saddle, 0.6), mix(P.inner, P.saddle, 0.3), false);
  ear(R * 0.12, -R * 0.62, eh, ew, 0.1, P.fur, P.inner, true);
  // skull with the cheek ruff (wolf tell): pointed tufts low at the back of the jaw
  const ry = 0.9; const E2 = (a) => [Math.cos(a) * R, Math.sin(a) * R * ry];
  const pts = [];
  for (const a of [-1.8, -1.2, -0.6, 0, 0.6, 1.2]) pts.push(E2(a));
  const r0 = E2(1.6); const r1 = E2(2.9);
  pts.push(...jag([r0[0] + 0.5, r0[1] + 2.4], [r1[0] - 2.4, r1[1] + 1.2], 4, 4.4, 0.1));
  for (const a of [2.9, 3.5, 4.0, 4.45]) pts.push(E2(a));
  shape(c, S(outline(pts)), P.fur, { w: 0.75, x: (k) => {
    fillP(k, `M${F(-R * 1.3)} ${F(-R * 1.3)} L${F(R * 1.0)} ${F(-R * 1.3)} L${F(R * 0.62)} ${F(-R * 0.62)} Q${F(R * 0.42)} ${F(-R * 0.4)} ${F(R * 0.2)} ${F(-R * 0.52)} Q${F(-R * 0.2)} ${F(-R * 0.45)} ${F(-R * 0.5)} ${F(R * 0.05)} Q${F(-R * 0.7)} ${F(R * 0.3)} ${F(-R * 1.3)} ${F(R * 0.2)}Z`, P.saddle, 0.8);
    ell(k, R * 0.25, R * 0.45, R * 0.6, R * 0.42, P.light, 0.95, -0.25);
    ell(k, R * 0.2, -R * 0.5, R * 0.13, R * 0.09, P.light, 0.95, -0.3);
  } });
  // muzzle: short rounded snout, dark nose on the tip; jaw hinges down for bite / howl
  const mx = R * 0.7; const my = R * 0.24; const mrx = R * 0.5 * mz; const mry = R * 0.3;
  const op = o.mouth;
  if (op > 0.08) {
    c.save(); c.translate(R * 0.3, R * 0.36); c.rotate(op * 0.8);
    fillP(c, `M0 -2 L${F(mrx * 1.9)} ${F(-2 - op * 2)} L${F(mrx * 1.7)} ${F(2)} L0 4Z`, '#3a1830', 0.95);
    shapeK(c, 1.6, (k) => E((mrx * 0.95) * k, 3.4 * k, mrx * 0.95 * k, 3.1 * k), P.light, { w: 0.5 });
    fillP(c, `M${F(mrx * 0.6)} 1.4 Q${F(mrx * 1.0)} -0.6 ${F(mrx * 1.4)} 1.2Z`, '#ff8f9a', 0.9);
    fillP(c, `M${F(mrx * 1.62)} 1 l0.8 -2.4 l1 2.4Z`, '#ffffff');
    c.restore();
  }
  c.save(); c.translate(mx, my); c.rotate(-op * 0.18);
  shapeK(c, 1.6, (k) => S(`M${F(-mrx * 0.9 * k)} ${F(-mry * 1.1 * k)} Q${F(mrx * 0.3 * k)} ${F(-mry * 1.35 * k)} ${F(mrx * 1.02 * k)} ${F(-mry * 0.45 * k)} Q${F(mrx * 1.18 * k)} ${F(mry * 0.55 * k)} ${F(mrx * 0.6 * k)} ${F(mry * 0.95 * k)} Q${F(-mrx * 0.2 * k)} ${F(mry * 1.15 * k)} ${F(-mrx * 0.9 * k)} ${F(mry * 0.8 * k)}Z`), P.light, { w: 0.55 });
  ell(c, -mrx * 0.62, mry * 0.1, mrx * 0.42, mry * 0.92, P.light, 1);
  fillP(c, `M${F(mrx * 0.62)} ${F(-mry * 0.95)} Q${F(mrx * 1.0)} ${F(-mry * 1.2)} ${F(mrx * 1.18)} ${F(-mry * 0.55)} Q${F(mrx * 1.15)} ${F(-mry * 0.05)} ${F(mrx * 0.88)} ${F(-mry * 0.05)} Q${F(mrx * 0.55)} ${F(-mry * 0.3)} ${F(mrx * 0.62)} ${F(-mry * 0.95)}Z`, P.nose);
  dot(c, mrx * 0.82, -mry * 0.82, 0.75, '#ffffff', 0.75);
  if (op > 0.25) fillP(c, `M${F(mrx * 0.7)} ${F(mry * 0.7)} l0.9 2.6 l1.1 -2.6Z`, '#ffffff');
  else stroke(c, `M${F(mrx * 0.95)} ${F(-mry * 0.05)} L${F(mrx * 0.9)} ${F(mry * 0.45)} Q${F(mrx * 0.75)} ${F(mry * 0.72)} ${F(mrx * 0.5)} ${F(mry * 0.55)}`, mix(P.light, INK, 0.6), 0.9);
  c.restore();
  // eye: big round dark pup eye with catchlights (friendly; never the Husk ember-in-a-socket look)
  const ex = R * 0.34; const ey = -R * 0.14; const er = R * 0.17;
  if (o.eyes > 0.5) {
    ell(c, ex, ey, er * 0.88, er, P.eye);
    dot(c, ex + er * 0.12, ey - er * 0.38, er * 0.42, '#ffffff'); dot(c, ex - er * 0.35, ey + er * 0.42, er * 0.18, '#cfe9ff', 0.9);
    stroke(c, `M${F(ex - er * 1.1)} ${F(ey - er * 1.25)} Q${F(ex)} ${F(ey - er * 1.75)} ${F(ex + er * 1.1)} ${F(ey - er * 1.1)}`, mix(P.saddle, INK, 0.35), 0.9, { a: 0.7 });
  } else stroke(c, `M${F(ex - er)} ${F(ey - 0.2)} Q${F(ex)} ${F(ey + er * 0.9)} ${F(ex + er)} ${F(ey - 0.4)}`, P.eye, 1.3);
}

// ---- whole pup (sandbox drawPup, option A; opt.glow = the under-glow, 0 for the baked frames) -------------------------------------------
export function drawHowie(c, pose, t, opt = {}) {
  const o = solveHowie(pose, t); const glowK = opt.glow ?? 0;
  const [hx, hy] = o.hip; const [sx, sy] = o.sh;
  // ground shadow (kept on every tier: it seats him on the ground) + optional wolf-light under-glow
  c.save(); c.translate(o.speed ? -4 : 0, 1); c.scale(1, 0.24); glowAt(c, 0, 0, (G.L + G.cr + 8) * (o.speed ? 1.3 : 1), '#04040c', 0.42); c.restore();
  if (glowK > 0) glowAt(c, (sx + hx) / 2, (sy + hy) / 2 - 4, 36, P.glow, 0.28 * glowK);
  // trailing light (locked 'pale-blue pup trailing light'), strongest on the dart; only in the glow set (Low / Battery saver drop it)
  const motes = glowK > 0 ? (o.speed ? 1 : pose === 'trot' ? 0.6 : 0) : 0;
  if (motes) for (let i = 0; i < 7; i++) { const u = ((t * 1.6 + i / 7) % 1); const x = hx - 6 - u * (o.speed ? 46 : 26); const y = hy - 3 + Math.sin(i * 2.3 + t * 3) * 4 - u * 4;
    dot(c, x, y, (1 - u) * (o.speed ? 2.2 : 1.6), i % 2 ? '#ffffff' : P.glow, (1 - u) * 0.85 * motes); }
  // dart: the short speed streaks stay on every tier (they are what reads as a dart at true size)
  if (o.speed) for (let i = 0; i < 3; i++) stroke(c, `M${F(hx - 10 - i * 3)} ${F(hy - 10 + i * 6)} l${F(-18 - i * 6)} 0`, P.glow, 1.4, { a: 0.55 });
  if (!o.sit) tail(c, o, t);
  if (o.sit) leg(c, [sx - 2, sy + 4], o.feet[1], false);
  else { leg(c, [sx - 1.5, sy + 3], o.feet[1], false); leg(c, [hx + 1, hy + 3], o.feet[3], false); }
  if (o.sit) tail(c, o, t);
  const cr = G.cr; const hr = G.hr;
  let body;
  if (o.sit) {
    body = [[hx - hr * 0.95, hy - hr * 0.7], [hx - hr * 0.2, hy - hr * 1.45], [sx - cr * 0.6, sy - cr * 0.85], [sx + cr * 0.35, sy - cr * 1.0], [sx + cr * 1.0, sy - cr * 0.2],
      [sx + cr * 0.75, sy + cr * 0.9], [sx + cr * 0.2, hy + hr * 0.2], [hx + hr * 0.9, -0.5], [hx - hr * 0.5, -0.5], [hx - hr * 1.15, hy + hr * 0.25]];
  } else {
    const st = o.stretch;
    const top = [[hx - hr * 0.9, hy - hr * 0.55], [hx - hr * 0.1, hy - hr * 1.0], [(hx + sx) / 2, Math.min(hy, sy) - Math.min(hr, cr) * 0.95 + (st > 1 ? 1.5 : 0)], [sx - cr * 0.1, sy - cr * 1.02], [sx + cr * 0.8, sy - cr * 0.55]];
    const bot = [[sx + cr * 0.95, sy + cr * 0.3], [sx + cr * 0.2, sy + cr * 0.95], [(hx + sx) / 2, Math.max(hy, sy) + Math.min(hr, cr) * 0.62], [hx + hr * 0.2, hy + hr * 0.95], [hx - hr * 0.95, hy + hr * 0.45]];
    body = top.concat(bot);
  }
  // scruffy coat = tufts along the back and chest
  const out = [];
  for (let i = 0; i < body.length; i++) {
    const a = body[i]; const b = body[(i + 1) % body.length];
    const tuftSeg = o.sit ? (i === 1 || i === 4 || i === 5) : (i === 1 || i === 2 || i === 5 || i === 6);
    if (tuftSeg) out.push(...jag(a, b, 3, 3.2, 0.15)); else out.push(a);
  }
  body = out;
  shape(c, S(outline(body)), P.fur, { w: 0.85, x: (k) => {
    if (o.sit) {
      fillP(k, `M${F(hx - 30)} ${F(hy - 30)} L${F(sx - cr * 0.2)} ${F(sy - cr * 2)} Q${F(sx - cr * 0.5)} ${F(sy + 2)} ${F(hx - 2)} ${F(hy - 2)} Q${F(hx - 8)} ${F(hy + 6)} ${F(hx - 30)} ${F(hy + 8)}Z`, P.saddle, 0.8);
      ell(k, sx + cr * 0.55, sy + cr * 0.15, cr * 0.55, cr * 1.0, P.light, 0.95, -0.15);
    } else {
      fillP(k, `M${F(hx - 30)} ${F(hy - 30)} L${F(sx + 6)} ${F(sy - 30)} L${F(sx + 2)} ${F(sy - cr * 0.35)} Q${F((hx + sx) / 2)} ${F(Math.min(hy, sy) - 1)} ${F(hx - hr)} ${F(hy - 1)}Z`, P.saddle, 0.8);
      ell(k, sx + cr * 0.62, sy + cr * 0.3, cr * 0.6, cr * 0.72, P.light, 0.95, 0.3);
      ell(k, (hx + sx) / 2, Math.max(hy, sy) + cr * 0.7, (sx - hx) * 0.45, cr * 0.35, P.light, 0.55);
    }
  } });
  if (o.sit) {
    shape(c, E(hx + hr * 0.15, hy - hr * 0.15, hr * 0.78, hr * 0.85), P.fur, { w: 0.6, x: (k) => ell(k, hx + hr * 0.1, hy - hr * 0.6, hr * 0.7, hr * 0.4, P.saddle, 0.5) });
    shape(c, E(hx + hr * 0.75, -G.paw * 0.55, G.paw * 1.15, G.paw * 0.6), P.light, { w: 0.5 });
  }
  if (o.sit) leg(c, [sx + 2, sy + 4], o.feet[0], true);
  else { leg(c, [hx + 2.5, hy + 3], o.feet[2], true); leg(c, [sx + 1.5, sy + 3], o.feet[0], true); }
  const R = G.R; const hdx = o.head[0]; const hdy = o.head[1];
  c.save(); c.translate(hdx, hdy); c.rotate(o.headA || 0); head(c, o); c.restore();
  // bite: snap arc in front of the jaws; howl: soft sound rings
  if (o.bite && o.snap > 0.6) {
    const jx = hdx + R * 1.8; const jy = hdy + R * 0.3; const a = (o.snap - 0.6) / 0.4;
    for (const s of [-1, 1]) stroke(c, `M${F(jx - 3)} ${F(jy + s * 9)} Q${F(jx + 5)} ${F(jy + s * 4)} ${F(jx + 4)} ${F(jy)}`, '#ffffff', 2, { a: 0.9 * a });
    for (const an of [-0.5, 0, 0.5]) { const [dx, dy] = rot(7, 0, an); stroke(c, `M${F(jx + 6 + dx * 0.6)} ${F(jy + dy * 0.6)} l${F(dx * 0.5)} ${F(dy * 0.5)}`, '#ffffff', 1.4, { a: 0.8 * a }); }
    glowAt(c, jx + 1, jy, 9, P.glow, 0.6 * a);
  }
  if (o.howl) {
    c.save(); c.translate(hdx, hdy); c.rotate(-0.95);
    for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; const r = 8 + u * 22; stroke(c, `M${F(R + r * 0.5)} ${F(-r * 0.55)} Q${F(R + r)} 0 ${F(R + r * 0.5)} ${F(r * 0.55)}`, P.glow, 2.2 * (1 - u) + 0.4, { a: 0.9 * (1 - u) }); }
    c.restore();
  }
}

// ---- atlas frames (bb/pivot in du; pivot = ground under the paws). Sample times pick the readable key poses of each sandbox loop. -------
// Two sets in the one atlas: plain (Low / Battery saver: no under-glow, no motes) and '_g' (Med/High: the sandbox look with glow 1 and motes).
const hf = (name, bb, pose, t) => [{ name, bb, pv: [0, 0], draw: (c) => drawHowie(c, pose, t, { glow: 0 }) }, { name: name + '_g', bb, pv: [0, 0], draw: (c) => drawHowie(c, pose, t, { glow: 1 }) }];
const BB_SIT = [-52, -70, 42, 8], BB_RUN = [-62, -60, 52, 8], BB_DART = [-82, -56, 64, 8], BB_BITE = [-50, -56, 66, 8], BB_HOWL = [-52, -92, 62, 8];
// bite cycle 0.35 s: t 0.1 = jaws opening, 0.19 = wide, 0.235 = the snap (arc drawn)
export const HOWIE_FRAMES = [
  hf('h_idle', BB_SIT, 'idle', 1.5), hf('h_blink', BB_SIT, 'idle', 3.25),
  ...[0, 1, 2, 3].flatMap((i) => hf(`h_trot${i}`, BB_RUN, 'trot', i / (4 * 2.6))),
  hf('h_dart0', BB_DART, 'dart', 0.0625), hf('h_dart1', BB_DART, 'dart', 0.1875),
  hf('h_bite0', BB_BITE, 'bite', 0.1), hf('h_bite1', BB_BITE, 'bite', 0.19), hf('h_bite2', BB_BITE, 'bite', 0.235),
  hf('h_howl0', BB_HOWL, 'howl', 0.2), hf('h_howl1', BB_HOWL, 'howl', 0.62),
].flat();
export const HOWIE_ATLAS = 'howie_rig';
