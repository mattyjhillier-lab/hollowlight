// Chunk W: Whirlwinds art (RENDER ONLY: reads the sim's rt.whirls / rt.gale / rt.toss and 'whirlLand' fx, never writes them).
// Look (docs/design/wind-weapon-options.md): little spirit whirlwinds, a funnel of curved strokes narrowing to a point, mint #bff2d6 with a tinted
// darker-mint outline (L2) and a warm cream core stroke, a cool grey-blue ground shadow, a few petals riding the wind. Evolutions add a gold rim.
// Eye of the Gale: one big slow spiral with a gold rim. Gale Toss: a short streak behind a thrown foe + a soft cream landing puff. Dust Devils:
// narrow, taller, dusty-cream funnels with a gold rim. Restraint: no smoke, no black, at most one glow per gale.
// Cost: pooled sprites from ONE baked canvas atlas. High: 3 petals / whirl, spin frames. Medium: 1 petal. Low: no petals, NORMAL blend only.
// Calm motion: no spin frames, no petal orbit, no wobble (fades only).
export const KEY = 'wind_atlas', K = 2; // texels per world unit
export const COL = { mint: 0xbff2d6, cream: 0xfff4d2, gold: 0xffd36b };
const FR = { w0: [0, 0, 48, 56], w1: [48, 0, 48, 56], g0: [96, 0, 48, 56], g1: [144, 0, 48, 56], d0: [192, 0, 32, 64], d1: [224, 0, 32, 64], shadow: [0, 64, 48, 20], petal: [48, 64, 12, 8], petal2: [60, 64, 12, 8], puff: [80, 64, 40, 40], streak: [128, 64, 48, 12], gale: [0, 112, 160, 160] };
export const ATLAS_W = 256, ATLAS_H = 272;
const BASE = { high: { petals: 3, spin: true, add: true }, med: { petals: 1, spin: true, add: true }, low: { petals: 0, spin: false, add: false } };
const CACHE = {};
export function windCaps(tier, phone = false, calm = false) {
  const t = BASE[tier] ? tier : 'med', key = t + (phone ? 'p' : '') + (calm ? 'c' : '');
  if (CACHE[key]) return CACHE[key];
  const b = BASE[t];
  return (CACHE[key] = { tier: t, petals: calm ? Math.min(1, b.petals) : phone ? Math.min(2, b.petals) : b.petals, spin: b.spin && !calm, orbit: !calm, add: b.add });
}

