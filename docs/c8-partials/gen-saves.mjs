// Generator of tests/fixtures/saves/c8-v6.json: disk strings written by the tree content version 6 build (dev, retire switch OFF) for the
// Companions v2 C8 migration fixtures (docs/design/companions-v2.md s6). Run ONCE on the v6 data; the fixture is then frozen (never regenerate).
//   node docs/c8-partials/gen-saves.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { data, treeDef as def } from '../../tests/helpers.mjs';
import { loadTree } from '../../src/meta/treefs.mjs';
import { presetTree, creepCount } from '../../src/meta/tree.js';
import { defaultSave, serializeSave } from '../../src/save/schema.js';
import { grantStarter } from '../../src/meta/starter.js';
import { setToBits, ENTRY_KEYS } from '../../src/meta/codex.js';

if (def.treeVersion !== 6 || data.balance.retireSummons !== false) throw new Error('generate on tree version 6 with the retire switch off');
const info = loadTree(data).info;
const T0 = 1795000000000;
const base = (hero, weapon, extra = {}) => {
  const s = defaultSave(T0);
  grantStarter(s, data, info, def, hero, weapon);
  s.stats.runs = 40; s.stats.charsUsed = { [hero]: 40 }; s.stats.startWeapon = { [weapon]: 40 };
  return Object.assign(s, extra);
};
// rising-price steps as a real player would have bought them: in tree order, each node at the group's purchases so far
const withCreep = (s) => {
  const t = {};
  s.creep = {};
  for (const id of def.order) {
    if (!Object.hasOwn(s.tree, id)) continue;
    const st = creepCount(def, t, id);
    t[id] = s.tree[id];
    if (st > 0) s.creep[id] = st;
  }
  return s;
};
const disk = (s) => JSON.stringify(serializeSave(s));
const out = { _comment: 'Written by the tree content version 6 build (dev 700a62f, retire switch OFF) for tests/c8-migration.test.mjs. Frozen: never regenerate.', saves: {} };

// 1 Wren + Ghost Wolves starter, only the free heart
out.saves.f1_wolves_starter = disk(base('wren', 'ghost_wolves', { gold: 120 }));
// 2 raven starter: heart + Dive Bombers seal free
out.saves.f2_raven_starter = disk(base('elias', 'raven_flock', { gold: 75, shards: 2 }));
// 3 full veteran (Elias + Holy Orbit starter): every buyable node incl. all 36 (su_key over ma_key), rising-price steps
const vet = base('elias', 'holy_orbit', { gold: 5000, shards: 40, dawnglass: 12 });
vet.tree = { ...presetTree(def, 'full', true), ...vet.tree };
out.saves.f3_veteran = disk(withCreep(vet));
// 4 Elias + Orbit starter who never touched the summons (bought a little elsewhere)
const f4 = base('elias', 'holy_orbit', { gold: 900, shards: 3 });
for (const id of ['sp_reroll1', 'sp_ban1', 'li_vigor', 'ma_focus', 'li_reach', 'or_way1', 'or_way2']) if (def.nodes[id]) f4.tree[id] = 1;
out.saves.f4_orbit_untouched = disk(withCreep(f4));
// 9 codex + titles: the six retired evolutions read + told, both c: pages, the Friend titles earned
const f9 = base('wren', 'ghost_wolves', { gold: 10 });
const keys = ENTRY_KEYS.filter((k) => /phantom_stampede|howling_legion|dire_alpha|murder_storm|dive_bombers|spearhead|c:ghost_wolves|c:raven_flock/.test(k));
f9.codex = { v: 1, read: setToBits(keys), told: setToBits(keys) };
f9.titles = { got: ['friend_wolves', 'friend_ravens'], pick: 'friend_wolves' };
f9.stats.evolved = { phantom_stampede: 3, dive_bombers: 1 };
out.saves.f9_codex = disk(f9);
// 10 legacy pre-v2 save (no chars block; Wren most played, so the legacy seed starter was Ghost Wolves)
out.saves.f10_legacy = JSON.stringify({ version: 3, createdAt: T0, updatedAt: T0, gold: 300, shards: 1, stats: { runs: 12, charsUsed: { wren: 9, elias: 3 } }, tree: { v: 6, o: {} } });
// 12 Unbound Light owner (ma_key) with its magic ring path
const f12 = base('lucinda' in data.characters ? 'wren' : 'wren', 'spirit_bolts', { gold: 0 });
for (const id of ['ma_focus', 'ma_cast', 'ma_area', 'ma_attune', 'ma_key']) if (def.nodes[id]) f12.tree[id] = 1;
out.saves.f12_ma_key = disk(withCreep(f12));
// a wolves-starter veteran (for the free-heart rule on a big tree): every node, Wren + Ghost Wolves starter
const wv = base('wren', 'ghost_wolves', { gold: 1 });
wv.tree = { ...presetTree(def, 'full', true), ...wv.tree };
out.saves.f3b_wolves_veteran = disk(withCreep(wv));
mkdirSync('tests/fixtures/saves', { recursive: true });
writeFileSync('tests/fixtures/saves/c8-v6.json', JSON.stringify(out, null, 1) + '\n');
console.log(Object.keys(out.saves).join(' '), keys.length, f9.titles.got);
