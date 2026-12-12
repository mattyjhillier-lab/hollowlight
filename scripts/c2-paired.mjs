// Companions C2 balance: PAIRED on/off sweep (same seed, companion OFF vs ON), fresh Twilight starters (GATES=starter META=none), BOND from env
// (default 0), random + focus bots, ability + blessings on, sites off: the companions-v2.md section 3 budget rule.
// Resumable: every finished pair is appended at once to docs/c2-partials/<tag>.jsonl; re-run the same command to resume.
// Usage: node scripts/c2-paired.mjs <tag> <seeds> <hero:weapon,...> [workers=9]
//        node scripts/c2-paired.mjs --sum <tag>
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { appendFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';

// PARTIALS=c3-partials (C3 Flambe etc.) picks the docs folder; default c2-partials (Howie).
const PART = /^c[0-9]{1,2}-partials$/.test(process.env.PARTIALS || '') ? process.env.PARTIALS : 'c2-partials';
const OUT = fileURLToPath(new URL(`../docs/${PART}`, import.meta.url));
const TAG_RE = /^[a-z0-9_-]{1,40}$/;
const parse = (l) => { try { return JSON.parse(l); } catch { return null; } }; // a line cut by a shutdown is skipped (that pair re-runs)
const rows = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(parse).filter(Boolean) : []);
const pct = (x) => (100 * x).toFixed(1);

function summary(tag) {
  const R = rows(`${OUT}/${tag}.jsonl`);
  if (!R.length) { console.log('no rows'); return; }
  const groups = { all: R, random: R.filter((r) => !r.focus), focus: R.filter((r) => r.focus) };
  for (const c of [...new Set(R.map((r) => r.combo))].sort()) groups[c] = R.filter((r) => r.combo === c);
  console.log(`== ${tag}: paired companion OFF vs ON (same seed), fresh Twilight, ${R.length} pairs`);
  for (const [k, g] of Object.entries(groups)) {
    const n = g.length, off = g.reduce((a, r) => a + r.off.win, 0) / n, on = g.reduce((a, r) => a + r.on.win, 0) / n;
    const d = g.map((r) => r.on.win - r.off.win), md = d.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(d.reduce((a, b) => a + (b - md) ** 2, 0) / Math.max(1, n - 1));
    const se = sd / Math.sqrt(n);
    const share = g.reduce((a, r) => a + r.on.cdmg, 0) / g.reduce((a, r) => a + r.on.dmg, 0);
    const shares = g.map((r) => r.on.cdmg / Math.max(1, r.on.dmg)), ms = shares.reduce((a, b) => a + b, 0) / n;
    const early = (s) => g.filter((r) => !r[s].win && r[s].time < 300).length;
    const tOff = g.reduce((a, r) => a + r.off.time, 0) / n, tOn = g.reduce((a, r) => a + r.on.time, 0) / n;
    console.log(`${k.padEnd(24)} n=${String(n).padStart(3)} win off ${pct(off).padStart(5)}% on ${pct(on).padStart(5)}%  delta ${md >= 0 ? '+' : ''}${pct(md)} +-${pct(se)} (paired SE)  ${Math.abs(md) <= se ? 'WITHIN NOISE' : md > 0 ? 'ABOVE noise' : 'below noise'}  ${g[0].on.abs !== undefined && g.some((r) => r.on.abs > 0) ? `absorbed/run ${(g.reduce((a, r) => a + r.on.abs, 0) / n).toFixed(1)} HP saved/run ${(g.reduce((a, r) => a + r.on.saved, 0) / n).toFixed(0)} ring feeds/run ${(g.reduce((a, r) => a + r.on.feeds, 0) / n).toFixed(1)}` : g.some((r) => r.on.spits > 0) ? `Ophimber share ${pct(share)}% (mean/run ${pct(ms)}%)  spits/run ${(g.reduce((a, r) => a + r.on.spits, 0) / n).toFixed(0)} patch ticks/run ${(g.reduce((a, r) => a + r.on.ticks, 0) / n).toFixed(0)}  ability share ${pct(g.reduce((a, r) => a + (r.on.adm || 0), 0) / g.reduce((a, r) => a + r.on.dmg, 0))}%` : `Howie share ${pct(share)}% (mean/run ${pct(ms)}%)  bites/run ${(g.reduce((a, r) => a + r.on.bites, 0) / n).toFixed(0)} dash ${(g.reduce((a, r) => a + r.on.dash, 0) / n).toFixed(1)}`}  avg time ${(tOff / 60).toFixed(2)}->${(tOn / 60).toFixed(2)} min  deaths<5:00 ${early('off')}->${early('on')}`);
  }
}