// a funnel (a little tornado): n rings seen from slightly above, stacked top (wide) to bottom (narrow) along a gently curving spine; each ring
// = a faint back arc + a bold front arc; `mir` shifts the curl (the second spin frame). Tinted darker outline (L2), cream core on the top ring.
function funnel(c, x, y, w, h, n, mir, fill, line, core, rim) {
  c.lineCap = 'round';
  const rows = [];
  for (let i = 0; i < n; i++) { const k = i / (n - 1), half = (w / 2 - 3) * (1 - 0.8 * k), cx = x + Math.sin(k * 3.4 + (mir ? 1.4 : 0)) * w * 0.07, yy = y + 6 + k * (h - 13); rows.push([cx, half, yy, 3.6 - 1.8 * k, (mir ? 0.5 : 0) + i * 0.9]); }
  const arc = (cx, half, yy, a0, a1) => { c.beginPath(); c.ellipse(cx, yy, half, Math.max(1.5, half * 0.3), 0, a0, a1); };
  for (const [cx, half, yy, lw] of rows) { arc(cx, half, yy, Math.PI * 1.08, Math.PI * 1.92); c.lineWidth = lw * 0.7; c.strokeStyle = 'rgba(191,242,214,0.45)'; c.stroke(); } // the back of each ring, faint
  const front = (col, add) => { for (const [cx, half, yy, lw, ph] of rows) { const o = (ph % 1) * 0.5; arc(cx, half, yy, 0.05 + o * 0.3, Math.PI - 0.05 - (0.5 - o) * 0.3); c.lineWidth = lw + add; c.strokeStyle = col; c.stroke(); } };
  if (rim) front(rim, 2.6);
  front(line, 1.6);
  front(fill, 0);
  const [cx0, h0, y0] = rows[0]; arc(cx0, h0 * 0.7, y0 + 0.5, 0.4, Math.PI - 0.4); c.lineWidth = 1.3; c.strokeStyle = core; c.stroke(); // the warm cream core
  const [cxn, , yn] = rows[n - 1]; c.beginPath(); c.moveTo(cxn, yn + 1); c.quadraticCurveTo(cxn + (mir ? -2 : 2), yn + 3, cxn, y + h - 2); c.lineWidth = 1.6; c.strokeStyle = line; c.stroke(); // the point touching the ground
}
export function bakeAtlas(c) {
  c.clearRect(0, 0, ATLAS_W, ATLAS_H);
  const at = (f) => FR[f];
  for (const [f, mir] of [['w0', false], ['w1', true]]) { const [x, y, w, h] = at(f); funnel(c, x + w / 2, y + 2, w - 4, h - 4, 6, mir, '#bff2d6', '#5aa889', '#fff4d2', null); }
  for (const [f, mir] of [['g0', false], ['g1', true]]) { const [x, y, w, h] = at(f); funnel(c, x + w / 2, y + 2, w - 6, h - 4, 6, mir, '#c8f5dd', '#4f9a7c', '#fff4d2', 'rgba(255,211,107,0.85)'); }
  for (const [f, mir] of [['d0', false], ['d1', true]]) { const [x, y, w, h] = at(f); funnel(c, x + w / 2, y + 2, w - 6, h - 4, 7, mir, '#f6e2b0', '#8a6a3a', '#fff8e6', 'rgba(255,211,107,0.9)'); }
  { const [x, y, w, h] = at('shadow'); const g = c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w / 2); g.addColorStop(0, 'rgba(58,74,102,0.5)'); g.addColorStop(1, 'rgba(58,74,102,0)'); c.save(); c.translate(x + w / 2, y + h / 2); c.scale(1, h / w); c.translate(-(x + w / 2), -(y + h / 2)); c.fillStyle = g; c.fillRect(x, y + h / 2 - w / 2, w, w); c.restore(); }
  for (const [f, col, ol] of [['petal', '#f6c8d8', '#c98aa0'], ['petal2', '#fff4d2', '#c9b27a']]) { const [x, y, w, h] = at(f); c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2 - 1, h / 2 - 1.2, 0.3, 0, 6.2832); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = ol; c.stroke(); }
  { const [x, y, w] = at('puff'); const cx = x + w / 2, cy = y + w / 2; const g = c.createRadialGradient(cx, cy, w * 0.18, cx, cy, w / 2); g.addColorStop(0, 'rgba(255,244,210,0)'); g.addColorStop(0.6, 'rgba(255,244,210,0.75)'); g.addColorStop(0.85, 'rgba(191,242,214,0.45)'); g.addColorStop(1, 'rgba(191,242,214,0)'); c.fillStyle = g; c.fillRect(x, y, w, w); }
  { const [x, y, w, h] = at('streak'); const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(191,242,214,0)'); g.addColorStop(0.7, 'rgba(191,242,214,0.6)'); g.addColorStop(1, 'rgba(255,244,210,0.9)'); c.fillStyle = g; c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2 - 1, 0, 0, 6.2832); c.fill(); }
  { // the great gale: 3 spiral arms around a calm cream eye, mint with a darker-mint outline and a gold rim
    const [x, y, w] = at('gale'), cx = x + w / 2, cy = y + w / 2, R = w / 2 - 6;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, 'rgba(255,244,210,0.55)'); g.addColorStop(0.35, 'rgba(191,242,214,0.25)'); g.addColorStop(1, 'rgba(191,242,214,0)'); c.fillStyle = g; c.fillRect(x, y, w, w);
    c.lineCap = 'round';
    for (const [col, lw] of [['rgba(255,211,107,0.8)', 9], ['#4f9a7c', 7], ['#bff2d6', 4.5]]) for (let arm = 0; arm < 3; arm++) {
      c.beginPath();
      for (let s = 0; s <= 28; s++) { const k = s / 28, a = arm * 2.0944 + k * 3.6, rr = R * (0.18 + 0.8 * k); const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (s) c.lineTo(px, py); else c.moveTo(px, py); }
      c.lineWidth = lw * 0.9; c.strokeStyle = col; c.stroke();
    }
    c.beginPath(); c.arc(cx, cy, R * 0.14, 0, 6.2832); c.fillStyle = '#fff4d2'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#4f9a7c'; c.stroke();
  }
}

