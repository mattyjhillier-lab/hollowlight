// W Whirlwinds probe (read-only, nothing written): (1) base anchors at ranks 0/2/5 in single / sparse / swarm / kite / boss (DPS + hits taken/s),
// (2) each evolution vs plain Whirlwinds at the SAME ranks in every scenario (HOME: Eye of the Gale = swarm, Gale Toss = kite, Dust Devils = boss).
// God mode, no waves; see SCEN below; boss = Elder Treant (damage on the boss only),
// pushed back to 120 px when it reaches 60 px. Runs with the retire switch on (Whirlwinds lands with it).
// Usage: node scripts/wind-ablate.mjs [seeds=6] [part=all|anchors|evo]   env MODES=max,pair  SCENS=...  TUNE_<evo>='{"hitK":0.9}'
import { Sim } from '../src/sim/Sim.js';
import { data, ranksFor } from './evo-same-ranks.mjs';

const SEEDS = Number(process.argv[2] || 6), PART = process.argv[3] || 'all', DT = 1 / 60;
const W = process.env.WEAPON || 'whirlwinds', EVOS = ['eye_of_the_gale', 'gale_toss', 'dust_devils'];
const HOME = { eye_of_the_gale: 'swarm', gale_toss: 'kite', dust_devils: 'boss' };
for (const e of EVOS) if (process.env[`TUNE_${e}`]) Object.assign(data.evolutions[e].tune, JSON.parse(process.env[`TUNE_${e}`]));
if (process.env.WTUNE) { const P = JSON.parse(process.env.WTUNE); for (const k of Object.keys(P)) Object.assign(data.weapons[W].stats[k], P[k]); }
const MODES = (process.env.MODES || 'max,pair').split(','), SCENS = (process.env.SCENS || 'single,sparse,swarm,kite,boss,elites').split(',');

const ring = (sim, type, n, r0, r1) => { const p = sim.player; for (let i = 0; i < n; i++) { const a = sim.rng.range(0, 6.2832), d = r0 + sim.rng.next() * (r1 - r0); sim.spawnEnemy(type, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); } };
const refill = (sim, n) => { const k = n - sim.enemies.length; if (k > 0) ring(sim, sim.rng.chance(0.5) ? 'wolf' : 'crow', k, 160, 220); };
function kite(sim) {
  const p = sim.player; let ax = 0, ay = 0;
  for (const e of sim.enemies) { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < 90) { const w = (90 - d) / 90; ax += dx / d * w; ay += dy / d * w; } }
  const c = sim.balance.worldSize / 2; ax += (c - p.x) * 0.0004; ay += (c - p.y) * 0.0004;
  return { x: ax, y: ay };
}
const SCEN = {
  single: { secs: 20, setup: (s) => ring(s, 'dummy', 1, 30, 30) },
  sparse: { secs: 20, setup: (s) => ring(s, 'dummy', 6, 95, 145) },
  // swarm / kite: 60 real wolves/crows at 8:00, refilled (mass <= 1, so the carry is live); the canonical evolution home ratio is evo-same-ranks.mjs stream40
  swarm: { secs: 25, setup: (s) => { s.time = 480; refill(s, 60); }, tick: (s) => refill(s, 60) },
  kite: { secs: 25, setup: (s) => { s.time = 480; refill(s, 60); }, tick: (s) => refill(s, 60), input: kite },
  swarmW: { secs: 25, setup: (s) => ring(s, 'walker', 60, 25, 200) }, // info only: immortal walkers (never in a run) let carry/pull stack without end
  kiteW: { secs: 25, setup: (s) => ring(s, 'walker', 60, 60, 220), input: kite },
  boss: { secs: 40, boss: true, setup: (s) => { s.time = 600; return s.spawnEnemy('elder_treant', s.player.x + 110, s.player.y); } },
  // elites: 4 Root Crawlers + 2 Bramble Harts (the tough non-boss foes Dust Devils hunt) in a trickle of 20 wolves/crows; damage on the elites only
  elites: { secs: 25, elite: true, setup: (s) => { s.time = 480; ring(s, 'root_crawler', 4, 90, 150); ring(s, 'bramble_hart', 2, 110, 160); for (const e of s.enemies) { e.hp *= 20; e.maxHp *= 20; } }, tick: (s) => { const k = 26 - s.enemies.length; if (k > 0) ring(s, s.rng.chance(0.5) ? 'wolf' : 'crow', k, 160, 220); } },
};

