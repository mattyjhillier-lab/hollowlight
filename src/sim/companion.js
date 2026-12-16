// Companions v2 (docs/design/companions-v2.md sections 2, 4, 5; C2 = core + Howie Bond 0; C3 = Flambe Bond 0; C4 = Ophimber Bond 0). Pure sim, no Phaser/DOM.
// Rules (S7): companion code NEVER draws from sim.rng or any RNG (every pick is deterministic: ties by enemy id); it steps after the
// weapons and before the pickups; it is untargetable, has no HP and reads only Bond (between runs) and the hero's in-run level.
// Flag `balance.companions` (default TRUE since C12a; was false through C11) or the Sim option `companion: true|false` (?companion=1 / ?companion=0, a debug run) decides; OFF = no
// companion object at all, so every run is byte-identical to the game before companions (tests/companion.test.mjs hash test).

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export const COMPANION_JOBS = ['tracker', 'wick', 'ember'];
export const EMBER_HARD = Object.freeze({ patches: 6, tick: 0.25 }); // pool size = hard cap on live fire patches; patch tick period
// C6 Bond steps (LOCKED TRACKER / FLAMBE / OPHIMBER BOND STEPS): the Bond level each step arrives at (same for all three; code, not data).
export const STEP_AT = Object.freeze({ 5: 5, 10: 10, 15: 15, 25: 25 });
export const PAW_HARD = Object.freeze({ prints: 12 }); // Howie's print pool (hard cap)
export const SPEED_CAP_DEFAULT = 1.08; // combined speed ceiling when the blessings data carries none (blessings.json combined.speed)
const blk = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

// The companion's Bond read once at the run start: level (0-25) and `companion` notches (bond.js; 0-10). Bad values = Bond 0.
function bondOf(b) {
  const level = b && Number.isInteger(b.level) ? Math.max(0, Math.min(25, b.level)) : 0;
  const notches = b && Number.isInteger(b.notches) ? Math.max(0, Math.min(10, b.notches)) : 0;
  return { level, notches };
}

