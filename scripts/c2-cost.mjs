// Companions C2 hot-path check: play Wren to a 10:00 swarm with the companion ON, then time sim.step with vs without the companion step
// (same sim, alternating blocks) and the companion step alone. Usage: [HERO=wren|elias|hearthwarden] node scripts/c2-cost.mjs [seed=1] [weapon=spirit_bolts]
import { performance } from 'node:perf_hooks';
import { playRun } from './bot.mjs';
import { updateCompanion } from '../src/sim/companion.js';
const seed = Math.max(1, Math.floor(Number(process.argv[2]) || 1)), weapon = /^[a-z_]{1,32}$/.test(process.argv[3] || '') ? process.argv[3] : 'spirit_bolts';
const hero = ['wren', 'elias', 'hearthwarden'].includes(process.env.HERO) ? process.env.HERO : 'wren'; // HERO=hearthwarden for Ophimber (C4)
let sim = null;
playRun(hero, seed, { weapon, companion: true, until: 600, onStep: (s) => { sim = s; } });
if (!sim || sim.state !== 'running') { console.log(`run ended before 10:00 (${sim && sim.state}); try another seed`); process.exit(0); }
sim.godMode = true;
const C = sim.companion, DT = 1 / 60;
const block = (on, n) => { sim.companion = on ? C : null; const t = performance.now(); for (let i = 0; i < n && sim.state === 'running'; i++) sim.step(DT, {}); return (performance.now() - t) / n; };
let a = 0, b = 0;
for (let k = 0; k < 10; k++) { a += block(false, 60); b += block(true, 60); }
sim.companion = C;
const t = performance.now(); for (let i = 0; i < 5000; i++) updateCompanion(sim, DT); const only = (performance.now() - t) / 5000;
console.log(`${hero} ${weapon} seed ${seed} at ${(sim.time / 60).toFixed(1)} min, ${sim.enemies.length} foes: step off ${(a / 10).toFixed(3)} ms, on ${(b / 10).toFixed(3)} ms; companion step alone ${(only * 1000).toFixed(1)} us`);
