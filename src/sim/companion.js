// Companions v2 (docs/design/companions-v2.md sections 2, 4, 5; C2 = core + Howie Bond 0; C3 = Flambe Bond 0; C4 = Ophimber Bond 0). Pure sim, no Phaser/DOM.
// Rules (S7): companion code NEVER draws from sim.rng or any RNG (every pick is deterministic: ties by enemy id); it steps after the
// weapons and before the pickups; it is untargetable, has no HP and reads only Bond (between runs) and the hero's in-run level.
// Flag `balance.companions` (default false) or the Sim option `companion: true` (?companion=1, a debug run) turns it on; OFF = no
// companion object at all, so every run is byte-identical to the game before companions (tests/companion.test.mjs hash test).

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export const COMPANION_JOBS = ['tracker', 'wick', 'ember'];
export const EMBER_HARD = Object.freeze({ patches: 6, tick: 0.25 }); // pool size = hard cap on live fire patches; patch tick period

// characters.json <hero>.companion, bounded; bad or missing data -> null (no companion, fails closed).
export function companionDef(c) {
  if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[a-z][a-z0-9_]{0,23}$/.test(c.id) || !COMPANION_JOBS.includes(c.job)) return null;
  if (c.job === 'tracker') {
    return Object.freeze({
      id: c.id, job: 'tracker',
      every: num(c.every, 0.5, 10, 1.4), // seconds between bites
      scan: num(c.scan, 0.05, 2, 0.25), // target re-pick timer
      reach: num(c.reach, 10, 400, 90), // bite reach round the hero
      bite: num(c.bite, 0, 1000, 3), // bite damage at level 1
      perLevel: num(c.perLevel, 0, 2, 0.1), // + this share of the level-1 bite per hero level above 1 (does not fade late)
      dashBites: Math.floor(num(c.dashBites, 0, 20, 6)), // Pelt Dash: bites on foes Wren passed, at most this many per dash
      dashReach: num(c.dashReach, 0, 200, 60), // the passed-foe query round the hero during the dash
    });
  }
  if (c.job === 'wick') {
    return Object.freeze({
      id: c.id, job: 'wick',
      charges: Math.floor(num(c.charges, 1, 2, 1)), // ward charges held (Bond 0 = 1; Bond 25 = 2 is C6)
      relight: num(c.relight, 2, 120, 20), // seconds to relight one spent charge (one at a time)
      soak: num(c.soak, 0, 1, 0.25), // share of the one hit a lit charge takes (Bond 0 softens, never a whole block)
      feed: num(c.feed, 0, 5, 1), // Sanctuary Ring lasts this many s longer when planted with a charge lit (the charge is not spent)
    });
  }
  if (c.job === 'ember') {
    return Object.freeze({
      id: c.id, job: 'ember',
      every: num(c.every, 1, 20, 4), // seconds between spits
      reach: num(c.reach, 20, 400, 220), // densest-group search round the hero
      flight: num(c.flight, 0, 2, 0.4), // seconds the ember flies before the patch lands (aim point fixed at the spit)
      patchR: num(c.patchR, 6, 60, 26), // fire patch radius
      life: num(c.life, 0.25, 5, 1.5), // patch life (s)
      dps: num(c.dps, 0, 200, 4), // patch damage per second at hero level 1 (ticks every EMBER_HARD.tick s); no Burn at Bond 0
      perLevel: num(c.perLevel, 0, 2, 0.07), // + this share per hero level above 1 (does not fade late)
      bossK: num(c.bossK, 0, 1, 0.5), // bosses take this share
    });
  }
  return null;
}

export function companionOn(sim, opt) {
  return opt === true || (opt !== false && sim.balance.companions === true);
}

export function createCompanion(sim) {
  const def = companionDef(sim.character.companion);
  if (!def) return null;
  const p = sim.player;
  if (def.job === 'ember') {
    const patches = [];
    for (let i = 0; i < EMBER_HARD.patches; i++) patches.push({ live: false, x: 0, y: 0, r: def.patchR, ttl: 0, left: 0, tickT: 0, born: -1, n: 0 }); // pooled: never grows
    return { def, id: def.id, x: p.x + 10, y: p.y - 16, t: def.every, embers: [], patches, spits: 0, landed: 0, ticks: 0, spitAt: -1 };
  }
  if (def.job === 'wick') return { def, id: def.id, x: p.x + 12, y: p.y - 14, charges: def.charges, relT: 0, absorbed: 0, saved: 0, feeds: 0, relights: 0, flashAt: -1 };
  return { def, id: def.id, x: p.x - 10, y: p.y + 6, t: def.every, scanT: 0, target: null, dashRef: null, dashN: 0, dashHit: null, bites: 0, dashBitesDone: 0, biteAt: -1, bx: 0, by: 0 };
}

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
  sim.hurt(e, amt);
  sim._src = prev;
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
  return amount - take;
}

