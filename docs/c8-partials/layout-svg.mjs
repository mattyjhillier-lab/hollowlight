// C8 layout shot: the tree v7 (retire switch on) web as an SVG, retired ring holes re-laid, wind heart on the wolf/raven roads.
import { writeFileSync } from 'node:fs';
import { data } from '../../tests/helpers.mjs';
import { readTreeFiles } from '../../src/meta/treefs.mjs';
import { composeTree } from '../../src/meta/treedata.js';
import { compileTree } from '../../src/meta/tree.js';
for (const on of [false, true]) {
  const D = on ? { ...data, balance: { ...data.balance, retireSummons: true } } : data;
  const v2 = compileTree(composeTree(readTreeFiles(), D, { retire: on }).v2, D);
  const pts = v2.list.map((id) => v2.nodes[id]);
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs) - 60, y0 = Math.min(...ys) - 60, w = Math.max(...xs) - x0 + 60, h = Math.max(...ys) - y0 + 60;
  const col = (p) => (/^(ww_|gt_whirl|gt_eye|gt_gale|gt_dust)/.test(p.id) ? '#bff2d6' : p.permanent ? '#e8c46a' : p.teaser ? '#777' : p.branch === 'magic' ? '#7ff0ff' : p.branch === 'summoner' ? '#b9a2ff' : p.branch === 'light' ? '#ffd27a' : '#6fd3c5');
  const lines = v2.edges.filter((e) => e.from !== 'hub').map((e) => { const a = v2.nodes[e.from], b = v2.nodes[e.to]; return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#445" stroke-width="2"${e.any ? ' stroke-dasharray="6 6"' : ''}/>`; });
  const dots = pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${p.permanent ? 12 : 8}" fill="${col(p)}"><title>${p.id}</title></circle>`);
  writeFileSync(`docs/c8-partials/tree-${on ? 'v7-on' : 'v6-off'}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="1400" style="background:#10141c">${lines.join('')}${dots.join('')}</svg>`);
  console.log(on ? 'v7' : 'v6', v2.list.length);
}