// characters.json <hero>.companion, bounded; bad or missing data -> null (no companion, fails closed). bond = { level, notches } read once at
// the run start (C6): the Bond steps at 5/10/15/25 and the `companion` notches (bond.js) are resolved HERE into one frozen def, so the
// update code reads plain numbers. Every step block and notch size is clamped; a missing block = that step does nothing.
export function companionDef(c, bond = null) {
  if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[a-z][a-z0-9_]{0,23}$/.test(c.id) || !COMPANION_JOBS.includes(c.job)) return null;
  const { level: L, notches: N } = bondOf(bond);
  const st = blk(c.steps), on = (k) => L >= STEP_AT[k];
  if (c.job === 'tracker') {
    const notch = num(c.notch, 0, 0.2, 0); // + this share of the bite per notch
    const f = blk(st.fetch), w = blk(st.paw), m = blk(st.mark), h = blk(st.howl);
    return Object.freeze({
      id: c.id, job: 'tracker', level: L, notches: N,
      every: num(c.every, 0.5, 10, 1.4), // seconds between bites
      scan: num(c.scan, 0.05, 2, 0.25), // target re-pick timer
      reach: num(c.reach, 10, 400, 90), // bite reach round the hero
      bite: num(c.bite, 0, 1000, 3) * (1 + notch * N), // bite damage at level 1 (x the notches)
      perLevel: num(c.perLevel, 0, 2, 0.1), // + this share of the level-1 bite per hero level above 1 (does not fade late)
      dashBites: Math.floor(num(c.dashBites, 0, 20, 6)), // Pelt Dash: bites on foes Wren passed, at most this many per dash
      dashReach: num(c.dashReach, 0, 200, 60), // the passed-foe query round the hero during the dash
      // Bond 5 Fetch: every [every] s the nearest loose gem within [reach] of Wren flies to her (as if in pickup range; not a magnet)
      fetch: on(5) ? Object.freeze({ every: num(f.every, 2, 60, 8), reach: num(f.reach, 20, 400, 160) }) : null,
      // Bond 10 Pawprints: while Wren moves Howie leaves prints at her heel every [gap] u (life [life] s, pool PAW_HARD); Wren within [r] of a
      // print at least [age] s old (she crossed back over the trail) moves x(1 + [speed]), never past the combined speed cap
      paw: on(10) ? Object.freeze({ speed: num(w.speed, 0, 0.08, 0.04), gap: num(w.gap, 4, 60, 14), life: num(w.life, 0.2, 6, 2.5), r: num(w.r, 4, 40, 16), heel: num(w.heel, 0, 30, 12), age: num(w.age, 0, 3, 0.6) }) : null,
      // Bond 15 Mark: a bite marks the foe [time] s: all damage to it x(1 + [amp]) (Howie's own numbers; inside the amp cap)
      mark: on(15) ? Object.freeze({ amp: num(m.amp, 0, 0.1, 0.06), time: num(m.time, 0.5, 6, 3) }) : null,
      // Bond 25 Howl: once per run, the first time Wren's HP drops below [hp] of max: non-boss, non-mini foes within [r] are held [stun] s
      howl: on(25) ? Object.freeze({ hp: num(h.hp, 0.05, 0.6, 0.3), r: num(h.r, 20, 240, 120), stun: num(h.stun, 0.1, 2, 1) }) : null,
    });
  }
  if (c.job === 'wick') {
    const notch = num(c.notch, 0, 0.05, 0); // each notch takes this share off the relight time
    const q = blk(st.quick), pu = blk(st.push), he = blk(st.heal), tw = blk(st.twin);
    const base = num(c.relight, 2, 120, 20);
    return Object.freeze({
      id: c.id, job: 'wick', level: L, notches: N,
      charges: on(25) ? Math.floor(num(tw.charges, 1, 2, 2)) : Math.floor(num(c.charges, 1, 2, 1)), // ward charges held (Bond 25 Twin = 2)
      relight: Math.max(2, base * (on(5) ? num(q.mul, 0.5, 1, 0.85) : 1) * (1 - notch * N)), // seconds to relight one spent charge (one at a time)
      soak: num(c.soak, 0, 1, 0.25), // share of the one hit a lit charge takes (Bond 0 softens, never a whole block)
      feed: num(c.feed, 0, 5, 1), // Sanctuary Ring lasts this many s longer when planted with a charge lit (the charge is not spent)
      // Bond 10: the ward flash pushes small foes within [r] of Elias back [dist] u (bosses, minis, knots and control-immune foes ignore it)
      push: on(10) ? Object.freeze({ r: num(pu.r, 0, 120, 40), dist: num(pu.dist, 0, 80, 24) }) : null,
      // Bond 15: each relight heals Elias [pct] of max HP
      heal: on(15) ? Object.freeze({ pct: num(he.pct, 0, 0.05, 0.02) }) : null,
    });
  }
  if (c.job === 'ember') {
    const notch = num(c.notch, 0, 0.2, 0); // + this share of the patch dps per notch
    const q = blk(st.quick), tw = blk(st.twin), bu = blk(st.burn), sp = blk(st.sparks);
    return Object.freeze({
      id: c.id, job: 'ember', level: L, notches: N,
      every: on(5) ? num(q.every, 1, 20, 3.4) : num(c.every, 1, 20, 4), // seconds between spits (Bond 5 quicker)
      embers: on(10) ? Math.floor(num(tw.embers, 1, 2, 2)) : 1, // embers per spit (Bond 10: the second at the next-densest cell)
      reach: num(c.reach, 20, 400, 220), // densest-group search round the hero
      flight: num(c.flight, 0, 2, 0.4), // seconds the ember flies before the patch lands (aim point fixed at the spit)
      patchR: num(c.patchR, 6, 60, 26), // fire patch radius
      life: num(c.life, 0.25, 5, 1.5), // patch life (s)
      dps: num(c.dps, 0, 200, 4) * (1 + notch * N), // patch damage per second at hero level 1 (ticks every EMBER_HARD.tick s), x the notches
      perLevel: num(c.perLevel, 0, 2, 0.07), // + this share per hero level above 1 (does not fade late)
      bossK: num(c.bossK, 0, 1, 0.5), // bosses take this share
      // Bond 15: a patch tick sets Burn: [share] x the patch dps for [time] s (fixed companion numbers, never tree-scaled; one shared Burn per
      // foe, the stronger one stays: section 4)
      burn: on(15) ? Object.freeze({ share: num(bu.share, 0, 1, 0.5), time: num(bu.time, 0.5, 4, 2) }) : null,
      // Bond 25: on landing the ember bursts into [n] sparks at fixed angles, [dist] u out, each one hit of [hit] x the patch dps within [r]
      sparks: on(25) ? Object.freeze({ n: Math.floor(num(sp.n, 1, 3, 3)), dist: num(sp.dist, 0, 80, 30), r: num(sp.r, 4, 40, 14), hit: num(sp.hit, 0, 4, 1.5) }) : null,
    });
  }
  return null;
}