if (!isMainThread) {
  const { playRun } = await import('./bot.mjs');
  const one = (r) => ({ win: r.outcome === 'victory' ? 1 : 0, time: Math.round(r.time), dmg: Math.round(r.dmg), cdmg: r.comp ? Math.round(r.comp.dmg) : 0, bites: r.comp ? r.comp.bites : 0, dash: r.comp ? r.comp.dash : 0, abs: r.comp ? r.comp.absorbed : 0, saved: r.comp ? Math.round(r.comp.saved) : 0, feeds: r.comp ? r.comp.feeds : 0, spits: r.comp ? r.comp.spits || 0 : 0, ticks: r.comp ? r.comp.ticks || 0 : 0, adm: Math.round(r.abilityDmg || 0), hpLost: Math.round(r.hpLost || 0), lvl: r.level, evo: r.marks.evo ?? null });
  for (const sd of workerData.seeds) {
    const k = `${workerData.combo}/${workerData.focus}/${sd}`, prev = workerData.offRows[k]; // OFF_FROM=<tag>: reuse that sweep's OFF run (companion off = byte-identical, so the same result)
    const off = prev ? null : playRun(workerData.hero, sd, { weapon: workerData.weapon, companion: false });
    const on = playRun(workerData.hero, sd, { weapon: workerData.weapon, companion: true });
    appendFileSync(workerData.file, JSON.stringify({ combo: workerData.combo, focus: workerData.focus, seed: sd, off: prev || one(off), on: one(on) }) + '\n');
    parentPort.postMessage(sd);
  }
} else if (process.argv[2] === '--sum') {
  if (!TAG_RE.test(process.argv[3] || '')) throw new Error('tag: a-z 0-9 _ - only');
  summary(process.argv[3]);
} else {
  const [tag, N, combos, W = '9'] = process.argv.slice(2);
  if (!TAG_RE.test(tag || '')) throw new Error('tag: a-z 0-9 _ - only');
  const workers = Math.max(1, Math.min(9, Number(W) || 9));
  mkdirSync(OUT, { recursive: true });
  const offFrom = TAG_RE.test(process.env.OFF_FROM || '') ? process.env.OFF_FROM : null, offRows = {};
  if (offFrom) for (const r of rows(`${OUT}/${offFrom}.jsonl`)) offRows[`${r.combo}/${r.focus}/${r.seed}`] = r.off;
  const file = `${OUT}/${tag}.jsonl`, done = new Set(rows(file).map((r) => `${r.combo}/${r.focus}/${r.seed}`)), jobs = [];
  for (const combo of combos.split(',')) for (const focus of [0, 1]) {
    const ss = [];
    for (let s = 1; s <= Number(N); s++) if (!done.has(`${combo}/${focus}/${s}`)) ss.push(s);
    for (let k = 0; k < ss.length; k += 5) jobs.push({ combo, focus, seeds: ss.slice(k, k + 5) });
  }
  console.log(`${tag}: ${done.size} done, ${jobs.reduce((a, j) => a + j.seeds.length, 0)} to run, ${workers} workers`);
  let next = 0;
  const lane = async () => { while (next < jobs.length) { const j = jobs[next++], [hero, weapon] = j.combo.split(':'); await new Promise((res, rej) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { offRows, hero, weapon, combo: j.combo, seeds: j.seeds, focus: j.focus, file }, env: { ...process.env, GATES: 'starter', META: 'none', BOND: process.env.BOND || '0', TIER: 'normal', WEAPON: '', PREFER_W: '', ABILITY: '', BLESS: '', SITES: '', COMPANION: '', TREE_UNRELEASED: '', FOCUS: String(j.focus) } }); w.on('exit', res); w.on('error', rej); }); } };
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length || 1) }, lane));
  summary(tag);
}
