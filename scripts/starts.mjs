// Companions v2 C7 (review S9/S11): explicit starting spirits for scripts, so a script never silently changes meaning when the retire switch
// re-reads a hero's kindred (Wren: Ghost Wolves -> Spirit Bolts). Use these constants, not characters.json `kindred`, wherever a script means
// "the start before Update B" (BASE-0) or "the old run-1 pool".
export const BASE0_START = Object.freeze({ wren: 'ghost_wolves', elias: 'holy_orbit', hearthwarden: 'dragonfire_meteor' }); // kindred before C7
export { LEGACY_POOL as LAUNCH_POOL } from '../src/save/chars.js'; // GATES=launch: Wolves + Orbit (the retire switch drops Wolves from it)
// 'kindred' = the hero's kindred as the run's retire switch reads it; 'base0' = BASE0_START; else a weapon id.
export const resolveStartArg = (w, hero) => (w === 'kindred' ? null : w === 'base0' ? BASE0_START[hero] || null : w);
