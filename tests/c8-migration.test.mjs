// Companions v2 C8: tree content version 7 (`retireSummons`, docs/design/companions-v2.md s6-7) composed ONLY with the retire switch.
// Switch off = tree version 6, saves and runs byte-identical (identity probe + C7 trace hashes). Switch on = the migration fixtures 1-12.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pinOff, data as shipped, treeDef as shippedDef } from './helpers.mjs';
// C12a: Update B ships ON; `data` / `treeDef` here are pinned to both switches OFF (this file builds its own switch-ON tree from them, as before the flip)
const { data, treeDef } = pinOff();
import { readTreeFiles } from '../src/meta/treefs.mjs';
import { composeTree } from '../src/meta/treedata.js';
import { compileTree, costFor, creepSteps, aggregateMods } from '../src/meta/tree.js';
import { parseSave, serializeSave, sanitize, setTreeDef } from '../src/save/schema.js';
import { decodeTreeRaw } from '../src/meta/treecodec.js';
import { TREE_STEPS } from '../src/meta/migrations/index.js';
import { retireSummons, RETIRED_STARTERS } from '../src/meta/migrations/tree-v7.js';
import { PRICES_V6, V6_IDS } from '../src/meta/migrations/tree-v7.prices.js';
import { fingerprints, releaseProblems, readFixture } from '../scripts/tree-release.mjs';
import { grantStarter, starterNodes } from '../src/meta/starter.js';
import { SaveStore } from '../src/save/store.js';

const FX = JSON.parse(readFileSync(new URL('./fixtures/saves/c8-v6.json', import.meta.url), 'utf8')).saves;
const ID36 = Object.keys(PRICES_V6);
const ON = { ...data, balance: { ...data.balance, retireSummons: true } };
const onC = composeTree(readTreeFiles(), ON, { retire: true });
const defOn = compileTree(onC.live, ON);
const withOn = (fn) => { setTreeDef(defOn, ON); try { return fn(); } finally { setTreeDef(treeDef, data); } };
const load = (text) => { const r = parseSave(text); assert.ok(r.ok, r.error); return r.save; };
const trip = (s) => JSON.stringify(serializeSave(s));
// gold paid for the 36 by the v6 live cost code (independent of the frozen table): price x rising-price steps
const paid36 = (save, free = []) => {
  let gold = 0, shards = 0;
  for (const id of ID36) {
    const n = treeDef.nodes[id], r = save.tree[id] || 0;
    if (r < 1 || free.includes(id)) continue;
    const st = creepSteps(treeDef, save, id);
    for (let k = 1; k <= r; k++) { const c = costFor(n, k, st, treeDef.creep); gold += c.gold; shards += c.shards; }
  }
  return { gold, shards };
};

test('C8 switch off: tree version 6, no step data in the composed tree, released v6 fingerprints unchanged, identity probe file present', () => {
  assert.equal(data.balance.retireSummons, false);
  assert.equal(treeDef.treeVersion, 6);
  // C12b: tree v7 is released too (the shipped tree); the switch-off tree is checked against the releases up to its own version 6
  const upTo6 = { released: Object.fromEntries(Object.entries(readFixture().released).filter(([v]) => Number(v) <= 6)) };
  assert.ok(readFixture().released['7'], 'C12b: v7 snapshot recorded');
  assert.deepEqual(releaseProblems(upTo6, fingerprints(treeDef), 6, TREE_STEPS, new Set(Object.keys(treeDef.retiredIds))), []);
  const off = composeTree(readTreeFiles(), data);
  assert.equal(off.info.core.retireSummons, undefined, 'the step block never reaches the composed tree');
  assert.equal(off.live.treeVersion, 6);
  for (const id of ID36) assert.ok(treeDef.nodes[id], `${id} live with the switch off`);
});

