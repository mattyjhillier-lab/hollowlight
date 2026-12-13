const fs = require('fs');
function edit(f, pairs) {
  let t = fs.readFileSync(f, 'utf8'); const crlf = t.includes('\r\n'); if (crlf) t = t.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { if (t.split(a).length !== 2) throw new Error(`${f}: miss ${a.slice(0, 80)}`); t = t.replace(a, b); }
  fs.writeFileSync(f, crlf ? t.replace(/\n/g, '\r\n') : t);
}
module.exports = edit;
if (require.main === module) {
edit('src/meta/treedata.js', [
 ["  ensure(Number.isInteger(R.version) && R.version === core.version + 1, 'retireSummons.version must be core.version + 1');", "  ensure(Number.isInteger(R.version) && R.version >= 4 && R.version <= 99, 'retireSummons.version'); // = core.version + 1 for the real data (tests/c8-tree.test.mjs)"],
 ["  const prefixes = new Set(['core', ...R.clusters.map((w) => clusters[w].prefix)]);\n", ''],
 ["!BAD_KEYS.has(t.id) && prefixes.has(t.frag) && Number.isInteger", "!BAD_KEYS.has(t.id) && typeof t.frag === 'string' && PREFIX_RE.test(t.frag) && !BAD_KEYS.has(t.frag) && Number.isInteger"],
 ["'retireSummons.retired entries are tombstones {id, frag, idx} of core or a retired constellation'", "'retireSummons.retired entries are tombstones {id, frag, idx}'"],
 ["  if (RS && withRetire) {\n    const gone", "  if (RS && withRetire) {\n    ensure(RS.version > core.version, 'retireSummons.version must be above core.version');\n    for (const t of RS.retired) ensure(t.frag === 'core' || RS.clusters.some((w) => own(clusters, w) && clusters[w].prefix === t.frag), `retireSummons.retired: ${t.id} must be a core lantern or one of a retired constellation`);\n    const gone"],
]);
edit('tests/treedata.test.mjs', [["assert.deepEqual(Object.keys(TREE_STEPS), ['3', '4', '5', '6']);", "assert.deepEqual(Object.keys(TREE_STEPS), ['3', '4', '5', '6', '7']); // 7 = Companions v2 C8 retireSummons (composed only with the retire switch)"]]);
edit('tests/treerelease.test.mjs', [['releaseProblems(fx, now, v + 1, TREE_STEPS).join', 'releaseProblems(fx, now, v + 2, TREE_STEPS).join'], ['// bump above the release', '// bump above the release (v + 2: step v + 1 = 7 exists since C8)']]);
}
