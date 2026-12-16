// Companions v2 C2: core + Howie Bond 0 (docs/design/companions-v2.md 2, 5). S7 a-d + Howie target pick / ties / dash cap / level scaling / param.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { data, dataOff } from './helpers.mjs';
import { Sim } from '../src/sim/Sim.js';
import { companionDef, companionOn, pickWounded, biteDamage, updateCompanion } from '../src/sim/companion.js';
import { parseParams } from '../src/params.js';
import { traceRun, TRACE_HEROES, TRACE_STARTERS, TRACE_SEEDS } from './companion-trace.mjs';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/companion-off-hashes.json', import.meta.url), 'utf8'));
const fresh = (opts = {}) => new Sim({ data, characterId: 'wren', seed: 3, startWeapon: 'spirit_bolts', ...opts });
// A quiet sim with hand-placed foes (spawns off) so picks can be checked exactly.
function lab(foes, opts = {}) {
  const sim = fresh({ companion: true, ...opts });
  sim.updateSpawns = () => {};
  sim.enemies = [];
  const p = sim.player;
  for (const f of foes) { const e = sim.spawnEnemy('wolf', p.x + f.dx, p.y + f.dy); e.speed = 0; e.hp = e.maxHp * (f.frac ?? 1); if (f.id) e.id = f.id; }
  sim.grid.clear();
  for (const e of sim.enemies) sim.grid.insert(e);
  return sim;
}

test('C2 data: the flag ships ON (C12a, Update B default-on); Howie data is valid and bounded', () => {
  assert.equal(data.balance.companions, true, 'C12a: companions are on for players (Matt delegated 2026-12-12)');
  const D = companionDef(data.characters.wren.companion);
  assert.ok(D && D.id === 'howie' && D.job === 'tracker');
  assert.equal(D.dashBites, 6); assert.equal(D.reach, 90); assert.equal(D.scan, 0.25);
  assert.equal(companionDef({ id: 'howie', job: 'nope' }), null);
  assert.equal(companionDef({ id: '<b>', job: 'tracker' }), null);
  assert.equal(companionDef(null), null);
  const big = companionDef({ id: 'x', job: 'tracker', bite: 1e9, every: -5, dashBites: 1e9, perLevel: NaN });
  assert.equal(big.bite, 1000); assert.equal(big.every, 0.5); assert.equal(big.dashBites, 20); assert.equal(big.perLevel, 0.1);
  assert.equal(fresh().companion.id, 'howie', 'default (flag on, C12a) = Howie');
  assert.equal(fresh({ companion: false }).companion, null, 'switch off = no companion object');
  assert.equal(new Sim({ data: dataOff, characterId: 'wren', seed: 3, startWeapon: 'spirit_bolts' }).companion, null, 'data flag off = no companion object');
  assert.equal(fresh({ companion: true }).companion.id, 'howie');
  assert.equal(new Sim({ data, characterId: 'hearthwarden', seed: 1, companion: true }).companion.id, 'ophimber', 'C4: Lucinda has Ophimber');
  assert.equal(new Sim({ data: { ...data, characters: { ...data.characters, hearthwarden: { ...data.characters.hearthwarden, companion: undefined } } }, characterId: 'hearthwarden', seed: 1, companion: true }).companion, null, 'a hero without companion data has none');
  assert.equal(companionOn({ balance: { companions: true } }, false), false);
  assert.equal(companionOn({ balance: { companions: true } }, undefined), true);
  assert.equal(companionOn({ balance: { companions: false } }, 'yes'), false, 'only a strict true turns it on');
});