test('C8 tree v7 data: version = core + 1, 36 tombstones = exactly the frozen table, released v6 guard passes with step 7', () => {
  const core = readTreeFiles().find((f) => f.path === 'core.json').json;
  assert.equal(core.retireSummons.version, core.version + 1);
  assert.equal(defOn.treeVersion, 7);
  assert.equal(typeof TREE_STEPS[7], 'function');
  assert.deepEqual(core.retireSummons.retired.map((t) => t.id).sort(), [...ID36].sort());
  assert.equal(ID36.length, 36);
  for (const id of ID36) { assert.ok(defOn.retiredIds[id], id); assert.equal(defOn.nodes[id], undefined, id); }
  const max = ID36.reduce((t, id) => t + PRICES_V6[id].g, 0);
  assert.equal(max, 18460); assert.equal(ID36.reduce((t, id) => t + PRICES_V6[id].s, 0), 5);
  // the released v6 snapshot: every v6 id either survives or is a tombstone; version 7 has its step
  assert.deepEqual(releaseProblems(readFixture(), fingerprints(defOn), 7, TREE_STEPS, new Set(Object.keys(defOn.retiredIds))), []);
  for (const id of Object.keys(readFixture().released['6'])) assert.ok(defOn.nodes[id] || defOn.retiredIds[id], id);
  // re-roots (B1/B4) + roads to the wind heart (S6)
  assert.deepEqual(defOn.nodes.or_way1.requires, ['li_coin']); // C11 bug fix: Holy Orbit's road hangs off li_coin (the old root su_swift's cost class), so a half tree still reaches Orbit as before C8
  assert.deepEqual(defOn.nodes.df_way1.requires, ['sp_dur']);
  assert.deepEqual(defOn.nodes.tz_marsh.requires, ['li_vow']);
  assert.deepEqual(defOn.nodes.ma_key.effects, [{ weapon: '@magic', stat: 'power', pct: 3 }]);
  assert.deepEqual(defOn.nodes.ma_key.excludes, []);
  assert.deepEqual([...defOn.nodes.gt_whirlwinds.requiresAny].sort(), ['rv_way5', 'wf_way6']);
  for (const id of ['wf_way1', 'wf_way6', 'rv_way1', 'rv_way5']) assert.deepEqual(fingerprints(defOn)[id], fingerprints(treeDef)[id], `${id} kept as it was`);
  assert.equal(defOn.nodes.tz_wind, undefined, 'the teaser gives way to the composed wind heart');
  for (const id of defOn.list) for (const r of [...defOn.nodes[id].requires, ...(defOn.nodes[id].requiresAny || []), ...defOn.nodes[id].excludes]) assert.ok(!defOn.retiredIds[r], `${id} -> ${r}`);
});

test('C8 permanent teaser tz_wind: composes (roads end there) when no wind heart composes; adding the wind cluster changes zero v7 fingerprints', () => {
  const noWind = { ...ON, weapons: { ...ON.weapons, whirlwinds: { ...ON.weapons.whirlwinds, unreleased: true } } };
  const c = composeTree(readTreeFiles(), noWind, { retire: true });
  const d = compileTree(c.live, noWind);
  assert.ok(d.nodes.tz_wind && d.nodes.tz_wind.teaser);
  assert.deepEqual([...d.nodes.tz_wind.requiresAny].sort(), ['rv_way5', 'wf_way6']);
  const a = fingerprints(d), b = fingerprints(defOn);
  for (const id of d.list) if (id !== 'tz_wind') assert.equal(b[id], a[id], `${id}: the wind cluster is additive`);
  const pos = c.info.positions.tz_wind, heart = onC.info.positions.gt_whirlwinds;
  assert.ok(Math.hypot(pos[0] - heart[0], pos[1] - heart[1]) < 400, 'the teaser holds the wind heart spot');
});

test('C8 reachability (B1): every live non-teaser node reachable from the hub with no retired id on any path (fresh save and migrated veteran)', () => {
  const ok = new Set();
  for (let grew = true; grew;) {
    grew = false;
    for (const id of defOn.list) {
      const n = defOn.nodes[id];
      if (ok.has(id) || n.teaser) continue;
      if (n.requires.every((r) => ok.has(r)) && (!n.requiresAny || !n.requiresAny.length || n.requiresAny.some((r) => ok.has(r)))) { ok.add(id); grew = true; }
    }
  }
  const missing = defOn.list.filter((id) => !defOn.nodes[id].teaser && !ok.has(id));
  assert.deepEqual(missing, []);
  const vet = withOn(() => load(FX.f3_veteran));
  const v6 = load(FX.f3_veteran);
  const kept = Object.keys(v6.tree).filter((id) => !ID36.includes(id));
  assert.deepEqual(kept.filter((id) => !vet.tree[id]), [], 'the veteran keeps every non-retired lantern (nothing dropped by the re-roots)');
});

test('C8 fixture 1: Wren + Ghost Wolves starter with only the free heart: 0 refund, no notice, respirit set', () => withOn(() => {
  const v6 = JSON.parse(FX.f1_wolves_starter);
  const s = load(FX.f1_wolves_starter);
  assert.equal(s.gold, v6.gold); assert.equal(s.shards, v6.shards);
  assert.equal(s.tree.gt_ghost_wolves, undefined);
  assert.equal(s.notes.summonsNotice, undefined);
  assert.deepEqual(s.notes.respirit, { from: 'ghost_wolves' });
  assert.deepEqual(s.notes.starter, { hero: 'wren', weapon: 'ghost_wolves' });
}));

