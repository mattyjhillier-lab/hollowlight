// Companions v2 C6 (docs/design/companions-v2.md 2-4): the Bond rewire (damage slot -> companion notches, in place) and the locked Bond steps
// 5/10/15/25 for Howie, Flambé and Ophimber. Saves keep identical XP / level / HP / ward / speed; flag OFF = today's game; Bond 0 ON unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dataOff as data, data as shipped } from './helpers.mjs'; // C12a: `data` = both switches pinned OFF (the hashes were recorded with them off); `shipped` = the default-on data
import { Sim } from '../src/sim/Sim.js';
import { bondDef, bondBonus, levelOf, xpToLevel, BOND_STATS, COMPANION_NOTCH_CAP } from '../src/meta/bond.js';
import { companionDef, updateCompanion, companionAbsorb, companionPawMul, pickDensest, emberDps, STEP_AT, PAW_HARD } from '../src/sim/companion.js';
import { defaultSave, parseSave, serializeSave } from '../src/save/schema.js';
import { bondLevel } from '../src/save/chars.js';
import { traceRun, TRACE_HEROES, TRACE_STARTERS, TRACE_SEEDS } from './companion-trace.mjs';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/companion-c6-hashes.json', import.meta.url), 'utf8'));
const DT = 1 / 60;
const ON = { ...data, balance: { ...data.balance, companions: true } }; // the data flag flipped (as C11 will)

test('C6 bondDef: OFF = the data cycle (damage row kept); ON = damage slot becomes companion IN PLACE, damage row gone', () => {
  const off = bondDef(data.balance), on = bondDef(data.balance, { companions: true });
  assert.deepEqual(off.cycle, ['hp', 'ward', 'speed', 'damage']);
  assert.deepEqual(on.cycle, ['hp', 'ward', 'speed', 'companion']);
  assert.equal(on.total.damage, 0); assert.equal(off.total.damage, 5);
  assert.deepEqual(bondDef(ON.balance).cycle, on.cycle, 'the data flag reads the same way');
  assert.deepEqual(bondDef(shipped.balance).cycle, on.cycle, 'C12a: the shipped data (flag ON) reads the companion cycle');
  assert.deepEqual(bondDef(ON.balance, { companions: false }).cycle, off.cycle, 'an explicit false wins over the data flag');
  assert.ok(BOND_STATS.includes('companion'));
  // a save can never smuggle `companion` in through data: the data cycle never carries it
  assert.deepEqual(bondDef({ ...data.balance, bond: { ...data.balance.bond, cycle: ['companion', 'hp'] } }).cycle, ['hp']);
});

test('C6 every level 0-25: identical XP curve, level, HP, ward and speed with companions ON vs OFF; ON = no damage, notches 4/8/12/16/20/24', () => {
  const off = bondDef(data.balance), on = bondDef(data.balance, { companions: true });
  for (let L = 0; L <= 25; L++) {
    assert.equal(xpToLevel(on, L), xpToLevel(off, L), `xp L${L}`);
    for (const xp of [xpToLevel(off, L), xpToLevel(off, L) + 37]) assert.equal(levelOf(on, xp), levelOf(off, xp));
    const a = bondBonus(off, L), b = bondBonus(on, L);
    assert.equal(b.hpMul, a.hpMul, `hp L${L}`); assert.equal(b.ward, a.ward, `ward L${L}`); assert.equal(b.speedMul, a.speedMul, `speed L${L}`);
    assert.deepEqual(b.perks, a.perks); assert.deepEqual(b.mods, a.mods);
    assert.equal(b.damageMul, 1, `no damage row L${L}`);
    assert.equal(b.companion, Math.floor(L / 4), `notches L${L}`);
    assert.equal(a.companion, 0);
  }
  assert.equal(bondBonus(off, 25).damageMul, 1.05, 'OFF keeps the +5% damage row');
  assert.ok(COMPANION_NOTCH_CAP >= 6);
});

