// Companions v2 C4: Ophimber (Lucinda, The Ember-spitter) Bond 0 (docs/design/companions-v2.md 2, 4, 5). S7 a-d for Ophimber + densest-group
// pick and ties, patch pool / hard cap, damage ticks, no Burn at Bond 0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { data, dataOff } from './helpers.mjs';
import { Sim } from '../src/sim/Sim.js';
import { companionDef, updateCompanion, pickDensest, emberDps, EMBER_HARD } from '../src/sim/companion.js';
import { traceRun, TRACE_STARTERS, TRACE_SEEDS } from './companion-trace.mjs';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/companion-off-hashes.json', import.meta.url), 'utf8'));
const DT = 1 / 60;
const luc = (opts = {}) => {
  const sim = new Sim({ data, characterId: 'hearthwarden', seed: 3, startWeapon: 'holy_orbit', companion: true, ...opts });
  sim.updateSpawns = () => {};
  sim.enemies = [];
  return sim;
};
const foe = (sim, x, y, hp = 1e6) => { sim.spawnEnemy('wolf', x, y); const e = sim.enemies[sim.enemies.length - 1]; e.x = x; e.y = y; e.hp = e.maxHp = hp; e.speed = 0; return e; };
const regrid = (sim) => { sim.grid.clear(); for (const e of sim.enemies) if (!e.dead) sim.grid.insert(e); };
const tick = (sim, secs) => { for (let i = 0; i < Math.round(secs / DT); i++) { regrid(sim); updateCompanion(sim, DT); } };

test('C4 data: Ophimber data is valid and bounded; fails closed on bad data', () => {
  const D = companionDef(data.characters.hearthwarden.companion);
  assert.ok(D && D.id === 'ophimber' && D.job === 'ember');
  assert.ok(D.every >= 3 && D.every <= 8 && D.reach === 220 && D.patchR === 26 && D.life === 1.5);
  const b = companionDef({ id: 'o', job: 'ember', every: 0, reach: 1e9, patchR: 1e9, life: 99, dps: 1e9, perLevel: 9, bossK: 5, flight: -1 });
  assert.deepEqual([b.every, b.reach, b.patchR, b.life, b.dps, b.perLevel, b.bossK, b.flight], [1, 400, 60, 5, 200, 2, 1, 0]);
  const n = companionDef({ id: 'o', job: 'ember', every: NaN, dps: 'x' });
  assert.equal(n.every, 4); assert.equal(n.dps, 4);
  assert.equal(companionDef({ id: 'O!', job: 'ember' }), null);
  assert.equal(new Sim({ data: dataOff, characterId: 'hearthwarden', seed: 1 }).companion, null, 'flag off: no Ophimber'); // C12a: the data flag ships ON; pinned off here
  assert.equal(new Sim({ data, characterId: 'hearthwarden', seed: 1 }).companion.id, 'ophimber', 'C12a: on by default');
  assert.equal(new Sim({ data, characterId: 'hearthwarden', seed: 1, companion: true }).companion.id, 'ophimber');
  assert.equal(data.characters.hearthwarden.ability.id, 'ophimbers_rise', 'her ability unchanged');
});

test('C4 S7(a): Ophimber never draws from sim.rng or any stream', () => {
  const sim = luc(), p = sim.player;
  for (let i = 0; i < 12; i++) foe(sim, p.x + 60 + (i % 4) * 8, p.y + Math.floor(i / 4) * 30);
  let draws = 0;
  for (const k of ['next', 'range', 'int', 'chance', 'pick', 'shuffle']) { const f = sim.rng[k]; sim.rng[k] = (...a) => { draws++; return f(...a); }; }
  for (const k of ['keepRng', 'markRng', 'siteRng']) for (const m of ['next', 'range', 'int', 'chance', 'pick']) { const f = sim[k][m]; sim[k][m] = (...a) => { draws++; return f(...a); }; }
  tick(sim, 30);
  assert.ok(sim.companion.spits >= 6 && sim.companion.ticks > 0);
  assert.equal(draws, 0);
});

test('C4 S7(b): flag OFF = byte-identical Lucinda traces (every starter, explicit companion:false and the data flag)', () => {
  assert.equal(dataOff.balance.companions, false); assert.equal(data.balance.companions, true, 'C12a: ships ON');
  for (const w of TRACE_STARTERS) for (const s of TRACE_SEEDS) {
    const k = `hearthwarden:${w}:${s}`;
    assert.equal(traceRun(dataOff, 'hearthwarden', w, s).hash, FIX.hashes[k], k); // C12a: both switches pinned OFF (data flags ship ON)
    assert.equal(traceRun(dataOff, 'hearthwarden', w, s, { companion: false }).hash, FIX.hashes[k], k + ' (explicit off)');
  }
});

test('C4 S7(c): same seed + same Bond = identical replay with Ophimber on; it spits, deals damage and changes the run', () => {
  for (const [s, b] of [[2, 0], [5, 10]]) {
    const a = traceRun(data, 'hearthwarden', 'holy_orbit', s, { companion: true, bond: b, secs: 240 });
    const c = traceRun(data, 'hearthwarden', 'holy_orbit', s, { companion: true, bond: b, secs: 240 });
    assert.equal(a.hash, c.hash);
    assert.ok(a.sim.companion.spits >= 5 && a.sim.dmgBy.ophimber > 0);
    assert.notEqual(a.hash, traceRun(data, 'hearthwarden', 'holy_orbit', s, { companion: false, bond: b, secs: 240 }).hash);
  }
});

