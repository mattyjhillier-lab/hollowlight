// Companions C6 balance: the BUDGET RULE (docs/design/companions-v2.md 3), three runs per seed, same seed:
//   A = today's game (companions OFF: Bond damage row at that level), B = companions ON but no companion (Bond rewired: no damage row, no pet),
//   C = companions ON (pet + its Bond steps + `companion` notches).
//   delta_companion = C - B, delta_damageRow = A - B; rule: delta_companion <= delta_damageRow + 1 SE  <=>  C - A <= SE(C - A) (paired).
// Tier per Bond level: 0 = fresh (GATES=starter META=none), 10 = mid (GATES=preset META=half), 25 = max (GATES=preset META=full). Twilight,
// random + focus bots, ability + blessings on, sites off. Resumable: each finished seed is appended to docs/c6-partials/<tag>.jsonl at once.
// AB_FROM=<tag> reuses that sweep's A and B runs (same seeds; they never read the companion data), so a tuning variant only runs C.
// Usage: node scripts/c6-budget.mjs <tag> <bond 0|10|25> <seeds> <hero:weapon,...> [workers=9]     (COMP_PATCH env = bot.mjs tuning probe)
//        node scripts/c6-budget.mjs --sum <tag>
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { appendFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';

const OUT = fileURLToPath(new URL('../docs/c6-partials', import.meta.url));
const TAG_RE = /^[a-z0-9_-]{1,40}$/;
const TIERS = { 0: { GATES: 'starter', META: 'none' }, 10: { GATES: 'preset', META: 'half' }, 25: { GATES: 'preset', META: 'full' } };
const parse = (l) => { try { return JSON.parse(l); } catch { return null; } }; // a line cut by a shutdown is skipped (that seed re-runs)
const rows = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(parse).filter(Boolean) : []);
const pct = (x) => (100 * x).toFixed(1);
const sgn = (x) => (x >= 0 ? '+' : '') + pct(x);
function paired(g, a, b) { // mean and SE of win(a) - win(b) over the same seeds
  const n = g.length, d = g.map((r) => r[a].win - r[b].win), m = d.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, n - 1));
  return { m, se: sd / Math.sqrt(n) };
}

function summary(tag) {
  const R = rows(`${OUT}/${tag}.jsonl`);
  if (!R.length) { console.log('no rows'); return; }
  const groups = { all: R, random: R.filter((r) => !r.focus), focus: R.filter((r) => r.focus) };
  for (const c of [...new Set(R.map((r) => r.combo))].sort()) groups[c] = R.filter((r) => r.combo === c);
  console.log(`== ${tag}: BOND=${R[0].bond} (${JSON.stringify(TIERS[R[0].bond])}), ${R.length} seeds x 3 runs (A today / B no pet no damage row / C companion)`);
  for (const [k, g] of Object.entries(groups)) {
    const n = g.length, w = (c) => g.reduce((s, r) => s + r[c].win, 0) / n;
    const dc = paired(g, 'C', 'B'), dr = paired(g, 'A', 'B'), ca = paired(g, 'C', 'A');
    const verdict = ca.m <= ca.se ? 'HOLDS' : 'OVER';
    const sum = (f) => g.reduce((s, r) => s + (r.C[f] || 0), 0);
    const share = (sum('cdmg') + sum('cmarkUp')) / Math.max(1, sum('dmg'));
    const early = (c) => g.filter((r) => !r[c].win && r[c].time < 300).length;
    const per = (f, d = 1) => (sum(f) / n).toFixed(d);
    const job = g[0].C.job;
    const extra = job === 'wick' ? `absorbed/run ${per('abs')} HP saved/run ${per('saved', 0)} healed/run ${per('healed', 0)} pushed/run ${per('pushed')} relights/run ${per('relights')}`
      : job === 'ember' ? `Ophimber share ${pct(share)}% (burn+sparks incl.)  burns/run ${per('burns', 0)} spark hits/run ${per('sparkHits', 0)}`
        : `Howie share ${pct(share)}% (mark uplift ${pct(sum('cmarkUp') / Math.max(1, sum('dmg')))}%)  fetches/run ${per('fetches', 0)} paw s/run ${per('pawT', 0)} howls ${per('howled', 2)} held ${per('howlHeld')}`;
    console.log(`${k.padEnd(26)} n=${String(n).padStart(3)} win A ${pct(w('A')).padStart(5)} B ${pct(w('B')).padStart(5)} C ${pct(w('C')).padStart(5)} | dComp ${sgn(dc.m)} +-${pct(dc.se)} dRow ${sgn(dr.m)} +-${pct(dr.se)} | C-A ${sgn(ca.m)} +-${pct(ca.se)} ${verdict} | ${extra} | deaths<5:00 A${early('A')} C${early('C')} time C ${(g.reduce((s, r) => s + r.C.time, 0) / n / 60).toFixed(2)}m`);
  }
}

