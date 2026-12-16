// Companions C2 (S7 b/c): a deterministic run trace for the flag-OFF byte-identity hash test and the replay test.
// Scripted input only (no Math.random); the first gold card, else the first card, is taken at every offer; the ability fires when ready.
import { createHash } from 'node:crypto';
import { Sim } from '../src/sim/Sim.js';

export const TRACE_HEROES = ['wren', 'elias', 'hearthwarden'];
export const TRACE_STARTERS = ['spirit_bolts', 'chain_lightning', 'holy_orbit', 'dragonfire_meteor', 'ghost_wolves', 'raven_flock'];
export const TRACE_SEEDS = [1, 7];
export const TRACE_SECS = 75;

// Returns { hash, sim }. Every second folds the visible state into the hash (exact float strings: byte identity, not "close").
export function traceRun(data, hero, weapon, seed, opts = {}) {
  const sim = new Sim({ data, characterId: hero, seed, startWeapon: weapon, bond: opts.bond ?? 0, companion: opts.companion });
  const h = createHash('sha256');
  const DT = 1 / 60, secs = opts.secs ?? TRACE_SECS;
  let f = 0, nextMark = 1;
  while ((sim.state === 'running' || sim.state === 'levelup') && sim.time < secs) {
    if (sim.state === 'levelup') { const c = sim.offer.gold[0] || sim.offer.cards[0]; if (!c || !sim.pickCard(c.key)) break; continue; }
    f++;
    const a = f * 0.013;
    sim.step(DT, { x: Math.cos(a), y: Math.sin(a * 0.7), ability: true });
    if (sim.time >= nextMark) {
      nextMark += 1;
      const p = sim.player;
      let ehp = 0;
      for (const e of sim.enemies) ehp += e.hp + e.x * 1e-3 + e.y * 1e-6;
      h.update(`${sim.time}|${p.x}|${p.y}|${p.hp}|${sim.enemies.length}|${ehp}|${sim.kills}|${sim.level}|${sim.xp}|${sim.damageDealt}|${sim.gold}|${sim.gems.length}|${sim.pickups.length}|${sim.weapons.map((w) => w.id + JSON.stringify(w.ranks)).join(',')}\n`);
    }
  }
  h.update(`end|${sim.state}|${sim.time}`);
  return { hash: h.digest('hex'), sim };
}
