// Companions v2 C7: deterministic run traces for the retire-switch flag-OFF byte-identity test (fixture recorded on dev @ 8aaf87a, BEFORE C7).
// Wider than the C2 trace: a full tree (every gate open, so the wolf/raven evolutions are on offer), Blessings on, the kindred default start
// (startWeapon null), companion on/off and 150 s, so offers, gold cards, Kindled Spirits and the start fallback are all exercised.
import { createHash } from 'node:crypto';
import { Sim } from '../src/sim/Sim.js';
import { presetTree, aggregateMods } from '../src/meta/tree.js';

export const R_HEROES = ['wren', 'elias', 'hearthwarden'];
export const R_STARTS = [null, 'ghost_wolves', 'raven_flock', 'spirit_bolts'];
export const R_SEEDS = [2, 11];
export const R_SECS = 150;

export function fullTree(data, treeDef) {
  return aggregateMods(presetTree(treeDef, 'full', true), treeDef, data);
}

export function retireTrace(data, tree, hero, weapon, seed, opts = {}) {
  const sim = new Sim({ data, characterId: hero, seed, startWeapon: weapon, tree, bond: opts.bond ?? 0, companion: opts.companion, retire: opts.retire });
  const h = createHash('sha256');
  const DT = 1 / 60, secs = opts.secs ?? R_SECS;
  let f = 0, nextMark = 1;
  while ((sim.state === 'running' || sim.state === 'levelup') && sim.time < secs) {
    if (sim.state === 'levelup') {
      const c = sim.offer.gold[0] || sim.offer.cards[(f + sim.level) % Math.max(1, sim.offer.cards.length)] || sim.offer.cards[0];
      h.update(`o|${sim.offer.gold.map((x) => x.key).join(',')}|${sim.offer.cards.map((x) => x.key).join(',')}\n`);
      if (!c || !sim.pickCard(c.key)) break;
      continue;
    }
    f++;
    const a = f * 0.011;
    sim.step(DT, { x: Math.cos(a), y: Math.sin(a * 0.6), ability: true });
    if (sim.time >= nextMark) {
      nextMark += 1;
      const p = sim.player;
      let ehp = 0;
      for (const e of sim.enemies) ehp += e.hp + e.x * 1e-3 + e.y * 1e-6;
      h.update(`${sim.time}|${p.x}|${p.y}|${p.hp}|${sim.enemies.length}|${ehp}|${sim.kills}|${sim.level}|${sim.xp}|${sim.damageDealt}|${sim.gold}|${sim.gems.length}|${sim.pickups.length}|${sim.weapons.map((w) => w.id + (w.evo || '') + JSON.stringify(w.ranks)).join(',')}\n`);
    }
  }
  h.update(`end|${sim.state}|${sim.time}|${sim.startWeapon}`);
  return { hash: h.digest('hex'), sim };
}
