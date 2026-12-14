// Companions v2 C7 RETIRE SWITCH (docs/design/companions-v2.md section 1; LOCKED C7 row). Flag balance.retireSummons ships OFF (Matt feel-tests
// the companions first); ?retire=1 = a debug run. OFF must be byte-identical to dev before C7 (96 traces recorded at 8aaf87a).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pinOff, data as shipped } from './helpers.mjs';
// C12a: Update B ships ON; this file's `data` / `treeDef` are pinned to both switches OFF (the 96 traces were recorded with them off; ON = the flag flipped on that data)
const { data, treeDef } = pinOff();
import { Sim } from '../src/sim/Sim.js';
import { retireOn, retireView, retiredIds, kindredOf, isRetired } from '../src/sim/retire.js';
import { retireTrace, fullTree, R_HEROES, R_STARTS, R_SEEDS } from './retire-trace.mjs';

const FIX = JSON.parse(readFileSync(new URL('./fixtures/retire-off-hashes.json', import.meta.url), 'utf8'));
const FULL = fullTree(data, treeDef);

test('C7 flag OFF: byte-identical traces to dev before C7 (tree none/full x companion off/on x 3 heroes x 4 starts x 2 seeds)', () => {
  assert.equal(data.balance.retireSummons, false, 'pinned off');
  assert.equal(shipped.balance.retireSummons, true, 'C12a: the retire switch ships ON (Matt delegated 2026-12-12)');
  assert.equal(retireOn(shipped.balance), true);
  let n = 0;
  for (const tn of ['none', 'full']) for (const comp of [false, true]) for (const h of R_HEROES) for (const w of R_STARTS) for (const s of R_SEEDS) {
    const key = `${tn}/${comp ? 'c1' : 'c0'}/${h}/${w || 'kindred'}/${s}`;
    assert.equal(retireTrace(data, tn === 'full' ? FULL : null, h, w, s, { companion: comp }).hash, FIX.hashes[key], key);
    n++;
  }
  assert.equal(n, Object.keys(FIX.hashes).length);
});

const ON = { ...data, balance: { ...data.balance, retireSummons: true } }; // the data flag flipped (as at the future default-on)
const RETIRED_W = ['ghost_wolves', 'raven_flock'];
const RETIRED_E = ['phantom_stampede', 'howling_legion', 'dire_alpha', 'murder_storm', 'dive_bombers', 'spearhead'];

test('C7 data: exactly 2 weapons + 6 evolutions retired; Wren kindred after retire = spirit_bolts; switch strict', () => {
  assert.deepEqual(retiredIds(data), [...RETIRED_W, ...RETIRED_E]);
  assert.equal(kindredOf(data, data.characters.wren, false), 'ghost_wolves');
  assert.equal(kindredOf(data, data.characters.wren, true), 'spirit_bolts');
  assert.equal(kindredOf(data, data.characters.elias, true), 'holy_orbit');
  assert.equal(kindredOf(data, data.characters.hearthwarden, true), 'dragonfire_meteor');
  assert.equal(retireOn(data.balance), false);
  assert.equal(retireOn(data.balance, true), true);
  assert.equal(retireOn(ON.balance), true);
  assert.equal(retireOn(ON.balance, false), false);
  for (const v of ['1', 1, 'true', null]) assert.equal(retireOn(data.balance, v), false, String(v));
  const V = retireView(data);
  assert.equal(retireView(data), V, 'cached');
  for (const id of RETIRED_W) assert.equal(Object.hasOwn(V.weapons, id), false);
  for (const id of RETIRED_E) assert.equal(Object.hasOwn(V.evolutions, id), false);
  assert.ok(Object.hasOwn(data.weapons, 'ghost_wolves'), 'the data itself is untouched (codex pages, Mara later)');
  assert.equal(V.enemies, data.enemies);
});

