// C11 RETIRE TUNE (LOCKED C11 rows, decided by Claude, Matt delegated 2026-12-12): balance.retireTune number overrides apply ONLY in the
// retire-switch view (src/sim/retire.js retireTuned); the OFF view never reads them; bad entries are ignored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from './helpers.mjs';
import { retireTuned, switchView } from '../src/sim/retire.js';

test('retireTune: switch OFF view never carries the overrides', () => {
  const off = switchView(data, false);
  const T = data.balance.retireTune;
  if (T && T.weapons) for (const id of Object.keys(T.weapons)) if (off.weapons[id] && T.weapons[id].stats) for (const [st, p] of Object.entries(T.weapons[id].stats)) for (const k of Object.keys(p)) assert.equal(off.weapons[id].stats[st][k], data.weapons[id].stats[st][k], `${id}.${st}.${k}`);
  if (T && T.balance) for (const k of Object.keys(T.balance)) assert.equal(off.balance[k], data.balance[k], k);
});

test('retireTune: switch ON view applies every valid override (copies, never mutates the data)', () => {
  const on = switchView(data, true), T = data.balance.retireTune || {};
  for (const id of Object.keys(T.weapons || {})) for (const [st, p] of Object.entries(T.weapons[id].stats || {})) for (const [k, v] of Object.entries(p)) if (!k.startsWith('_')) assert.equal(on.weapons[id].stats[st][k], v, `${id}.${st}.${k}`);
  for (const [k, v] of Object.entries(T.balance || {})) if (!k.startsWith('_')) assert.equal(on.balance[k], v, k);
});

test('retireTuned: unknown ids/keys, non-numbers, out-of-range and prototype keys are ignored', () => {
  const base = { balance: { a: 2, z: 0, retireTune: null }, weapons: { w: { stats: { p: { base: 10, name: 'x' } } } }, evolutions: { e: { tune: { k: 1 } } } };
  const bad = { ...base, balance: { ...base.balance, retireTune: { balance: { a: 100, z: 9, nope: 1, __proto__: { polluted: 1 } }, weapons: { w: { stats: { p: { base: 'big', name: 5 }, q: { base: 1 } } }, ghost: { stats: {} } }, evolutions: { e: { tune: { k: Infinity } }, f: { tune: { k: 1 } } } } } };
  const v = retireTuned(bad);
  assert.equal(v.balance.a, 2); assert.equal(v.balance.z, 0); assert.equal(v.balance.nope, undefined); assert.equal({}.polluted, undefined);
  assert.equal(v.weapons.w.stats.p.base, 10); assert.equal(v.weapons.w.stats.p.name, 'x'); assert.equal(v.weapons.w.stats.q, undefined); assert.equal(v.weapons.ghost, undefined);
  assert.equal(v.evolutions.e.tune.k, 1); assert.equal(v.evolutions.f, undefined);
  const good = { ...base, balance: { ...base.balance, retireTune: { balance: { a: 3, z: 1 }, weapons: { w: { stats: { p: { base: 11 } } } }, evolutions: { e: { tune: { k: 1.5 } } } } } };
  const g = retireTuned(good);
  assert.equal(g.balance.a, 3); assert.equal(g.balance.z, 1); assert.equal(g.weapons.w.stats.p.base, 11); assert.equal(g.evolutions.e.tune.k, 1.5);
  assert.equal(base.weapons.w.stats.p.base, 10, 'input untouched');
});
