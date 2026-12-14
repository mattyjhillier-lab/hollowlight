// Companions v2 C3: Flambe (Elias, The Wick) Bond 0, zero damage (docs/design/companions-v2.md 2, 5). S7 a-d for Flambe + ward absorb /
// relight / Sanctuary feed / Bond ward + Gentle Light interaction (one absorb per charge, HP saved counted once, after the reductions).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { data, dataOff } from './helpers.mjs';
import { Sim } from '../src/sim/Sim.js';
import { companionDef, companionAbsorb, companionRingFeed, updateCompanion } from '../src/sim/companion.js';
import { traceRun, TRACE_STARTERS, TRACE_SEEDS } from './companion-trace.mjs';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/companion-off-hashes.json', import.meta.url), 'utf8'));
const elias = (opts = {}) => {
  const sim = new Sim({ data, characterId: 'elias', seed: 3, startWeapon: 'holy_orbit', companion: true, ...opts });
  sim.updateSpawns = () => {};
  sim.enemies = [];
  return sim;
};
const DT = 1 / 60;
const tick = (sim, secs) => { for (let i = 0; i < Math.round(secs / DT); i++) updateCompanion(sim, DT); };

test('C3 data: Flambe data is valid and bounded; zero damage (no damage fields)', () => {
  const D = companionDef(data.characters.elias.companion);
  assert.ok(D && D.id === 'flambe' && D.job === 'wick');
  assert.equal(D.charges, 1); assert.equal(D.feed, 1);
  assert.ok(D.soak > 0 && D.soak < 1, 'softens a hit, never a whole block (LOCKED FLAMBE BOND 0: SOFTENS HITS)');
  assert.ok(D.relight >= 10 && D.relight <= 60);
  assert.equal('bite' in D, false);
  const b = companionDef({ id: 'f', job: 'wick', charges: 99, relight: -1, feed: 1e9, soak: 7 });
  assert.equal(b.charges, 2); assert.equal(b.relight, 2); assert.equal(b.feed, 5); assert.equal(b.soak, 1);
  const n = companionDef({ id: 'f', job: 'wick', charges: 'x', relight: NaN, feed: Infinity, soak: -1 });
  assert.equal(n.charges, 1); assert.equal(n.relight, 20); assert.equal(n.feed, 1); assert.equal(n.soak, 0);
  assert.equal(companionDef({ id: 'f', job: 'wick' }).soak, 0.25, 'default share');
  assert.equal(new Sim({ data: dataOff, characterId: 'elias', seed: 1 }).companion, null, 'flag off: no Flambe'); // C12a: the data flag ships ON; pinned off here
  assert.equal(new Sim({ data, characterId: 'elias', seed: 1 }).companion.id, 'flambe', 'C12a: on by default');
  assert.equal(new Sim({ data, characterId: 'elias', seed: 1, companion: true }).companion.id, 'flambe');
});

test('C3 S7(a): Flambe never draws from sim.rng or any stream', () => {
  const sim = elias();
  let draws = 0;
  for (const k of ['next', 'range', 'int', 'chance', 'pick', 'shuffle']) { const f = sim.rng[k]; sim.rng[k] = (...a) => { draws++; return f(...a); }; }
  for (const k of ['keepRng', 'markRng', 'siteRng']) for (const m of ['next', 'range', 'int', 'chance', 'pick']) { const f = sim[k][m]; sim[k][m] = (...a) => { draws++; return f(...a); }; }
  for (let i = 0; i < 5; i++) { sim.player.iframes = 0; sim.damagePlayer(5, 'wolf'); tick(sim, sim.companion.def.relight + 1); companionRingFeed(sim); }
  assert.equal(sim.companion.absorbed, 5);
  assert.equal(draws, 0);
});

test('C3 S7(b): flag OFF = byte-identical Elias traces (every starter, explicit companion:false and the data flag)', () => {
  for (const w of TRACE_STARTERS) for (const s of TRACE_SEEDS) {
    const k = `elias:${w}:${s}`;
    assert.equal(traceRun(dataOff, 'elias', w, s).hash, FIX.hashes[k], k); // C12a: both switches pinned OFF (data flags ship ON)
    assert.equal(traceRun(dataOff, 'elias', w, s, { companion: false }).hash, FIX.hashes[k], k + ' (explicit off)');
  }
});

test('C3 S7(c): same seed + same Bond = identical replay with Flambe on; it absorbs and changes the run', () => {
  for (const [s, b] of [[2, 0], [5, 10]]) {
    const a = traceRun(data, 'elias', 'holy_orbit', s, { companion: true, bond: b, secs: 240 });
    const c = traceRun(data, 'elias', 'holy_orbit', s, { companion: true, bond: b, secs: 240 });
    assert.equal(a.hash, c.hash);
    assert.ok(a.sim.companion.absorbed > 0, 'Flambe softened hits');
    assert.equal(a.sim.dmgBy.flambe, undefined, 'zero damage');
    assert.notEqual(a.hash, traceRun(data, 'elias', 'holy_orbit', s, { companion: false, bond: b, secs: 240 }).hash);
  }
});

test('C3 S7(d): Flambe steps in the companion slot: after weapons, before pickups', () => {
  const sim = new Sim({ data, characterId: 'elias', seed: 3, startWeapon: 'holy_orbit', companion: true });
  const order = [], C = sim.companion;
  const uw = sim.updateWeapons.bind(sim), up = sim.updatePickups.bind(sim);
  sim.updateWeapons = (dt) => { order.push('w'); uw(dt); };
  sim.updatePickups = (dt) => { order.push('p'); up(dt); };
  Object.defineProperty(sim, 'companion', { get() { if (order[order.length - 1] !== 'c') order.push('c'); return C; } });
  order.length = 0;
  sim.step(DT, {});
  assert.deepEqual(order, ['w', 'c', 'p']);
});

