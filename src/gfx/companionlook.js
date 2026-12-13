// Companions v2 C5: pure look logic for the three companions (no Phaser, no DOM, no allocation per call; unit-tested in tests/companion-look.test.mjs).
// RENDER ONLY: reads sim.companion (counters, timers, render-only x/y) and never writes to it. Picks each frame's pose / atlas frame and the
// world position of the sprite. Low / Battery saver use the plain frame set; Med/High the '_g' set (baked glow + motes).
import { clamp, fin, easeTo } from './rigmath.js';
import { DU, FEET } from './wrenart.js';
import { FLAMBE_AT } from './flambeart.js';

// ---- Howie (The Tracker) ------------------------------------------------------------------------------------------------------------
// bite = the snap beat after each sim bite (C.bites rises); dart = faster than any hero walk (~92-120 u/s): a dash to a bite, the Pelt Dash line (a dash to a bite, the Pelt Dash line); trot = following; idle sit.
export const HOWIE_LOOK = { bite: 0.3, dart: 160, trot: 8, stride: 38, howl: 1.6, ground: 5 };
export function newHowie() { return { x: 0, y: 0, init: false, speed: 0, phase: 0, dir: 1, bites: 0, biteT: 9, howlT: 9, t: 0, pose: 'idle', frame: 'h_idle', newBite: false }; }

/** One render step. C = sim.companion (job tracker), faceX = Wren's facing, dt = render seconds (0 when paused). Returns st. */
export function howieStep(st, C, faceX, dt) {
  const d = dt > 0 ? Math.min(dt, 0.1) : 0;
  const x = fin(C.x), y = fin(C.y) + HOWIE_LOOK.ground;
  st.newBite = false;
  const hAt = fin(C.howlAt, -1);
  if (!st.init) { st.init = true; st.x = x; st.y = y; st.bites = C.bites | 0; st.speed = 0; st.howlSeen = hAt; }
  if (hAt >= 0 && hAt !== st.howlSeen) { st.howlSeen = hAt; st.howlT = 0; } // C6 Bond 25 Howl (once per run): the howl pose
  const dx = x - st.x, dy = y - st.y, dist = Math.hypot(dx, dy);
  st.speed = d > 0 ? (dist > 60 ? 0 : dist / d) : st.speed; // a teleport (new run, debug) is not a dart
  st.x = x; st.y = y; st.t += d;
  if ((C.bites | 0) > st.bites) { st.bites = C.bites | 0; st.biteT = 0; st.newBite = true; } else st.biteT += d;
  st.howlT += d;
  if (st.biteT < HOWIE_LOOK.bite && Number.isFinite(C.bx)) st.dir = C.bx < st.x - 0.5 ? -1 : C.bx > st.x + 0.5 ? 1 : st.dir; // faces the foe he snaps at
  else if (st.speed > HOWIE_LOOK.trot && Math.abs(dx) > 0.02) st.dir = dx < 0 ? -1 : 1;
  else if (st.speed <= HOWIE_LOOK.trot) st.dir = faceX < -0.05 ? -1 : faceX > 0.05 ? 1 : st.dir;
  if (st.speed > HOWIE_LOOK.trot) { st.phase += dist / HOWIE_LOOK.stride; st.phase -= Math.floor(st.phase); }
  if (st.howlT < HOWIE_LOOK.howl) { st.pose = 'howl'; st.frame = (st.howlT % 0.8) < 0.4 ? 'h_howl0' : 'h_howl1'; }
  else if (st.biteT < HOWIE_LOOK.bite) { st.pose = 'bite'; st.frame = st.biteT < 0.08 ? 'h_bite0' : st.biteT < 0.15 ? 'h_bite1' : 'h_bite2'; }
  else if (st.speed > HOWIE_LOOK.dart) { st.pose = 'dart'; st.frame = (st.t * 8) % 1 < 0.5 ? 'h_dart0' : 'h_dart1'; }
  else if (st.speed > HOWIE_LOOK.trot) { st.pose = 'trot'; st.frame = `h_trot${Math.floor(st.phase * 4) & 3}`; }
  else { st.pose = 'idle'; st.frame = (st.t % 3.2) < 0.12 ? 'h_blink' : 'h_idle'; }
  return st;
}
/** C6 hook (Bond 25 Howl) and screenshots: start the howl pose. */
export function howieHowl(st) { st.howlT = 0; }