export function companionOn(sim, opt) {
  return opt === true || (opt !== false && sim.balance.companions === true);
}

export function createCompanion(sim) {
  const def = companionDef(sim.character.companion, { level: sim.bondLevel, notches: sim.bondFx ? sim.bondFx.companion : 0 });
  if (!def) return null;
  const p = sim.player;
  if (def.job === 'ember') {
    const patches = [];
    for (let i = 0; i < EMBER_HARD.patches; i++) patches.push({ live: false, x: 0, y: 0, r: def.patchR, ttl: 0, left: 0, tickT: 0, born: -1, n: 0 }); // pooled: never grows
    return { def, id: def.id, x: p.x + 10, y: p.y - 16, t: def.every, embers: [], patches, spits: 0, landed: 0, ticks: 0, spitAt: -1, burns: 0, sparks: 0, sparkHits: 0, sparkAt: -1 };
  }
  if (def.job === 'wick') return { def, id: def.id, x: p.x + 12, y: p.y - 14, charges: def.charges, relT: 0, absorbed: 0, saved: 0, feeds: 0, relights: 0, flashAt: -1, pushed: 0, healed: 0 };
  if (def.mark) sim.cmarkAmp = def.mark.amp;
  sim.pawDef = def.paw; // read by companionPawMul from Sim.updatePlayer (which runs before the companion step, so it never touches sim.companion)
  const prints = [];
  if (def.paw) for (let i = 0; i < PAW_HARD.prints; i++) prints.push({ live: false, x: 0, y: 0, ttl: 0, born: -1, side: 0 }); // pooled: never grows
  return { def, id: def.id, x: p.x - 10, y: p.y + 6, t: def.every, scanT: 0, target: null, dashRef: null, dashN: 0, dashHit: null, bites: 0, dashBitesDone: 0, biteAt: -1, bx: 0, by: 0,
    fetchT: def.fetch ? def.fetch.every : 0, fetches: 0, fetchAt: -1, fx: 0, fy: 0, prints, pawOn: false, pawLx: p.x, pawLy: p.y, pawN: 0, pawT: 0, marks: 0, howled: false, howlAt: -1, howlHeld: 0 };
}

// Howie's Pawprints (Bond 10): the speed factor while Wren stands within r of a live print. It never lifts the tree x Blessing x boost
// speed past the combined cap (blessings.json combined.speed, default 1.08): the temporary-speed ceiling holds for every source.
export function companionPawMul(sim) {
  const P = sim.pawDef;
  if (!P || !sim.pawOn) return 1;
  const cap = sim.blessDef && sim.blessDef.combined && Number.isFinite(sim.blessDef.combined.speed) ? sim.blessDef.combined.speed : SPEED_CAP_DEFAULT;
  const now = sim.mods.speed * sim.bless.speed * (sim.buffs.speedBoost > 0 ? sim.buffs.speedMult : 1);
  return Math.max(1, Math.min(1 + P.speed, cap / Math.max(0.01, now)));
}