// Sanctuary Ring feed: + def.feed s when planted with a charge lit (the charge is kept). Returns the extra seconds.
export function companionRingFeed(sim) {
  const C = sim.companion;
  if (!C || C.def.job !== 'wick' || C.charges <= 0 || !(C.def.feed > 0)) return 0;
  C.feeds += 1;
  return C.def.feed;
}

function updateWick(sim, dt) {
  const C = sim.companion, D = C.def, p = sim.player;
  if (C.charges < D.charges) {
    C.relT -= dt;
    if (C.relT <= 0) {
      C.charges += 1; C.relights += 1;
      C.relT = C.charges < D.charges ? D.relight : 0;
      sim.pushEvent('wardRelight', { x: p.x, y: p.y });
    }
  }
  // Render-only position: floats at Elias's shoulder (never read by any rule).
  const gx = p.x + 12 * (p.faceX || 1), gy = p.y - 14, k = Math.min(1, dt * 8);
  C.x += (gx - C.x) * k; C.y += (gy - C.y) * k;
}

// Densest group within reach of (x, y): the grid cell (cell = sim.grid.cell) holding the most live foes whose centre is within reach; ties by
// the lower cell index (row-major: cy, then cx); no RNG. Only buckets round the hero are read (never a full enemy scan, no O(n^2)); a foe is
// counted only in its own cell (grid keys can collide). Returns { x, y, n } (the mean position of that cell's foes) or null.
export function pickDensest(sim, x, y, r) {
  const g = sim.grid, c = g.cell, k = Math.ceil(r / c) + 1, cx0 = Math.floor(x / c), cy0 = Math.floor(y / c), rr = r * r;
  let best = null;
  for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) { // row-major visit: the first strict maximum is the lowest index
    const cx = cx0 + dx, cy = cy0 + dy, b = g.map.get(g.key(cx, cy));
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

function landPatch(sim, C, x, y) {
  let q = null;
  for (const s of C.patches) if (!s.live) { q = s; break; }
  if (!q) { q = C.patches[0]; for (const s of C.patches) if (s.ttl < q.ttl) q = s; } // hard cap: the oldest patch is relit here
  q.live = true; q.x = x; q.y = y; q.r = C.def.patchR; q.ttl = C.def.life; q.left = Math.max(1, Math.round(C.def.life / EMBER_HARD.tick)); q.tickT = 0; q.born = sim.time; q.n = 0;
  C.landed += 1;
  sim.pushEvent('emberLand', { x, y, r: q.r });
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
    } else C.t = 0; // waits, ready to spit the moment a foe is in reach
  }
  for (let i = C.embers.length - 1; i >= 0; i--) {
    const m = C.embers[i];
    m.t -= dt;
    if (m.t <= 0) { C.embers.splice(i, 1); landPatch(sim, C, m.x, m.y); }
  }
  const tickAmt = emberDps(D, sim.level) * EMBER_HARD.tick;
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
      for (const e of got) if (!e.dead) { sim.hurt(e, tickAmt * (e.boss ? D.bossK : 1), { silent: true }); C.ticks += 1; q.n += 1; }
      sim._src = prev;
    }
    q.tickT -= dt;
    if (q.ttl <= 0) q.live = false;
  }
  // Render-only position: hovers at Lucinda's shoulder (never read by any rule except the ember's start point, which is render-only too).
  const gx = p.x + 10 * (p.faceX || 1), gy = p.y - 16, k = Math.min(1, dt * 8);
  C.x += (gx - C.x) * k; C.y += (gy - C.y) * k;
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
  // Render-only position: at the heel, darting to a fresh bite (never read by any rule).
  const hot = sim.time - C.biteAt < 0.18;
  const gx = hot ? C.bx : p.x - 12 * (p.faceX || 1), gy = hot ? C.by : p.y + 6;
  const k = Math.min(1, dt * (hot ? 22 : 9));
  C.x += (gx - C.x) * k; C.y += (gy - C.y) * k;
}
