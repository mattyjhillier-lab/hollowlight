// DM8: the Dragonfire Meteor constellation (docs/design/fire-weapon-lucinda-v2.md sections 6 + 8), STAGED: the weapon is `unreleased`, so the
// players' tree never composes its cluster (composeTree opts.unreleased). Purely additive: no released id, price, effect or requires changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pinOff } from './helpers.mjs';
// C12a: Update B ships ON (balance.companions / retireSummons); this file tests the switch-off game (its content is the v6 tree / the old spirits), so data, tree and the save schema are pinned OFF here. The shipped (ON) game: tests/c12a-default-on.test.mjs
const { data, treeDef } = pinOff();
import { compileTree, aggregateMods, sanitizeTree, hasTreeStat } from '../src/meta/tree.js';
import { composeTree } from '../src/meta/treedata.js';
import { readTreeFiles } from '../src/meta/treefs.mjs';
import { computeTierSizes } from '../src/meta/treetier.js';
import { budgetOf } from '../src/meta/treebudget.js';
import { encodeTree, decodeTree } from '../src/meta/treecodec.js';
import { fingerprints, readFixture, releaseProblems } from '../scripts/tree-release.mjs';
import { TREE_STEPS as STEPS } from '../src/meta/migrations/index.js';
import { Sim } from '../src/sim/Sim.js';
import { MANIFEST, resolveMedallion } from '../src/gfx/medallions.js';
import { ENTRY_KEYS, tabOfKey } from '../src/meta/codex.js';

const ID = 'dragonfire_meteor';
const clone = (x) => JSON.parse(JSON.stringify(x));
const files = () => clone(readTreeFiles());
const players = composeTree(files(), data);
const full = composeTree(files(), data, { unreleased: true });
const fullDef = compileTree(full.live, data);
const dmIds = full.info.nodes.filter((n) => n.cluster === ID || n.frag === 'dm').map((n) => n.id);
const NEW_GATES = ['gt_dragonfire_meteor', 'gt_wildfire', 'gt_cinder_wyrm', 'gt_cinder_brand'];

test('DM10 released: the players tree composes the Meteor constellation; the reserved slot gives way (its record stays in core.json)', () => {
  assert.deepEqual(players.info.hiddenClusters, ['whirlwinds']); // W: the wind constellation waits for the retire switch
  assert.ok(players.info.clusters[ID]);
  for (const id of [...dmIds, ...NEW_GATES]) { assert.ok(treeDef.nodes[id], `${id} is in the game tree`); assert.ok(players.info.positions[id], id); }
  assert.ok(players.info.regions.some((r) => r.id === `c:${ID}`));
  assert.ok(!players.info.regions.some((r) => r.id === 'r:meteor'), 'the reserved slot gives way to the constellation');
  assert.ok(players.info.core.atlas.regions.some((r) => r.id === 'meteor' && r.kind === 'reserved'), 'the teaser record id stays stable in core.json');
  // the players' tree is now the full tree (no staged cluster left)
  // W: the full view also composes the staged wind cluster; every players' node sits at the same place in it, and the only extra nodes are wind ones
  for (const [id, pos] of Object.entries(players.info.positions)) assert.deepEqual(full.info.positions[id], pos, id);
  const extra = Object.keys(full.info.positions).filter((id) => !players.info.positions[id]);
  assert.ok(extra.length > 0 && extra.every((id) => /^(ww_|gt_(whirlwinds|eye_of_the_gale|gale_toss|dust_devils)$)/.test(id)), extra.join(','));
  assert.ok(!data.weapons[ID].unreleased);
  for (const e of ['wildfire', 'cinder_wyrm', 'cinder_brand']) assert.ok(!data.evolutions[e].unreleased, e);
});

