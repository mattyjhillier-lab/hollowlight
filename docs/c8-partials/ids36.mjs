import { data, treeDef as d } from '../../tests/helpers.mjs';
import { readFixture } from '../../scripts/tree-release.mjs';
export const WOLF = ['gt_ghost_wolves','gt_phantom_stampede','gt_dire_alpha','su_call','wf_fang','wf_bite','wf_coat','wf_maul','wf_hunt','wf_third','wf_scent','wf_bleed','wf_rend','wf_lope','wf_kindling'];
export const RAVEN = ['gt_raven_flock','gt_dive_bombers','gt_murder_storm','gt_spearhead','rv_talon','rv_quill','rv_wide','rv_glide','rv_eye','rv_watch','rv_oath','rv_wing','rv_kin','rv_beat','rv_peck','rv_kindling'];
export const RING = ['su_bond','su_pot','su_swift','su_rush','su_key'];
if ((process.argv[1] || '').endsWith('ids36.mjs')) {
const rel = readFixture().released['6'];
const all = [...WOLF, ...RAVEN, ...RING];
const groups = new Set();
let sum = 0, sh = 0;
for (const id of all) { const n = d.nodes[id]; if (!n) { console.log('MISSING', id); continue; }
  const g = d.cgroup[id]; if (g) groups.add(g);
  let gold = 0; for (let k = 1; k <= n.maxRank; k++) gold += n.cost.gold === 0 ? 0 : Math.max(10, Math.round(n.cost.gold * Math.pow(n.rankCost, k - 1) / 10) * 10);
  sum += gold; sh += n.cost.shards * n.maxRank;
  console.log(id, n.frag, n.idx, JSON.stringify(n.cost), n.maxRank, n.rankCost, g || '-', n.permanent ? 'perm' : '', n.kind, rel[id] ? 'rel' : 'NOTREL'); }
console.log('sum', sum, 'shards', sh, 'creep', d.creep);
for (const g of groups) console.log(g, d.cmembers[g].filter((x) => !all.includes(x)).join(','));
// wf/rv frag ids not in the 36
for (const f of ['wf','rv']) console.log(f, d.frags[f].ids.filter((x) => x && !all.includes(x)).join(','));
console.log('legacyIds su_call?', data.tree.legacyIds?.includes?.('su_call'));
}
