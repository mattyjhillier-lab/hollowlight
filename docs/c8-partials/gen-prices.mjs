// one-off generator of src/meta/migrations/tree-v7.prices.js from the RELEASED tree content version 6 (switch off). Kept for provenance.
import { writeFileSync } from 'node:fs';
import { treeDef as d } from '../../tests/helpers.mjs';
import { WOLF, RAVEN, RING } from './ids36.mjs';
if (d.treeVersion !== 6) throw new Error('run on tree version 6 (switch off)');
const all = [...WOLF, ...RAVEN, ...RING];
const rows = all.map((id) => { const n = d.nodes[id]; const g = d.cgroup[id]; return `  ${id}: { g: ${n.cost.gold}, s: ${n.cost.shards || 0}, ${n.cost.glass ? `gl: ${n.cost.glass}, ` : ''}m: ${n.maxRank}, c: ${n.rankCost}${g ? `, grp: ${JSON.stringify(g)}` : ''} },`; });
const ids = [...d.list, ...d.pendingList, ...Object.keys(d.retiredIds)].sort();
const out = `// FROZEN price table of the released tree content version 6 (the 36 ids the Companions v2 C8 step retires; generated from tree version 6 on
// 2026-12-13 by docs/c8-partials/gen-prices.mjs). Used ONLY by the tree-v7 'retireSummons' migration. Never edit, never read live data.
// g/s/gl = gold/shards/Dawnglass per rank at rank 1, m = max rank, c = rank cost multiplier, grp = rising-price group (absent = flat price).
// Every rising-price group named here holds ONLY retired ids (checked at generation), so the steps bound needs no other id.
export const PRICES_V6 = Object.freeze({
${rows.join('\n')}
});
export const CREEP_V6 = ${d.creep};
// FROZEN: every id a tree content version 6 save can hold (live, inert and tombstoned ids of version 6). A tree that owns anything else was
// written by version 7 or later: its stamp was forged down, so the step does NOT refund again.
export const V6_IDS = Object.freeze(new Set(${JSON.stringify(ids)}));
`;
for (const id of all) { const g = d.cgroup[id]; if (g && d.cmembers[g].some((x) => !all.includes(x))) throw new Error(`group ${g} has live members`); }
writeFileSync('src/meta/migrations/tree-v7.prices.js', out);
console.log(all.length, ids.length);
