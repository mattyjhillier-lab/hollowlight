// Generator of tests/fixtures/saves/c8-refund-v6.json: disk strings written by the tree content version 6 build (retire switch OFF) for the
// C8 free-heart refund fix (tests/c8-refund.test.mjs). Run ONCE on the v6 data; the fixture is then frozen (never regenerate).
//   node docs/c8-partials/gen-refund-saves.mjs
import { writeFileSync } from 'node:fs';
import { data, treeDef as def } from '../../tests/helpers.mjs';
import { buy, canBuy } from '../../src/meta/tree.js';
import { parseSave, serializeSave } from '../../src/save/schema.js';

if (def.treeVersion !== 6 || data.balance.retireSummons !== false) throw new Error('generate on tree version 6 with the retire switch off');
const T_PRE = 1792500000000; // 2026-10-20: a profile created by the pre-character-system build on main
const disk = (s) => JSON.stringify(serializeSave(s));
const load = (t) => { const r = parseSave(t); if (!r.ok) throw new Error(r.error); return r.save; };
// a pre-v2 save (no chars block, tree content version 3, Elias most played) as the old main build wrote it, first loaded by the v6 build:
// steps 4-6 run with no starter, then the legacy seed gives BOTH old run-1 hearts free and records starter Elias + Holy Orbit
const pre = { version: 3, createdAt: T_PRE, updatedAt: T_PRE + 1000, gold: 300, shards: 1, stats: { runs: 12, charsUsed: { wren: 3, elias: 9 } }, tree: { v: 3, o: {} } };
const l1 = load(JSON.stringify(pre));
if (l1.tree.gt_ghost_wolves !== 1 || l1.notes.starter.weapon !== 'holy_orbit') throw new Error('legacy seed did not give the free wolves heart');
const out = { _comment: 'Written by the tree content version 6 build (retire switch OFF) for tests/c8-refund.test.mjs. Frozen: never regenerate.', saves: {} };
out.saves.l1_legacy_orbit = disk(l1);
// the same profile later bought wolves nodes in the v6 tree (roads + lanterns), at the live v6 prices and rising-price steps
const l2 = load(disk(l1));
l2.gold = 20000;
const want = /^wf_(way|fang|bite|coat|lope|scent)/;
for (let grew = true; grew;) { grew = false; for (const id of def.order) if (want.test(id) && !l2.tree[id] && canBuy(l2, id, def, data).ok !== false && buy(l2, id, def, data).ok) grew = true; }
l2.updatedAt = T_PRE + 2000;
out.saves.l2_legacy_orbit_bought = disk(l2);
writeFileSync('tests/fixtures/saves/c8-refund-v6.json', JSON.stringify(out, null, 1) + '\n');
console.log(Object.keys(l2.tree).filter((id) => /^wf_|gt_ghost/.test(id)).join(' '), 'gold', l2.gold);
