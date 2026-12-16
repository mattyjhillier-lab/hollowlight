// C8 refund fix: a FREE heart is never refunded by the tree-v7 retireSummons step. A pre-v2 profile seeded by a v5/v6 build (legacySeed)
// owns the Ghost Wolves heart for free even when its starter is Holy Orbit, with no record of the gift but the seed's fingerprint
// (Wren + Elias both awake, created before the character system shipped). Fixtures: tests/fixtures/saves/c8-refund-v6.json (v6 build).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pinOff, data as shipped, treeDef as shippedDef } from './helpers.mjs';
// C12a: Update B ships ON; `data` / `treeDef` here are pinned to both switches OFF (this file builds its own switch-ON tree from them, as before the flip)
const { data, treeDef } = pinOff();
import { readTreeFiles } from '../src/meta/treefs.mjs';
import { composeTree } from '../src/meta/treedata.js';
import { compileTree, costFor, creepSteps } from '../src/meta/tree.js';
import { parseSave, serializeSave, setTreeDef } from '../src/save/schema.js';
import { retireSummons, legacySeeded, LEGACY_BEFORE } from '../src/meta/migrations/tree-v7.js';
import { PRICES_V6 } from '../src/meta/migrations/tree-v7.prices.js';
import { SaveStore } from '../src/save/store.js';

const FX = JSON.parse(readFileSync(new URL('./fixtures/saves/c8-refund-v6.json', import.meta.url), 'utf8')).saves;
const ID36 = Object.keys(PRICES_V6);
const ON = { ...data, balance: { ...data.balance, retireSummons: true } };
const defOn = compileTree(composeTree(readTreeFiles(), ON, { retire: true }).live, ON);
const withOn = (fn) => { setTreeDef(defOn, ON); try { return fn(); } finally { setTreeDef(treeDef, data); } };
const load = (text) => { const r = parseSave(text); assert.ok(r.ok, r.error); return r.save; };
const trip = (s) => JSON.stringify(serializeSave(s));
// what the v6 live cost code says was paid for the 36 (price x stored rising-price steps), skipping the free ids
const paid36 = (save, free) => {
  let gold = 0, shards = 0, n = 0;
  for (const id of ID36) {
    const r = save.tree[id] || 0;
    if (r < 1 || free.includes(id)) continue;
    const st = creepSteps(treeDef, save, id);
    for (let k = 1; k <= r; k++) { const c = costFor(treeDef.nodes[id], k, st, treeDef.creep); gold += c.gold; shards += c.shards; }
    n++;
  }
  return { gold, shards, n };
};
const mem = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('C8 refund: the v6 fixtures are legacy-seeded Orbit starters owning the wolves heart free (fingerprint true)', () => {
  for (const k of ['l1_legacy_orbit', 'l2_legacy_orbit_bought']) {
    const s = load(FX[k]);
    assert.equal(s.tree.gt_ghost_wolves, 1, k);
    assert.deepEqual(s.notes.starter, { hero: 'elias', weapon: 'holy_orbit' }, k);
    assert.equal(legacySeeded(JSON.parse(FX[k]).chars, JSON.parse(FX[k]).createdAt), true, k);
  }
});

test('C8 refund: legacy Orbit starter with only the free wolves heart: 0 refund, no notice, heart retired, Orbit kept', () => withOn(() => {
  const v6 = JSON.parse(FX.l1_legacy_orbit);
  const s = load(FX.l1_legacy_orbit);
  assert.equal(s.gold, v6.gold); assert.equal(s.shards, v6.shards);
  assert.equal(s.notes.summonsNotice, undefined);
  assert.equal(s.notes.respirit, undefined, 'an Orbit starter needs no new spirit');
  assert.equal(s.tree.gt_ghost_wolves, undefined);
  assert.equal(s.tree.gt_holy_orbit, 1);
  assert.equal(trip(load(trip(s))), trip(s), 'stable on reload');
}));

