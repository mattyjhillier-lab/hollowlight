// Chunk W: Whirlwinds (docs/design/wind-weapon-options.md, companions-v2.md chunk W). Lands only WITH the retire switch (weapons.json afterRetire):
// switch off = not offered, not startable, not grantable, no tree cluster (C7's 96 trace hashes stay green in retire.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pinOff } from './helpers.mjs';
// C12a: Update B ships ON (balance.companions / retireSummons); this file tests the switch-off game (its switch-off half; it builds its own ON data from this), so data, tree and the save schema are pinned OFF here. The shipped (ON) game: tests/c12a-default-on.test.mjs
const { data, treeDef } = pinOff();
import { Sim } from '../src/sim/Sim.js';
import { liveIds, switchView, kindredOf } from '../src/sim/retire.js';
import { starterPool } from '../src/meta/starter.js';
import { composeTree } from '../src/meta/treedata.js';
import { readTreeFiles } from '../src/meta/treefs.mjs';
import { compileTree } from '../src/meta/tree.js';
import { fingerprints } from '../scripts/tree-release.mjs';
import { WHIRL, GALE_HARD, DEVIL_HARD, TOSS_HARD } from '../src/sim/weapons.js';
import { measureRatios } from '../scripts/evo-same-ranks.mjs';
import { run as ablate } from '../scripts/wind-ablate.mjs';

const W = 'whirlwinds', EVOS = ['eye_of_the_gale', 'gale_toss', 'dust_devils'];
const ON = { ...data, balance: { ...data.balance, retireSummons: true } };
const DT = 1 / 60;
const clone = (x) => JSON.parse(JSON.stringify(x));
const mk = (opts = {}) => new Sim({ data, seed: 4, characterId: 'wren', godMode: true, retire: true, ...opts });
function arena(evo = null, ranks = { count: 5, power: 5, area: 5, speed: 5 }, seed = 4) {
  const sim = mk({ seed });
  sim.weapons.length = 0; sim.ability.cdLeft = 1e9; sim.rollDrops = () => {};
  sim.chapter = { ...sim.chapter, waves: [], events: [], bossAt: 1e9 }; sim.spawnAcc = [];
  sim.debugGrant(W, ranks, evo);
  return sim;
}
const ring = (sim, type, n, r0, r1) => { const p = sim.player; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, d = r0 + ((i * 37) % 100) / 100 * (r1 - r0); sim.spawnEnemy(type, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); } };

test('W switch off: Whirlwinds is not live, not offered, not startable; the data view drops it and its 3 evolutions', () => {
  assert.equal(data.balance.retireSummons, false);
  assert.equal(data.weapons[W].afterRetire, true);
  for (const e of EVOS) assert.equal(data.evolutions[e].weapon, W);
  const off = switchView(data, false);
  assert.ok(!off.weapons[W] && EVOS.every((e) => !off.evolutions[e]));
  assert.ok(!liveIds(data, Object.keys(data.weapons), false).includes(W));
  assert.ok(liveIds(data, Object.keys(data.weapons), true).includes(W));
  assert.ok(!starterPool(data).weapons.includes(W));
  assert.ok(starterPool(ON).weapons.includes(W));
  const s = new Sim({ data, seed: 1, characterId: 'wren', startWeapon: W });
  assert.notEqual(s.weapons[0].id, W, 'switch off: a Whirlwinds start falls back to the kindred spirit');
  assert.equal(s.debugGrant(W, { count: 5 }), null, 'switch off: ?grant=whirlwinds does nothing');
  const on = new Sim({ data, seed: 1, characterId: 'wren', startWeapon: W, retire: true });
  assert.deepEqual(on.weapons.map((w) => w.id), [W]);
  assert.ok(kindredOf(data, data.characters.wren, true));
});

test('W tree: the wind constellation composes only with the retire switch; existing nodes keep their fingerprints exactly (C8: except the tree v7 step changes)', () => {
  const off = composeTree(clone(readTreeFiles()), data);
  const on = composeTree(clone(readTreeFiles()), data, { retire: true });
  assert.ok(off.info.hiddenClusters.includes(W) && !on.info.hiddenClusters.includes(W));
  const dOff = compileTree(off.live, data), dOn = compileTree(on.live, ON);
  assert.deepEqual(dOff.list, treeDef.list);
  const fOff = fingerprints(dOff), fOn = fingerprints(dOn);
  const C8 = new Set(['or_way1', 'df_way1', 'tz_marsh', 'ma_key']); // C8 tree v7: re-rooted / rewritten released ids (covered by the version bump + step 7)
  for (const id of dOff.list) { if (dOn.retiredIds[id] || C8.has(id)) continue; assert.equal(fOn[id], fOff[id], `${id}: zero fingerprint change`); }
  for (const id of C8) assert.notEqual(fOn[id], fOff[id], id);
  assert.equal(Object.keys(dOn.retiredIds).length - Object.keys(dOff.retiredIds).length, 36);
  const added = dOn.list.filter((id) => !dOff.nodes[id]);
  assert.ok(added.length >= 30 && added.every((id) => /^(ww_|gt_)/.test(id)), added.join(','));
  const gate = (kind, id) => dOn.list.filter((n) => dOn.nodes[n].permanent && dOn.nodes[n].effects.some((f) => f.unlock === kind && f.id === id));
  assert.equal(gate('weapon', W).length, 1);
  for (const e of EVOS) assert.equal(gate('evolution', e).length, 1, e);
});

