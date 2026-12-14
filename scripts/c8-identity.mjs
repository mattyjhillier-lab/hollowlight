// C8 identity probe: hashes of everything the retire switch OFF must keep byte-identical (composed tree, compiled def, fingerprints,
// and a parse -> serialize -> reload round trip of every save fixture in tests/fixtures).
//   node scripts/c8-identity.mjs --write docs/c8-partials/identity-before.json     node scripts/c8-identity.mjs --check <file>
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { pinOff } from '../tests/helpers.mjs';
const { data, treeDef } = pinOff(); // C12a: the switches ship ON; this probe is the switch-OFF identity, so it pins them off
import { readTreeFiles } from '../src/meta/treefs.mjs';
import { composeTree } from '../src/meta/treedata.js';
import { parseSave, serializeSave } from '../src/save/schema.js';
import { fingerprints } from './tree-release.mjs';

const h = (x) => createHash('sha1').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
const out = {};
const c = composeTree(readTreeFiles(), data);
out['compose.live'] = h(c.live); out['compose.v2'] = h(c.v2); out['compose.info'] = h(c.info);
out['compose.full'] = h(composeTree(readTreeFiles(), data, { unreleased: true }).live);
out.def = h(treeDef);
out.fingerprints = h(fingerprints(treeDef));
out.treeVersion = treeDef.treeVersion;
const disks = [];
const walk = (v, path) => {
  if (typeof v === 'string' && v.startsWith('{"version"')) disks.push([path, v]);
  else if (v && typeof v === 'object') {
    if (typeof v.version === 'number' && (v.stats || v.tree || v.gold !== undefined)) disks.push([path, JSON.stringify(v)]);
    for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  }
};
const files = [];
const scan = (d) => { for (const n of readdirSync(d, { withFileTypes: true })) { const p = join(d, n.name); if (n.isDirectory()) scan(p); else if (n.name.endsWith('.json')) files.push(p); } };
scan('tests/fixtures');
for (const f of files.sort()) { try { walk(JSON.parse(readFileSync(f, 'utf8')), f.split(sep).join('/')); } catch { /* not JSON */ } }
for (const [p, t] of disks) {
  const r = parseSave(t);
  if (!r.ok) { out[`save:${p}`] = `err:${r.code}`; continue; }
  const s1 = JSON.stringify(serializeSave(r.save));
  const r2 = parseSave(s1); // reload
  out[`save:${p}`] = h(s1) + (r2.ok && JSON.stringify(serializeSave(r2.save)) === s1 ? '' : ':UNSTABLE');
}
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
if (arg('--write')) writeFileSync(arg('--write'), JSON.stringify(out, null, 1) + '\n');
if (arg('--check')) {
  const want = JSON.parse(readFileSync(arg('--check'), 'utf8'));
  const bad = Object.keys(want).filter((k) => want[k] !== out[k]); // keys added since the baseline (new fixtures) are listed, not compared
  const added = Object.keys(out).filter((k) => !(k in want));
  if (added.length) console.log(`new since baseline (not compared): ${added.length}`);
  console.log(bad.length ? `DIFF ${bad.length}: ${bad.slice(0, 20).join(', ')}` : `IDENTICAL: ${Object.keys(out).length} keys (${disks.length} saves)`);
  process.exit(bad.length ? 1 : 0);
}
console.log(`${Object.keys(out).length} keys, ${disks.length} saves, treeVersion ${out.treeVersion}`);