test('C7 starter list: switch on = the 4 magic weapons only; a retired heart is never granted', async () => {
  const { starterPool, grantStarter, resolveStart } = await import('../src/meta/starter.js');
  const { treeInfo } = { treeInfo: (await import('../src/meta/treefs.mjs')).loadTree(data).info };
  assert.deepEqual(starterPool(data).weapons, ['ghost_wolves', 'raven_flock', 'spirit_bolts', 'chain_lightning', 'holy_orbit', 'dragonfire_meteor']);
  assert.deepEqual(starterPool(ON).weapons, ['spirit_bolts', 'chain_lightning', 'holy_orbit', 'dragonfire_meteor', 'whirlwinds']); // W: Whirlwinds joins the magic starters with the switch on
  const s1 = {}, s2 = {};
  assert.equal(grantStarter(s1, data, treeInfo, treeDef, 'wren', 'ghost_wolves'), true);
  assert.equal(grantStarter(s2, ON, treeInfo, treeDef, 'wren', 'ghost_wolves'), false);
  assert.equal(s2.tree, undefined);
  // run-start resolution: OFF = today's rule; ON = never a retired start, a retired loadout falls back to the kindred
  assert.equal(resolveStart(data, ['ghost_wolves', 'holy_orbit'], [null, 'ghost_wolves'], 'wren', false), 'ghost_wolves');
  assert.equal(resolveStart(data, ['ghost_wolves', 'holy_orbit'], [null, 'ghost_wolves'], 'wren', true), 'spirit_bolts');
  assert.equal(resolveStart(data, ['ghost_wolves', 'holy_orbit'], ['holy_orbit'], 'wren', true), 'holy_orbit');
  assert.equal(resolveStart(data, ['ghost_wolves'], [null], 'elias', false), 'ghost_wolves');
  assert.equal(resolveStart(data, ['ghost_wolves'], [null], 'elias', true), 'holy_orbit');
});

test('C7 switch on: a retired start falls back to the kindred; retired cards / gold cards / grants never appear', () => {
  for (const [hero, w, want] of [['wren', 'ghost_wolves', 'spirit_bolts'], ['wren', null, 'spirit_bolts'], ['elias', 'raven_flock', 'holy_orbit'], ['wren', 'chain_lightning', 'chain_lightning']]) {
    const sim = new Sim({ data, characterId: hero, seed: 1, startWeapon: w, retire: true });
    assert.equal(sim.startWeapon, want, `${hero}/${w}`);
    assert.deepEqual(sim.weapons.map((x) => x.id), [want]);
    assert.equal(sim.debugGrant('ghost_wolves', { power: 5 }), null);
    assert.equal(sim.debugGrant('raven_flock'), null);
    assert.equal(sim.weapons.length, 1);
  }
  const off = new Sim({ data, characterId: 'wren', seed: 1, startWeapon: null });
  assert.equal(off.startWeapon, 'ghost_wolves', 'OFF: Wren still starts with her wolves');
  // full tree (every gate open, incl. the wolf/raven hearts and evolutions), god mode: 6 runs x 360 s, every offer scanned
  const bad = new Set([...RETIRED_W.map((id) => `w:${id}`), ...RETIRED_W.map((id) => `v:${id}`)]);
  let offers = 0, golds = 0;
  for (const [hero, seed] of [['wren', 1], ['wren', 5], ['elias', 2], ['elias', 9], ['hearthwarden', 3], ['wren', 8]]) {
    const sim = new Sim({ data, characterId: hero, seed, tree: FULL, retire: true, godMode: true });
    let f = 0;
    while ((sim.state === 'running' || sim.state === 'levelup') && sim.time < 360) {
      if (sim.state === 'levelup') {
        offers++;
        for (const c of [...sim.offer.cards, ...sim.offer.gold]) {
          assert.ok(!bad.has(c.key), `offered ${c.key}`);
          if (c.weaponId) assert.ok(!RETIRED_W.includes(c.weaponId), c.key);
          if (c.evoId) assert.ok(!RETIRED_E.includes(c.evoId), c.key);
        }
        golds += sim.offer.gold.length;
        const c = sim.offer.gold[0] || sim.offer.cards.find((x) => x.kind === 'stat' && x.weaponId === sim.weapons[0].id) || sim.offer.cards[f % Math.max(1, sim.offer.cards.length)];
        if (!c || !sim.pickCard(c.key)) break;
        continue;
      }
      f++;
      sim.step(1 / 60, { x: Math.cos(f * 0.01), y: Math.sin(f * 0.007), ability: true });
    }
    for (const w of sim.weapons) { assert.ok(!RETIRED_W.includes(w.id)); assert.ok(!RETIRED_E.includes(w.evo)); }
  }
  assert.ok(offers > 30 && golds > 0, `offers ${offers} golds ${golds}`);
});