test('DM8 purely additive: the released v5 snapshot is unchanged, on the players\' tree and on the full tree', () => {
  const all = readFixture();
  // C12b: tree v7 (the shipped Update B tree) is released too; this file's pinned switch-off tree is v6, so it is checked against releases up to 6
  const fx = { released: Object.fromEntries(Object.entries(all.released).filter(([k]) => Number(k) <= treeDef.treeVersion)) };
  const v = String(treeDef.treeVersion);
  assert.ok(fx.released[v], 'a released snapshot exists for the current version');
  const retired = new Set(full.info.core.retired.map((t) => t.id));
  assert.deepEqual(releaseProblems(fx, fingerprints(treeDef), treeDef.treeVersion, STEPS, retired), []);
  assert.deepEqual(releaseProblems(fx, fingerprints(fullDef), fullDef.treeVersion, STEPS, retired), []);
  const nowFp = fingerprints(treeDef);
  for (const id of dmIds) assert.equal(fx.released[v][id], nowFp[id], `${id} was released with the Lucinda update (snapshot taken at the launch merge)`);
  // every node the players have keeps its compiled shape in the full tree (requires, costs, effects, unlocks), so release = nothing moves but the new region
  const fp0 = fingerprints(treeDef), fp1 = fingerprints(fullDef);
  for (const id of treeDef.list) assert.equal(fp1[id], fp0[id], id);
  assert.ok(fullDef.list.length > treeDef.list.length && fullDef.list.filter((id) => !treeDef.nodes[id]).every((id) => /^(ww_|gt_)/.test(id))); // W: only wind nodes are added
  for (const id of dmIds) assert.ok(treeDef.nodes[id], `${id} composed for players`);
});

test('DM8 shape: a magic-weapon garden (3 spokes: 3 dots, a lead-in diamond, a hidden seal, 2 forks), heart, road and Kindling Start', () => {
  const c = full.info.clusters[ID];
  assert.ok(c && c.garden);
  assert.equal(c.prefix, 'dm'); assert.equal(c.emblem, 'flame'); assert.equal(c.heart, 'gt_dragonfire_meteor');
  assert.deepEqual(c.orbit, { tier: 4, angle: 300 }, 'the reserved Meteor slot');
  assert.ok(!full.info.regions.some((r) => r.id === 'r:meteor'), 'the reserved record gives way to the constellation');
  const tiers = computeTierSizes(fullDef).tier;
  assert.deepEqual(c.branchInfo.map((b) => [b.socket, b.evo, b.seal]), [['a', 'wildfire', 'gt_wildfire'], ['b', 'cinder_wyrm', 'gt_cinder_wyrm'], ['c', 'cinder_brand', 'gt_cinder_brand']]);
  for (const b of c.branchInfo) {
    assert.equal(b.lead.length, 3); assert.equal(b.forks.length, 2); assert.ok(b.forks.every((f) => f.length === 3));
    for (const id of b.lead) assert.equal(tiers[id], 'dot', id);
    assert.equal(tiers[b.diamond], 'diamond'); assert.equal(tiers[b.seal], 'landmark');
    assert.deepEqual(fullDef.nodes[b.seal].requires, [b.diamond], 'the lead-in diamond must be bought before the seal');
    assert.equal(fullDef.nodes[b.seal].hidden, true, 'seals stay veiled (recipes hidden)');
  }
  const heart = fullDef.nodes.gt_dragonfire_meteor;
  assert.deepEqual(heart.effects, [{ unlock: 'weapon', id: ID }]);
  assert.equal(heart.unlock.t, 'killEnemy'); assert.ok(data.enemies[heart.unlock.id]);
  assert.equal(heart.cost.gold, 200);
  assert.deepEqual(heart.requires, ['dm_way5'], 'reached by its own road (a gold-only way in)');
  for (const g of ['gt_wildfire', 'gt_cinder_wyrm', 'gt_cinder_brand']) assert.deepEqual(fullDef.nodes[g].effects, [{ unlock: 'evolution', id: g.slice(3) }]);
  assert.deepEqual(fullDef.nodes.gt_wildfire.unlock, { t: 'evolveWeapon', id: 'any', n: 4 });
  assert.deepEqual(fullDef.nodes.dm_kindling.effects, [{ perk: 'kindle', weapon: ID, pct: 25, secs: 60, pe: 0.1 }]);
  assert.deepEqual(fullDef.nodes.dm_kindling.requires, ['gt_dragonfire_meteor']);
  // the medallion picture exists and is allow-listed
  assert.ok(Object.hasOwn(MANIFEST, 'flame')); assert.equal(resolveMedallion('flame'), 'flame');
});