// ---- Flambé (The Wick) ------------------------------------------------------------------------------------------------------------
// ward = a lit charge took part of a hit (C.flashAt moved); feed = Sanctuary Ring planted with a charge lit (C.feeds rose); relight = a charge
// relit (C.relights rose); dim = no charge lit; follow = Elias walking; idle. Anchors: the approved sandbox spots round Elias (FLAMBE_AT, du).
export const FLAMBE_LOOK = { ward: 0.45, feed: 1.2, relight: 0.6, tau: 0.09, wardTau: 0.03, move: 12 };
export function newFlambe() { return { x: 0, y: 0, init: false, flashAt: -1, feeds: 0, relights: 0, wardT: 9, feedT: 9, relT: 9, t: 0, pose: 'idle', frame: 'f_idle0', dir: 1, newWard: false, newRelight: false, newFeed: false }; }

/** hx, hy = Elias's sim position, dir = his facing (+1/-1), moving = his speed (world u/s). Returns st (x, y = the sprite's base point). */
export function flambeStep(st, C, hx, hy, dir, speed, dt) {
  const d = dt > 0 ? Math.min(dt, 0.1) : 0;
  st.newWard = st.newRelight = st.newFeed = false;
  if (!st.init) { st.flashAt = fin(C.flashAt, -1); st.feeds = C.feeds | 0; st.relights = C.relights | 0; }
  if (fin(C.flashAt, -1) !== st.flashAt) { st.flashAt = fin(C.flashAt, -1); if (st.flashAt >= 0) { st.wardT = 0; st.newWard = true; } } else st.wardT += d;
  if ((C.feeds | 0) > st.feeds) { st.feeds = C.feeds | 0; st.feedT = 0; st.newFeed = true; } else st.feedT += d;
  if ((C.relights | 0) > st.relights) { st.relights = C.relights | 0; st.relT = 0; st.newRelight = true; } else st.relT += d;
  st.t += d; st.dir = dir < 0 ? -1 : 1;
  let pose;
  if (st.wardT < FLAMBE_LOOK.ward) { pose = 'ward'; st.frame = `f_ward${clamp(Math.floor((st.wardT / FLAMBE_LOOK.ward) * 3), 0, 2)}`; }
  else if (st.feedT < FLAMBE_LOOK.feed) { pose = 'feed'; st.frame = (st.feedT % 0.3) < 0.15 ? 'f_feed0' : 'f_feed1'; }
  else if (st.relT < FLAMBE_LOOK.relight) { pose = 'relight'; st.frame = `f_relight${clamp(Math.floor((st.relT / FLAMBE_LOOK.relight) * 3), 0, 2)}`; }
  else if ((C.charges | 0) <= 0) { pose = 'dim'; st.frame = (st.t % 1.4) < 0.7 ? 'f_dim0' : 'f_dim1'; }
  else if (speed > FLAMBE_LOOK.move) { pose = 'follow'; st.frame = `f_follow${Math.floor(st.t * 8) % 3}`; }
  else { pose = 'idle'; st.frame = (st.t % 3.4) < 0.13 ? 'f_blink' : `f_idle${Math.floor(st.t * 8) % 3}`; }
  st.pose = pose;
  const a = FLAMBE_AT[pose];
  const tx = hx + a[0] * DU * st.dir, ty = hy + FEET + a[1] * DU;
  if (!st.init) { st.init = true; st.x = tx; st.y = ty; }
  const tau = pose === 'ward' ? FLAMBE_LOOK.wardTau : FLAMBE_LOOK.tau;
  st.x = easeTo(st.x, tx, d, tau); st.y = easeTo(st.y, ty, d, tau);
  return st;
}

