// Flambé, Elias's companion (The Wick), LOCKED look 'FLAMBE LOOK' (2026-11-15): A Chamberstick. A little flame with a face standing in a wax stub in a tiny
// floating brass chamberstick (Elias's own brass + candle colours). Ported from the approved sandbox (wip/wick-look, docs/mockups/wick-look/art.js, option A only,
// drawing unchanged) onto the real Wren/Elias helpers. Same design units as Elias, origin = the floating base point (he hovers by Elias's far shoulder), faces +x.
// Poses (locked): idle, follow, ward (the dish swings up like a shield, the hit bursts on it), dim (charge spent), relight (a spark, the flame springs back),
// feed (tips the dish and pours light into the Sanctuary Ring). Baked once into ONE atlas ('flambe_rig'). Glows are baked at 0 (GK = 0): the view adds one
// '_g' frame set baked with glow 1 for Med/High; Low / Battery saver use the plain set (outlined flame + brass, no light).
import { shape, S, E, stroke, fillP, dot, ell, mix, glowAt as glowRaw } from './wrenart.js';

let GK = 0; // glow multiplier for the current draw (the atlas bakes at 0; the sandbox default was 1)
const glowAt = (c, x, y, r, col, a) => { if (GK > 0) glowRaw(c, x, y, r, col, Math.min(1, a * GK)); };
const F = (n) => (+n).toFixed(2);
const TAU = Math.PI * 2;
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

function outline(pts) {
  const n = pts.length; const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let p = mid(pts[n - 1], pts[0]); let d = `M${F(p[0])} ${F(p[1])}`;
  for (let i = 0; i < n; i++) {
    const v = pts[i]; const m = mid(v, pts[(i + 1) % n]);
    d += v[2] ? ` L${F(v[0])} ${F(v[1])} L${F(m[0])} ${F(m[1])}` : ` Q${F(v[0])} ${F(v[1])} ${F(m[0])} ${F(m[1])}`;
  }
  return d + 'Z';
}
const bz = (p, t) => { const u = 1 - t; return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6], u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]]; };
function taper(p, wf, n = 18) {
  const L = []; const R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n; const q = bz(p, t); const a = bz(p, Math.max(0, t - 0.02)); const b = bz(p, Math.min(1, t + 0.02));
    const dx = b[0] - a[0]; const dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; const w = wf(t);
    L.push([q[0] - (dy / l) * w, q[1] + (dx / l) * w]); R.push([q[0] + (dy / l) * w, q[1] - (dx / l) * w]);
  }
  return L.concat(R.reverse());
}
const tf = (pts, x, y, s = 1, sy = s) => pts.map((q) => [x + q[0] * s, y + q[1] * sy, q[2]]);

// apricot candle-flame (warmer + rosier than Elias's gold candles, nothing like the lilac Holy Orbit lights); brass + wax = Elias's own
export const FLAMBE_PAL = { fo: '#ffae78', fm: '#ffcf9c', fc: '#fff3dc', eye: '#3a1f2e', cheek: '#ff9c86', glow: '#ffb488', brass: '#d6a94c', wax: '#f3ead8' };
const PAL = FLAMBE_PAL;
const dimP = (P, k) => ({ ...P, fo: mix(P.fo, '#a07a6e', k), fm: mix(P.fm, '#c9a490', k), fc: mix(P.fc, '#e6d2c0', k * 0.6), glow: P.glow });