test('C7 run-start offers (Kindred Start / Favoured Spirit) never name a retired weapon', async () => {
  const { startOffer } = await import('../src/sim/cards.js');
  const sim = new Sim({ data, characterId: 'wren', seed: 4, tree: FULL, retire: true });
  const c = sim.cardCtx;
  assert.ok(c.unlockedWeapons.has('ghost_wolves'), 'the full tree does unlock the wolves (so the filter is what keeps them out)');
  for (const kind of ['kindred', 'favour']) for (let i = 0; i < 20; i++) {
    const r = { next: ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(i + 1) }; r.shuffle = (a) => a;
    for (const card of startOffer(c, r, kind)) assert.ok(!RETIRED_W.includes(card.weaponId), `${kind} ${card.key}`);
  }
});

test('C7 Kindled Spirits: switch on + no companion = out of the pool; with a companion it boosts companion damage only', () => {
  const noComp = new Sim({ data, characterId: 'wren', seed: 1, retire: true });
  assert.ok(noComp.blessDef && !Object.hasOwn(noComp.blessDef.items, 'kindled_spirits'));
  const offSim = new Sim({ data, characterId: 'wren', seed: 1 });
  assert.ok(Object.hasOwn(offSim.blessDef.items, 'kindled_spirits'), 'OFF: still in the pool');
  assert.ok(Object.hasOwn(data.blessings.items, 'kindled_spirits'), 'shared data untouched');
  // with a companion: Howie's bite x (1 + 2% x rank); weapons are magic, so the weapon multiplier ignores it
  const hit = (retire, rank) => {
    const sim = new Sim({ data, characterId: 'wren', seed: 1, startWeapon: 'spirit_bolts', companion: true, retire });
    if (rank) sim.setBlessRank('kindled_spirits', rank);
    sim.updateSpawns = () => {}; sim.enemies = [];
    const p = sim.player, e = sim.spawnEnemy('wolf', p.x + 30, p.y); e.speed = 0; e.hp = e.maxHp = 1e6;
    sim.grid.clear(); sim.grid.insert(e);
    const C = sim.companion; C.t = 0; C.target = e; C.x = e.x; C.y = e.y;
    const before = e.hp;
    for (let i = 0; i < 240 && C.bites === 0; i++) sim.step(1 / 60, { x: 0, y: 0 });
    return { dmg: before - e.hp, bites: C.bites, wpn: sim.dmgMult(sim.weapons[0]) };
  };
  const a = hit(true, 0), b = hit(true, 3), c = hit(undefined, 3);
  assert.ok(a.bites > 0 && b.bites > 0);
  assert.equal(a.wpn, b.wpn, 'magic weapons never read Kindled Spirits');
  assert.ok(Math.abs(c.dmg - a.dmg) < 1e-9 || c.dmg <= a.dmg * 1.001, 'OFF: Kindled does not touch the companion');
  assert.ok(b.dmg > a.dmg * 1.04, `ON: bite ${a.dmg} -> ${b.dmg} with rank 3`);
});

test('C7 statuses: switch on = Bleed and Mark ownerless (like Pin); no LIVE node targets an ownerless status', async () => {
  const { STATUSES, statusTable } = await import('../src/meta/status.js');
  assert.equal(statusTable(false), STATUSES);
  assert.equal(STATUSES.bleed.owner, 'ghost_wolves', 'OFF: unchanged');
  const S = statusTable(true);
  assert.equal(S.bleed.owner, null); assert.equal(S.mark.owner, null); assert.equal(S.pin.owner, null);
  assert.equal(S.burn.owner, 'holy_orbit'); assert.deepEqual(S.burn.also, ['dragonfire_meteor']);
  // validator: a node is live under the switch unless it sits in a retired weapon's cluster (those retire with the cluster in tree v6, C8)
  const live = [], parked = [];
  for (const n of Object.values(treeDef.nodes)) for (const e of n.effects || []) {
    if (!e || typeof e !== 'object' || e.status === undefined) continue;
    const ownerless = !Object.hasOwn(S, e.status) || S[e.status].owner === null;
    if (!ownerless) continue;
    (n.cluster && isRetired(data, n.cluster) ? parked : live).push(n.id);
  }
  assert.deepEqual(live, [], `live nodes targeting an ownerless status: ${live.join(', ')}`);
  assert.ok(parked.length > 0, 'the wolf/raven status nodes are found (C8 removes them)');
});