// ---- Ophimber (The Ember-spitter): the spit beat + the fire patch look ------------------------------------------------------------------
export const EMBER_LOOK = { spit: 0.3, arc: 18, fadeIn: 0.12, fadeOut: 0.3, flash: 0.25 };
/** True while Ophimber's spit frame shows (C.spitAt = the sim time of her last spit). */
export const spitting = (C, now) => !!C && C.def && C.def.job === 'ember' && C.spitAt >= 0 && now - C.spitAt >= 0 && now - C.spitAt < EMBER_LOOK.spit;
/** An ember in flight: start (sx, sy) -> aim (m.x, m.y) over its flight; o = {x, y, h (height above the ground point), u}. */
export function emberAt(m, sx, sy, o) {
  const u = m.T > 0 ? clamp(1 - m.t / m.T, 0, 1) : 1;
  o.u = u; o.h = EMBER_LOOK.arc * Math.sin(Math.PI * u);
  o.x = sx + (m.x - sx) * u; o.y = sy + (m.y - sy) * u - o.h;
  return o;
}
/** A live fire patch's alpha: fades in over fadeIn after it lands, out over the last fadeOut of its life. */
export function patchAlpha(q, now) {
  if (!q || !q.live) return 0;
  const age = now - q.born;
  return clamp(age / EMBER_LOOK.fadeIn, 0, 1) * clamp(q.ttl / EMBER_LOOK.fadeOut, 0, 1);
}

// ---- C10b: Howie's pawprints, the Fetch carry and the Howl ring (render only; pure, no allocation per call) ----------------------------
// Prints: the sim's pooled C.prints (live, x, y, ttl, born, side). A print warms in until it is [age] s old (the age the speed rule counts),
// then fades over the last 40% of its life. Low / Battery saver draw every other print (half the sprites); Med/High all of them.
export const PAW_LOOK = { side: 2.4, fadeIn: 0.15, tail: 0.4, warm: 0.55, low: 2 };
/** Alpha of one pooled print (0 = hidden). P = C.def.paw. */
export function pawAlpha(q, now, P) {
  if (!q || !q.live || !P) return 0;
  const age = now - q.born; if (!(age >= 0)) return 0;
  const life = P.life > 0 ? P.life : 1;
  const inA = clamp(age / PAW_LOOK.fadeIn, 0, 1) * (age < P.age ? PAW_LOOK.warm : 1); // dimmer until it counts for the +speed rule
  return inA * clamp(q.ttl / (life * PAW_LOOK.tail), 0, 1);
}
/** Does this print draw on this tier? (Low / Battery saver: every other one, by its side bit, so the trail stays one readable line.) */
export const pawShown = (q, low) => !low || (q.side | 0) === 0;