function face(c, x, y, s, mood, P) {
  const ex0 = x - 3.6 * s; const ex1 = x + 4.6 * s; const er = 2.1 * s;
  const eye = (ex, k) => {
    if (mood === 'closed' || mood === 'happy') { stroke(c, mood === 'happy' ? `M${F(ex - er)} ${F(y + er * 0.4)} Q${F(ex)} ${F(y - er * 1.3)} ${F(ex + er)} ${F(y + er * 0.4)}` : `M${F(ex - er)} ${F(y)} Q${F(ex)} ${F(y + er * 1.1)} ${F(ex + er)} ${F(y)}`, P.eye, 1.15 * s); return; }
    if (mood === 'squeeze') { stroke(c, `M${F(ex - er * k)} ${F(y - er)} L${F(ex + er * 0.4 * k)} ${F(y)} L${F(ex - er * k)} ${F(y + er)}`, P.eye, 1.2 * s); return; }
    const big = mood === 'wide' ? 1.18 : 1;
    ell(c, ex, y, er * 0.86 * big * k, er * 1.22 * big * k, P.eye);
    if (mood === 'sleepy') { fillP(c, `M${F(ex - er * 1.3)} ${F(y - er * 1.6)} L${F(ex + er * 1.3)} ${F(y - er * 1.6)} L${F(ex + er * 1.3)} ${F(y + er * 0.05)} L${F(ex - er * 1.3)} ${F(y + er * 0.05)}Z`, P.fc); stroke(c, `M${F(ex - er)} ${F(y + 0.05)} L${F(ex + er)} ${F(y + 0.05)}`, P.eye, 0.9 * s); return; }
    dot(c, ex + er * 0.25 * k, y - er * 0.5, er * 0.42 * k, '#ffffff'); dot(c, ex - er * 0.3 * k, y + er * 0.55, er * 0.2 * k, '#ffffff', 0.85);
    if (mood === 'wide') dot(c, ex + er * 0.35, y + er * 0.2, er * 0.14, '#ffffff', 0.9);
  };
  if (mood === 'squeeze') { eye(ex0, -1); eye(ex1, 1); } else { eye(ex0, 0.9); eye(ex1, 1); }
  ell(c, ex0 - 1.6 * s, y + 3 * s, 1.9 * s, 1.1 * s, P.cheek, mood === 'sleepy' ? 0.3 : 0.55); ell(c, ex1 + 1.9 * s, y + 3 * s, 2 * s, 1.15 * s, P.cheek, mood === 'sleepy' ? 0.3 : 0.55);
  const mx = x + 1 * s; const my = y + 3.4 * s;
  if (mood === 'wide') ell(c, mx, my + 0.6 * s, 1.1 * s, 1.4 * s, '#7a3040');
  else if (mood === 'squeeze') stroke(c, `M${F(mx - 1.8 * s)} ${F(my + 0.4 * s)} L${F(mx + 1.8 * s)} ${F(my + 0.4 * s)}`, P.eye, 1 * s);
  else if (mood === 'sleepy') stroke(c, `M${F(mx - 1 * s)} ${F(my + 0.3 * s)} Q${F(mx)} ${F(my + 0.8 * s)} ${F(mx + 1 * s)} ${F(my + 0.3 * s)}`, P.eye, 0.8 * s);
  else stroke(c, `M${F(mx - 1.7 * s)} ${F(my)} Q${F(mx)} ${F(my + 1.9 * s)} ${F(mx + 1.7 * s)} ${F(my)}`, P.eye, 1 * s);
}

function flameInside(k, P, cx, cy, r, h, lean) {
  fillP(k, `M${F(cx)} ${F(cy + r * 0.95)} C${F(cx - r * 1.25)} ${F(cy + r * 0.95)} ${F(cx - r * 1.1)} ${F(cy - h * 0.35)} ${F(cx + lean * 0.8)} ${F(cy - h * 0.62)} C${F(cx + r * 1.1)} ${F(cy - h * 0.35)} ${F(cx + r * 1.25)} ${F(cy + r * 0.95)} ${F(cx)} ${F(cy + r * 0.95)}Z`, P.fm, 0.95);
  ell(k, cx + 0.5, cy + r * 0.12, r * 0.8, r * 0.78, P.fc, 0.95);
}
const flick = (t) => ({ le: Math.sin(t * 7.3) * 1.3 + Math.sin(t * 12.1) * 0.6, dh: Math.sin(t * 9.4) * 1.1 + Math.sin(t * 15.7) * 0.5 });

