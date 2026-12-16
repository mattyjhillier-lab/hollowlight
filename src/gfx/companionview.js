// Companions v2 C5: the three companions' art in the run (RENDER ONLY: reads sim.companion, never writes it; src/sim is untouched).
// Howie (Wren) and Flambé (Elias) are one pooled image each from their baked atlas (howieart.js / flambeart.js); Ophimber (Lucinda) is drawn by
// LucindaRig (her follow / perch, now with the spit frame), so here she only gets her embers in flight and the fire patches (pooled, cap 6 = the sim cap).
// Tiers: Med/High = the '_g' frames (baked glow + motes), patch glow (additive) and flame tongues; Low / Battery saver = plain frames, one flat patch
// sprite each (normal blend), no glow, no tongues. Calm motion: no flicker cycles (static idle frames, steady patches). No allocation per frame.
import { buildRigAtlas, DU, TEX, FEET, shape, S, glowAt, mix } from './wrenart.js';
import { HOWIE_FRAMES, HOWIE_ATLAS, HOWIE_PAL } from './howieart.js';
import { FLAMBE_FRAMES, FLAMBE_ATLAS } from './flambeart.js';
import { newHowie, howieStep, howieHowl, newFlambe, flambeStep, spitting, emberAt, patchAlpha, EMBER_LOOK, pawAlpha, pawShown, PAW_LOOK, newCarry, carryStart, carryStep, carriedGem, howlRing } from './companionlook.js';
import { PAW_HARD } from '../sim/companion.js';
import { EMBER_HARD } from '../sim/companion.js';

const K = DU / TEX; // world units per atlas texel (same density as the hero rigs)
export const FX_ATLAS = 'comp_fx';
const FXK = 4; // texels per world unit in the fx atlas
const FX = { ember: [0, 0, 24, 24], eglow: [24, 0, 48, 48], patch: [72, 0, 112, 112], pglow: [184, 0, 64, 64], ring: [248, 0, 64, 64], t0: [312, 0, 24, 40], t1: [336, 0, 24, 40], t2: [360, 0, 24, 40] };
const FXW = 384, FXH = 112;
const COL = { core: '#fff1c2', amber: '#ffb35c', rose: '#e07a6b' }; // the Dragonfire ramp (meteorfx.js): warm lantern light, never scorch or smoke

const fin0 = (v) => (Number.isFinite(v) ? v : -1);
const mk = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h)); return cv; };
const put = (scene, key, cv) => { if (scene.textures.exists(key)) scene.textures.remove(key); return scene.textures.addCanvas(key, cv); };
function addFrames(tex, frames) {
  for (const [name, f] of Object.entries(frames)) { const fr = tex.add(name, 0, f.x, f.y, f.w, f.h); fr.customPivot = true; fr.pivotX = f.ox; fr.pivotY = f.oy; }
}

// a small flame lick (outlined, Hollowlight style) for the patch tongues; f = flicker frame 0..2
function tongue(c, f) {
  const le = [0, 1.2, -1][f]; const h = [8, 9.2, 7.2][f];
  shape(c, S(`M0 0.4 Q-3.4 0 -3.2 -${(h * 0.35).toFixed(2)} Q-2.6 -${(h * 0.7).toFixed(2)} ${(le).toFixed(2)} -${h.toFixed(2)} Q2.8 -${(h * 0.66).toFixed(2)} 3.2 -${(h * 0.32).toFixed(2)} Q3.3 0 0 0.4Z`), COL.amber, { w: 0.18, x: (k) => {
    k.fillStyle = COL.core; k.globalAlpha = 0.95; k.beginPath(); k.ellipse(le * 0.3, -h * 0.3, 1.6, h * 0.28, 0, 0, Math.PI * 2); k.fill(); k.globalAlpha = 1;
  } });
}

