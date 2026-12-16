import { data } from '../../tests/helpers.mjs';
import { readTreeFiles } from '../../src/meta/treefs.mjs';
import { composeTree } from '../../src/meta/treedata.js';
import { compileTree } from '../../src/meta/tree.js';
const ON = { ...data, balance: { ...data.balance, retireSummons: true } };
const c = composeTree(readTreeFiles(), ON, { retire: true });
const d = compileTree(c.live, ON);
console.log(d.treeVersion, d.list.length, Object.keys(d.retiredIds).length);
for (const id of ['gt_whirlwinds','wf_way6','rv_way5','or_way1','df_way1','ma_key','tz_marsh','tz_wind','br_satchel']) { const n=d.nodes[id]; console.log(id, n && JSON.stringify({r:n.requires,a:n.requiresAny,x:n.excludes,e:n.effects,g:n.gateAnc})); }
