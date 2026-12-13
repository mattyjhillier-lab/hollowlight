// C11 probe (measure only): does Whirlwinds (plain / Eye of the Gale / Gale Toss) ever move a foe CLOSER to the hero?
// Wraps WEAPON_BEHAVIOURS.whirlwinds.update: snapshots every foe's distance to the hero before and after the weapon's own step (foe AI, separation and the hero are not part of
// that call), counts foes whose distance shrank. Real wolves/crows at 8:00, 60 refilled, kiting + still hero, god mode.
// Usage: node docs/c11-partials/eye-probe.mjs [seeds=10] [secs=40]
import { Sim } from '../../src/sim/Sim.js';
import { WEAPON_BEHAVIOURS } from '../../src/sim/weapons.js';
import { data, ranksFor } from '../../scripts/evo-same-ranks.mjs';
const SEEDS = Number(process.argv[2] || 10), SECS = Number(process.argv[3] || 40), DT = 1 / 60, W = 'whirlwinds';
const B = WEAPON_BEHAVIOURS[W], orig = B.update;
let st;
B.update = function (sim, w, dt) {
  const p = sim.player, E = sim.enemies, before = new Map();
  for (const e of E) before.set(e, [e.x, e.y]);
  const r = orig.call(this, sim, w, dt);
  for (const e of E) {
    const b = before.get(e); if (!b) continue;
    const moved = Math.hypot(e.x - b[0], e.y - b[1]);
    if (moved > 1e-9) {
      st.moved++;
      const d0 = Math.hypot(b[0] - p.x, b[1] - p.y), d1 = Math.hypot(e.x - p.x, e.y - p.y);
      if (d1 < d0 - 1e-6) { st.closer++; st.worst = Math.max(st.worst, d0 - d1); }
    }
  }
  return r;
};
const ring = (sim, n) => { const p = sim.player; for (let i = 0; i < n; i++) { const a = sim.rng.range(0, 6.2832), d = 60 + sim.rng.next() * 160; sim.spawnEnemy(sim.rng.chance(0.5) ? 'wolf' : 'crow', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); } };
function kite(sim) { const p = sim.player; let ax = 0, ay = 0; for (const e of sim.enemies) { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < 90) { const k = (90 - d) / 90; ax += dx / d * k; ay += dy / d * k; } } const c = sim.balance.worldSize / 2; return { x: ax + (c - p.x) * 0.0004, y: ay + (c - p.y) * 0.0004 }; }
const out = [];
for (const evo of [null, 'eye_of_the_gale', 'gale_toss']) for (const mode of ['still', 'kite']) {
  st = { moved: 0, closer: 0, worst: 0, pulled: 0, ticks: 0, galeTicks: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const sim = new Sim({ data, characterId: 'wren', seed, godMode: true, retire: true });
    sim.weapons.length = 0; sim.patches = []; sim.ability.cdLeft = 1e9; sim.rollDrops = () => {};
    sim.debugGrant(W, Object.fromEntries(Object.keys(data.weapons[W].stats).map((k) => [k, 5])), evo);
    sim.time = 480; ring(sim, 60);
    for (let f = 0; f < SECS / DT; f++) {
      if (sim.enemies.length < 60) ring(sim, 60 - sim.enemies.length);
      sim.step(DT, mode === 'kite' ? kite(sim) : {});
      if (sim.state === 'levelup') { sim.pending = 0; sim.offer = null; sim.state = 'running'; sim.xp = 0; }
      st.ticks++; const g = sim.weapons[0] && sim.weapons[0].rt && sim.weapons[0].rt.gale; if (g) { st.galeTicks++; st.pulled += g.pulled || 0; }
    }
  }
  out.push(`${(evo || 'plain whirls').padEnd(16)} ${mode.padEnd(5)} seeds ${SEEDS} x ${SECS}s: foe-steps by the weapon ${st.moved}, closer to hero ${st.closer} (worst ${st.worst.toExponential(2)} px)${evo === 'eye_of_the_gale' ? `, gale live ${(100 * st.galeTicks / st.ticks).toFixed(0)}% of ticks, mean pulled/tick while live ${(st.pulled / Math.max(1, st.galeTicks)).toFixed(1)}` : ''}`);
}
console.log(out.join('\n'));