/** Bake the companions' atlases (idempotent; ~50 small canvas frames). which: 'tracker' | 'wick' | 'ember' | 'all'. Browser only. */
export function bakeCompanionArt(scene, which = 'all') {
  const all = which === 'all';
  if ((all || which === 'tracker') && !scene.textures.exists(HOWIE_ATLAS)) { const a = buildRigAtlas(mk, HOWIE_FRAMES, 1024); addFrames(put(scene, HOWIE_ATLAS, a.cv), a.frames); }
  if (all || which === 'tracker') bakeHowieFx(scene);
  if ((all || which === 'wick') && !scene.textures.exists(FLAMBE_ATLAS)) { const a = buildRigAtlas(mk, FLAMBE_FRAMES, 1024); addFrames(put(scene, FLAMBE_ATLAS, a.cv), a.frames); }
  if ((all || which === 'ember') && !scene.textures.exists(FX_ATLAS)) {
    const cv = mk(FXW, FXH), c = cv.getContext('2d');
    const at = (r, fn) => { c.save(); c.beginPath(); c.rect(r[0], r[1], r[2], r[3]); c.clip(); c.translate(r[0] + r[2] / 2, r[1] + r[3] / 2); fn(); c.restore(); };
    at(FX.ember, () => { c.scale(FXK, FXK); glowAt(c, 0, 0, 3, COL.amber, 0.9); c.fillStyle = mix(COL.rose, '#2a0f30', 0.45); c.beginPath(); c.arc(0, 0, 2.1, 0, 7); c.fill(); c.fillStyle = COL.amber; c.beginPath(); c.arc(0, 0, 1.7, 0, 7); c.fill(); c.fillStyle = COL.core; c.beginPath(); c.arc(-0.3, -0.3, 1, 0, 7); c.fill(); });
    at(FX.eglow, () => glowAt(c, 0, 0, 24, COL.amber, 1));
    at(FX.pglow, () => glowAt(c, 0, 0, 32, COL.amber, 1));
    at(FX.patch, () => { // flat patch (Low form, and the base on Med/High): one soft ramp disc with a rose rim; 112 px = 28 world units across
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 54); g.addColorStop(0, 'rgba(255,241,194,0.7)'); g.addColorStop(0.45, 'rgba(255,179,92,0.55)'); g.addColorStop(0.82, 'rgba(224,122,107,0.42)'); g.addColorStop(1, 'rgba(224,122,107,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 54, 0, 7); c.fill();
      c.strokeStyle = 'rgba(224,122,107,0.55)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 47, 0, 7); c.stroke();
    });
    at(FX.ring, () => { c.strokeStyle = 'rgba(255,241,194,0.95)'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 27, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,179,92,0.8)'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.stroke(); });
    for (let i = 0; i < 3; i++) at(FX['t' + i], () => { c.translate(0, 16); c.scale(FXK * 0.85, FXK * 0.85); tongue(c, i); });
    const tex = put(scene, FX_ATLAS, cv);
    for (const [n, r] of Object.entries(FX)) tex.add(n, 0, r[0], r[1], r[2], r[3]);
  }
}
// C10b Howie fx (pawprint + howl ring), baked with his atlas. Print: one big heel pad + four toe beans in his moon-blue with a tinted outline (L2)
// (no glint); toes point to -y (rotated to Wren's heading per print). Ring: one soft moon-blue band with a thin amber edge.
export const HFX_ATLAS = 'howie_fx';
const HFX = { paw: [0, 0, 32, 32], wave: [32, 0, 128, 128] }; // paw 32 px = 8 world units at FXK (the pad itself ~4.5 u across)
const WAVE_R = 58; // ring radius in px inside the wave frame
function bakeHowieFx(scene) {
  if (scene.textures.exists(HFX_ATLAS)) return;
  const cv = mk(160, 128), c = cv.getContext('2d');
  const at = (r, fn) => { c.save(); c.beginPath(); c.rect(r[0], r[1], r[2], r[3]); c.clip(); c.translate(r[0] + r[2] / 2, r[1] + r[3] / 2); fn(); c.restore(); };
  at(HFX.paw, () => {
    const ink = mix(HOWIE_PAL.saddle, '#2a0f30', 0.5), fill = mix(HOWIE_PAL.fur, HOWIE_PAL.light, 0.55);
    // readability pass: one big rounded heel pad (wider than tall, flat top) and four smaller toe beans in an arc above it, a clear gap between
    const pads = [[0, 5.2, 7.4, 5.8, 0], [-8.2, -1.2, 2.7, 3.7, -0.45], [-3, -6.8, 2.8, 3.9, -0.12], [3, -6.8, 2.8, 3.9, 0.12], [8.2, -1.2, 2.7, 3.7, 0.45]];
    c.fillStyle = ink; for (const [x, y, rx, ry, rot] of pads) { c.beginPath(); c.ellipse(x, y, rx + 1.5, ry + 1.5, rot, 0, 7); c.fill(); }
    for (const [x, y, rx, ry, rot] of pads) { const g = c.createLinearGradient(x - rx, y - ry, x + rx, y + ry); g.addColorStop(0, '#ffffff'); g.addColorStop(1, fill); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); }
  });
  at(HFX.wave, () => {
    c.strokeStyle = 'rgba(159,216,255,0.35)'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, WAVE_R - 1, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(238,248,255,0.9)'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, WAVE_R, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(255,184,74,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, WAVE_R - 3.2, 0, 7); c.stroke();
  });
  const tex = put(scene, HFX_ATLAS, cv);
  for (const [n, r] of Object.entries(HFX)) tex.add(n, 0, r[0], r[1], r[2], r[3]);
}
export const companionArtReady = (scene, job) => (job === 'tracker' ? scene.textures.exists(HOWIE_ATLAS) && scene.textures.exists(HFX_ATLAS) : scene.textures.exists(job === 'wick' ? FLAMBE_ATLAS : FX_ATLAS));