// Companions v2 C7: Kindled Spirits (Blessing effect 'damage', 2%/rank x3) is re-pointed to companions under the retire switch (LOCKED RELEASE
// SPLIT + REVIEW FIXES (2)): x bite / ember / spark damage, x Flambe relight speed. Switch off = exactly 1 (the getter is never read).
export const kindled = (sim) => (sim.retireOn && sim.blessDef ? sim.bless.damage : 1);

export function biteDamage(def, level) {
  return def.bite * (1 + def.perLevel * Math.max(0, level - 1));
}

// The spatial grid (rebuilt in updateEnemies this frame) holds every live foe; cells round (x, y) out to r (+1 cell for the separation drift).
// fn(e, d2) for live foes inside r. Cost: (2k+1)^2 buckets, k = ceil(r / cell) + 1; never a full enemy scan.
function nearby(sim, x, y, r, fn) {
  const g = sim.grid, c = g.cell, k = Math.ceil(r / c) + 1, cx = Math.floor(x / c), cy = Math.floor(y / c), rr = r * r;
  for (let dx = -k; dx <= k; dx++) for (let dy = -k; dy <= k; dy++) {
    const b = g.map.get(g.key(cx + dx, cy + dy));
    if (!b) continue;
    for (let i = 0; i < b.length; i++) {
      const e = b[i];
      if (e.dead || e.vanish) continue;
      const ex = e.x - x, ey = e.y - y, d2 = ex * ex + ey * ey;
      if (d2 <= rr) fn(e, d2);
    }
  }
}

// Most wounded foe within reach: lowest hp / maxHp, ties by the lower enemy id (no RNG). Grid keys can collide, so a foe is never counted twice
// in a way that matters (the pick is a strict minimum).
export function pickWounded(sim, x, y, r) {
  let best = null, bf = Infinity;
  nearby(sim, x, y, r, (e) => {
    const f = e.maxHp > 0 ? e.hp / e.maxHp : 1;
    if (f < bf || (f === bf && e.id < best.id)) { best = e; bf = f; }
  });
  return best;
}

function bite(sim, C, e, amt) {
  const prev = sim._src;
  sim._src = C.id;
  sim.hurt(e, amt * kindled(sim));
  sim._src = prev;
  if (C.def.mark && !e.dead) { e.cmarkT = C.def.mark.time; C.marks += 1; } // Bond 15 Mark (refresh only, no stacking)
  C.bites += 1;
  C.biteAt = sim.time; C.bx = e.x; C.by = e.y;
}

// Flambe (The Wick, zero damage; LOCKED 'FLAMBE BOND 0: SOFTENS HITS'): a lit charge takes `soak` (a share) of ONE hit and is spent; the rest
// lands as a normal hit (hurt event, grace, counters). Called from Sim.damagePlayer after Gentle Light and the Bond ward have shrunk the hit,
// so `saved` counts only HP that would really have been lost (the Bond ward and the charge never count the same HP). Returns the HP that lands.
export function companionAbsorb(sim, amount) {
  const C = sim.companion;
  if (!C || C.def.job !== 'wick' || C.charges <= 0 || !(amount > 0)) return amount;
  if (C.charges === C.def.charges) C.relT = C.def.relight; // the relight clock starts on the first spent charge (one at a time)
  C.charges -= 1;
  const take = amount * C.def.soak;
  C.absorbed += 1;
  C.saved += take;
  C.flashAt = sim.time;
  const p = sim.player;
  sim.pushEvent('wardFlash', { x: p.x, y: p.y, amt: take });
  if (C.def.push) wardPush(sim, C);
  return amount - take;
}

// Sanctuary Ring feed: + def.feed s when planted with a charge lit (the charge is kept). Returns the extra seconds.
export function companionRingFeed(sim) {
  const C = sim.companion;
  if (!C || C.def.job !== 'wick' || C.charges <= 0 || !(C.def.feed > 0)) return 0;
  C.feeds += 1;
  return C.def.feed;
}