class Slots {
  constructor(scene, key, blend, origin) { this.scene = scene; this.key = key; this.blend = blend; this.origin = origin; this.list = []; this.n = 0; this.top = 0; }
  begin() { this.n = 0; }
  put(frame, x, y, depth, sx, sy, alpha, rot = 0) {
    let im = this.list[this.n];
    if (!im) { im = this.scene.add.image(0, 0, this.key, frame).setBlendMode(this.blend); if (this.origin) im.setOrigin(this.origin[0], this.origin[1]); this.list.push(im); }
    this.n++;
    im.setFrame(frame).setPosition(x, y).setDepth(depth).setScale(sx, sy).setAlpha(alpha).setRotation(rot).setVisible(true);
    return im;
  }
  end() { for (let i = this.n; i < this.top; i++) this.list[i].setVisible(false); this.top = this.n; }
  hide() { this.n = 0; this.end(); }
}

export class WindLayer {
  // gl = { ADD, NORMAL, LINEAR, depthGround, depthLit, depthFx } (passed in so this file never imports Phaser)
  constructor(scene, gl) { this.scene = scene; this.gl = gl; this.ok = false; this.dead = false; this.sprites = 0; this.lastT = 0; }
  get active() { return this.ok; }
  bake() {
    if (this.ok || this.dead) return this.ok;
    try {
      const sc = this.scene, tex = sc.textures.exists(KEY) ? sc.textures.get(KEY) : sc.textures.createCanvas(KEY, ATLAS_W, ATLAS_H);
      if (!tex.frames || !tex.frames.gale) {
        bakeAtlas(tex.getContext());
        for (const n of Object.keys(FR)) tex.add(n, 0, FR[n][0], FR[n][1], FR[n][2], FR[n][3]);
        tex.refresh();
        if (this.gl.LINEAR !== undefined && tex.setFilter) tex.setFilter(this.gl.LINEAR);
      }
      const g = this.gl;
      this.sShade = new Slots(sc, KEY, g.NORMAL); this.sBody = new Slots(sc, KEY, g.NORMAL, [0.5, 0.92]); this.sFx = new Slots(sc, KEY, g.NORMAL); this.sGlow = new Slots(sc, KEY, g.ADD);
      this.ok = true;
    } catch { this.dead = true; this.ok = false; }
    return this.ok;
  }
  all() { return [this.sShade, this.sBody, this.sFx, this.sGlow]; }
  hideAll() { if (!this.ok) return; for (const s of this.all()) s.hide(); this.sprites = 0; }
  reset() { this.lastT = 0; this.hideAll(); }