test('C7 tree landmark: switch on = h:wren leaves the wolves and sits by c:spirit_bolts; off = unchanged', async () => {
  const { loadTree } = await import('../src/meta/treefs.mjs');
  const at = (d) => { const R = loadTree(d).info.regions, c = (id) => R.find((r) => r.id === id).centre, dist = (a, b) => Math.hypot(c(a)[0] - c(b)[0], c(a)[1] - c(b)[1]); return { wren: c('h:wren'), wolves: dist('h:wren', 'c:ghost_wolves'), bolts: dist('h:wren', 'c:spirit_bolts') }; };
  const off = at(data), on = at(ON);
  assert.ok(off.wolves < off.bolts);
  assert.ok(on.bolts < on.wolves && on.bolts < 900, `bolts ${on.bolts}`);
  assert.deepEqual(at(data).wren, off.wren);
});

test('C7 legacy seed (review S9): switch on = starter is the new kindred and Wolves leave the old run-1 pool', async () => {
  const { legacySeed } = await import('../src/save/chars.js');
  const stats = { charsUsed: { wren: 5, elias: 1 } };
  const a = legacySeed(stats, data), b = legacySeed(stats, ON);
  assert.deepEqual(a.starter, { hero: 'wren', weapon: 'ghost_wolves' }); assert.deepEqual(a.weapons, ['ghost_wolves', 'holy_orbit']);
  assert.deepEqual(b.starter, { hero: 'wren', weapon: 'spirit_bolts' }); assert.deepEqual(b.weapons, ['holy_orbit']);
});

test('C7 persistence: a save naming ghost_wolves (starter, loadout, history) loads unchanged with the switch off AND on, and its run starts', async () => {
  const { sanitize, setTreeDef } = await import('../src/save/schema.js');
  const { resolveStart, startableWeapons } = await import('../src/meta/starter.js');
  const raw = { version: 2, chars: { wren: { xp: 40, keep: 0, woke: true } }, notes: { starter: { hero: 'wren', weapon: 'ghost_wolves' }, loadout: { hero: 'wren', weapon: 'ghost_wolves' } }, stats: { runs: 3, startWeapon: { ghost_wolves: 3 }, charsUsed: { wren: 3 } }, tree: {} };
  const outs = [];
  try {
    for (const d of [data, ON]) {
      setTreeDef(treeDef, d);
      const s = sanitize(JSON.parse(JSON.stringify(raw)));
      assert.deepEqual(s.notes.starter, { hero: 'wren', weapon: 'ghost_wolves' });
      assert.deepEqual(s.notes.loadout, { hero: 'wren', weapon: 'ghost_wolves' });
      assert.equal(s.stats.startWeapon.ghost_wolves, 3, 'history kept');
      const again = sanitize(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(again.notes, s.notes, 'reload: idempotent');
      const R = retireOn(d.balance);
      const sw = resolveStart(d, startableWeapons(d, treeDef, s.tree), [null, s.notes.loadout.weapon, s.notes.loadout.weapon], 'wren', R);
      const sim = new Sim({ data: d, characterId: 'wren', seed: 3, startWeapon: sw });
      for (let i = 0; i < 600 && sim.state === 'running'; i++) sim.step(1 / 60, { x: 1, y: 0 });
      outs.push(sim.weapons[0].id);
    }
  } finally { setTreeDef(treeDef, data); }
  assert.deepEqual(outs, ['ghost_wolves', 'spirit_bolts']);
});

test('?retire param: only =1 turns it on; it is a debug run; app wiring present', async () => {
  const { parseParams } = await import('../src/params.js');
  assert.equal(parseParams('?retire=1').retire, true);
  assert.equal(parseParams('?retire=0').retire, false, 'C12a: =0 forces the switch off (old-game checks)');
  for (const q of ['', '?retire=', '?retire=true', '?retire=<b>', '?retire=11', '?retire=__proto__']) assert.equal(parseParams(q).retire, null, q);
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/typeof p\.companion === 'boolean' \|\| typeof p\.retire === 'boolean' \|\|/.test(app), 'isDebugRun covers ?retire=1 and =0');
  assert.ok(/retire: typeof p\.retire === 'boolean' \? p\.retire : undefined/.test(app), 'the Sim gets the run switch (strict boolean)');
  assert.ok(/is retired \(Companions C7 retire switch on\); ignored/.test(app), '?grant= of a retired id is ignored with a warning');
});