test('C6 old saves: Bond XP/level unchanged by the flag, and a reload round trip keeps them (every level band)', () => {
  const D = bondDef(data.balance);
  const save = defaultSave();
  const xps = { wren: xpToLevel(D, 10) + 55, elias: xpToLevel(D, 25), hearthwarden: xpToLevel(D, 4) };
  save.chars = save.chars || {};
  for (const [id, xp] of Object.entries(xps)) save.chars[id] = { ...(save.chars[id] || {}), xp, keep: 0, woke: true };
  const back = parseSave(JSON.stringify(serializeSave(save)));
  assert.ok(back.ok, back.error);
  const s2 = back.save;
  for (const [id, xp] of Object.entries(xps)) {
    assert.equal(s2.chars[id].xp, xp, `${id} xp`);
    assert.equal(bondLevel(s2, ON, id), bondLevel(save, data, id), `${id} level with the flag on`);
    const lv = bondLevel(s2, ON, id);
    const a = new Sim({ data, characterId: id, seed: 4, bond: lv, companion: false }), b = new Sim({ data: ON, characterId: id, seed: 4, bond: lv });
    assert.equal(b.player.maxHp, a.player.maxHp); assert.equal(b.player.speed, a.player.speed); assert.equal(b.bondFx.ward, a.bondFx.ward);
    assert.equal(b.bondFx.damageMul, 1); assert.ok(b.companion, 'the data flag on gives the companion');
  }
});

test('C6 byte identity: flag OFF at Bond 10/25 = today\'s game; companion ON at Bond 0 = C2-C5 (traces recorded before the rewire)', () => {
  for (const h of TRACE_HEROES) for (const w of TRACE_STARTERS) for (const s of TRACE_SEEDS) {
    assert.equal(traceRun(data, h, w, s, { companion: true, bond: 0 }).hash, FIX.on0[`${h}:${w}:${s}`], `on0 ${h}:${w}:${s}`);
    for (const b of [10, 25]) assert.equal(traceRun(data, h, w, s, { companion: false, bond: b }).hash, FIX.off[`${h}:${w}:${s}:b${b}`], `off ${h}:${w}:${s}:b${b}`);
  }
});

test('C6 the run switch rewires too: ?companion=1 (Sim companion:true) drops the damage row; same seed + Bond = identical replay', () => {
  const a = new Sim({ data, characterId: 'wren', seed: 2, bond: 25, companion: true });
  assert.equal(a.bondFx.damageMul, 1); assert.equal(a.bondFx.companion, 6);
  assert.equal(new Sim({ data, characterId: 'wren', seed: 2, bond: 25 }).bondFx.damageMul, 1.05);
  for (const h of TRACE_HEROES) {
    const x = traceRun(data, h, 'spirit_bolts', 3, { companion: true, bond: 25, secs: 120 }), y = traceRun(data, h, 'spirit_bolts', 3, { companion: true, bond: 25, secs: 120 });
    assert.equal(x.hash, y.hash, h);
  }
});

test('C6 steps arrive at exactly Bond 5/10/15/25 (and not before); notches scale only the named potency', () => {
  const W = data.characters.wren.companion, E = data.characters.elias.companion, O = data.characters.hearthwarden.companion;
  assert.deepEqual([STEP_AT[5], STEP_AT[10], STEP_AT[15], STEP_AT[25]], [5, 10, 15, 25]);
  const keys = { tracker: ['fetch', 'paw', 'mark', 'howl'] };
  for (const [L, n] of [[0, 0], [4, 1], [5, 1], [9, 2], [10, 2], [14, 3], [15, 3], [24, 6], [25, 6]]) {
    const h = companionDef(W, { level: L, notches: n });
    assert.deepEqual(keys.tracker.map((k) => !!h[k]), [L >= 5, L >= 10, L >= 15, L >= 25], `Howie L${L}`);
    assert.equal(h.bite, W.bite * (1 + W.notch * n));
    const f = companionDef(E, { level: L, notches: n });
    assert.equal(f.charges, L >= 25 ? 2 : 1); assert.equal(!!f.push, L >= 10); assert.equal(!!f.heal, L >= 15);
    assert.ok(Math.abs(f.relight - E.relight * (L >= 5 ? E.steps.quick.mul : 1) * (1 - E.notch * n)) < 1e-9);
    const o = companionDef(O, { level: L, notches: n });
    assert.equal(o.every, L >= 5 ? O.steps.quick.every : O.every); assert.equal(o.embers, L >= 10 ? 2 : 1); assert.equal(!!o.burn, L >= 15); assert.equal(!!o.sparks, L >= 25);
    assert.equal(o.dps, O.dps * (1 + O.notch * n));
  }
  assert.deepEqual(companionDef(W), companionDef(W, { level: 0, notches: 0 }), 'no bond = Bond 0');
});