test('C8 refund: the same legacy profile with bought wolves nodes gets exactly those back (not the free heart)', () => {
  const v6 = load(FX.l2_legacy_orbit_bought);
  const P = paid36(v6, ['gt_ghost_wolves']);
  assert.ok(P.n >= 2 && P.gold > 0, 'the fixture bought retired wolves lanterns');
  assert.equal(P.gold, paid36(v6, []).gold - 150, 'only the free heart is held back');
  const s = withOn(() => load(FX.l2_legacy_orbit_bought));
  assert.equal(s.gold, v6.gold + P.gold);
  assert.equal(s.shards, v6.shards + P.shards);
  assert.deepEqual(s.notes.summonsNotice, { gold: P.gold, shards: P.shards, nodes: P.n });
  for (const id of ID36) assert.equal(s.tree[id], undefined, id);
  for (const id of Object.keys(v6.tree)) if (!ID36.includes(id)) assert.equal(s.tree[id], v6.tree[id], `${id} kept (roads stay owned)`);
});

test('C8 refund: two tabs migrating the same legacy save never refund twice (both orders), and a reload adds nothing', () => withOn(() => {
  const v6 = load(FX.l2_legacy_orbit_bought);
  const want = v6.gold + paid36(v6, ['gt_ghost_wolves']).gold;
  for (const order of ['ab', 'ba']) {
    const st = mem();
    st.setItem('hollowlight:save', FX.l2_legacy_orbit_bought);
    const a = new SaveStore(st); a.load();
    const b = new SaveStore(st); b.load();
    assert.equal(a.data.gold, want); assert.equal(b.data.gold, want);
    const [x, y] = order === 'ab' ? [a, b] : [b, a];
    x.saveNow(true); y.saveNow(true);
    const c = new SaveStore(st); c.load();
    assert.equal(c.data.gold, want, order);
    assert.equal(JSON.parse(st.getItem('hollowlight:save')).tree.v, 7);
    c.saveNow(true);
    const d = new SaveStore(st); d.load();
    assert.equal(d.data.gold, want, 'the stepped save reloads with no second refund');
  }
  // the old (switch-off) tab banks a run and writes a newer v6 copy after the new tab migrated: refunded once on its data
  const old = load(FX.l2_legacy_orbit_bought); old.gold += 100; old.updatedAt += 5000;
  setTreeDef(treeDef, data); const oldDisk = trip(old); setTreeDef(defOn, ON);
  assert.equal(load(oldDisk).gold, want + 100);
}));

test('C8 refund: without the legacy fingerprint the heart was paid and is refunded (control), and the step unit rule', () => withOn(() => {
  const late = JSON.parse(FX.l1_legacy_orbit); late.createdAt = LEGACY_BEFORE; // created after the character system shipped
  assert.equal(load(JSON.stringify(late)).gold, late.gold + 150);
  const one = JSON.parse(FX.l1_legacy_orbit); delete one.chars.wren; // only the picked hero awake: a new profile
  assert.equal(load(JSON.stringify(one)).gold, one.gold + 150);
  const t = { gt_ghost_wolves: 1, wf_fang: 1 };
  assert.equal(retireSummons(t, { starter: 'holy_orbit', legacy: true }).gold, 180);
  assert.equal(retireSummons(t, { starter: 'holy_orbit' }).gold, 330);
  assert.equal(retireSummons(t, { starter: 'holy_orbit', legacy: 'yes' }).gold, 330, 'only a strict true counts');
  for (const bad of [null, [], 'x', { wren: { woke: true }, elias: { woke: 'true' } }, { wren: { woke: true }, elias: null }]) assert.equal(legacySeeded(bad, 1), false);
  for (const at of [NaN, -1, '1', LEGACY_BEFORE, Infinity]) assert.equal(legacySeeded({ wren: { woke: true }, elias: { woke: true } }, at), false);
  const proto = JSON.parse('{"__proto__":{"wren":{"woke":true},"elias":{"woke":true}}}');
  assert.equal(legacySeeded(proto, 1), false, 'own keys only');
}));