test('C8 fixture 2: raven starter (heart + Dive Bombers seal free, not refunded)', () => withOn(() => {
  const v6 = JSON.parse(FX.f2_raven_starter);
  const s = load(FX.f2_raven_starter);
  assert.equal(s.gold, v6.gold); assert.equal(s.shards, v6.shards);
  assert.deepEqual(s.notes.respirit, { from: 'raven_flock' });
  assert.equal(s.notes.summonsNotice, undefined);
}));

test('C8 fixture 3: full veteran owns all 36 with rising steps + shards: refund = what was paid (v6 live cost code); roads and the rest stay owned', () => {
  const v6 = load(FX.f3_veteran);
  for (const id of ID36) assert.equal(v6.tree[id], 1, id);
  const want = paid36(v6);
  assert.ok(want.gold > 18460, 'rising-price steps make the veteran pay more than the base prices');
  assert.equal(want.shards, 5);
  const s = withOn(() => load(FX.f3_veteran));
  assert.equal(s.gold - v6.gold, want.gold);
  assert.equal(s.shards - v6.shards, want.shards);
  assert.equal(s.dawnglass, v6.dawnglass);
  assert.deepEqual(s.notes.summonsNotice, { gold: want.gold, shards: 5, nodes: 36 });
  assert.equal(s.notes.respirit, undefined, 'an Orbit starter needs no new spirit');
  for (const id of ['wf_way1', 'wf_way6', 'rv_way1', 'rv_way5', 'or_way1', 'df_way1', 'gt_holy_orbit']) assert.equal(s.tree[id], 1, id);
  // base prices only (no steps): the frozen sum
  const r = retireSummons(Object.fromEntries(ID36.map((id) => [id, 1])), { starter: 'holy_orbit' });
  assert.equal(r.gold, 18460); assert.equal(r.shards, 5); assert.equal(r.refunded, 36);
  // a Wolves starter's veteran: the free heart is not refunded
  const w6 = load(FX.f3b_wolves_veteran);
  const w = withOn(() => load(FX.f3b_wolves_veteran));
  assert.equal(w.gold - w6.gold, paid36(w6, ['gt_ghost_wolves']).gold);
  assert.equal(w.notes.summonsNotice.nodes, 35);
});

test('C8 fixture 4: Orbit starter who never touched the summons: byte-identical tree, 0 refund, no notice', () => {
  const v6 = load(FX.f4_orbit_untouched);
  const s = withOn(() => load(FX.f4_orbit_untouched));
  assert.deepEqual(s.tree, v6.tree);
  assert.deepEqual(s.creep, v6.creep);
  assert.equal(s.gold, v6.gold); assert.equal(s.shards, v6.shards);
  assert.deepEqual(s.notes, v6.notes);
});

test('C8 fixture 5 + 5b: step twice refunds 0; save -> reload -> compare with the switch off AND on (SaveStore, persistence)', () => {
  const once = withOn(() => load(FX.f3_veteran));
  const text = withOn(() => trip(once));
  assert.equal(JSON.parse(text).tree.v, 7);
  const twice = withOn(() => load(text));
  assert.equal(twice.gold, once.gold); assert.equal(twice.shards, once.shards);
  assert.deepEqual(twice.tree, once.tree);
  assert.equal(withOn(() => trip(twice)), text, 'a v7 save reloads byte-identically');
  // the step itself is idempotent on a stepped tree
  const r = retireSummons(once.tree, { starter: 'holy_orbit' });
  assert.equal(r.gold, 0); assert.equal(r.refunded, 0);
  // SaveStore round trips
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  for (const on of [false, true]) {
    const st = mem();
    st.setItem('hollowlight:save', FX.f3_veteran);
    const run = (fn) => (on ? withOn(fn) : fn());
    run(() => {
      const a = new SaveStore(st); a.load();
      const gold = a.data.gold;
      assert.ok(a.saveNow(true));
      const b = new SaveStore(st); b.load();
      assert.equal(b.data.gold, gold); assert.deepEqual(b.data.tree, a.data.tree); assert.deepEqual(b.data.notes, a.data.notes);
      assert.equal(JSON.parse(st.getItem('hollowlight:save')).tree.v, on ? 7 : 6);
      if (!on) assert.equal(gold, JSON.parse(FX.f3_veteran).gold, 'switch off: no refund, nothing retired');
    });
  }
  // switch off reload of a switch-off save is byte-identical to the fixture's own round trip
  assert.equal(trip(load(trip(load(FX.f3_veteran)))), trip(load(FX.f3_veteran)));
});