test('DM8 stat nodes per the spec: 8 x +2% (Impact, Blaze, Embers, Fireballs, two each), 2 x -2% volley cooldown, 2 x Burn +3%', () => {
  const c = full.info.clusters[ID];
  const lead = c.branchInfo.flatMap((b) => [...b.lead, b.diamond]);
  const effs = lead.flatMap((id) => fullDef.nodes[id].effects);
  const two = {};
  for (const e of effs) if (e.weapon === ID && e.pct === 2) two[e.stat] = (two[e.stat] || 0) + 1;
  assert.deepEqual(two, { area: 2, duration: 2, power: 2, count: 2 });
  assert.equal(effs.filter((e) => e.weapon === ID && e.stat === 'cooldown' && e.pct === -2).length, 2);
  assert.deepEqual(['dm_kindle', 'dm_kindle2'].map((id) => fullDef.nodes[id].effects), [[{ status: 'burn', pct: 3 }], [{ status: 'burn', pct: 3 }]]);
  // forks: small (1%) and two zero-power keepsakes each, like the sibling gardens
  for (const b of c.branchInfo) {
    const fe = b.forks.flat().flatMap((id) => fullDef.nodes[id].effects);
    assert.equal(fe.filter((e) => e.echo === b.evo).length, 2);
    assert.ok(fe.every((e) => e.echo !== undefined || Math.abs(e.pct) === 1));
  }
  // budget: inside the rule on the full tree (no ceiling raise needed), and the Kindling set still counts once
  const b = budgetOf(compileTree(full.v2, data), full.info.core.budget, Object.keys(full.info.clusters).length);
  assert.deepEqual(b.violations, []);
  assert.ok(b.combatAtCap <= full.info.core.budget.base.combat);
  assert.ok(Math.abs(b.worstSustainPE - 5) < 1e-9);
});

test('DM8 volley cooldown hook: only a fixed-cd weapon takes a tree "cooldown" stat; the Meteor volley really is 4% quicker', () => {
  assert.ok(hasTreeStat(data.weapons[ID], 'cooldown'));
  assert.ok(hasTreeStat(data.weapons.chain_lightning, 'cooldown'), 'a real Cooldown card stat');
  assert.ok(!hasTreeStat(data.weapons.holy_orbit, 'cooldown') && !hasTreeStat(data.weapons[ID], 'speed') && !hasTreeStat(null, 'cooldown'));
  const agg = aggregateMods({ dm_quick: 1, dm_steady: 1 }, fullDef, data);
  assert.ok(agg.weaponBonus[ID].cooldown.pct < 0 && agg.weaponBonus[ID].cooldown.pct >= -4);
  const launches = (bonus) => {
    const dd = { ...data, enemies: { ...data.enemies, dummy: { name: 'Dummy', hp: 1e9, speed: 0, dmg: 0, r: 8, xp: 0, gold: 0, color: '#fff', shape: 'wolf', mass: 1 } } };
    const sim = new Sim({ data: dd, characterId: 'wren', seed: 3, godMode: true });
    sim.weapons.length = 0; sim.ability.cdLeft = 1e9; sim.rollDrops = () => {};
    sim.debugGrant(ID, {});
    const w = sim.weapons.find((x) => x.id === ID); w.bonus = bonus;
    const e = sim.spawnEnemy('dummy', sim.player.x + 120, sim.player.y); e.hp = e.maxHp = 1e9;
    const out = []; const o = sim.pushEvent.bind(sim); sim.pushEvent = (t, x) => { if (t === 'ember' && (!out.length || sim.time - out[out.length - 1] > 0.1)) out.push(sim.time); return o(t, x); };
    for (let i = 0; i < 6 * 60; i++) sim.step(1 / 60, {});
    return [out[0], out.find((t) => t > out[0] + 1)]; // 'ember' also fires on impact: the next volley is the first event a second later
  };
  const a = launches(null), b = launches({ cooldown: { add: 0, pct: -4 } }), z = launches({ cooldown: { add: 0, pct: -999 } });
  assert.ok(Math.abs((a[1] - a[0]) - 2.6) < 0.03, `base gap ${a[1] - a[0]}`);
  assert.ok(Math.abs((b[1] - b[0]) - 2.6 * 0.96) < 0.03, `-4% gap ${b[1] - b[0]}`);
  assert.ok(z[1] - z[0] >= 1.3 - 0.03, 'a forged bonus is clamped at -50%');
});