test('Flambe ward: a lit charge takes its share of ONE hit (ward flash), the rest lands as a normal hit; the next hit lands whole', () => {
  const sim = elias(), p = sim.player, hp0 = p.hp, k = sim.companion.def.soak;
  sim.events.length = 0;
  sim.damagePlayer(12, 'wolf', { kind: 'contact', id: 1, x: p.x + 5, y: p.y });
  assert.ok(Math.abs(p.hp - (hp0 - 12 * (1 - k))) < 1e-9);
  assert.equal(sim.companion.charges, 0);
  assert.equal(sim.companion.absorbed, 1); assert.ok(Math.abs(sim.companion.saved - 12 * k) < 1e-9);
  assert.equal(p.iframes, data.balance.playerIframes, 'the landed part gives the usual grace');
  assert.deepEqual(sim.events.map((e) => e.type), ['wardFlash', 'hurt']);
  assert.ok(Math.abs(sim.hurtBy.wolf - 12 * (1 - k)) < 1e-9, 'hurt counters see only what landed');
  const hp1 = p.hp;
  p.iframes = 0;
  sim.damagePlayer(12, 'wolf');
  assert.ok(Math.abs(hp1 - p.hp - 12) < 1e-9, 'spent: the next hit lands whole');
  assert.equal(sim.companion.absorbed, 1);
});

test('Flambe ward: a share never saves a lethal hit outright; the revive still works as before', () => {
  const sim = elias(), p = sim.player;
  p.hp = 3; sim.reviveLeft = 1;
  sim.damagePlayer(500, 'boss');
  assert.equal(sim.reviveLeft, 0); assert.equal(sim.state, 'running');
  assert.equal(sim.companion.absorbed, 1);
});

test('Flambe relight: [relight] s after the charge is spent (not before), one event; no clock while lit', () => {
  const sim = elias(), C = sim.companion;
  tick(sim, 30);
  assert.equal(C.relights, 0); assert.equal(C.charges, 1);
  sim.damagePlayer(5, 'wolf');
  const R = C.def.relight;
  tick(sim, R - 0.1);
  assert.equal(C.charges, 0);
  sim.events.length = 0;
  tick(sim, 0.2);
  assert.equal(C.charges, 1); assert.equal(C.relights, 1);
  assert.deepEqual(sim.events.map((e) => e.type), ['wardRelight']);
  tick(sim, 40);
  assert.equal(C.charges, 1); assert.equal(C.relights, 1, 'capped at the charge count');
});

test('Flambe Bond-25 shape (data only here): two charges relight one at a time', () => {
  const sim = elias();
  sim.companion = { ...sim.companion, def: companionDef({ id: 'flambe', job: 'wick', charges: 2, relight: 10 }), charges: 2 };
  const C = sim.companion, p = sim.player;
  sim.damagePlayer(5, 'wolf'); p.iframes = 0; tick(sim, 5); sim.damagePlayer(5, 'wolf');
  assert.equal(C.charges, 0);
  tick(sim, 5.05); assert.equal(C.charges, 1, 'first relight 10 s after the first spend');
  tick(sim, 9.9); assert.equal(C.charges, 1);
  tick(sim, 0.2); assert.equal(C.charges, 2);
});

test('Sanctuary Ring: +1 s when planted with Flambe lit (charge kept); base length when spent or off', () => {
  const ring = (sim) => sim.zones.find((z) => z.sanctuary);
  let sim = elias();
  const base = data.characters.elias.ability.secs * sim.tfx.abilityDur;
  sim.ability.cdLeft = 0;
  assert.ok(sim.useAbility());
  assert.equal(ring(sim).ttl, base + 1); assert.equal(sim.companion.charges, 1); assert.equal(sim.companion.feeds, 1);
  sim = elias();
  sim.damagePlayer(5, 'wolf');
  sim.ability.cdLeft = 0; sim.useAbility();
  assert.equal(ring(sim).ttl, base);
  sim = new Sim({ data, characterId: 'elias', seed: 3, startWeapon: 'holy_orbit', companion: false }); // C12a: 'off' is now an explicit switch-off
  sim.ability.cdLeft = 0; sim.useAbility();
  assert.equal(ring(sim).ttl, base);
});

test('Flambe + Bond ward + Gentle Light: the charge takes its share of the already-reduced hit; HP saved counted once', () => {
  const sim = elias({ assist: true });
  sim.bondFx = { ...sim.bondFx, ward: 0.1 };
  const p = sim.player, hp0 = p.hp, want = 20 * sim.assist.enemyDmg * 0.9, k = sim.companion.def.soak;
  sim.damagePlayer(20, 'wolf');
  assert.ok(Math.abs(hp0 - p.hp - want * (1 - k)) < 1e-9);
  assert.ok(Math.abs(sim.companion.saved - want * k) < 1e-9, `saved ${sim.companion.saved} vs ${want * k}`);
  const hp1 = p.hp;
  p.iframes = 0;
  sim.damagePlayer(20, 'wolf');
  assert.ok(Math.abs(hp1 - p.hp - want) < 1e-9, 'the Bond ward still applies to the next (landed) hit');
  assert.equal(companionAbsorb(sim, 5), 5, 'no charge, nothing taken');
  assert.equal(sim.companion.absorbed, 1);
});
