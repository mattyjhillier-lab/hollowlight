// C10 identity probe: everything the companions + retire switches OFF must keep byte-identical on the reading side of C10
// (the Almanac view model, the Characters page view, the results Bond beat, hero cards, the composed tree's branch blurbs, saved titles),
// over every save fixture in tests/fixtures plus a few hand-made ones.
//   node scripts/c10-identity.mjs --write docs/c10-partials/identity-before.json     node scripts/c10-identity.mjs --check <file>
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { pinOff } from '../tests/helpers.mjs';
const { data, treeDef } = pinOff(); // C12a: the switches ship ON; this probe is the switch-OFF identity, so it pins them off
import { parseSave, serializeSave } from '../src/save/schema.js';
import { almanac } from '../src/meta/codex.js';
import { charsView, bondCelebration } from '../src/ui/charcopy.js';
import { heroView } from '../src/ui/titlecopy.js';

const h = (x) => createHash('sha1').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
const plain = (b) => JSON.stringify(b, (k, v) => (v instanceof Set ? [...v].sort() : typeof v === 'function' ? undefined : v));
const out = {};
out.branches = h(treeDef.branches || null);
for (const [id, c] of Object.entries(data.characters)) out[`hero:${id}`] = h(heroView(id, c, ''));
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
// hand-made: a veteran who completed the wolf page (title) and walked all heroes at Bond 25
const vet = { version: 3, createdAt: 1700000000000, updatedAt: 1700000000000, stats: { runs: 40, wins: 20, evolved: { phantom_stampede: 2, howling_legion: 1, dire_alpha: 1, spirit_tempest: 1 }, weaponsUsed: { ghost_wolves: 30, raven_flock: 4 }, charsUsed: { wren: 30, elias: 10 } },
  chars: { wren: { xp: 99999, keep: 0, woke: true }, elias: { xp: 300, keep: 0, woke: true } }, titles: { got: ['friend_wolves'], pick: 'friend_wolves' } };
disks.push(['hand:vet', JSON.stringify(vet)]);
for (const [p, t] of disks) {
  const r = parseSave(t);
  if (!r.ok) { out[`save:${p}`] = `err:${r.code}`; continue; }
  const s = r.save;
  out[`save:${p}`] = h(JSON.stringify(serializeSave(s)));
  out[`book:${p}`] = h(plain(almanac(s, data, treeDef, {})));
  out[`chars:${p}`] = h(charsView(s, data, treeDef));
}
for (const hero of Object.keys(data.characters)) for (const [a, b] of [[0, 4], [3, 5], [9, 10], [14, 16], [24, 25]]) out[`beat:${hero}:${a}-${b}`] = h(bondCelebration({ hero, from: a, to: b, gain: 50 }, data));
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
if (arg('--write')) writeFileSync(arg('--write'), JSON.stringify(out, null, 1) + '\n');
if (arg('--check')) {
  const want = JSON.parse(readFileSync(arg('--check'), 'utf8'));
  const bad = Object.keys(want).filter((k) => want[k] !== out[k]);
  console.log(bad.length ? `DIFF ${bad.length}: ${bad.slice(0, 20).join(', ')}` : `IDENTICAL: ${Object.keys(out).length} keys (${disks.length} saves)`);
  process.exit(bad.length ? 1 : 0);
}
console.log(`${Object.keys(out).length} keys, ${disks.length} saves`);