// Flambé Bond 10: the ward flash pushes small foes near Elias straight back (no damage). Bosses, minis, Hollow Knots and control-immune
// states ignore it (like Pelt Dash's shove). Grid query, ids sorted (order-free anyway: each foe moves on its own line).
const shoveable = (e) => !(e.boss || e.fight || e.mini || e.knot || (e.ai && (e.ai.immune === e.state || e.ai.immune === 'all')));
function wardPush(sim, C) {
  const P = C.def.push, p = sim.player;
  if (!(P.r > 0) || !(P.dist > 0)) return;
  nearby(sim, p.x, p.y, P.r, (e, d2) => {
    if (!shoveable(e)) return;
    const d = Math.sqrt(d2) || 1, ux = d2 > 0 ? (e.x - p.x) / d : 1, uy = d2 > 0 ? (e.y - p.y) / d : 0;
    const W = sim.balance.worldSize;
    e.x = Math.max(10, Math.min(W - 10, e.x + ux * P.dist)); e.y = Math.max(10, Math.min(W - 10, e.y + uy * P.dist));
    C.pushed += 1;
  });
}

function updateWick(sim, dt) {
  const C = sim.companion, D = C.def, p = sim.player;
  if (C.charges < D.charges) {
    C.relT -= dt * kindled(sim);
    if (C.relT <= 0) {
      C.charges += 1; C.relights += 1;
      C.relT = C.charges < D.charges ? D.relight : 0;
      sim.pushEvent('wardRelight', { x: p.x, y: p.y });
      if (D.heal && D.heal.pct > 0 && p.hp > 0) { const before = p.hp; sim.healPlayer(p.maxHp * D.heal.pct); C.healed += p.hp - before; } // Bond 15
    }
  }
  // Render-only position: floats at Elias's shoulder (never read by any rule).
  const gx = p.x + 12 * (p.faceX || 1), gy = p.y - 14, k = Math.min(1, dt * 8);
  C.x += (gx - C.x) * k; C.y += (gy - C.y) * k;
}

// Densest group within reach of (x, y): the grid cell (cell = sim.grid.cell) holding the most live foes whose centre is within reach; ties by
// the lower cell index (row-major: cy, then cx); no RNG. Only buckets round the hero are read (never a full enemy scan, no O(n^2)); a foe is
// counted only in its own cell (grid keys can collide). Returns { x, y, n } (the mean position of that cell's foes) or null.
export function pickDensest(sim, x, y, r, skip = null) {
  const g = sim.grid, c = g.cell, k = Math.ceil(r / c) + 1, cx0 = Math.floor(x / c), cy0 = Math.floor(y / c), rr = r * r;
  let best = null;
  for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) { // row-major visit: the first strict maximum is the lowest index
    const cx = cx0 + dx, cy = cy0 + dy;
    if (skip && skip.cx === cx && skip.cy === cy) continue; // Bond 10 Twin: the second ember goes to the next-densest cell
    const b = g.map.get(g.key(cx, cy));
    if (!b) continue;
    let n = 0, sx = 0, sy = 0;
    for (let i = 0; i < b.length; i++) {
      const e = b[i];
      if (e.dead || e.vanish || Math.floor(e.x / c) !== cx || Math.floor(e.y / c) !== cy) continue;
      const ex = e.x - x, ey = e.y - y;
      if (ex * ex + ey * ey > rr) continue;
      n++; sx += e.x; sy += e.y;
    }
    if (n > 0 && (!best || n > best.n)) best = { x: sx / n, y: sy / n, n, cx, cy };
  }
  return best;
}

export function emberDps(def, level) {
  return def.dps * (1 + def.perLevel * Math.max(0, level - 1));
}