const TONGUES = { high: 3, med: 2, low: 0 };
const SPARK_T = 0.25; // seconds a Bond 25 spark flies out
const PATCH_TEX_R = 28 / 2; // world radius the flat patch frame covers at scale 1 (112 px / FXK / 2)

export class CompanionView {
  // o: { depth: D_LIT (bodies), ground: patch depth, fx: ember depth, blendAdd }
  constructor(scene, o) {
    this.scene = scene; this.o = o; this.job = ''; this.on = false;
    this.img = null; this.imgs = {}; this.st = null; this.px = 0; this.py = 0; this.pInit = false; this._spitSeen = -1; this.lx = 0; this.ly = 0; this.light = 0;
    this.embers = []; this.eglow = []; this.sparks = []; this.patch = []; this.pglow = []; this.ring = []; this.tongues = [];
    this.starts = new WeakMap(); this.landSeen = []; this.eo = { x: 0, y: 0, h: 0, u: 0 };
    this.prints = []; this.pRot = []; this.pBorn = []; this.waves = []; this.cs = newCarry(); this.carry = null; this.carryDepth = 0; this.howlSeen = -1; this.howlX = 0; this.howlY = 0; this.ho = { r: 0, a: 0 }; // C10b Howie fx (pooled)
    this.sounds = { bite: 0, ward: 0, relight: 0, spit: 0 }; // counts of beats seen (tests / probe; the cues themselves come from sim events + AudioEngine.watchSim)
  }