const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
function burst(c, x, y, u, P, rad = 26) {
  const a = 1 - sm(u) * 0.75; const r = 12 + rad * 1.5 * sm(u);
  c.save(); c.globalCompositeOperation = 'lighter'; glowAt(c, x, y, r * 1.9, '#fff1d6', 0.9 * a); glowAt(c, x, y, 16, '#ffffff', 0.8 * a); c.restore();
  stroke(c, circ(x, y, r * 1.25), mix(P.fo, '#2a0f30', 0.35), 6 * a + 1, { a: 0.5 * a });
  stroke(c, circ(x, y, r), '#fff1d6', 5.5 * a + 0.6, { a: 0.95 * a });
  stroke(c, circ(x, y, r * 1.25), P.fo, 3.2 * a + 0.4, { a: 0.9 * a });
  for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU + 0.2; const r0 = r * 1.45; const r1 = r * 1.45 + 9 * a; stroke(c, `M${F(x + Math.cos(an) * r0)} ${F(y + Math.sin(an) * r0)} L${F(x + Math.cos(an) * r1)} ${F(y + Math.sin(an) * r1)}`, '#fff1d6', 2.4, { a: 0.9 * a }); }
}
function spark(c, x, y, s, a = 1) {
  glowAt(c, x, y, 9 * s, '#fff1d6', 0.8 * a);
  fillP(c, `M${F(x)} ${F(y - 6 * s)} Q${F(x + 0.9 * s)} ${F(y - 0.9 * s)} ${F(x + 6 * s)} ${F(y)} Q${F(x + 0.9 * s)} ${F(y + 0.9 * s)} ${F(x)} ${F(y + 6 * s)} Q${F(x - 0.9 * s)} ${F(y + 0.9 * s)} ${F(x - 6 * s)} ${F(y)} Q${F(x - 0.9 * s)} ${F(y - 0.9 * s)} ${F(x)} ${F(y - 6 * s)}Z`, '#fffaf0', a);
}
function motes(c, x, y, t, n, len, dir, P, a = 1) {
  for (let i = 0; i < n; i++) { const u = (t * 1.4 + i / n) % 1; const px = x + dir[0] * u * len + Math.sin(i * 2.7 + t * 3) * 3; const py = y + dir[1] * u * len + Math.cos(i * 1.9 + t * 2.4) * 3;
    dot(c, px, py, (1 - u) * 1.6 + 0.3, i % 2 ? P.fc : P.fo, (1 - u) * 0.85 * a); }
}

function dishA(c, P, x, y, rot, sc = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(sc, sc);
  const b = P.brass; const bInk = mix(b, '#2a0f30', 0.62);
  const loop = 'M-14 0.5 Q-22 -0.5 -22.5 4 Q-22.5 8.5 -16.5 7.5';
  stroke(c, loop, bInk, 5.6); stroke(c, loop, b, 3); stroke(c, 'M-15 0 Q-20.5 -0.3 -21.3 3.4', '#fff0b8', 0.9, { a: 0.7 });
  shape(c, S('M-15.5 0 Q-14.5 6.4 -6 7.6 L6 7.6 Q14.5 6.4 15.5 0Z'), mix(b, '#3a1f4a', 0.12), { w: 0.6 });
  shape(c, E(0, 9.2, 4.2, 2), mix(b, '#3a1f4a', 0.2), { w: 0.45 });
  shape(c, E(0, 0, 15.5, 4.6), b, { w: 0.6, x: (k) => { ell(k, 0, 0.6, 12, 3.1, mix(b, '#5a3a1c', 0.45), 0.6); stroke(k, 'M-12.5 -2.2 Q0 -4.6 12.5 -2.2', '#fff0b8', 1, { a: 0.75 }); } });
  c.restore();
}
function waxA(c, P, x, y, melt = 0) {
  const d = `M${F(x - 6.5)} ${F(y + 0.8)} L${F(x - 6.5)} ${F(y - 7 + melt)} Q${F(x - 6.6)} ${F(y - 9.4 + melt)} ${F(x - 3.5)} ${F(y - 9 + melt)} Q${F(x)} ${F(y - 8 + melt)} ${F(x + 3.5)} ${F(y - 9.2 + melt)} Q${F(x + 6.6)} ${F(y - 9.6 + melt)} ${F(x + 6.5)} ${F(y - 7 + melt)} L${F(x + 6.5)} ${F(y + 0.8)}Z`
    + ` M${F(x + 6.2)} ${F(y - 7 + melt)} Q${F(x + 8.6)} ${F(y - 6.4 + melt)} ${F(x + 8.2)} ${F(y - 2.6)} Q${F(x + 8)} ${F(y - 0.6)} ${F(x + 6.2)} ${F(y - 1.2)}Z`
    + ` M${F(x - 6.2)} ${F(y - 6 + melt)} Q${F(x - 8.2)} ${F(y - 5 + melt)} ${F(x - 7.8)} ${F(y - 3.2)} Q${F(x - 7.4)} ${F(y - 2)} ${F(x - 6.2)} ${F(y - 2.6)}Z`;
  shape(c, S(d), P.wax, { w: 0.6 });
}
function flameA(c, P, x, y, r, h, le, mood, s = 1) {
  const pts = tf([[0, 0.6], [-r * 0.98, -1.2], [-r * 1.12, -h * 0.34], [-r * 0.8, -h * 0.66], [-r * 0.32 + le * 0.7, -h * 0.88], [le - r * 0.05, -h, 1], [r * 0.32 + le * 0.6, -h * 0.84], [r * 0.12 + le * 0.5, -h * 0.74, 1], [r * 0.7 + le * 0.3, -h * 0.62], [r * 1.1, -h * 0.34], [r * 0.98, -1.2]], x, y);
  glowAt(c, x, y - h * 0.4, h * 1.25, P.glow, 0.32);
  shape(c, S(outline(pts)), P.fo, { w: 0.8, x: (k) => flameInside(k, P, x, y - r * 1.05, r * 0.72, h, le) });
  if (mood) face(c, x, y - r * 1.02, s, mood, P);
}
function pour(c, P, x, y, t, len) {
  const p = [x, y, x + 6, y + len * 0.3, x + 2, y + len * 0.7, x - 2, y + len];
  const pts = taper(p, (u) => 3.2 - u * 1.6 + Math.sin(u * 9 + t * 8) * 0.4, 16);
  glowAt(c, x, y + len * 0.6, len * 0.6, P.glow, 0.35);
  stroke(c, outline(pts), mix(P.fm, '#2a0f30', 0.55), 1.6, { a: 0.7 }); // C5: a thin tinted edge (L2) so the pour still reads on the bright Sanctuary ground at true size
  fillP(c, outline(pts), P.fm, 0.9); fillP(c, outline(taper(p, (u) => 1.4 - u * 0.6, 16)), '#fffaf0', 0.9);
  for (let i = 0; i < 5; i++) { const u = (t * 1.8 + i / 5) % 1; const q = bz(p, u); dot(c, q[0] + Math.sin(i * 3) * 4, q[1], 1.4 * (1 - u) + 0.4, '#fffaf0', 0.9); }
  glowAt(c, x - 2, y + len, 18, '#fff1d6', 0.6);
}