// Bond 25 sparks: fixed angles (evenly round from straight up, no RNG), one hit each on the foes within r.
function sparkBurst(sim, C, x, y) {
  const S = C.def.sparks, amt = emberDps(C.def, sim.level) * S.hit * kindled(sim);
  const prev = sim._src;
  sim._src = C.id;
  for (let i = 0; i < S.n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / S.n, sx = x + Math.cos(a) * S.dist, sy = y + Math.sin(a) * S.dist;
    const got = [];
    nearby(sim, sx, sy, S.r + 24, (e, d2) => { const t = S.r + (e.r || 0); if (d2 <= t * t) got.push(e); });
    got.sort((a2, b) => a2.id - b.id);
    for (const e of got) if (!e.dead) { sim.hurt(e, amt * (e.boss ? C.def.bossK : 1), { silent: true }); C.sparkHits += 1; }
  }
  sim._src = prev;
  C.sparks += S.n; C.sparkAt = sim.time;
  sim.pushEvent('emberSparks', { x, y, n: S.n, d: S.dist });
}

// Bond 15 Burn from a patch tick (section 4): ONE shared Burn per foe; Ophimber's fixed numbers (no tree burnMul); the stronger Burn stays.
// A weaker Ophimber Burn changes nothing (it never refreshes a weapon's Burn either); an equal or stronger one takes over potency + owner.
function emberBurn(sim, C, e, dps) {
  const B = C.def.burn;
  if (e.dead || !(dps > 0)) return;
  if (e.burnT > 0 && e.burnDps > dps) return;
  e.burnDps = dps; e.burnSrc = C.id; e.burnT = Math.max(e.burnT, B.time);
  C.burns += 1;
}

function landPatch(sim, C, x, y) {
  let q = null;
  for (const s of C.patches) if (!s.live) { q = s; break; }
  if (!q) { q = C.patches[0]; for (const s of C.patches) if (s.ttl < q.ttl) q = s; } // hard cap: the oldest patch is relit here
  q.live = true; q.x = x; q.y = y; q.r = C.def.patchR; q.ttl = C.def.life; q.left = Math.max(1, Math.round(C.def.life / EMBER_HARD.tick)); q.tickT = 0; q.born = sim.time; q.n = 0;
  C.landed += 1;
  sim.pushEvent('emberLand', { x, y, r: q.r });
  if (C.def.sparks) sparkBurst(sim, C, x, y);
}

// Ophimber (Lucinda, The Ember-spitter) Bond 0: every [every] s spits one ember at the densest group in reach; it lands after [flight] s as a
// fire patch that ticks low damage for [life] s. No Burn at Bond 0 (Bond 15, C6). Damage source 'ophimber' (never a tree-scaled weapon).
function updateEmber(sim, dt) {
  const C = sim.companion, D = C.def, p = sim.player;
  C.t -= dt;
  if (C.t <= 0) {
    const g = pickDensest(sim, p.x, p.y, D.reach);
    if (g) {
      C.embers.push({ x0: C.x, y0: C.y, x: g.x, y: g.y, t: D.flight, T: D.flight });
      C.spits += 1; C.spitAt = sim.time; C.t += D.every; if (C.t <= 0) C.t = D.every;
      sim.pushEvent('emberSpit', { x: C.x, y: C.y, tx: g.x, ty: g.y });
      if (D.embers > 1) { // Bond 10 Twin: the second ember at the next-densest cell (none if only one cell holds foes)
        const g2 = pickDensest(sim, p.x, p.y, D.reach, g);
        if (g2) { C.embers.push({ x0: C.x, y0: C.y, x: g2.x, y: g2.y, t: D.flight, T: D.flight }); sim.pushEvent('emberSpit', { x: C.x, y: C.y, tx: g2.x, ty: g2.y, twin: true }); }
      }
    } else C.t = 0; // waits, ready to spit the moment a foe is in reach
  }
  for (let i = C.embers.length - 1; i >= 0; i--) {
    const m = C.embers[i];
    m.t -= dt;
    if (m.t <= 0) { C.embers.splice(i, 1); landPatch(sim, C, m.x, m.y); }
  }
  const tickAmt = emberDps(D, sim.level) * EMBER_HARD.tick * kindled(sim);
  for (const q of C.patches) {
    if (!q.live) continue;
    q.ttl -= dt;
    if (q.tickT <= 0 && q.left > 0) { // first tick the frame it lands, then every EMBER_HARD.tick s: exactly round(life / tick) ticks per patch
      q.tickT += EMBER_HARD.tick; q.left -= 1;
      const got = [];
      nearby(sim, q.x, q.y, q.r + 24, (e, d2) => { const t = q.r + (e.r || 0); if (d2 <= t * t) got.push(e); });
      got.sort((a, b) => a.id - b.id);
      const prev = sim._src;
      sim._src = C.id;
      for (const e of got) if (!e.dead) { sim.hurt(e, tickAmt * (e.boss ? D.bossK : 1), { silent: true }); C.ticks += 1; q.n += 1; if (D.burn && !e.dead) emberBurn(sim, C, e, (tickAmt / EMBER_HARD.tick) * D.burn.share * (e.boss ? D.bossK : 1)); }
      sim._src = prev;
    }
    q.tickT -= dt;
    if (q.ttl <= 0) q.live = false;
  }
  // Render-only position: hovers at Lucinda's shoulder (never read by any rule except the ember's start point, which is render-only too).
  const gx = p.x + 10 * (p.faceX || 1), gy = p.y - 16, k = Math.min(1, dt * 8);
  C.x += (gx - C.x) * k; C.y += (gy - C.y) * k;
}