test('W carry: small foes are carried AWAY from the hero (never toward her), at most WHIRL.carryCap per whirl; bosses and the mini-boss never', () => {
  const sim = arena();
  ring(sim, 'wolf', 24, 40, 120);
  const boss = sim.spawnEnemy('elder_treant', sim.player.x + 90, sim.player.y);
  const p = sim.player, last = new Map();
  let carried = 0;
  for (let f = 0; f < 60 * 8; f++) {
    sim.step(DT, {});
    if (sim.state === 'levelup') { sim.pending = 0; sim.offer = null; sim.state = 'running'; }
    assert.ok(!boss.carryBy && !(boss.carryT > 0), 'the boss is never carried');
    for (const wh of sim.weapons[0].rt.whirls || []) assert.ok(wh.carried.length <= WHIRL.carryCap);
    for (const e of sim.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (e.carryBy && last.has(e.id)) { carried++; assert.ok(d >= last.get(e.id) - 0.5, `foe ${e.id} carried toward the hero (${last.get(e.id).toFixed(1)} -> ${d.toFixed(1)})`); }
      last.set(e.id, e.carryBy ? d : -Infinity);
    }
  }
  assert.ok(carried > 0, 'the whirls carried something');
});

test('W evolutions: hard caps hold (gale pull, devils per target, toss carry), no sim.rng draws, replay deterministic', () => {
  for (const evo of EVOS) {
    const go = () => {
      const sim = arena(evo);
      ring(sim, 'wolf', 30, 50, 160); ring(sim, 'root_crawler', 3, 80, 120);
      const upd = sim.weapons[0], step = sim.step.bind(sim);
      let h = 0;
      for (let f = 0; f < 60 * 6; f++) {
        step(DT, {});
        if (sim.state === 'levelup') { sim.pending = 0; sim.offer = null; sim.state = 'running'; }
        const rt = upd.rt;
        if (rt.gale) assert.ok(rt.gale.pulled <= GALE_HARD.pullCap);
        if (evo === 'dust_devils') { const on = new Map(); for (const wh of rt.whirls || []) if (wh.dv) on.set(wh.dv.id, (on.get(wh.dv.id) || 0) + 1); for (const n of on.values()) assert.ok(n <= DEVIL_HARD.perTarget); }
        if (evo === 'gale_toss') for (const wh of rt.whirls || []) assert.ok(wh.carried.length <= TOSS_HARD.carryCap);
        for (const e of sim.enemies) h = (h * 31 + Math.round(e.x * 10) + Math.round(e.hp)) % 1e9;
      }
      return { h, dealt: sim.damageDealt };
    };
    const a = go(), b = go();
    assert.equal(a.h, b.h, `${evo}: replay deterministic`);
    assert.ok(a.dealt > 0, evo);
  }
  // no sim.rng: the wind code (WHIRL .. WEAPON_BEHAVIOURS in weapons.js) never draws, so its targets and paths never shift other systems' rolls
  const src = readFileSync(new URL('../src/sim/weapons.js', import.meta.url), 'utf8');
  const wind = src.slice(src.indexOf('export const WHIRL ='), src.indexOf('export const WEAPON_BEHAVIOURS'));
  assert.ok(wind.length > 1000 && !/rng|random/.test(wind), 'no sim.rng / Math.random in the wind code');
});

test('W evolution home ratios at max ranks: 1.8-2.3x (cap 3x), never below the base in their home', () => {
  const r = measureRatios({ secs: 20, seeds: [1, 2], modes: ['max'], scens: ['stream40'] });
  for (const e of ['eye_of_the_gale', 'gale_toss']) {
    const c = r[e].max.stream40;
    assert.ok(c.ratio >= 1.8 && c.ratio <= 2.3, `${e} home stream40 ${c.ratio.toFixed(2)}x`);
  }
  const ranks = { count: 5, power: 5, area: 5, speed: 5 };
  let b = 0, v = 0;
  for (const s of [1, 2]) { b += ablate(ranks, null, 'boss', s).dps; v += ablate(ranks, 'dust_devils', 'boss', s).dps; }
  const dd = v / b;
  assert.ok(dd >= 1.8 && dd <= 2.3, `dust_devils home boss ${dd.toFixed(2)}x`);
});
