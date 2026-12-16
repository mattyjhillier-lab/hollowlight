// H3 release guard: a shipped (released) tree id cannot change without a version bump + migration step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pinOff, treeDef as shippedDef } from './helpers.mjs';
// C12a: Update B ships ON (balance.companions / retireSummons); this file tests the switch-off game (its content is the v6 tree / the old spirits), so data, tree and the save schema are pinned OFF here. The shipped (ON) game: tests/c12a-default-on.test.mjs
const { treeDef } = pinOff();
import { TREE_STEPS } from '../src/meta/migrations/index.js';
import { fingerprints, releaseProblems, readFixture } from '../scripts/tree-release.mjs';

const clone = (x) => JSON.parse(JSON.stringify(x));
const real = () => new Set(treeDef.retiredIds ? Object.keys(treeDef.retiredIds) : []);

test('H3 the shipped tree matches every RELEASED version snapshot (empty until the v1 launch merge)', () => {
  const fx = readFixture();
  // C12b: the shipped tree is v7 (Update B on by default) and v7 is released; the pinned switch-off tree (v6) is checked against releases up to 6
  assert.equal(shippedDef.treeVersion, 7);
  assert.deepEqual(releaseProblems(fx, fingerprints(shippedDef), shippedDef.treeVersion, TREE_STEPS, new Set(Object.keys(shippedDef.retiredIds || {}))), []);
  const upTo = { released: Object.fromEntries(Object.entries(fx.released).filter(([v]) => Number(v) <= treeDef.treeVersion)) };
  assert.deepEqual(releaseProblems(upTo, fingerprints(treeDef), treeDef.treeVersion, TREE_STEPS, real()), []);
});

test('H3 guard logic: changing a released price / rank / requires fails; a bump with a step passes; a bump without a step fails; removing an id fails unless tombstoned', () => {
  const now = fingerprints(treeDef);
  const v = treeDef.treeVersion;
  const fx = { released: { [v]: clone(now) } };
  assert.deepEqual(releaseProblems(fx, now, v, TREE_STEPS), []);
  for (const mutate of [(d) => { d.nodes.sp_reroll1.cost = { gold: 1 }; }, (d) => { d.nodes.sp_cd4.maxRank = 2; }, (d) => { d.nodes.wf_scent.requires = []; }, (d) => { d.nodes.sp_cd1.effects = [{ mod: 'abilityCd', pct: -9 }]; }]) {
    const d = { list: treeDef.list, nodes: clone(treeDef.nodes) };
    mutate(d);
    const p = releaseProblems(fx, fingerprints(d), v, TREE_STEPS);
    assert.equal(p.length, 1, p.join('|'));
    assert.match(p[0], /without a core\.version bump/);
  }
  // removing an id
  const gone = { ...now }; delete gone.sp_cd4;
  assert.match(releaseProblems(fx, gone, v, TREE_STEPS)[0], /missing now/);
  assert.deepEqual(releaseProblems(fx, gone, v, TREE_STEPS, new Set(['sp_cd4'])), [], 'a tombstoned id may go (its step refunds it)');
  // bump above the release (v + 2: step v + 1 = 7 exists since C8)
  assert.match(releaseProblems(fx, now, v + 2, TREE_STEPS).join('|'), /no migration step/);
  assert.deepEqual(releaseProblems(fx, now, v + 1, { ...TREE_STEPS, [v + 1]: () => ({}) }), [], 'changed ids are fine once the version is bumped and a step exists');
  assert.match(releaseProblems(fx, now, v - 1, TREE_STEPS).join('|'), /below the released/);
});