if (!isMainThread) {
  const { playRun } = await import('./bot.mjs');
  const one = (r) => { const c = r.comp || {}; return { win: r.outcome === 'victory' ? 1 : 0, time: Math.round(r.time), dmg: Math.round(r.dmg), job: c.id ? ({ howie: 'tracker', flambe: 'wick', ophimber: 'ember' })[c.id] || c.id : null, cdmg: Math.round(c.dmg || 0), cmarkUp: Math.round(c.cmarkUp || 0), bites: c.bites || 0, abs: c.absorbed || 0, saved: Math.round(c.saved || 0), healed: Math.round(c.healed || 0), pushed: c.pushed || 0, relights: c.relights || 0, spits: c.spits || 0, burns: c.burns || 0, sparkHits: c.sparkHits || 0, fetches: c.fetches || 0, pawT: Math.round(c.pawT || 0), howled: c.howled || 0, howlHeld: c.howlHeld || 0, hpLost: Math.round(r.hpLost || 0) }; };
  for (const sd of workerData.seeds) {
    const o = { weapon: workerData.weapon, bond: workerData.bond }, prev = workerData.abRows[`${workerData.combo}/${workerData.focus}/${sd}`]; // AB_FROM=<tag>: A and B never read the companion data, so a tuning variant reuses them
    const A = prev ? prev.A : one(playRun(workerData.hero, sd, { ...o, companion: false }));
    const B = prev ? prev.B : one(playRun(workerData.hero, sd, { ...o, companion: true, noCompanion: true }));
    const C = one(playRun(workerData.hero, sd, { ...o, companion: true }));
    appendFileSync(workerData.file, JSON.stringify({ combo: workerData.combo, focus: workerData.focus, bond: workerData.bond, seed: sd, A, B, C }) + '\n');
    parentPort.postMessage(sd);
  }
} else if (process.argv[2] === '--sum') {
  if (!TAG_RE.test(process.argv[3] || '')) throw new Error('tag: a-z 0-9 _ - only');
  summary(process.argv[3]);
} else {
  const [tag, bondS, N, combos, W = '9'] = process.argv.slice(2);
  if (!TAG_RE.test(tag || '')) throw new Error('tag: a-z 0-9 _ - only');
  const bond = Number(bondS);
  if (!TIERS[bond]) throw new Error('bond: 0, 10 or 25');
  const workers = Math.max(1, Math.min(9, Number(W) || 9));
  mkdirSync(OUT, { recursive: true });
  const abFrom = TAG_RE.test(process.env.AB_FROM || '') ? process.env.AB_FROM : null, abRows = {};
  if (abFrom) for (const r of rows(`${OUT}/${abFrom}.jsonl`)) if (r.bond === bond) abRows[`${r.combo}/${r.focus}/${r.seed}`] = { A: r.A, B: r.B };
  const file = `${OUT}/${tag}.jsonl`, done = new Set(rows(file).map((r) => `${r.combo}/${r.focus}/${r.seed}`)), jobs = [];
  for (const combo of combos.split(',')) for (const focus of [0, 1]) {
    const ss = [];
    for (let s = 1; s <= Number(N); s++) if (!done.has(`${combo}/${focus}/${s}`)) ss.push(s);
    for (let k = 0; k < ss.length; k += 5) jobs.push({ combo, focus, seeds: ss.slice(k, k + 5) });
  }
  console.log(`${tag}: ${done.size} done, ${jobs.reduce((a, j) => a + j.seeds.length, 0)} to run, ${workers} workers`);
  let next = 0;
  const lane = async () => { while (next < jobs.length) { const j = jobs[next++], [hero, weapon] = j.combo.split(':'); await new Promise((res, rej) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { abRows, hero, weapon, bond, combo: j.combo, seeds: j.seeds, focus: j.focus, file }, env: { ...process.env, ...TIERS[bond], BOND: String(bond), TIER: 'normal', WEAPON: '', PREFER_W: '', ABILITY: '', BLESS: '', SITES: '', COMPANION: '', TREE_UNRELEASED: '', FOCUS: String(j.focus) } }); w.on('exit', res); w.on('error', rej); }); } };
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length || 1) }, lane));
  summary(tag);
}