test('C8 fixture 6: forged stamp (a v7 tree stamped 6, owning a v7-only id) never replays the refund', () => withOn(() => {
  const s = load(FX.f4_orbit_untouched);
  s.tree.gt_whirlwinds = 1;
  const disk = JSON.parse(trip(s));
  disk.tree.v = 6;
  disk.tree.o.wf = JSON.parse(FX.f3_veteran).tree.o.wf; // forged bits for the retired wolf lanterns
  const raw = decodeTreeRaw(disk.tree, defOn).tree;
  assert.ok(raw.wf_fang, 'the forged bits reach the step');
  const r = retireSummons(raw, { starter: 'holy_orbit' });
  assert.equal(r.replay, true); assert.equal(r.gold, 0);
  const out = load(JSON.stringify(disk));
  assert.equal(out.gold, s.gold); assert.equal(out.notes.summonsNotice, undefined);
  for (const id of ID36) assert.equal(out.tree[id], undefined);
  assert.ok(!V6_IDS.has('gt_whirlwinds'));
}));

test('C8 fixture 7: a newer tree version is refused (read-only), untouched', () => withOn(() => {
  const d = JSON.parse(FX.f3_veteran); d.tree.v = 8;
  const r = parseSave(JSON.stringify(d));
  assert.equal(r.ok, false); assert.equal(r.code, 'future');
  // and a v7 save is newer for the switch-off build
  const v7 = trip(load(FX.f1_wolves_starter));
  setTreeDef(treeDef, data);
  assert.equal(parseSave(v7).code, 'future');
}));

test('C8 fixture 8: hostile ranks / strings / arrays / prototype keys / creep: bounded, no throw', () => {
  const hostile = [
    { gt_ghost_wolves: 1e300, wf_fang: '9', wf_bite: [1], wf_coat: { a: 1 }, rv_talon: -5, su_key: Infinity, su_bond: NaN, rv_kin: true, ['__proto__']: { su_pot: 1 }, constructor: 1 },
    JSON.parse('{"__proto__":{"wf_fang":1},"wf_maul":1e9}'),
    null, [], 'x', 7,
  ];
  for (const t of hostile) {
    const r = retireSummons(t, { starter: { toString: () => 'ghost_wolves' }, creep: { wf_bite: 1e300, wf_maul: -1, ['__proto__']: 3 } });
    assert.ok(r.gold >= 0 && r.gold <= 50000 && r.shards >= 0 && r.shards <= 5, JSON.stringify(r));
    assert.equal(Object.getPrototypeOf(r.tree), Object.prototype);
    for (const id of ID36) assert.ok(!Object.hasOwn(r.tree, id));
  }
  withOn(() => {
    const d = JSON.parse(FX.f3_veteran);
    d.creep = { wf_kindling: 1e9, rv_kindling: 'x', ['su_rush']: [9] };
    d.notes = { ...d.notes, respirit: { from: 'raven_flock' }, summonsNotice: { gold: 1e300, shards: -3, nodes: '9' } };
    const r = parseSave(JSON.stringify(d));
    assert.ok(r.ok);
    assert.equal(r.save.notes.respirit, undefined, 'a forged respirit on an Orbit profile is dropped (N5)');
    assert.ok(r.save.notes.summonsNotice.gold <= 1e12 && r.save.notes.summonsNotice.shards >= 0);
  });
});

test('C8 fixture 9: codex bits for the 6 evolutions + both c: keys are kept, not NEW again; C10: the Friend titles are retired (LOCKED Q3)', () => {
  const v6 = load(FX.f9_codex);
  const s = withOn(() => load(FX.f9_codex));
  assert.deepEqual(s.codex, v6.codex);
  assert.deepEqual(v6.titles, { got: ['friend_wolves', 'friend_ravens'], pick: 'friend_wolves' }, 'switch off: titles untouched');
  assert.deepEqual(s.titles, { got: [], pick: '' }, 'switch on: Friend of Wolves / Ravens dropped for everyone (COMPANIONS Q1-Q3 (3))');
  assert.deepEqual(s.stats.evolved, v6.stats.evolved);
  assert.ok(s.codex.read.length > 0 && s.codex.read === s.codex.told);
});

