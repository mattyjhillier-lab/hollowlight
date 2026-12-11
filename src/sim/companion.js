// Companions v2 (docs/design/companions-v2.md sections 2, 4, 5; C2 = core + Howie Bond 0; C3 = Flambe Bond 0). Pure sim, no Phaser/DOM.
// Rules (S7): companion code NEVER draws from sim.rng or any RNG (every pick is deterministic: ties by enemy id); it steps after the
// weapons and before the pickups; it is untargetable, has no HP and reads only Bond (between runs) and the hero's in-run level.
// Flag `balance.companions` (default false) or the Sim option `companion: true` (?companion=1, a debug run) turns it on; OFF = no
// companion object at all, so every run is byte-identical to the game before companions (tests/companion.test.mjs hash test).

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export const COMPANION_JOBS = ['tracker', 'wick'];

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
  return null;
}

export function companionOn(sim, opt) {
  return opt === true || (opt !== false && sim.balance.companions === true);
}

export function createCompanion(sim) {
  const def = companionDef(sim.character.companion);
  if (!def) return null;
  const p = sim.player;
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

export function updateCompanion(sim, dt) {
  if (sim.companion.def.job === 'wick') return updateWick(sim, dt);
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