test('C4 S7(d): Ophimber steps in the companion slot: after weapons and the ability, before pickups', () => {
  const sim = new Sim({ data, characterId: 'hearthwarden', seed: 3, startWeapon: 'holy_orbit', companion: true });
  const order = [], C = sim.companion;
  const uw = sim.updateWeapons.bind(sim), up = sim.updatePickups.bind(sim);
  sim.updateWeapons = (dt) => { order.push('w'); uw(dt); };
  sim.updatePickups = (dt) => { order.push('p'); up(dt); };
  Object.defineProperty(sim, 'companion', { get() { if (order[order.length - 1] !== 'c') order.push('c'); return C; } });
  order.length = 0;
  sim.step(DT, {});
  assert.deepEqual(order, ['w', 'c', 'p']);
});

test('Densest group: the cell with most foes in reach wins; out-of-reach crowds ignored; ties by lower cell index (row-major)', () => {
  const sim = luc(), p = sim.player, c = sim.grid.cell;
  const at = (cx, cy, n) => { for (let i = 0; i < n; i++) foe(sim, cx * c + 3 + i * 2, cy * c + 4 + i); };
  const pcx = Math.floor(p.x / c), pcy = Math.floor(p.y / c);
  at(pcx + 3, pcy, 2);
  at(pcx - 2, pcy + 2, 4);
  at(pcx + 20, pcy, 9); // ~480 u away: out of reach
  regrid(sim);
  let g = pickDensest(sim, p.x, p.y, 220);
  assert.equal(g.n, 4); assert.equal(g.cx, pcx - 2); assert.equal(g.cy, pcy + 2);
  at(pcx + 1, pcy - 1, 4); // same count, lower row -> lower index wins
  regrid(sim);
  g = pickDensest(sim, p.x, p.y, 220);
  assert.equal(g.n, 4); assert.equal(g.cy, pcy - 1);
  at(pcx - 3, pcy - 1, 4); // same row, lower column wins
  regrid(sim);
  g = pickDensest(sim, p.x, p.y, 220);
  assert.equal(g.cx, pcx - 3); assert.equal(g.cy, pcy - 1);
  sim.enemies = []; regrid(sim);
  assert.equal(pickDensest(sim, p.x, p.y, 220), null);
});

test('Spit timer: first spit one interval into the run; waits with no foe in reach, spits at once when one arrives, then every [every] s; the patch lands after [flight] s', () => {
  const sim = luc(), p = sim.player, C = sim.companion, D = C.def;
  tick(sim, D.every + 2);
  assert.equal(C.spits, 0);
  const e = foe(sim, p.x + 100, p.y);
  tick(sim, DT);
  assert.equal(C.spits, 1); assert.equal(C.embers.length, 1); assert.equal(C.landed, 0);
  tick(sim, D.flight + 0.05);
  assert.equal(C.landed, 1);
  const live = C.patches.filter((q) => q.live);
  assert.equal(live.length, 1); assert.ok(Math.hypot(live[0].x - e.x, live[0].y - e.y) < 1e-9);
  tick(sim, D.every - D.flight - 0.2);
  assert.equal(C.spits, 1);
  tick(sim, 0.3);
  assert.equal(C.spits, 2);
});

test('Patch ticks: low damage every 0.25 s to foes on the patch for [life] s, source ophimber, bosses take bossK; no Burn at Bond 0', () => {
  const sim = luc(), p = sim.player, C = sim.companion, D = C.def;
  C.t = 0; // ready to spit (a fresh run waits one interval first)
  const on = foe(sim, p.x + 100, p.y), off = foe(sim, p.x + 100, p.y + 120);
  tick(sim, DT + D.flight + D.life + 0.3);
  const n = Math.round(D.life / EMBER_HARD.tick), per = emberDps(D, sim.level) * EMBER_HARD.tick;
  assert.ok(Math.abs((on.maxHp - on.hp) - n * per) < 1e-6, `took ${on.maxHp - on.hp} want ${n * per}`);
  assert.equal(off.hp, off.maxHp, 'off the patch: untouched');
  assert.ok(Math.abs(sim.dmgBy.ophimber - n * per) < 1e-6);
  assert.ok(!(on.burnT > 0) && !on.burn, 'no Burn at Bond 0');
  assert.equal(C.patches.filter((q) => q.live).length, 0, 'patch gone after its life');
  assert.ok(emberDps(D, 11) > emberDps(D, 1), 'scales with hero level');
  const s2 = luc(), b = foe(s2, s2.player.x + 100, s2.player.y); b.boss = true; s2.companion.t = 0;
  tick(s2, DT + D.flight + D.life + 0.3);
  assert.ok(Math.abs((b.maxHp - b.hp) - n * per * D.bossK) < 1e-6);
});

test('Patch pool: never more than 6 objects; at the cap the oldest is relit (no growth, no allocation of patches)', () => {
  const sim = luc(), p = sim.player, C = sim.companion;
  const pool = C.patches.slice();
  sim.companion = C;
  C.def = companionDef({ ...data.characters.hearthwarden.companion, every: 1, life: 5, flight: 0 });
  foe(sim, p.x + 100, p.y);
  tick(sim, 12);
  assert.equal(C.patches.length, EMBER_HARD.patches);
  assert.ok(C.patches.every((q, i) => q === pool[i]), 'same pooled objects');
  assert.equal(C.patches.filter((q) => q.live).length, EMBER_HARD.patches);
  assert.ok(C.landed > EMBER_HARD.patches);
});