test('DM10 hostile saves: forged Meteor ids are kept only where their conditions allow; a forged dm fragment decodes to known ids only', () => {
  const forged = { gt_dragonfire_meteor: 1, gt_wildfire: 1, dm_blaze: 1, dm_kindle: 1, dm_kindling: 1, dm_bogus: 1, __proto__x: 1 };
  const clean = sanitizeTree(forged, { runs: 0, kills: 0 }, treeDef, data);
  assert.ok(!clean || !('dm_bogus' in clean));
  // M1 (LOCKED save v3 review): unlock conditions gate BUYING, not owning, so a forged Meteor heart is treated exactly like every other forged
  // weapon heart. (Before the v6 hotfix it was dropped only because the Meteor road wrongly hung from the Chain Lightning heart.)
  const other = sanitizeTree({ gt_chain_lightning: 1 }, { runs: 0, kills: 0 }, treeDef, data);
  assert.equal('gt_dragonfire_meteor' in clean, 'gt_chain_lightning' in other, 'a forged Meteor heart follows the same rule as any forged weapon heart');
  for (const id of Object.keys(clean)) assert.ok(treeDef.nodes[id], id);
  const enc = encodeTree({ gt_dragonfire_meteor: 1, dm_blaze: 1, dm_crash: 1 }, fullDef, fullDef.treeVersion);
  assert.ok(enc.o && enc.o.dm, 'the tree writes a dm fragment');
  const dec = decodeTree(enc, treeDef);
  for (const id of Object.keys(dec.tree)) assert.ok(treeDef.nodes[id], id);
  for (const v of ['__proto__', 'constructor']) { const o = JSON.parse(`{"o":{"${v}":"AAAA","dm":"////"}}`); assert.doesNotThrow(() => decodeTree(o, treeDef)); }
});

test('DM8 codex: weapon + evolution keys already appended; Ophimber gets a reserved pet slot; Lucinda a hero bit; nothing reordered', () => {
  for (const k of ['c:dragonfire_meteor', 'e:wildfire', 'e:cinder_wyrm', 'e:cinder_brand']) assert.ok(ENTRY_KEYS.includes(k), k);
  assert.equal(ENTRY_KEYS[ENTRY_KEYS.indexOf('e:cinder_brand') + 1], 'p:ophimber'); // W appends the Whirlwinds keys after it
  assert.equal(tabOfKey('p:ophimber'), 'heroes');
  const lu = data.characters.hearthwarden;
  const bit = (lu || {}).codexBit;
  assert.ok(Number.isInteger(bit) && bit >= ENTRY_KEYS.length && bit < 256, `hearthwarden codexBit ${bit}`);
  for (const [id, c] of Object.entries(data.characters)) if (id !== 'hearthwarden') assert.notEqual(c.codexBit, bit);
});