  // c = { sim, tier, phone, calm, lm (or null), vx0, vy0, vx1, vy1 }; call once a frame
  update(c) {
    const sim = c.sim, w = sim && sim.weapons.find((x) => x.id === 'whirlwinds');
    if (!w || !w.rt || !w.rt.whirls) { if (this.sprites) this.reset(); return; }
    if (!this.bake()) return;
    const T = sim.time; if (T < this.lastT) this.reset(); this.lastT = T;
    const caps = windCaps(c.tier, c.phone, c.calm), g = this.gl, rt = w.rt, evo = w.evo, lm = c.lm;
    for (const s of this.all()) s.begin();
    const inView = (x, y, m) => x > c.vx0 - m && x < c.vx1 + m && y > c.vy0 - m && y < c.vy1 + m;
    const width = (w.s && Number.isFinite(w.s.area) ? w.s.area : 14), devil = evo === 'dust_devils', gold = !!evo;
    // the great gale (Eye of the Gale): under the whirls
    const gl = rt.gale;
    if (gl && inView(gl.x, gl.y, gl.r + 20)) {
      const a = Math.min(1, gl.t / 0.4, gl.life / 0.6), sc = (gl.r * 2.2) / FR.gale[2] * K / K;
      this.sShade.put('shadow', gl.x, gl.y + 4, g.depthGround, gl.r * 2 / FR.shadow[2], gl.r * 0.8 / FR.shadow[3], 0.6 * a);
      this.sFx.put('gale', gl.x, gl.y, g.depthLit - 1, sc, sc * 0.62, 0.85 * a, caps.spin ? -gl.t * 1.6 : 0);
      if (caps.add) this.sGlow.put('puff', gl.x, gl.y, g.depthLit - 1, gl.r / 20, gl.r / 32, 0.25 * a);
      if (lm) lm.add(gl.x, gl.y, gl.r * 1.5, COL.mint, 0.35 * a);
    }
    // the small whirls
    for (const wh of rt.whirls) {
      if (!inView(wh.x, wh.y, 40)) continue;
      const life = 4, a = Math.min(1, wh.t / 0.2, Math.max(0, life - wh.t) / 0.35);
      if (a <= 0) continue;
      const s = (devil ? 0.8 : 1) * width * 2.1 / (devil ? FR.d0[2] * 1.5 : FR.w0[2]), frame = (devil ? 'd' : gold ? 'g' : 'w') + (caps.spin && ((T * 9 + wh.n * 0.37) | 0) % 2 ? '1' : '0');
      const wob = caps.orbit ? Math.sin(T * 7 + wh.n) * 0.06 : 0;
      this.sShade.put('shadow', wh.x, wh.y + 1, g.depthGround, width * 1.6 / FR.shadow[2], width * 0.6 / FR.shadow[3], 0.7 * a);
      this.sBody.put(frame, wh.x, wh.y + 2, g.depthLit + (wh.y - c.vy0) * 1e-4, s, s, 0.92 * a, wob);
      for (let i = 0; i < caps.petals; i++) {
        const ang = (caps.orbit ? T * 5.5 : 0) + i * 2.094 + wh.n, rr = width * 0.6, hh = 6 + i * 5;
        this.sFx.put(i % 2 ? 'petal2' : 'petal', wh.x + Math.cos(ang) * rr, wh.y - hh + Math.sin(ang) * rr * 0.35, g.depthLit + 0.01, 0.5, 0.5, 0.9 * a, ang);
      }
    }
    // Gale Toss: a short streak behind each thrown foe; landing puffs from the sim's whirlLand fx
    if (rt.toss) for (const f of rt.toss) { const e = f.e; if (!e || !inView(e.x, e.y, 30)) continue; const ang = Math.atan2(f.vy, f.vx); this.sFx.put('streak', e.x - Math.cos(ang) * 10, e.y - Math.sin(ang) * 10 - 4, g.depthFx, 0.6, 0.6, 0.85, ang); }
    for (const f of sim.fx) if (f.kind === 'whirlLand' && inView(f.x, f.y, 30)) { const k = Math.max(0, f.ttl / 0.3), r = f.r * (1.3 - 0.3 * k); this.sFx.put('puff', f.x, f.y, g.depthFx, r / 16, r / 22, 0.9 * k); }
    let n = 0; for (const s of this.all()) { n += s.n; s.end(); }
    this.sprites = n;
  }
}
