// C11 summariser (measure only). Usage: node docs/c11-partials/summarize.mjs [arm=on] [--edge]   (--edge lists cells within 1 SE of a band edge, as "set combo bot")
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('.', import.meta.url));
const BAND = { fresh: [15, 30], mid: [30, 55], max: [65, 90] };
const arm = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'on', EDGE = process.argv.includes('--edge');
const load = (a, set) => { const f = `${D}${a}/${set}.jsonl`; return existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const sd = (a) => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)) : 0; };
const mmss = (s) => (isNaN(s) ? '-' : `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`);
const cell = (g) => { const n = g.length, w = g.filter((r) => r.win).length, p = w / n; return { n, p: p * 100, se: 100 * Math.sqrt(p * (1 - p) / n) }; };
export function stats(g, set) {
  const c = cell(g), [lo, hi] = BAND[set], d = g.filter((r) => !r.win).map((r) => r.time / 60), ev = g.filter((r) => r.evo != null).map((r) => r.evo);
  const sh = g.filter((r) => r.comp && r.dmg > 0).map((r) => r.comp.dmg / r.dmg), hps = g.filter((r) => r.hurts != null && r.time > 0).map((r) => r.hurts / r.time);
  const ab = g.filter((r) => r.dmg > 0).map((r) => (r.abil || 0) / r.dmg);
  return { ...c, lo, hi, tag: c.p < lo ? 'BELOW' : c.p > hi ? 'ABOVE' : 'in', edge: Math.abs(c.p - lo) <= c.se || Math.abs(c.p - hi) <= c.se, early: d.filter((t) => t < 5).length, earlyPct: 100 * d.filter((t) => t < 5).length / g.length,
    b: [[0, 6], [6, 8], [8, 10], [10, 12], [12, 14], [14, 99]].map(([a, z]) => d.filter((t) => t >= a && t < z).length), d614: d.length ? 100 * d.filter((t) => t >= 6 && t < 14).length / d.length : NaN,
    evo: mean(ev), evoN: ev.length, share: 100 * mean(sh), ab: 100 * mean(ab), hps: mean(hps) };
}
for (const set of ['fresh', 'mid', 'max']) {
  const R = load(arm, set); if (!R.length) continue;
  const keys = [...new Set(R.map((r) => `${r.combo}/${r.focus ? 'focus' : 'random'}`))].sort();
  if (EDGE) { for (const k of keys) { const g = R.filter((r) => `${r.combo}/${r.focus ? 'focus' : 'random'}` === k), s = stats(g, set); if (s.edge && g.length < 300) console.log(`${set} ${k.replace('/', ' ')}`); } continue; }
  console.log(`== ${arm} / ${set} (band ${BAND[set].join('-')})`);
  for (const k of keys) {
    const g = R.filter((r) => `${r.combo}/${r.focus ? 'focus' : 'random'}` === k), s = stats(g, set);
    console.log(`${k.padEnd(34)} n=${String(s.n).padStart(3)} win ${s.p.toFixed(0).padStart(3)}% +-${s.se.toFixed(1)} ${s.tag.padEnd(5)}${s.edge ? '*' : ' '} firstEvo ${mmss(s.evo)} (${s.evoN}/${s.n}) early<5:00 ${s.early} deaths <6/8/10/12/14/14+ ${s.b.join('/')} comp% ${s.share.toFixed(1)} abil% ${s.ab.toFixed(1)} hits/s ${s.hps.toFixed(3)}`);
  }
  // pooled per hero / per starter (both bots), and per-starter spread vs the median starter
  const pool = (f) => { const g = R.filter(f); return g.length ? cell(g) : null; };
  const fmt = (c) => (c ? `${c.p.toFixed(1)}+-${c.se.toFixed(1)} (n=${c.n})` : '-');
  const heroes = [...new Set(R.map((r) => r.combo.split(':')[0]))], weps = [...new Set(R.map((r) => r.combo.split(':')[1]))];
  console.log(' pooled by hero: ' + heroes.map((h) => `${h} ${fmt(pool((r) => r.combo.startsWith(h + ':')))}`).join(' | '));
  const per = weps.map((w) => ({ w, c: pool((r) => r.combo.endsWith(':' + w)) }));
  const med = [...per.map((x) => x.c.p)].sort((a, b) => a - b)[Math.floor((per.length - 1) / 2)];
  console.log(' pooled by starter (median ' + med.toFixed(1) + '): ' + per.map((x) => `${x.w} ${fmt(x.c)} [${(x.c.p - med >= 0 ? '+' : '') + (x.c.p - med).toFixed(1)}]`).join(' | '));
  console.log(' pooled all: ' + fmt(pool(() => true)));
}