  bind(sim) {
    this.hide();
    const C = sim && sim.companion;
    this.job = C && C.def ? C.def.job : ''; this.pInit = false; this._spitSeen = -1;
    this.on = !!this.job;
    if (!this.on) return;
    if (!companionArtReady(this.scene, this.job)) bakeCompanionArt(this.scene, this.job); // the lazy path (pre-bake skipped or the flag turned on late)
    const a = this.scene.add;
    if (this.job === 'tracker') {
      this.img = this.imgs.tracker || (this.imgs.tracker = a.image(0, 0, HOWIE_ATLAS, 'h_idle')); this.st = newHowie(); // one pooled image per companion, reused run to run
      if (!this.prints.length) { // C10b: the print pool mirrors the sim's (PAW_HARD), two howl rings
        for (let i = 0; i < PAW_HARD.prints; i++) { this.prints.push(a.image(0, 0, HFX_ATLAS, 'paw').setVisible(false)); this.pRot.push(0); this.pBorn.push(-1); }
        for (let i = 0; i < 2; i++) this.waves.push(a.image(0, 0, HFX_ATLAS, 'wave').setVisible(false));
      }
      for (let i = 0; i < this.pBorn.length; i++) this.pBorn[i] = -1;
      this.cs = newCarry(); this.cs.seen = fin0(C.fetchAt); this.carry = null; this.howlSeen = fin0(C.howlAt);
    } // one pooled image per companion, reused run to run
    else if (this.job === 'wick') { this.img = this.imgs.wick || (this.imgs.wick = a.image(0, 0, FLAMBE_ATLAS, 'f_idle0')); this.st = newFlambe(); }
    else {
      this.st = null; this.img = null;
      if (!this.patch.length) {
        for (let i = 0; i < EMBER_HARD.patches; i++) {
          this.patch.push(a.image(0, 0, FX_ATLAS, 'patch').setVisible(false));
          this.pglow.push(a.image(0, 0, FX_ATLAS, 'pglow').setBlendMode(this.o.blendAdd).setVisible(false));
          this.ring.push(a.image(0, 0, FX_ATLAS, 'ring').setVisible(false));
          for (let j = 0; j < 3; j++) this.tongues.push(a.image(0, 0, FX_ATLAS, 't0').setOrigin(0.5, 0.8).setVisible(false));
          for (let j = 0; j < 3; j++) this.sparks.push(a.image(0, 0, FX_ATLAS, 'ember').setVisible(false)); // C6 Bond 25 sparks (reuse the ember frame)
          this.landSeen.push(-1);
        }
        for (let i = 0; i < 4; i++) { this.embers.push(a.image(0, 0, FX_ATLAS, 'ember').setVisible(false)); this.eglow.push(a.image(0, 0, FX_ATLAS, 'eglow').setBlendMode(this.o.blendAdd).setVisible(false)); }
      }
      for (let i = 0; i < this.landSeen.length; i++) this.landSeen[i] = -1;
    }
    if (this.img) this.img.setVisible(false);
  }

  hide() {
    for (const k in this.imgs) this.imgs[k].setVisible(false);
    for (const L of [this.embers, this.eglow, this.sparks, this.patch, this.pglow, this.ring, this.tongues, this.prints, this.waves]) for (const q of L) q.setVisible(false);
    this.light = 0; this.carry = null;
  }

  /** Debug / screenshots / the C6 Bond 25 Howl: Howie howls. */
  howl() { if (this.job === 'tracker' && this.st) howieHowl(this.st); }

  // sim, tier 'low'|'med'|'high', reduced = Calm motion, dt = render seconds, rig = the active hero rig (Ophimber's mouth point)
  update(sim, tier, reduced, dt, rig) {
    const C = sim && sim.companion;
    if (!this.on || !C || C.def.job !== this.job) { if (this.on) this.hide(); return; }
    const g = tier === 'low' ? '' : '_g';
    const p = sim.player, d = sim.state === 'running' ? dt : 0;
    if (this.job === 'tracker') {
      const st = howieStep(this.st, C, p.faceX, d);
      if (st.newBite) this.sounds.bite++;
      let fr = st.frame;
      if (reduced && (st.pose === 'trot' || st.pose === 'dart')) fr = 'h_trot0'; else if (reduced && st.pose === 'idle') fr = 'h_idle';
      const bite = st.pose === 'bite'; // snaps from just short of the foe and draws over it, so the bite reads inside a pack
      let x = bite ? st.x - st.dir * 9 : st.x, y = st.y, dir = st.dir;
      // C10b Fetch carry: he darts out to the fetched gem and carries it home in his mouth (the gem flies on the sim's own path; read only)
      const cs = this.cs;
      if (C.def.fetch) { carryStart(cs, C, sim.gems, st.x, st.y); if (cs.phase) carryStep(cs, sim.gems, st.x, st.y, d); }
      if (cs.phase && st.pose !== 'howl') {
        x = cs.x; y = cs.y;
        if (cs.phase < 3) { dir = cs.dir; fr = cs.phase === 1 ? ((st.t * 8) % 1 < 0.5 ? 'h_dart0' : 'h_dart1') : `h_trot${Math.floor(st.t * 9) & 3}`; if (reduced) fr = 'h_trot0'; }
      }
      this.carry = carriedGem(cs);
      this.img.setFrame(fr + g).setPosition(x, y).setScale(K).setFlipX(dir < 0).setDepth(this.o.depth + y - FEET + (bite ? 14 : 0)).setVisible(sim.state !== 'defeat');
      this.carryDepth = this.o.depth + y - FEET + 0.5; // the carried gem draws over his muzzle
      this.lx = x; this.ly = y - 6; this.light = g ? 0.45 : 0;
      this.updateTrack(sim, C, tier, reduced);
      return;
    }
    if (this.job === 'wick') {
      const sp = this.pInit && d > 0 ? Math.hypot(p.x - this.px, p.y - this.py) / d : 0; // Elias's speed from his real position delta
      this.px = p.x; this.py = p.y; this.pInit = true;
      const st = flambeStep(this.st, C, p.x, p.y, p.faceX < 0 ? -1 : 1, sp, d);
      if (st.newWard) this.sounds.ward++; if (st.newRelight) this.sounds.relight++;
      let fr = st.frame;
      if (reduced && (st.pose === 'idle' || st.pose === 'follow')) fr = st.pose === 'idle' ? 'f_idle0' : 'f_follow0'; else if (reduced && st.pose === 'dim') fr = 'f_dim0';
      const front = st.pose === 'ward';
      this.img.setFrame(fr + g).setPosition(st.x, st.y).setScale(K).setFlipX(st.dir < 0).setDepth(this.o.depth + p.y + (front ? 0.5 : -0.5)).setVisible(sim.state !== 'defeat');
      this.lx = st.x; this.ly = st.y - 6; this.light = g ? (st.pose === 'dim' ? 0.15 : st.pose === 'ward' || st.pose === 'feed' ? 0.7 : 0.4) : 0;
      return;
    }
    this.updateEmber(sim, C, tier, reduced, rig);
  }