// pose at time t; o.u = the ward / relight progress, o.reach = the feed pour length (du), o.glow = glow multiplier (0 in the atlas)
export function drawFlambe(c, pose, t, o = {}) {
  GK = o.glow ?? 0;
  const P = PAL;
  if (GK > 0) { c.save(); c.globalCompositeOperation = 'lighter'; glowAt(c, 0, -20, pose === 'dim' ? 22 : 34, P.glow, pose === 'dim' ? 0.1 : 0.22); c.restore(); }
  const { le, dh } = flick(t); const bob = Math.sin(t * 2.1) * 1.6;
  const R0 = 11; const H0 = 33;
  const blink = t % 3.4 < 0.13;
  if (pose === 'idle' || pose === 'follow') {
    const tilt = pose === 'follow' ? -0.16 : Math.sin(t * 1.3) * 0.04; const lean = pose === 'follow' ? -7 : 0;
    c.save(); c.translate(0, bob); c.rotate(tilt);
    if (pose === 'follow' && GK > 0) motes(c, -10, -18, t, 6, 34, [-1, 0.15], P);
    dishA(c, P, 0, 0, 0); waxA(c, P, 0, 0);
    stroke(c, 'M0 -8.6 L0 -11', '#4a3238', 1.4);
    flameA(c, P, 0, -7.5, R0, H0 + dh, le + lean, blink ? 'closed' : 'open');
    c.restore(); return;
  }
  if (pose === 'ward') {
    const u = o.u ?? 0.35;
    c.save(); c.translate(0, bob * 0.3);
    waxA(c, P, -3, 0); stroke(c, 'M-3 -8.6 L-3 -11', '#4a3238', 1.4);
    flameA(c, P, -3, -7.5, R0 * 1.06, H0 * 0.82, -4, 'squeeze');
    dishA(c, P, 15, -12, -1.38, 1.08);
    burst(c, 30, -13, u, P, 22);
    c.restore(); return;
  }
  if (pose === 'dim') {
    const Q = dimP(P, 0.45);
    c.save(); c.translate(0, bob * 0.4 + 2);
    dishA(c, Q, 0, 0, 0); waxA(c, Q, 0, 0);
    stroke(c, 'M0 -8.6 L0 -11', '#4a3238', 1.4);
    stroke(c, `M0.5 -22 Q${F(-3 + Math.sin(t * 2) * 2)} -28 1 -33 Q${F(4 + Math.sin(t * 2.3))} -38 0 -43`, '#c9c2c8', 1.2, { a: 0.45 });
    flameA(c, Q, 0, -7.5, R0 * 0.62, H0 * 0.5 + dh * 0.4, le * 0.4, t % 2.6 < 0.2 ? 'closed' : 'sleepy', 0.72);
    c.restore(); return;
  }
  if (pose === 'relight') {
    const u = o.u ?? 0.55; const g = 0.55 + 0.45 * sm(u * 1.6);
    c.save(); c.translate(0, bob);
    dishA(c, P, 0, 0, 0); waxA(c, P, 0, 0); stroke(c, 'M0 -8.6 L0 -11', '#4a3238', 1.4);
    flameA(c, P, 0, -7.5, R0 * (0.75 + 0.25 * g), H0 * g * 1.08, le, 'wide', 0.85 + 0.15 * g);
    spark(c, 9, -36 * g, 1.1, 1 - u * 0.5); spark(c, -10, -24, 0.6, 0.8);
    for (let i = 0; i < 6; i++) { const an = -Math.PI / 2 + (i - 2.5) * 0.45; dot(c, Math.cos(an) * (16 + u * 10), -18 + Math.sin(an) * (16 + u * 10), 1.3, P.fc, 0.8 * (1 - u * 0.6)); }
    c.restore(); return;
  }
  // feed: tips its dish and pours a stream of light down into the Sanctuary Ring; flame tall and bright, eyes happy
  c.save(); c.translate(0, bob * 0.5); c.rotate(0.5);
  glowAt(c, 0, -18, 60, P.glow, 0.45);
  dishA(c, P, 0, 0, 0); waxA(c, P, 0, 0); stroke(c, 'M0 -8.6 L0 -11', '#4a3238', 1.4);
  flameA(c, P, 0, -7.5, R0 * 1.1, H0 * 1.22 + dh, le - 6, 'happy', 1.05);
  c.restore();
  pour(c, P, 14, 4, t, o.reach ?? 46);
}

