// C11: share of runs dying before 5:00, per starter, for a list of jsonl files. Usage: node docs/c11-partials/early.mjs <file.jsonl>...
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const R = readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const by = {}; for (const r of R) { const w = r.combo.split(':')[1]; (by[w] ||= [0, 0])[0]++; if (!r.win && r.time < 300) by[w][1]++; }
  const e = R.filter((r) => !r.win && r.time < 300).length;
  console.log(`${f}: n=${R.length} early<5:00 ${(100 * e / R.length).toFixed(1)}% | ` + Object.entries(by).map(([w, [n, k]]) => `${w} ${(100 * k / n).toFixed(1)}%`).join(' '));
}