test('C8 fixture 10: legacy pre-v2 save (Wren most played = Ghost Wolves): respirit hand-off, no free wolves heart, no refund', () => {
  const off = load(FX.f10_legacy);
  assert.deepEqual(off.notes.starter, { hero: 'wren', weapon: 'ghost_wolves' });
  assert.equal(off.notes.respirit, undefined);
  const s = withOn(() => load(FX.f10_legacy));
  assert.deepEqual(s.notes.starter, { hero: 'wren', weapon: 'ghost_wolves' });
  assert.deepEqual(s.notes.respirit, { from: 'ghost_wolves' });
  assert.equal(s.gold, 300); assert.equal(s.tree.gt_ghost_wolves, undefined);
  assert.equal(s.tree.gt_holy_orbit, 1, 'the old run-1 pool keeps Holy Orbit');
  withOn(() => assert.equal(trip(load(trip(s))), trip(s), 'stable on reload'));
});

test('C8 fixture 11: two tabs (old build saves v6 after the new build migrated): no double refund (N6)', () => {
  const v6 = load(FX.f3_veteran);
  const R = paid36(v6).gold;
  const migrated = withOn(() => load(FX.f3_veteran));
  assert.equal(migrated.gold, v6.gold + R);
  // the old tab never saw the refund; it banks a run (+100) and writes a v6 save with a newer stamp
  const old = load(FX.f3_veteran); old.gold += 100; old.updatedAt += 5000;
  const oldDisk = trip(old);
  const adopted = withOn(() => load(oldDisk));
  assert.equal(adopted.gold, v6.gold + 100 + R, 'refunded once on the old tab\'s data');
  // the old build cannot read the new build's v7 save (locks read-only, never overwrites it)
  assert.equal(parseSave(withOn(() => trip(migrated))).code, 'future');
});

test('C8 fixture 12: ma_key owner keeps Unbound Light; effect is magic +3% only (no summons -3%), su_key no longer excludes it', () => {
  const v6 = load(FX.f12_ma_key);
  assert.equal(v6.tree.ma_key, 1);
  const s = withOn(() => load(FX.f12_ma_key));
  assert.equal(s.tree.ma_key, 1); assert.equal(s.gold, v6.gold);
  assert.deepEqual(defOn.nodes.ma_key.effects, [{ weapon: '@magic', stat: 'power', pct: 3 }]);
  const m = aggregateMods({ ma_key: 1 }, defOn, ON);
  assert.ok(m, 'aggregates');
});

test('C8 grant-once: the step never grants a node; the starter grant fills only what is missing; respirit falls away once the starter is live', () => withOn(() => {
  const r = retireSummons({ gt_ghost_wolves: 1 }, { starter: 'ghost_wolves' });
  assert.deepEqual(r.tree, {});
  const s = load(FX.f1_wolves_starter);
  assert.deepEqual(s.notes.respirit, { from: 'ghost_wolves' });
  assert.equal(grantStarter(s, ON, onC.info, defOn, 'wren', 'ghost_wolves'), false, 'a retired heart is never granted');
  assert.ok(grantStarter(s, ON, onC.info, defOn, 'wren', 'spirit_bolts'));
  const t1 = JSON.stringify(s.tree);
  assert.ok(grantStarter(s, ON, onC.info, defOn, 'wren', 'spirit_bolts'));
  assert.equal(JSON.stringify(s.tree), t1, 'a second grant changes nothing');
  for (const id of starterNodes(onC.info, 'spirit_bolts')) assert.equal(s.tree[id], 1);
  const back = load(trip(s));
  assert.equal(back.notes.respirit, undefined, 'the starter is live now: the flag drops, the screen never returns');
  assert.deepEqual(RETIRED_STARTERS, ['ghost_wolves', 'raven_flock']);
  const g = back.gold;
  assert.equal(load(trip(back)).gold, g);
}));

test('C8 switch off: respirit / summonsNotice are dropped (as before C8); the step never runs', () => {
  const d = JSON.parse(FX.f1_wolves_starter);
  d.notes = { ...d.notes, respirit: { from: 'ghost_wolves' }, summonsNotice: { gold: 5, shards: 0, nodes: 1 } };
  const s = load(JSON.stringify(d));
  assert.equal(s.notes.respirit, undefined); assert.equal(s.notes.summonsNotice, undefined);
  assert.equal(s.tree.gt_ghost_wolves, 1);
  const s2 = sanitize(s);
  assert.deepEqual(s2.tree, s.tree);
});

test('C12a: the shipped data (switches ON by default) composes exactly this file\'s switch-ON tree (v7)', () => {
  assert.equal(shipped.balance.retireSummons, true);
  assert.deepEqual(Object.keys(shippedDef.nodes).sort(), Object.keys(defOn.nodes).sort());
  assert.equal(shippedDef.treeVersion, defOn.treeVersion);
  assert.equal(shippedDef.treeVersion, 7, 'v7'); assert.equal(treeDef.treeVersion, 6, 'the switch-off tree is v6');
});
