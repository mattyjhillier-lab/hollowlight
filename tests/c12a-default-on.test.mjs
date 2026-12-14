// C12a: Update B ON by default (balance.companions + balance.retireSummons; decided by Claude overnight, Matt delegated 2026-12-12).
// The shipped game with NO URL params and NO test pins: companions on, wolves/ravens retired, tree v7, every real save fixture migrates cleanly.
// The switch-off (old) game stays covered by the files that pin it (tests/helpers.mjs dataOff / pinOff) and by the trace-hash fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { data, treeDef, dataOff, treeDefOff, pinOn } from './helpers.mjs';
import { Sim } from '../src/sim/Sim.js';
import { parseSave, serializeSave } from '../src/save/schema.js';
import { decodeTreeRaw } from '../src/meta/treecodec.js';
import { retireOn, isRetired, liveIds, kindredOf } from '../src/sim/retire.js';
import { companionOn } from '../src/sim/companion.js';
import { bondDef } from '../src/meta/bond.js';
import { almanac } from '../src/meta/codex.js';
import { defaultSave } from '../src/save/schema.js';
import { parseParams } from '../src/params.js';

pinOn(); // the shipped tree in the save schema (helpers' default; explicit so a reader sees it)
const DT = 1 / 60;
const rd = (p) => readFileSync(new URL(`./fixtures/${p}`, import.meta.url), 'utf8');

test('C12a defaults: both switches ship ON; the tree is v7; the old game is still composable with them off', () => {
  assert.equal(data.balance.companions, true);
  assert.equal(data.balance.retireSummons, true);
  assert.equal(retireOn(data.balance), true);
  assert.equal(companionOn({ balance: data.balance }, undefined), true);
  assert.equal(treeDef.treeVersion, 7);
  assert.equal(treeDefOff.treeVersion, 6);
  for (const id of ['gt_ghost_wolves', 'gt_raven_flock']) { assert.equal(treeDef.nodes[id], undefined, `${id} retired`); assert.ok(treeDefOff.nodes[id], `${id} in the off tree`); }
  assert.ok(treeDef.nodes.gt_whirlwinds && !treeDefOff.nodes.gt_whirlwinds, 'the wind heart composes only with the switch');
  assert.deepEqual(bondDef(data.balance).cycle, ['hp', 'ward', 'speed', 'companion'], 'Bond cycle: companion notches');
});

test('C12a URL switch-off: ?companion=0 / ?retire=0 parse to an exact false (anything else = the data flag)', () => {
  const p = parseParams('?companion=0&retire=0');
  assert.equal(p.companion, false); assert.equal(p.retire, false);
  const q = parseParams('');
  assert.equal(q.companion, null); assert.equal(q.retire, null);
});

test('C12a every hero starts with its companion and a live spirit; retired starts and junk fall back to a live kindred', () => {
  const pets = { wren: 'howie', elias: 'flambe' };
  for (const hero of Object.keys(data.characters)) {
    const kin = kindredOf(data, data.characters[hero], true);
    assert.ok(kin && !isRetired(data, kin), `${hero} kindred ${kin} is live`);
    for (const start of [undefined, 'ghost_wolves', 'raven_flock', 'nope']) {
      const s = new Sim({ data, characterId: hero, seed: 2, startWeapon: start });
      assert.equal(s.weapons.length, 1);
      assert.ok(!isRetired(data, s.weapons[0].id), `${hero}/${start}: ${s.weapons[0].id}`);
      if (start) assert.equal(s.weapons[0].id, kin, `${hero}/${start} -> kindred`);
      assert.ok(s.companion, `${hero} has a companion`);
      if (pets[hero]) assert.equal(s.companion.id, pets[hero]);
    }
  }
  assert.equal(new Sim({ data, characterId: 'wren', seed: 2 }).weapons[0].id, 'spirit_bolts', 'Wren starts with Spirit Bolts (kindredAfterRetire)');
});

test('C12a every live spirit and every live evolution damages a horde in the shipped game; retired ones are never granted', () => {
  const live = liveIds(data, Object.keys(data.weapons).filter((id) => !data.weapons[id].unreleased), true);
  assert.deepEqual(live.sort(), ['chain_lightning', 'dragonfire_meteor', 'holy_orbit', 'spirit_bolts', 'whirlwinds']);
  const horde = (wid, evo) => {
    const s = new Sim({ data, characterId: 'wren', seed: 5, godMode: true });
    s.weapons.length = 0; s.ability.cdLeft = 1e9;
    s.debugGrant(wid, Object.fromEntries(Object.keys(data.weapons[wid].stats).map((k) => [k, 3])), evo);
    for (let i = 0; i < 30; i++) { const e = s.spawnEnemy('wolf', s.player.x + Math.cos(i) * (40 + i * 3), s.player.y + Math.sin(i) * (40 + i * 3)); e.hp = e.maxHp = 1e6; }
    for (let i = 0; i < 60 * 6; i++) s.step(DT, {});
    return s;
  };
  for (const wid of live) {
    const s = horde(wid, null);
    assert.ok(s.weapons.some((w) => w.id === wid), wid);
    assert.ok(s.damageDealt > 0, `${wid} dealt damage`);
  }
  for (const [eid, e] of Object.entries(data.evolutions)) {
    if (!live.includes(e.weapon) || isRetired(data, eid)) continue;
    const s = horde(e.weapon, eid);
    const w = s.weapons.find((x) => x.id === e.weapon);
    assert.ok(w && w.evo === eid, `${eid} granted`);
    assert.ok(s.damageDealt > 0 && Number.isFinite(s.damageDealt), `${eid} dealt damage`);
  }
  const s = new Sim({ data, characterId: 'wren', seed: 5, godMode: true });
  s.debugGrant('ghost_wolves', {}, null); s.debugGrant('raven_flock', {}, null);
  assert.ok(!s.weapons.some((w) => isRetired(data, w.id)), 'a retired spirit is never granted');
});