// Fetch carry: when C.fetchAt moves, Howie darts to meet the gem in flight (it flies in on the sim's own magnet path) and carries it the
// rest of the way, his mouth on the gem. The gem object is only read. Ends when the gem is taken (gone from sim.gems) or after [max] s.
export const CARRY_LOOK = { dart: 520, mouthX: 7.2, mouthY: -4.2, max: 1.6, grab: 3, back: 0.12 };
export function newCarry() { return { seen: -1, gem: null, t: 0, phase: 0, x: 0, y: 0, dir: 1, blend: 0 }; } // phase 0 none, 1 out, 2 carry, 3 back
/** Start a carry if a new fetch happened (gems = sim.gems; picks the magnet gem nearest the fetch point, ties by id). Returns true on a new carry. */
export function carryStart(cs, C, gems, hx, hy) {
  const at = fin(C.fetchAt, -1);
  if (at < 0 || at === cs.seen) return false;
  cs.seen = at;
  let best = null, bd = 30 * 30;
  for (const g of gems) { if (!g.mag) continue; const dx = g.x - C.fx, dy = g.y - C.fy, d2 = dx * dx + dy * dy; if (d2 < bd || (d2 === bd && best && g.id < best.id)) { best = g; bd = d2; } }
  if (!best) return false;
  cs.gem = best; cs.t = 0; cs.phase = 1; cs.x = hx; cs.y = hy; cs.blend = 0;
  return true;
}
/** One render step. hx, hy = Howie's own (sim render) point; gems = sim.gems. Sets cs.x/y = where Howie is drawn, cs.dir his facing. */
export function carryStep(cs, gems, hx, hy, dt) {
  if (!cs.phase) return cs;
  const d = dt > 0 ? Math.min(dt, 0.1) : 0;
  cs.t += d;
  const g = cs.gem, alive = !!g && gems.includes(g);
  if (cs.phase < 3 && (!alive || cs.t > CARRY_LOOK.max)) { cs.phase = 3; cs.gem = null; cs.blend = 0; }
  if (cs.phase === 1) {
    const tx = g.x - CARRY_LOOK.mouthX * cs.dir, ty = g.y - CARRY_LOOK.mouthY;
    const dx = tx - cs.x, dy = ty - cs.y, l = Math.hypot(dx, dy), step = CARRY_LOOK.dart * d;
    if (Math.abs(dx) > 0.5) cs.dir = dx < 0 ? -1 : 1;
    if (l <= Math.max(CARRY_LOOK.grab, step)) { cs.phase = 2; cs.x = tx; cs.y = ty; }
    else { cs.x += (dx / l) * step; cs.y += (dy / l) * step; }
  } else if (cs.phase === 2) {
    const px = cs.x;
    cs.x = g.x - CARRY_LOOK.mouthX * cs.dir; cs.y = g.y - CARRY_LOOK.mouthY;
    const mv = cs.x - px; if (Math.abs(mv) > 0.3) { const nd = mv < 0 ? -1 : 1; if (nd !== cs.dir) { cs.dir = nd; cs.x = g.x - CARRY_LOOK.mouthX * cs.dir; } } // faces the way he carries it (home to Wren)
  } else if (cs.phase === 3) {
    cs.blend += d / CARRY_LOOK.back;
    if (cs.blend >= 1) { cs.phase = 0; cs.x = hx; cs.y = hy; return cs; }
    cs.x += (hx - cs.x) * cs.blend; cs.y += (hy - cs.y) * cs.blend;
  }
  return cs;
}
/** The gem Howie holds right now (drawn over his muzzle), or null. */
export const carriedGem = (cs) => (cs && cs.phase === 2 ? cs.gem : null);

// Howl ring (Bond 25, once per run): two soft moon-blue rings swell out to the sim's howl radius over [t] s, the second a beat behind.
export const HOWL_LOOK = { t: 0.7, lag: 0.16, a: 0.75 };
/** Ring k (0 or 1) at age s since C.howlAt: { r (fraction of the howl radius), a }; a = 0 when not showing. reduced = one still ring fading. */
export function howlRing(age, k, reduced, o) {
  o.r = 0; o.a = 0;
  if (!(age >= 0)) return o;
  if (reduced) { if (k === 0 && age < HOWL_LOOK.t) { o.r = 1; o.a = HOWL_LOOK.a * 0.6 * (1 - age / HOWL_LOOK.t); } return o; }
  const u = (age - k * HOWL_LOOK.lag) / HOWL_LOOK.t;
  if (u < 0 || u >= 1) return o;
  o.r = 0.25 + 0.75 * (1 - (1 - u) * (1 - u)); o.a = HOWL_LOOK.a * (k ? 0.6 : 1) * (1 - u);
  return o;
}