test('C6 caps in data are clamped (tampered numbers cannot run away)', () => {
  const W = data.characters.wren.companion, E = data.characters.elias.companion, O = data.characters.hearthwarden.companion;
  const huge = (o) => JSON.parse(JSON.stringify(o), (k, v) => (typeof v === 'number' && k !== 'charges' ? v * 1000 : v));
  const h = companionDef(huge(W), { level: 99, notches: 99 });
  assert.equal(h.level, 25); assert.equal(h.notches, 10);
  assert.ok(h.paw.speed <= 0.08 && h.mark.amp <= 0.1 && h.howl.stun <= 2 && h.howl.r <= 240 && h.fetch.reach <= 400);
  assert.ok(h.bite <= 1000 * (1 + 0.2 * 10));
  const f = companionDef(huge(E), { level: 25, notches: 10 });
  assert.ok(f.relight >= 2 && f.heal.pct <= 0.05 && f.push.dist <= 80 && f.charges <= 2);
  const o = companionDef({ ...huge(O), steps: { ...huge(O).steps, twin: { embers: 9 }, sparks: { n: 99, hit: 99 } } }, { level: 25, notches: 10 });
  assert.ok(o.embers <= 2 && o.sparks.n <= 3 && o.sparks.hit <= 4 && o.burn.share <= 1 && o.burn.time <= 4 && o.every >= 1);
  const bad = companionDef({ ...W, steps: 'x', notch: NaN }, { level: 25, notches: 6 });
  assert.ok(bad.fetch && bad.howl, 'a junk steps block = the coded defaults, never a crash');
  assert.equal(companionDef(W, { level: -3, notches: 'a' }).level, 0);
});

// ---- labs ------------------------------------------------------------------------------------------------------------------------
function lab(hero, bond, foes = [], opts = {}) {
  const sim = new Sim({ data, characterId: hero, seed: 3, startWeapon: 'spirit_bolts', companion: true, bond, ...opts });
  sim.updateSpawns = () => {};
  sim.enemies = [];
  const p = sim.player;
  for (const f of foes) { const e = sim.spawnEnemy(f.type || 'wolf', p.x + f.dx, p.y + f.dy); e.speed = 0; e.hp = e.maxHp * (f.frac ?? 1); if (f.boss) e.boss = true; if (f.mini) e.mini = true; }
  regrid(sim);
  return sim;
}
const regrid = (sim) => { sim.grid.clear(); for (const e of sim.enemies) sim.grid.insert(e); };

test('Howie Bond 5 Fetch: every 8 s the nearest loose gem within 160 u is sent in (ties by id); none in reach = waits', () => {
  const sim = lab('wren', 5), p = sim.player, C = sim.companion;
  sim.gems = [{ id: 50, x: p.x + 120, y: p.y, v: 1, mag: false }, { id: 40, x: p.x - 120, y: p.y, v: 1, mag: false }, { id: 30, x: p.x + 300, y: p.y, v: 1, mag: false }];
  for (let i = 0; i < 8 * 60 - 2; i++) updateCompanion(sim, DT);
  assert.equal(C.fetches, 0, 'not before 8 s');
  updateCompanion(sim, DT); updateCompanion(sim, DT); updateCompanion(sim, DT);
  assert.equal(C.fetches, 1);
  assert.deepEqual(sim.gems.map((g) => g.mag), [false, true, false], 'equal distance: the lower id');
  for (let i = 0; i < 8 * 60 + 2; i++) updateCompanion(sim, DT);
  assert.deepEqual(sim.gems.map((g) => g.mag), [true, true, false], 'the next one; the far gem stays');
  assert.equal(lab('wren', 4).companion.def.fetch, null);
});