export function run(ranks, evo, scen, seed) {
  const sc = SCEN[scen];
  const sim = new Sim({ data, characterId: 'wren', seed, godMode: true, retire: true, companion: false }); // C12a: no companion (one weapon in isolation)
  sim.weapons.length = 0; sim.patches = []; sim.ability.cdLeft = 1e9; sim.rollDrops = () => {};
  sim.debugGrant(W, ranks, evo);
  const boss = sc.setup(sim) || null;
  const elites = sc.elite ? new Set(sim.enemies) : null;
  const p = sim.player;
  let dealt = 0, taken = 0;
  const orig = sim.hurt.bind(sim);
  sim.hurt = (e, a, o = {}) => { const hp0 = Math.max(0, e.hp), r = orig(e, a, o); if (sim._src === W && (!boss || e === boss) && (!elites || elites.has(e))) dealt += Math.min(r, hp0); return r; }; // effective damage (no overkill), as stat-ranks
  const dp = sim.damagePlayer.bind(sim); sim.damagePlayer = (a, ...rest) => { if (p.iframes <= 0) taken++; return dp(a, ...rest); };
  const n = Math.round(sc.secs / DT);
  let f = 0;
  for (; f < n; f++) {
    if (sc.tick) sc.tick(sim);
    sim.step(DT, sc.input ? sc.input(sim) : {});
    if (sim.state === 'levelup') { sim.pending = 0; sim.offer = null; sim.state = 'running'; sim.xp = 0; }
    if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) < 60) { const a = sim.rng.range(0, 6.2832); boss.x = p.x + Math.cos(a) * 120; boss.y = p.y + Math.sin(a) * 120; }
    if (boss && boss.dead) break;
  }
  const secs = Math.max(1, f) * DT, rt = sim.weapons[0] && sim.weapons[0].rt;
  return { dps: dealt / secs, taken: taken / secs, carries: (rt && rt.carries || 0) / secs, tossed: (rt && rt.tossed || 0) / secs };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const se = (a) => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1) / a.length) : 0; };
const all = (r) => Object.fromEntries(Object.keys(data.weapons[W].stats).map((k) => [k, r]));

if (process.argv[1] && process.argv[1].endsWith('wind-ablate.mjs')) {
  if (PART !== 'evo') {
    console.log(`Whirlwinds anchors (${SEEDS} seeds): DPS / hits taken per s / carries per s`);
    for (const r of [0, 2, 5]) {
      const cells = SCENS.map((sc) => { const v = Array.from({ length: SEEDS }, (_, i) => run(all(r), null, sc, i + 1)); return `${sc} ${mean(v.map((x) => x.dps)).toFixed(0)} t${mean(v.map((x) => x.taken)).toFixed(2)} c${mean(v.map((x) => x.carries)).toFixed(1)}`; });
      console.log(`  all ${r}: ${cells.join(' | ')}`);
    }
  }
  if (PART !== 'anchors') {
    console.log(`\nEvolution vs base at the SAME ranks (${SEEDS} seeds). ratio = evo / base (+-SE of per-seed ratio); HOME marked *`);
    for (const evo of EVOS) for (const mode of MODES) {
      const ranks = ranksFor(W, evo, mode);
      const cells = SCENS.map((sc) => {
        const rs = Array.from({ length: SEEDS }, (_, i) => { const b = run(ranks, null, sc, i + 1), v = run(ranks, evo, sc, i + 1); return { b: b.dps, v: v.dps, r: b.dps > 0 ? v.dps / b.dps : 1, tb: b.taken, tv: v.taken, th: v.tossed }; });
        const ratio = mean(rs.map((x) => x.v)) / (mean(rs.map((x) => x.b)) || 1);
        return `${HOME[evo] === sc ? '*' : ' '}${sc} ${mean(rs.map((x) => x.b)).toFixed(0)}->${mean(rs.map((x) => x.v)).toFixed(0)} ${ratio.toFixed(2)}x+-${se(rs.map((x) => x.r)).toFixed(2)} t${mean(rs.map((x) => x.tb)).toFixed(2)}->${mean(rs.map((x) => x.tv)).toFixed(2)}${evo === 'gale_toss' ? ` toss/s ${mean(rs.map((x) => x.th)).toFixed(1)}` : ''}`;
      });
      console.log(`${evo.padEnd(16)} ${mode.padEnd(4)} ${cells.join(' |')}`);
    }
  }
}