  // C10b: Howie's pawprints (the sim's pooled prints; Low / Battery saver every other one, no tint warmth) and the Howl rings
  updateTrack(sim, C, tier, reduced) {
    const now = sim.time, low = tier === 'low', P = C.def.paw, p = sim.player, o = this.o;
    for (let i = 0; i < this.prints.length; i++) {
      const q = P ? C.prints[i] : null, im = this.prints[i];
      const a = q ? pawAlpha(q, now, P) : 0;
      if (!(a > 0) || !pawShown(q, low)) { im.setVisible(false); continue; }
      if (q.born !== this.pBorn[i]) { this.pBorn[i] = q.born; this.pRot[i] = Math.atan2(p.hy || 0, p.hx || 1); } // heading when laid (render-side)
      const r = this.pRot[i], sd = (q.side ? 1 : -1) * PAW_LOOK.side;
      im.setPosition(q.x - Math.sin(r) * sd, q.y + Math.cos(r) * sd).setRotation(r + Math.PI / 2).setScale(1.3 / FXK).setAlpha(a * (low ? 0.9 : 1)).setDepth(o.ground + 0.03).setVisible(true);
    }
    const H = C.def.howl, at = fin0(C.howlAt);
    if (H && at >= 0 && at !== this.howlSeen) { this.howlSeen = at; this.howlX = p.x; this.howlY = p.y; }
    for (let k = 0; k < this.waves.length; k++) {
      const w = this.waves[k];
      if (!H || at < 0 || (low && k > 0)) { w.setVisible(false); continue; }
      const h = howlRing(now - at, k, reduced, this.ho);
      if (!(h.a > 0)) { w.setVisible(false); continue; }
      w.setPosition(this.howlX, this.howlY).setScale((h.r * H.r) / WAVE_R).setAlpha(h.a * (low ? 0.8 : 1)).setDepth(o.fx - 0.02).setVisible(true);
    }
  }