test('Howie Bond 10 Pawprints: prints at the heel while Wren moves (pool 12); +4% only when she crosses back over a print 0.6 s+ old; combined speed cap', () => {
  const sim = lab('wren', 10), C = sim.companion, p = sim.player;
  assert.equal(C.prints.length, PAW_HARD.prints);
  assert.equal(companionPawMul(sim), 1, 'standing still: no print yet');
  for (let i = 0; i < 300; i++) { p.x += 2; sim.time += DT; updateCompanion(sim, DT); }
  assert.ok(C.prints.filter((q) => q.live).length <= PAW_HARD.prints && C.pawN > 12, 'pool reused, never grown');
  assert.equal(sim.pawOn, false, 'walking straight ahead of the trail: no boost');
  p.hx = -1;
  for (let i = 0; i < 40; i++) { p.x -= 2; sim.time += DT; updateCompanion(sim, DT); }
  assert.equal(sim.pawOn, true, 'doubling back over the trail: boost');
  assert.ok(Math.abs(companionPawMul(sim) - 1.04) < 1e-12);
  sim.mods.speed = 1.06; assert.ok(Math.abs(companionPawMul(sim) - 1.08 / 1.06) < 1e-12, 'capped by the combined 1.08');
  sim.mods.speed = 1.1; assert.equal(companionPawMul(sim), 1, 'already past the cap: nothing');
  sim.mods.speed = 1;
  for (let i = 0; i < 4 * 60; i++) updateCompanion(sim, DT);
  assert.equal(sim.pawOn, false, 'prints fade');
  // a real step: circling Wren moves farther with the prints than without at the same input
  const run = (b) => { const s = lab('wren', b); let d = 0; for (let i = 0; i < 900; i++) { const x0 = s.player.x, y0 = s.player.y, a = i / 12; s.step(DT, { x: Math.cos(a), y: Math.sin(a) }); d += Math.hypot(s.player.x - x0, s.player.y - y0); } return d; };
  assert.ok(run(10) > run(9) + 1);
});

test('Howie Bond 15 Mark: a bite marks the foe 3 s; all damage to it x1.06 (own numbers, not the raven Mark, not tree-scaled)', () => {
  const sim = lab('wren', 15, [{ dx: 30, dy: 0, frac: 0.5 }]), e = sim.enemies[0];
  for (let i = 0; i < 2 * 60 && !sim.companion.bites; i++) updateCompanion(sim, DT);
  assert.ok(sim.companion.bites >= 1 && e.cmarkT > 2.9 && e.markT === 0);
  sim.tfx.markAdd = 5;
  const hp = e.hp; sim.hurt(e, 10);
  assert.ok(Math.abs(hp - e.hp - 10.6) < 1e-9);
  assert.ok(sim.cmarkUp > 0.59 && sim.cmarkUp < 0.61);
  const s14 = lab('wren', 14, [{ dx: 30, dy: 0, frac: 0.5 }]);
  for (let i = 0; i < 2 * 60; i++) updateCompanion(s14, DT);
  assert.equal(s14.enemies[0].cmarkT, 0);
});