// Bond 5 Fetch: every [every] s the nearest loose gem (not already flying in, not a held chest gem) within reach of Wren is sent to her:
// it flies in exactly as if it had entered her pickup range (gem.mag). Nearest by distance, ties by gem id; no RNG; nothing in reach = wait.
function trackerFetch(sim, C, dt) {
  const F = C.def.fetch, p = sim.player;
  C.fetchT -= dt;
  if (C.fetchT > 0) return;
  let best = null, bd = F.reach * F.reach;
  for (const g of sim.gems) { // gems are few (merged); one pass every few seconds
    if (g.mag || g.hold > 0) continue;
    const dx = g.x - p.x, dy = g.y - p.y, d2 = dx * dx + dy * dy;
    if (d2 < bd || (d2 === bd && best && g.id < best.id)) { best = g; bd = d2; }
  }
  if (!best) { C.fetchT = 0.5; return; }
  best.mag = true;
  C.fetches += 1; C.fetchAt = sim.time; C.fx = best.x; C.fy = best.y;
  C.fetchT = F.every;
  sim.pushEvent('howieFetch', { x: best.x, y: best.y });
}

// Bond 10 Pawprints: a print at Wren's heel every [gap] u she travels (pool PAW_HARD, the oldest reused); pawOn = Wren stands within r of a
// live print at least [age] s old, i.e. she crossed back over Howie's trail (circling, doubling back), not merely walking ahead of it (read by Sim.updatePlayer next frame through companionPawMul, which keeps the combined speed cap).
function trackerPaw(sim, C, dt) {
  const P = C.def.paw, p = sim.player, hx = p.x - (p.hx || 0) * P.heel, hy = p.y - (p.hy || 0) * P.heel; // her heel point (Howie's spot): where prints are laid
  let on = false;
  for (const q of C.prints) {
    if (!q.live) continue;
    q.ttl -= dt;
    if (q.ttl <= 0) { q.live = false; continue; }
    if (sim.time - q.born < P.age) continue; // a fresh print under her heel does not count: she has to come back over the trail
    const dx = q.x - p.x, dy = q.y - p.y;
    if (dx * dx + dy * dy <= P.r * P.r) on = true;
  }
  const mx = p.x - C.pawLx, my = p.y - C.pawLy;
  if (mx * mx + my * my >= P.gap * P.gap) {
    C.pawLx = p.x; C.pawLy = p.y;
    let q = null;
    for (const s2 of C.prints) if (!s2.live) { q = s2; break; }
    if (!q) { q = C.prints[0]; for (const s2 of C.prints) if (s2.ttl < q.ttl) q = s2; }
    q.live = true; q.x = hx; q.y = hy; q.ttl = P.life; q.born = sim.time; q.side = C.pawN++ & 1;
  }
  C.pawOn = on; sim.pawOn = on;
  if (on) C.pawT += dt;
}