  updateEmber(sim, C, tier, reduced, rig) {
    const now = sim.time, low = tier === 'low', o = this.o;
    if (spitting(C, now) && C.spitAt !== this._spitSeen) { this._spitSeen = C.spitAt; this.sounds.spit++; }
    // embers in flight: from Ophimber's real mouth (as drawn by LucindaRig at the spit) to the aim point
    let n = 0;
    for (let i = 0; i < C.embers.length && n < this.embers.length; i++) {
      const m = C.embers[i];
      let s0 = this.starts.get(m);
      if (!s0) { s0 = rig && rig.petOn ? { x: rig.mouthX, y: rig.mouthY } : { x: m.x0, y: m.y0 }; this.starts.set(m, s0); }
      const e = emberAt(m, s0.x, s0.y, this.eo);
      this.embers[n].setPosition(e.x, e.y).setScale(1 / FXK).setDepth(o.fx).setVisible(true);
      if (low) this.eglow[n].setVisible(false); else this.eglow[n].setPosition(e.x, e.y).setScale(14 / 48).setAlpha(0.55).setDepth(o.fx - 0.01).setVisible(true);
      n++;
    }
    for (let i = n; i < this.embers.length; i++) { this.embers[i].setVisible(false); this.eglow[i].setVisible(false); }
    // fire patches (sim pool, hard cap 6): Low = one flat sprite; Med/High = flat base (dimmer) + additive glow + flickering tongues + a landing ring
    const nt = reduced ? Math.min(1, TONGUES[tier] || 0) : (TONGUES[tier] || 0);
    let ti = 0;
    for (let i = 0; i < C.patches.length && i < this.patch.length; i++) {
      const q = C.patches[i], a = patchAlpha(q, now);
      if (!(a > 0)) { this.patch[i].setVisible(false); this.pglow[i].setVisible(false); this.ring[i].setVisible(false); continue; }
      const sc = q.r / PATCH_TEX_R / FXK;
      this.patch[i].setPosition(q.x, q.y).setScale(sc).setAlpha(a * (low ? 0.9 : 0.55)).setDepth(o.ground).setVisible(true);
      if (low) { this.pglow[i].setVisible(false); this.ring[i].setVisible(false); continue; }
      const fl = reduced ? 1 : 0.85 + 0.15 * Math.sin(now * 13 + i * 1.7);
      this.pglow[i].setPosition(q.x, q.y).setScale((q.r * 1.5) / 32).setAlpha(0.32 * a * fl).setDepth(o.ground + 0.01).setVisible(true);
      const age = now - q.born;
      if (age < EMBER_LOOK.flash && !reduced) { const u = age / EMBER_LOOK.flash; this.ring[i].setPosition(q.x, q.y).setScale((q.r * (0.6 + 0.6 * u)) / 30).setAlpha(0.8 * (1 - u)).setDepth(o.ground + 0.02).setVisible(true); }
      else this.ring[i].setVisible(false);
      for (let j = 0; j < nt && ti < this.tongues.length; j++, ti++) {
        const an = i * 2.1 + j * (Math.PI * 2 / Math.max(1, nt)), rr = q.r * (j === 0 ? 0.15 : 0.55);
        const tx = q.x + Math.cos(an) * rr, ty = q.y + Math.sin(an) * rr * 0.7;
        const f = reduced ? 0 : Math.floor(now * 10 + i * 3 + j) % 3;
        this.tongues[ti].setFrame('t' + f).setPosition(tx, ty).setScale(1 / FXK).setAlpha(Math.min(1, a * 1.1)).setDepth(o.depth + ty).setVisible(true);
      }
    }
    for (let i = ti; i < this.tongues.length; i++) this.tongues[i].setVisible(false);
    // C6 Bond 25: each landing bursts into sparks flying out at the sim's fixed angles (render only; reuses the ember frame, pooled 3 per patch)
    const S = C.def.sparks;
    let si = 0;
    if (S) for (let i = 0; i < C.patches.length; i++) {
      const q = C.patches[i], age = now - q.born;
      if (!q.live || age < 0 || age > SPARK_T) continue;
      const u = reduced ? 1 : age / SPARK_T;
      for (let j = 0; j < S.n && si < this.sparks.length; j++, si++) {
        const an = -Math.PI / 2 + (j * 2 * Math.PI) / S.n;
        this.sparks[si].setPosition(q.x + Math.cos(an) * S.dist * u, q.y + Math.sin(an) * S.dist * u).setScale(0.7 / FXK).setAlpha(1 - 0.6 * u).setDepth(o.fx).setVisible(true);
      }
    }
    for (let i = si; i < this.sparks.length; i++) this.sparks[i].setVisible(false);
    this.light = 0;
  }
}