test('Howie Bond 25 Howl: once per run when Wren first drops below 30% HP; holds foes within 120 u 1 s; bosses and minis immune', () => {
  const sim = lab('wren', 25, [{ dx: 40, dy: 0 }, { dx: 60, dy: 0, boss: true }, { dx: 0, dy: 50, mini: true }, { dx: 300, dy: 0 }]), C = sim.companion, p = sim.player;
  updateCompanion(sim, DT);
  assert.equal(C.howled, false);
  p.hp = p.maxHp * 0.29;
  sim.events.length = 0;
  updateCompanion(sim, DT);
  assert.equal(C.howled, true); assert.equal(C.howlHeld, 1);
  assert.deepEqual(sim.enemies.map((e) => (e.heldT || 0) > 0), [true, false, false, false]);
  assert.equal(sim.events.filter((v) => v.type === 'howieHowl').length, 1);
  p.hp = p.maxHp; updateCompanion(sim, DT); p.hp = 1; updateCompanion(sim, DT);
  assert.equal(C.howlHeld, 1, 'once per run');
});

test('Flambé Bond 5 relights faster; 10 the flash pushes small foes back (not bosses / minis); 15 relight heals 2%; 25 two charges', () => {
  const E = data.characters.elias.companion;
  assert.equal(lab('elias', 5).companion.def.relight, E.relight * E.steps.quick.mul * (1 - E.notch));
  const sim = lab('elias', 15, [{ dx: 20, dy: 0 }, { dx: -25, dy: 0, boss: true }, { dx: 0, dy: 30, mini: true }, { dx: 100, dy: 0 }]), p = sim.player, C = sim.companion;
  const x0 = sim.enemies.map((e) => [e.x, e.y]);
  companionAbsorb(sim, 10);
  assert.equal(C.pushed, 1);
  assert.ok(Math.abs(sim.enemies[0].x - x0[0][0] - E.steps.push.dist) < 1e-9);
  for (const i of [1, 2, 3]) assert.deepEqual([sim.enemies[i].x, sim.enemies[i].y], x0[i]);
  p.hp = p.maxHp * 0.5;
  const before = p.hp;
  for (let i = 0; i < Math.ceil(C.def.relight * 60) + 2; i++) updateCompanion(sim, DT);
  assert.equal(C.relights, 1);
  assert.ok(Math.abs(p.hp - before - p.maxHp * 0.02) < 1e-9);
  assert.equal(lab('elias', 9).companion.def.push, null);
  const t = lab('elias', 25), T = t.companion;
  assert.equal(T.charges, 2);
  assert.equal(companionAbsorb(t, 10), 10 * (1 - T.def.soak)); assert.equal(companionAbsorb(t, 10), 10 * (1 - T.def.soak)); assert.equal(companionAbsorb(t, 10), 10);
  for (let i = 0; i < Math.ceil(T.def.relight * 60) + 2; i++) updateCompanion(t, DT);
  assert.equal(T.charges, 1, 'one at a time');
});

test('Ophimber Bond 5 quicker spit; 10 a second ember at the next-densest cell; nothing extra when only one cell holds foes', () => {
  assert.equal(lab('hearthwarden', 5).companion.def.every, data.characters.hearthwarden.companion.steps.quick.every);
  const sim = lab('hearthwarden', 10, [{ dx: 60, dy: 0 }, { dx: 60.5, dy: 0.5 }, { dx: 60.2, dy: 0.3 }, { dx: -90, dy: 30 }]), C = sim.companion, p = sim.player;
  const g1 = pickDensest(sim, p.x, p.y, C.def.reach), g2 = pickDensest(sim, p.x, p.y, C.def.reach, g1);
  assert.equal(g1.n, 3); assert.equal(g2.n, 1);
  C.t = 0; updateCompanion(sim, DT);
  assert.equal(C.embers.length, 2);
  assert.ok(Math.abs(C.embers[1].x - (p.x - 90)) < 1 && Math.abs(C.embers[1].y - (p.y + 30)) < 1);
  const one = lab('hearthwarden', 10, [{ dx: 60, dy: 0 }]);
  one.companion.t = 0; updateCompanion(one, DT);
  assert.equal(one.companion.embers.length, 1);
});