test('C2 S7(a): companion code never draws from sim.rng (or any stream)', () => {
  const src = readFileSync(new URL('../src/sim/companion.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.equal(/\brng\b|Rng|Math\.random|\.next\(\)|\.chance\(|\.range\(|\.pick\(/.test(src), false, 'no RNG identifiers in companion.js');
  // runtime: a wrapped main stream counts zero draws across many companion steps
  const sim = lab([{ dx: 30, dy: 0, frac: 0.5 }, { dx: -40, dy: 10 }, { dx: 0, dy: 50, frac: 0.2 }]);
  let draws = 0;
  for (const k of ['next', 'range', 'int', 'chance', 'pick', 'shuffle']) { const f = sim.rng[k]; sim.rng[k] = (...a) => { draws++; return f(...a); }; }
  for (const k of ['keepRng', 'markRng', 'siteRng']) for (const m of ['next', 'range', 'int', 'chance', 'pick']) { const f = sim[k][m]; sim[k][m] = (...a) => { draws++; return f(...a); }; }
  sim.dash = { t: 0.2, vx: 600, vy: 0, hit: new Set(sim.enemies.map((e) => e.id)) };
  for (let i = 0; i < 600; i++) updateCompanion(sim, 1 / 60);
  assert.ok(sim.companion.bites > 5, 'it did bite');
  assert.equal(draws, 0);
});

test('C2 S7(b): flag OFF = byte-identical traces to dev before companions, every hero + starter', () => {
  let n = 0;
  for (const h of TRACE_HEROES) for (const w of TRACE_STARTERS) for (const s of TRACE_SEEDS) {
    const key = `${h}:${w}:${s}`;
    assert.equal(traceRun(dataOff, h, w, s).hash, FIX.hashes[key], key); // C12a: both switches pinned OFF (the data flags now ship ON)
    n++;
  }
  assert.equal(n, Object.keys(FIX.hashes).length);
});

test('C2 S7(c): same seed + same Bond = identical replay with the companion on (and it does change the run)', () => {
  for (const [s, b] of [[2, 0], [5, 10]]) {
    const a = traceRun(data, 'wren', 'spirit_bolts', s, { companion: true, bond: b });
    const c = traceRun(data, 'wren', 'spirit_bolts', s, { companion: true, bond: b });
    assert.equal(a.hash, c.hash);
    assert.ok(a.sim.dmgBy.howie > 0, 'Howie dealt damage');
    assert.notEqual(a.hash, traceRun(data, 'wren', 'spirit_bolts', s, { companion: false, bond: b }).hash);
  }
});

test('C2 S7(d): fixed update order: companion after weapons (and ability), before cleanup and pickups', () => {
  const src = readFileSync(new URL('../src/sim/Sim.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('  step(dt, input = {}) {'));
  const at = (s) => { const i = body.indexOf(s); assert.ok(i > 0, s); return i; };
  const c = at('updateCompanion(this, dt)');
  assert.ok(at('this.updateWeapons(dt)') < c && at('this.useAbility()') < c);
  assert.ok(c < at('this.cleanupDead()') && c < body.lastIndexOf('this.updateGems(dt)') && c < at('this.updatePickups(dt)'));
  // runtime: wrap the weapons / pickups steps and watch the companion being read in between
  const sim = fresh({ companion: true });
  const order = [], C = sim.companion;
  const uw = sim.updateWeapons.bind(sim), up = sim.updatePickups.bind(sim);
  sim.updateWeapons = (dt) => { order.push('w'); uw(dt); };
  sim.updatePickups = (dt) => { order.push('p'); up(dt); };
  Object.defineProperty(sim, 'companion', { get() { if (order[order.length - 1] !== 'c') order.push('c'); return C; } });
  order.length = 0;
  sim.step(1 / 60, {});
  assert.deepEqual(order, ['w', 'c', 'p']);
});

test('Howie: picks the most wounded foe in reach; ties by the lower id; out of reach ignored', () => {
  let sim = lab([{ dx: 20, dy: 0, frac: 0.9 }, { dx: -30, dy: 0, frac: 0.4 }, { dx: 200, dy: 0, frac: 0.05 }]);
  const p = sim.player;
  assert.equal(pickWounded(sim, p.x, p.y, 90), sim.enemies[1]);
  sim = lab([{ dx: 20, dy: 0, frac: 0.5, id: 900 }, { dx: -30, dy: 5, frac: 0.5, id: 450 }, { dx: 10, dy: 40, frac: 0.5, id: 700 }]);
  assert.equal(pickWounded(sim, sim.player.x, sim.player.y, 90).id, 450, 'equal wounds: lowest id');
  sim = lab([{ dx: 95, dy: 0, frac: 0.1 }]);
  assert.equal(pickWounded(sim, sim.player.x, sim.player.y, 90), null);
  sim.enemies[0].dead = true;
  assert.equal(pickWounded(sim, sim.player.x, sim.player.y, 200), null, 'dead foes are skipped');
});

test('Howie: bites on the ~1.4 s timer, scaled by Wren level, credited to howie', () => {
  const sim = lab([{ dx: 20, dy: 0, frac: 1 }]);
  const e = sim.enemies[0];
  e.hp = e.maxHp = 1e6;
  const D = sim.companion.def;
  for (let i = 0; i < Math.round(14 / (1 / 60)); i++) updateCompanion(sim, 1 / 60);
  assert.ok(sim.companion.bites >= 9 && sim.companion.bites <= 11, `bites in 14 s: ${sim.companion.bites}`);
  assert.ok(Math.abs(sim.dmgBy.howie - sim.companion.bites * biteDamage(D, 1)) < 1e-6);
  assert.equal(biteDamage(D, 1), D.bite);
  assert.ok(Math.abs(biteDamage(D, 21) - D.bite * (1 + 20 * D.perLevel)) < 1e-9);
  sim.level = 21;
  const before = sim.dmgBy.howie;
  sim.companion.t = 0; sim.companion.target = e;
  updateCompanion(sim, 1 / 60);
  assert.ok(Math.abs(sim.dmgBy.howie - before - biteDamage(D, 21)) < 1e-6, 'level 21 bite');
});

test('Howie: Pelt Dash bites each passed foe once, at most 6 per dash, in id order', () => {
  const foes = Array.from({ length: 9 }, (_, i) => ({ dx: (i % 3) * 6 - 6, dy: Math.floor(i / 3) * 6 - 6 }));
  const sim = lab(foes);
  for (const e of sim.enemies) { e.hp = e.maxHp = 1e6; }
  sim.companion.t = 1e9; // steady bites off: only dash bites counted
  const D = { t: 0.2, vx: 0, vy: 0, hit: new Set() };
  sim.dash = D;
  for (let i = 0; i < 12; i++) updateCompanion(sim, 1 / 60);
  assert.equal(sim.companion.dashN, 6);
  const bitten = sim.enemies.filter((e) => e.hp < e.maxHp).map((e) => e.id);
  const ids = sim.enemies.map((e) => e.id).sort((a, b) => a - b);
  assert.deepEqual(bitten.sort((a, b) => a - b), ids.slice(0, 6));
  sim.dash = null; updateCompanion(sim, 1 / 60);
  assert.equal(sim.companion.dashRef, null, 'dash ends');
  sim.dash = { t: 0.2, vx: 0, vy: 0, hit: new Set() }; // a new dash: a fresh cap
  updateCompanion(sim, 1 / 60);
  assert.equal(sim.companion.dashN, 6);
  assert.equal(sim.companion.dashBitesDone, 12);
});

test('Howie: a real run with ?companion=1-style option: damage share small, no errors, Wren only', () => {
  const r = traceRun(data, 'wren', 'spirit_bolts', 4, { companion: true, secs: 120 });
  const share = r.sim.dmgBy.howie / r.sim.damageDealt;
  assert.ok(share > 0 && share < 0.1, `share ${share}`);
  assert.equal(r.sim.result().weapons.some((w) => w.id === 'howie'), false, 'Howie is not a weapon');
});

test('?companion param: exactly =1 forces it on, exactly =0 forces it off (C12a), anything else = the data flag; either makes a debug run', () => {
  assert.equal(parseParams('?companion=1').companion, true);
  assert.equal(parseParams('?companion=0').companion, false);
  for (const q of ['', '?companion=', '?companion=true', '?companion=<b>', '?companion=11', '?companion=00', '?companion=__proto__']) assert.equal(parseParams(q).companion, null, q);
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/companion: typeof p\.companion === 'boolean' \? p\.companion : undefined/.test(app), 'only a strict boolean reaches the Sim');
  assert.ok(/typeof p\.companion === 'boolean' \|\| typeof p\.retire === 'boolean' \|\|/.test(app), 'isDebugRun covers ?companion=1 and =0');
  // the Sim: an explicit false beats the (now ON) data flag
  assert.equal(new Sim({ data, characterId: 'wren', seed: 3, companion: false }).companion, null);
  assert.equal(new Sim({ data, characterId: 'wren', seed: 3 }).companion.id, 'howie');
});