test('C12a a real 3-minute run in the shipped game: no retired card is ever offered, the companion acts, deterministic', () => {
  const play = () => {
    const s = new Sim({ data, characterId: 'wren', seed: 9 });
    const seen = new Set();
    for (let i = 0; i < 60 * 180 && s.state !== 'dead'; i++) {
      if (s.state === 'levelup') { for (const c of [...s.offer.cards, ...s.offer.gold]) { if (c.weaponId) seen.add(c.weaponId); if (c.evoId) seen.add(c.evoId); } const c = s.offer.gold[0] || s.offer.cards[0]; s.pickCard(c.key); continue; }
      s.step(DT, { x: Math.cos(i * 0.01), y: Math.sin(i * 0.007), ability: true });
    }
    return { s, seen };
  };
  const a = play(), b = play();
  for (const id of a.seen) assert.ok(!isRetired(data, id), `offered ${id}`);
  assert.ok(a.s.dmgBy.howie > 0, 'Howie bit');
  assert.deepEqual([a.s.time, a.s.kills, a.s.damageDealt, a.s.player.hp], [b.s.time, b.s.kills, b.s.damageDealt, b.s.player.hp]);
});

test('C12a every real save fixture (v2 .. v6) migrates cleanly with the switches on: tree v7, no retired lantern, nothing lost, idempotent, retired starters get the respirit hand-off', () => {
  const T = [];
  for (const [k, v] of Object.entries(JSON.parse(rd('saves/c8-v6.json')).saves)) T.push([`c8-v6/${k}`, v]);
  for (const [k, v] of Object.entries(JSON.parse(rd('saves/c8-refund-v6.json')).saves)) T.push([`c8-refund-v6/${k}`, typeof v === 'string' ? v : JSON.stringify(v)]);
  for (const [k, v] of Object.entries(JSON.parse(rd('tree-v4-saves.json')).saves)) T.push([`tree-v4/${k}`, v.disk]);
  for (const [k, v] of Object.entries(JSON.parse(rd('meteor-hotfix/saves-v5.json')))) if (v && typeof v.disk === 'string') T.push([`meteor-v5/${k}`, v.disk]);
  T.push(['ls-659be88', JSON.parse(rd('ls-659be88.json')).dump['hollowlight:lantern:l1:save']]);
  T.push(['save-v2', rd('save-v2.json')]);
  assert.ok(T.length >= 20, `${T.length} fixtures`);
  for (const [n, text] of T) {
    const raw = JSON.parse(text);
    const r = parseSave(text);
    assert.ok(r.ok, `${n}: ${r.error}`);
    const s = r.save;
    for (const id of Object.keys(s.tree)) assert.ok(treeDef.nodes[id], `${n}: ${id} is a live lantern`);
    assert.ok(s.gold >= (raw.gold || 0) && s.shards >= (raw.shards || 0), `${n}: no currency lost (${raw.gold} -> ${s.gold})`);
    const out = JSON.stringify(serializeSave(s));
    assert.equal(decodeTreeRaw(JSON.parse(out).tree, treeDef).v, 7, `${n}: saved as tree v7`);
    const again = parseSave(out);
    assert.ok(again.ok, n);
    assert.equal(JSON.stringify(serializeSave(again.save)), out, `${n}: reload is idempotent (no second refund)`);
    const st = s.notes && s.notes.starter;
    if (st && isRetired(data, st.weapon)) assert.deepEqual(s.notes.respirit, { from: st.weapon }, `${n}: retired starter -> respirit screen`);
    else assert.equal(s.notes && s.notes.respirit, undefined, `${n}: no respirit`);
    // the run it would start: a live spirit and the hero's companion
    const hero = st && data.characters[st.hero] ? st.hero : 'wren';
    const sim = new Sim({ data, characterId: hero, seed: 1, startWeapon: st ? st.weapon : undefined });
    assert.ok(!isRetired(data, sim.weapons[0].id) && sim.companion, `${n}: starts live with a companion`);
  }
});

test('C12a the Almanac builds for a fresh and a veteran save in the shipped game (companion pages on, retired spirits resting)', () => {
  const book = almanac(defaultSave(1), data, treeDef); // no opts: the data flags decide (ON)
  assert.deepEqual(book.pets.map((p) => p.id).sort(), Object.values(data.characters).map((c) => c.companion.id).sort(), 'one companion page per hero');
  const off = almanac(defaultSave(1), dataOff, treeDefOff);
  assert.ok(Number.isInteger(book.pages.total) && book.pages.total > 0 && Number.isInteger(off.pages.total));
  assert.ok(!(off.pets && off.pets.length), 'switch-off book has no companion pages');
});