test('Ophimber Bond 15 Burn: fixed companion numbers (no tree burnMul); one shared Burn per foe, the stronger stays', () => {
  const sim = lab('hearthwarden', 15, [{ dx: 60, dy: 0 }, { dx: 60, dy: 4 }]), C = sim.companion, [a, b] = sim.enemies;
  sim.tfx.burnMul = 9;
  b.burnT = 2; b.burnDps = 1000; b.burnSrc = 'holy_orbit';
  C.t = 0;
  for (let i = 0; i < 40; i++) updateCompanion(sim, DT);
  const want = emberDps(C.def, sim.level) * C.def.burn.share;
  assert.ok(a.burnT > 0 && Math.abs(a.burnDps - want) < 1e-9 && a.burnSrc === 'ophimber', 'own numbers, x1 not x9');
  assert.equal(b.burnDps, 1000); assert.equal(b.burnSrc, 'holy_orbit', 'the stronger weapon Burn stays, untouched');
  const s14 = lab('hearthwarden', 14, [{ dx: 60, dy: 0 }]);
  s14.companion.t = 0; for (let i = 0; i < 40; i++) updateCompanion(s14, DT);
  assert.equal(s14.enemies[0].burnT, 0, 'no Burn below Bond 15');
});

test('Ophimber Bond 25 sparks: 3 at fixed angles on landing, one hit each, no RNG; bosses take bossK', () => {
  const sim = lab('hearthwarden', 25, [{ dx: 80, dy: 0 }, { dx: 80, dy: -30 }]), C = sim.companion;
  C.t = 0; sim.events.length = 0;
  for (let i = 0; i < 30; i++) updateCompanion(sim, DT);
  assert.equal(C.landed >= 1, true); assert.equal(C.sparks, 3 * C.landed);
  assert.ok(C.sparkHits >= 1, 'the foe straight up from the landing point takes a spark');
  assert.equal(sim.events.filter((v) => v.type === 'emberSparks').length, C.landed);
});

test('C6 companion code still never draws from any RNG (with every step on)', () => {
  for (const hero of ['wren', 'elias', 'hearthwarden']) {
    const sim = new Sim({ data, characterId: hero, seed: 9, startWeapon: 'spirit_bolts', companion: true, bond: 25 });
    let draws = 0;
    const wrap = (o) => { for (const m of ['next', 'range', 'int', 'chance', 'pick', 'shuffle']) if (typeof o[m] === 'function') { const f = o[m].bind(o); o[m] = (...a) => { draws++; return f(...a); }; } };
    for (let i = 0; i < 1200; i++) { sim.step(DT, { x: Math.cos(i / 90), y: Math.sin(i / 70), ability: true }); if (sim.state === 'levelup') sim.pickCard((sim.offer.gold[0] || sim.offer.cards[0]).key); }
    for (const k of ['rng', 'keepRng', 'markRng', 'siteRng']) wrap(sim[k]);
    for (let i = 0; i < 600; i++) updateCompanion(sim, DT);
    assert.equal(draws, 0, hero);
  }
});

test('C6/C10 Characters copy: flag OFF unchanged (spirit damage row); ON the 4th row is the named companion (notches, no damage %)', async () => {
  const { charsView, bondCelebration } = await import('../src/ui/charcopy.js');
  const s = { chars: { wren: { xp: 20500, woke: true } } };
  assert.equal(charsView(s, data, null).find((v) => v.id === 'wren').stats[3].note, 'spirit damage');
  const r = charsView(s, ON, null).find((v) => v.id === 'wren').stats[3];
  assert.equal(r.label, 'Howie'); assert.equal(r.value, '+6'); assert.equal(r.note, 'bites harder'); // C10 names the companion
  assert.ok(bondCelebration({ hero: 'wren', from: 3, to: 4, gain: 100 }, ON)[0].sub.includes('Howie bites harder'));
  assert.ok(bondCelebration({ hero: 'wren', from: 3, to: 4, gain: 100 }, data)[0].sub.includes('Spirit damage'));
});