// Bond 25 Howl (LOCKED Q2): once per run, the first time Wren's HP drops below the threshold: every non-boss, non-mini foe within r is held
// (pin: heldT, which also interrupts a tell) for [stun] s. Bosses, minis, Hollow Knots and control-immune states ignore it.
function trackerHowl(sim, C) {
  const H = C.def.howl, p = sim.player;
  C.howled = true; C.howlAt = sim.time;
  nearby(sim, p.x, p.y, H.r, (e) => {
    if (!shoveable(e)) return;
    e.heldT = Math.max(e.heldT || 0, H.stun);
    C.howlHeld += 1;
  });
  sim.pushEvent('howieHowl', { x: p.x, y: p.y, r: H.r });
}

export function updateCompanion(sim, dt) {
  if (sim.companion.def.job === 'wick') return updateWick(sim, dt);
  if (sim.companion.def.job === 'ember') return updateEmber(sim, dt);
  const C = sim.companion, D = C.def, p = sim.player;
  // Pelt Dash: Howie runs the dash line and bites each foe Wren passed (the shoved set, or touched for the shove-immune), cap dashBites.
  const dash = sim.dash;
  if (dash && dash !== C.dashRef) { C.dashRef = dash; C.dashN = 0; C.dashHit = new Set(); }
  if (C.dashRef) {
    const R = C.dashRef;
    if (C.dashN < D.dashBites) {
      const got = [];
      nearby(sim, p.x, p.y, D.dashReach, (e, d2) => {
        if (C.dashHit.has(e.id)) return;
        const t = p.r + e.r + 10;
        if (R.hit.has(e.id) || d2 <= t * t) { C.dashHit.add(e.id); got.push(e); }
      });
      got.sort((a, b) => a.id - b.id);
      const amt = biteDamage(D, sim.level);
      for (const e of got) { if (C.dashN >= D.dashBites) break; bite(sim, C, e, amt); C.dashN += 1; C.dashBitesDone += 1; }
    }
    if (!dash) C.dashRef = null; // the dart ended in updatePlayer this frame: one last look at the end point, then done
  }
  // Steady job: re-pick the most wounded foe in reach on the scan timer; bite on the bite timer.
  C.scanT -= dt;
  if (C.scanT <= 0) { C.scanT += D.scan; if (C.scanT <= 0) C.scanT = D.scan; C.target = pickWounded(sim, p.x, p.y, D.reach); }
  const T = C.target;
  if (T && T.dead) C.target = null;
  C.t -= dt;
  if (C.t <= 0) {
    if (C.target) {
      const ex = C.target.x - p.x, ey = C.target.y - p.y, rr = D.reach * 1.15;
      if (ex * ex + ey * ey <= rr * rr) { bite(sim, C, C.target, biteDamage(D, sim.level)); C.t += D.every; if (C.t <= 0) C.t = D.every; }
      else { C.target = null; C.t = 0; }
    } else C.t = 0; // waits, ready to bite the moment a foe is in reach
  }
  if (D.fetch) trackerFetch(sim, C, dt);
  if (D.paw) trackerPaw(sim, C, dt);
  if (D.howl && !C.howled && p.hp > 0 && p.hp < p.maxHp * D.howl.hp) trackerHowl(sim, C);
  // Render-only position: at the heel, darting to a fresh bite (never read by any rule).
  const hot = sim.time - C.biteAt < 0.18;
  const gx = hot ? C.bx : p.x - 12 * (p.faceX || 1), gy = hot ? C.by : p.y + 6;
  const k = Math.min(1, dt * (hot ? 22 : 9));
  C.x += (gx - C.x) * k; C.y += (gy - C.y) * k;
}