// ---- atlas frames (bb/pivot in du; pivot = the floating base point) ---------------------------------------------------------------------
// Two sets in the one atlas: plain (Low / Battery saver: no glow, no motes) and '_g' (Med/High: the sandbox look, glow 1).
const ff = (name, bb, pose, t, o = {}) => [{ name, bb, pv: [0, 0], draw: (c) => drawFlambe(c, pose, t, { ...o, glow: 0 }) }, { name: name + '_g', bb, pv: [0, 0], draw: (c) => drawFlambe(c, pose, t, { ...o, glow: 1 }) }];
const BB_I = [-52, -64, 34, 16], BB_W = [-50, -76, 92, 50], BB_D = [-34, -56, 30, 16], BB_R = [-40, -72, 36, 16], BB_F = [-40, -74, 48, 52];
// Locked anchors round Elias (du from his feet, +x = the way he faces): from the approved sandbox (docs/mockups/wick-look index.html AT).
export const FLAMBE_AT = { idle: [-46, -66], follow: [-58, -60], ward: [30, -58], dim: [-44, -62], relight: [-44, -66], feed: [-74, -34] };
export const FEED_REACH = 36; // pour length (du) from the tipped dish to the ground at the feed anchor (sandbox: (ground - anchor) / du + 2)
export const FLAMBE_FRAMES = [
  ...[0, 1, 2].map((i) => ff(`f_idle${i}`, BB_I, 'idle', 0.4 + i * 0.23)), ff('f_blink', BB_I, 'idle', 3.43),
  ...[0, 1, 2].map((i) => ff(`f_follow${i}`, BB_I, 'follow', 0.4 + i * 0.23)),
  ...[0, 1, 2].map((i) => ff(`f_ward${i}`, BB_W, 'ward', 0, { u: [0.08, 0.35, 0.7][i] })),
  ff('f_dim0', BB_D, 'dim', 0.5), ff('f_dim1', BB_D, 'dim', 1.6),
  ...[0, 1, 2].map((i) => ff(`f_relight${i}`, BB_R, 'relight', 0.2 * i, { u: [0.1, 0.45, 0.85][i] })),
  ff('f_feed0', BB_F, 'feed', 0.3, { reach: FEED_REACH }), ff('f_feed1', BB_F, 'feed', 0.6, { reach: FEED_REACH }),
].flat(2);
export const FLAMBE_ATLAS = 'flambe_rig';
