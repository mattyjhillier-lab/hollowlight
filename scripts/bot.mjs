// Rough balance probe: a simple bot plays whole runs headlessly.
// Usage: node scripts/bot.mjs [characterId] [seeds] [startWeapon]   (ABILITY=off never triggers the active ability; GATES=starter|launch|all|preset, default starter;
//   META=none|half|full; FOCUS=1; PREFER_W=<weapon id> takes that weapon first; WEAPON=<weapon id> starting spirit (default: the hero's kindred); BOND=<level 0-25>)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Sim } from '../src/sim/Sim.js';
import { compileTree, presetTree, aggregateMods } from '../src/meta/tree.js';
import { TIER_IDS, tierIndex } from '../src/sim/tiers.js';
import { EMBER } from '../src/sim/marks.js';
import { loadTree } from '../src/meta/treefs.mjs';
import { tellHits } from '../src/sim/boss.js';
import { starterNodes } from '../src/meta/starter.js';
import { siteGoal, SITES_BOT } from './sitebot.mjs';
import { retireOn, kindredOf, isRetiredWeapon, liveIds } from '../src/sim/retire.js';
import { LAUNCH_POOL } from './starts.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const load = (n) => JSON.parse(readFileSync(join(dir, `${n}.json`), 'utf8'));
const data = Object.fromEntries(['balance', 'weapons', 'evolutions', 'characters', 'enemies', 'chapters'].map((n) => [n, load(n)]));
// Probe knobs (balance experiments only; default off): ENEMY_PATCH='{"stoat_piper":{"ai":{"shotDmg":0}}}' merges into enemy data (ai merged one
// level deep); NO_ENEMY=a,b drops those waves. Ids/keys are checked against the shipped data (unknown keys ignored).
if (process.env.ENEMY_PATCH) {
  const P = JSON.parse(process.env.ENEMY_PATCH);
  for (const id of Object.keys(P)) if (Object.hasOwn(data.enemies, id)) { const { ai, ...rest } = P[id]; data.enemies[id] = { ...data.enemies[id], ...rest, ...(ai ? { ai: { ...data.enemies[id].ai, ...ai } } : {}) }; }
}
if (process.env.COMP_PATCH) { const P = JSON.parse(process.env.COMP_PATCH); for (const id of Object.keys(P)) if (Object.hasOwn(data.characters, id) && data.characters[id].companion) { const c = data.characters[id].companion, { steps, ...rest } = P[id]; for (const k of Object.keys(rest)) if (typeof rest[k] === 'number') c[k] = rest[k]; if (steps) for (const k of Object.keys(steps)) if (c.steps && Object.hasOwn(c.steps, k)) Object.assign(c.steps[k], steps[k]); } } // C6 tuning probe: COMP_PATCH='{"elias":{"notch":0.02,"steps":{"heal":{"pct":0.01}}}}'
if (process.env.RISE_PATCH) { const P = JSON.parse(process.env.RISE_PATCH); const A = data.characters.hearthwarden && data.characters.hearthwarden.ability; if (A) for (const k of ['hit', 'tickK', 'tick', 'bossK', 'burnRate', 'burnTime', 'burnSecs', 'band']) if (typeof P[k] === 'number') A[k] = P[k]; } // RISE_PATCH='{"hit":1.0}' (DM9 probe)
if (process.env.WEAPON_PATCH) { const P = JSON.parse(process.env.WEAPON_PATCH); for (const id of Object.keys(P)) if (Object.hasOwn(data.weapons, id) && (data.weapons[id].unreleased === true || data.weapons[id].afterRetire === true)) { const { stats, ...rest } = P[id]; Object.assign(data.weapons[id], rest); if (stats) for (const k of Object.keys(stats)) if (Object.hasOwn(data.weapons[id].stats, k)) Object.assign(data.weapons[id].stats[k], stats[k]); } } // WEAPON_PATCH='{"dragonfire_meteor":{"boss":2}}' (DM9 probe, staged weapons only)
if (process.env.RETIRE_TUNE) data.balance = { ...data.balance, retireTune: JSON.parse(process.env.RETIRE_TUNE) }; // C11 probe: a balance.retireTune block (read only with the retire switch on)
if (process.env.NO_WIND === '1' && data.weapons.whirlwinds) data.weapons.whirlwinds = { ...data.weapons.whirlwinds, retired: true }; // C11 ablation: Whirlwinds out of the pool (retire switch on)
if (process.env.WIND_CARRY === '0' && data.weapons.whirlwinds) data.weapons.whirlwinds.carry = false; // W ablation: Whirlwinds without carry / pull / throw (the hidden-survival arm)
if (process.env.WAVE_PATCH) { const P = JSON.parse(process.env.WAVE_PATCH); for (const ch of Object.values(data.chapters)) for (const w of ch.waves) if (Object.hasOwn(P, w.enemy)) Object.assign(w, P[w.enemy]); } // WAVE_PATCH='{"stoat_piper":{"maxAlive":4}}'
if (process.env.NO_ENEMY) { const drop = process.env.NO_ENEMY.split(','); for (const ch of Object.values(data.chapters)) ch.waves = ch.waves.filter((w) => !drop.includes(w.enemy)); }
if (process.env.MINI_PATCH) { const P = JSON.parse(process.env.MINI_PATCH); for (const ch of Object.values(data.chapters)) if (ch.minis) for (const k of ['at', 'hp', 'chest']) if (Array.isArray(P[k])) ch.minis[k] = P[k]; } // EN6 probe: MINI_PATCH='{"hp":[450,1600,3200]}'
if (process.env.NO_MINI === '1') for (const ch of Object.values(data.chapters)) delete ch.minis; // EN6-EN8 ablation: no Branch-Mane, no chests
if (process.env.NO_CHEST === '1') data.balance = { ...data.balance, chest: { ...data.balance.chest, reach: -1e9 } }; // EN8 ablation: the Branch-Mane comes but its chest is never opened
const composed = loadTree(data, undefined, { unreleased: process.env.TREE_UNRELEASED === '1', retire: retireOn(data.balance, process.env.RETIRE === '1' ? true : process.env.RETIRE === '0' ? false : undefined) }); // W: RETIRE=1 composes the wind cluster (afterRetire) // TREE_UNRELEASED=1: compose staged clusters (Dragonfire Meteor) for DM9 probes
data.tree = composed.live; // fragments in src/data/tree/ (src/meta/treedata.js)
data.tiers = load('tiers'); // difficulty tiers (src/data/tiers.json)
// TIER=normal|hard|expert (Twilight / Deep Dusk / Long Night; default normal = byte-identical to before tiers existed)
export const TIER = TIER_IDS.includes(process.env.TIER) ? process.env.TIER : 'normal';
// BLESS=off drops the Blessing pool (identical to the pre-BLESS-1 game); BLESSPICK=random|defence|offence is the bot's Blessing taste.
export const PREFER_W = /^[a-z_]{1,32}$/.test(process.env.PREFER_W || '') ? process.env.PREFER_W : null;
export const BLESS = process.env.BLESS === 'off' ? 'off' : 'on';
export const BLESSPICK = ['defence', 'offence'].includes(process.env.BLESSPICK) ? process.env.BLESSPICK : 'random';
try { if (BLESS === 'on') data.blessings = load('blessings'); } catch { /* baseline checkout: no blessings.json */ }
// BLESS_DRAW=old: Blessings only fill slots the real pool cannot (the rule before LEVEL-UP PACING 2026-11-16), for before/after sweeps.
if (process.env.BLESS_DRAW === 'old' && data.blessings) data.blessings.draw = { scale: 0, maxPerOffer: 1 };
const BPREF = { defence: { maxHp: 1.2, pickup: 0.6, gold: 0.3, damage: 0.3, speed: 0.8 }, offence: { damage: 1.2, speed: 0.8, maxHp: 0.4, pickup: 0.4, gold: 0.3 } };

// META=none|half|full buys a preset of the skill tree (ignores unlock conditions) for balance probes.
// GATES decides the gated content (3 weapons + 9 evolutions, tree gates since G1b):
//   starter (default) = a brand-new save (CHARACTER SYSTEM v2): only the STARTING weapon + its first evolution (starter grant, src/meta/starter.js);
//   launch  = the old run-1 pool: Wolves + Orbit + their 2 starter evolutions (both hearts owned), for before/after comparisons;
//   all     = every gated weapon/evolution open (the pre-G1b base game; META presets then buy non-gate nodes only);
//   preset  = the META preset also buys the 12 gate nodes (half = cheapest-first, so the cheap gates open first).
export const GATES = ['all', 'preset', 'launch'].includes(process.env.GATES) ? process.env.GATES : 'starter';
export const WEAPON = /^[a-z_]{1,32}$/.test(process.env.WEAPON || '') && Object.hasOwn(data.weapons, process.env.WEAPON) ? process.env.WEAPON : null;
export const ENDLESS = process.env.ENDLESS === '1'; // EXTRAS v1 Endless Dusk: after a dawn the bot stays in the dark until it falls (cap 60 min in the dark)
export const ASSIST = process.env.ASSIST === '1'; // EXTRAS v1 Gentle Light (Twilight only; the Sim ignores it elsewhere)
// Map events v1: SITES=1 turns the Hollow Places on (default off = byte-identical to before); SITES_BOT=calm|greedy|never (scripts/sitebot.mjs)
export const SITES = process.env.SITES === '1';
const SB_GEMDAMP = Number.isFinite(Number(process.env.SB_GEMDAMP)) && process.env.SB_GEMDAMP ? Number(process.env.SB_GEMDAMP) : 1; // probe knob: site pull while a gem is in reach
export { SITES_BOT };
export const COMPANION = process.env.COMPANION === '1' ? true : process.env.COMPANION === '0' ? false : undefined; // Companions v2 C2: COMPANION=1 on, 0 off, unset = the data flag
export const BOND = Math.max(0, Math.min(25, Math.floor(Number(process.env.BOND) || 0)));
// Companions v2 C7: RETIRE=1 turns the retire switch on, 0 off, unset = the data flag (balance.retireSummons). With it on a retired start
// (e.g. WEAPON=ghost_wolves or a wren:ghost_wolves combo) resolves to the hero's new kindred, exactly as the game does, and the tree grant follows it.
export const RETIRE = process.env.RETIRE === '1' ? true : process.env.RETIRE === '0' ? false : undefined;
export const RETIRED = retireOn(data.balance, RETIRE);
export const startOf = (charId, ret = RETIRED) => { const w = WEAPON || kindredOf(data, data.characters[charId], ret); return ret && isRetiredWeapon(data, w) ? kindredOf(data, data.characters[charId], true) : w; };
export const treeDef = compileTree(data.tree, data);
// The starter grant of a weapon (or, for GATES=launch, of Wolves + Orbit) as owned tree nodes; GATES=all/preset add nothing here.
export function starterOwned(weaponId) {
  const ws = GATES === 'launch' ? liveIds(data, LAUNCH_POOL, RETIRED) : GATES === 'starter' ? [weaponId] : []; // C7: an explicit constant, retired ids dropped
  return Object.fromEntries(ws.flatMap((w) => starterNodes(composed.info, w)).map((id) => [id, 1]));
}
export function metaTree(name = process.env.META || 'none', weaponId = null) {
  const own = starterOwned(weaponId);
  if (name === 'none') return Object.keys(own).length ? aggregateMods(own, treeDef, data, { tier: tierIndex(TIER) }) : null;
  return aggregateMods({ ...presetTree(treeDef, name, GATES === 'preset'), ...own }, treeDef, data, { tier: tierIndex(TIER) });
}

export function withGates(t) {
  if (GATES !== 'all') return t;
  const weapons = Object.keys(data.weapons).filter((i) => data.weapons[i].treeGate);
  const evolutions = Object.keys(data.evolutions).filter((i) => data.evolutions[i].treeGate);
  if (!weapons.length && !evolutions.length) return t;
  const base = t || aggregateMods({}, treeDef, data);
  return { ...base, unlocks: { ...base.unlocks, weapons: [...(base.unlocks?.weapons || []), ...weapons], evolutions: [...(base.unlocks?.evolutions || []), ...evolutions] } };
}

// DODGE MODEL (EN3-EN5; docs/design/enemies-v1.md section 7): the bot cannot "see" telegraphs, so without this every thorn, burst ring and
// charge lane would hit it. A simple human-like heuristic, applied only when a threat is IMMINENT (a first version that steered away from every
// lane all the time cost the bot more than the thorns did: measured, see docs/LOCKED.md EN3):
//  - thorns in flight (visible, slow): if one will pass within reach in the next 0.9 s, side-step perpendicular to its path;
//  - toad fuse ring / hart charge lane: noticed after a 0.35 s reaction delay from the tell start, then step out of the ring / out of the lane.
// While a dodge is active it takes over the steering (a short side-step); the normal flee/gem steering keeps 80% weight (DODGE_KEEP). DODGE=0 turns it
// off (results are reported ON and OFF).
export const DODGE = process.env.DODGE !== '0';
const REACT = 0.35;
const DODGE_KEEP = Number(process.env.DODGE_KEEP || 0.8); // weight the normal steering keeps while a dodge is active (0.35 measured worse: the bot ran into crowds)
const _d = [0, 0];
// adds a perpendicular push if the hero is inside the lane (origin o, unit dir d, half width, length); returns 1 if it did
function laneAway(p, ox, oy, dx, dy, half, len, out) {
  const rx = p.x - ox, ry = p.y - oy, along = rx * dx + ry * dy;
  if (along < -half || along > len) return 0;
  const px = rx - dx * along, py = ry - dy * along, pd = Math.hypot(px, py);
  if (pd >= half) return 0;
  if (pd < 0.5) { out[0] += -dy; out[1] += dx; } else { out[0] += px / pd; out[1] += py / pd; }
  return 1;
}
// returns the dodge direction in out (unit length) and 1 if a threat is imminent, else 0
export function dodgeVec(sim, out = _d) {
  out[0] = 0; out[1] = 0;
  const p = sim.player;
  let n = 0;
  for (const s of sim.eshots || []) {
    const sp = Math.hypot(s.vx, s.vy) || 1, dx = s.vx / sp, dy = s.vy / sp;
    n += laneAway(p, s.x, s.y, dx, dy, p.r + s.r + 4, sp * 0.9, out);
  }
  for (const z of sim.embers || []) { // DT2 Emberwake ring: seen REACT s after it appears (inside the 0.6 s tell), step out of it
    if (z.t < REACT) continue;
    const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy) || 1;
    if (d < EMBER.r + p.r + 4) { out[0] += dx / d; out[1] += dy / d; n++; }
  }
  for (const e of sim.enemies) {
    if (!e.ai || e.dead) continue;
    const A = e.ai;
    if ((A.kind === 'charger' || A.kind === 'alpha') && e.state === 'charge') { n += laneAway(p, e.x, e.y, e.dx, e.dy, p.r + e.r + 8, e.speed * A.chargeMul * e.stT + 10, out); continue; }
    if (!e.tele) continue;
    const age = (A.tell ?? A.fuse ?? 0) - e.stT;
    if (age < REACT) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (A.kind === 'fuse') { if (d < A.burstR + p.r + 4) { out[0] += dx / d; out[1] += dy / d; n++; } }
    else if (A.kind === 'charger' || A.kind === 'alpha') n += laneAway(p, e.x, e.y, e.dx, e.dy, p.r + e.r + 8, e.speed * A.chargeMul * A.charge + 10, out);
  }
  const m = Math.hypot(out[0], out[1]);
  if (!n || m < 1e-6) { out[0] = 0; out[1] = 0; return 0; }
  out[0] /= m; out[1] /= m;
  return 1;
}

// BOSS DODGE MODEL (Elder Treant, docs/design/boss-treant-v1.md (h)): the bot reads the live boss tells (sim.fight.tells) like a player reads the
// decals: it notices a tell REACT s after it starts, then steers at full weight to the nearest safe point (12 directions x 2 distances, the first
// point outside every live harmful zone and inside the ring). Thorn fan: step out of the cone sideways; ring of thorns: slide round to the nearest gap.
// Between tells it kites at KITE_MIN-KITE_MAX from the boss (outside slam reach, a lap round the ring), picking up gems within 60 u of its path and
// shying from adds. DODGE=0 keeps the kiting but ignores every tell (the no-dodge baseline).
export const KITE_MIN = 120, KITE_MAX = 170;
const SAFE_D = [40, 80];
function bossInput(sim, F) {
  const p = sim.player, b = sim.boss, A = F.arena;
  let ax = 0, ay = 0;
  const now = sim.time;
  if (DODGE) {
    let threat = false;
    for (const t of F.tells) if (t.harm && now - t.t0 >= REACT && tellHits(t, p.x, p.y, p.r + 4)) { threat = true; break; }
    if (threat) {
      let best = null, bd = Infinity;
      for (const d of SAFE_D) for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (Math.hypot(x - A.cx, y - A.cy) > A.r - p.r - 6) continue;
        if (b && Math.hypot(x - b.x, y - b.y) < 34) continue;
        let safe = true;
        for (const t of F.tells) if (t.harm && tellHits(t, x, y, p.r + 6)) { safe = false; break; }
        if (!safe) continue;
        const score = d + (b ? Math.max(0, 90 - Math.hypot(x - b.x, y - b.y)) * 0.3 : 0);
        if (score < bd) { bd = score; best = [x, y]; }
      }
      if (best) { const dx = best[0] - p.x, dy = best[1] - p.y, m = Math.hypot(dx, dy) || 1; return { x: dx / m, y: dy / m }; }
    }
    for (const t of F.tells) {
      if (now - t.t0 < REACT || !b) continue;
      const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      if (t.shape === 'fan') {
        let da = ang - Math.atan2(t.ay, t.ax); while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        if (Math.abs(da) < t.arc * (t.n - 1) / 2 + Math.atan2(p.r + 8, d)) { const s = da >= 0 ? 1 : -1; return { x: -dy / d * s, y: dx / d * s }; }
      } else if (t.shape === 'nova') {
        const slots = t.n + 2 * t.gaps, step = (2 * Math.PI) / slots, per = slots / t.gaps;
        let bestA = 0, bestD = Infinity; // gap centres: slot index g*per + 0.5 (the two empty slots)
        for (let g = 0; g < t.gaps; g++) { const ga = t.rot + (Math.ceil(g * per - 1e-9) + 0.5) * step; let da = ga - ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) < Math.abs(bestD)) { bestD = da; bestA = ga; } }
        if (Math.abs(bestD) * d > 4) { const s = bestD >= 0 ? 1 : -1; return { x: -dy / d * s, y: dx / d * s }; }
        return { x: 0, y: 0 };
      }
    }
  }
  // kite: hold KITE_MIN..KITE_MAX from the boss, circling; stay off the wall; shy from adds; take gems near the path
  if (b && !b.dead) {
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
    const reach = orbitReach(sim); // RT0: an Orbit-only kit grazes the boss with its ring (between tells) instead of kiting out of reach
    const kMin = reach ? (b.r || 0) + reach - 14 : KITE_MIN, kMax = reach ? (b.r || 0) + reach - 2 : KITE_MAX;
    const rad = d < kMin ? 1 : d > kMax ? -0.8 : 0;
    const side = F.kiteSide || (F.kiteSide = 1);
    ax += (dx / d) * rad + (-dy / d) * side * 0.8; ay += (dy / d) * rad + (dx / d) * side * 0.8;
  }
  const wx = p.x - A.cx, wy = p.y - A.cy, wd = Math.hypot(wx, wy) || 1;
  if (wd > A.r - 40) { ax -= (wx / wd) * 1.2; ay -= (wy / wd) * 1.2; }
  for (const e of sim.enemies) {
    if (e.boss || e.dead) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (d < 50) { ax += (dx / d) * (50 - d) / 50; ay += (dy / d) * (50 - d) / 50; }
  }
  let g0 = null, gd = 60;
  for (const g of sim.gems) { const d = Math.hypot(g.x - p.x, g.y - p.y); if (d < gd) { gd = d; g0 = g; } }
  if (g0) { ax += ((g0.x - p.x) / (gd || 1)) * 0.5; ay += ((g0.y - p.y) / (gd || 1)) * 0.5; }
  if (DODGE && dodgeVec(sim)) { const m = Math.hypot(ax, ay) || 1; ax = (ax / m) * DODGE_KEEP + _d[0]; ay = (ay / m) * DODGE_KEEP + _d[1]; }
  return { x: ax, y: ay };
}

// RT0 bot-kit fix (2026-10-25): with CHARACTER v2 a run can start with Holy Orbit as its ONLY spirit (no-tree save). The bot's flee radius (90 u)
// is wider than the candle ring (38-62 u), so it kited every foe outside its own ring and never hit anything (Elias/Wren + Orbit: ~70 kills,
// level 18, 0% wins, same on the CH1-CH3 commit 63f1b17). A human Orbit player grazes: steps toward the nearest foe until it touches the ring,
// then the normal flee pushes back out. While every owned spirit is an orbit ring and HP is above ORBIT_HP, the bot adds a pull toward the
// nearest foe that sits outside ring reach. Other kits are untouched (byte-identical). BOT_ORBIT=0 restores the old behaviour.
const ORBIT_GRAZE = process.env.BOT_ORBIT !== '0';
const ORBIT_PULL = Number(process.env.BOT_ORBIT_PULL || 0.8), ORBIT_HP = Number(process.env.BOT_ORBIT_HP || 0.4);
function orbitReach(sim) {
  if (!ORBIT_GRAZE || !sim.weapons.length) return 0;
  let reach = 0;
  const p = sim.player;
  for (const w of sim.weapons) {
    if (w.id !== 'holy_orbit') return 0;
    for (const u of w.rt?.units || []) if (!u.dead) reach = Math.max(reach, Math.hypot(u.x - p.x, u.y - p.y) + (u.r || 0));
  }
  return reach;
}

function botInput(sim) {
  const p = sim.player;
  if (sim.fight && sim.fight.stage === 'fight') { const v = bossInput(sim, sim.fight); return { x: v.x, y: v.y, ability: process.env.ABILITY !== 'off' && sim.ability.cdLeft <= 0 }; }
  let ax = 0, ay = 0;
  const FR = 90, reach = orbitReach(sim);
  let near = null, nd = 1e9;
  for (const e of sim.enemies) {
    if (reach && !e.boss && !e.dead) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; near = e; } }
    const dx = p.x - e.x, dy = p.y - e.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < FR * FR) {
      const d = Math.sqrt(d2) || 1;
      const w = (FR - d) / FR * (e.boss ? 2.5 : 1);
      ax += (dx / d) * w; ay += (dy / d) * w;
    }
  }
  if (near && nd > reach + 2 && p.hp > ORBIT_HP * p.maxHp) { ax += ((near.x - p.x) / nd) * ORBIT_PULL; ay += ((near.y - p.y) / nd) * ORBIT_PULL; }
  let best = null, bd = 200 * 200;
  for (const g of sim.gems) {
    const dx = g.x - p.x, dy = g.y - p.y, d2 = dx * dx + dy * dy;
    if (d2 < bd) { bd = d2; best = g; }
  }
  if (best) {
    const d = Math.sqrt(bd) || 1;
    ax += ((best.x - p.x) / d) * 0.6; ay += ((best.y - p.y) / d) * 0.6;
  }
  // EN8: a dropped Lantern Reliquary within 300 u is walked to (a player goes for it once the area is calm; the bot just heads over)
  if (process.env.NO_CHEST !== '1') for (const k of sim.pickups) if (k.type === 'chest') { const dx = k.x - p.x, dy = k.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 300) { ax += (dx / d) * 0.8; ay += (dy / d) * 0.8; } break; }
  if (sim.sites) { // map events v1: walk to an awake site (scripts/sitebot.mjs); weight comparable to gems / chests
    const g = siteGoal(sim, reach);
    if (g) { const w = best && !g.urgent ? g.w * SB_GEMDAMP : g.w; const dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy) || 1; if (d > 3) { ax += (dx / d) * w; ay += (dy / d) * w; } } // gems close by come first (a player sweeps up, then goes)
  }
  if (DODGE && dodgeVec(sim)) { const m = Math.hypot(ax, ay) || 1; ax = (ax / m) * DODGE_KEEP + _d[0]; ay = (ay / m) * DODGE_KEEP + _d[1]; }
  // drift back toward world centre when near the edge
  const c = sim.balance.worldSize / 2;
  ax += (c - p.x) * 0.0004; ay += (c - p.y) * 0.0004;
  return { x: ax, y: ay, ability: process.env.ABILITY !== 'off' && sim.ability.cdLeft <= 0 && sim.enemies.length > 25 };
}

function pick(sim, rng) {
  const offer = sim.offer;
  if (offer.gold.length) return (offer.gold.length > 1 ? offer.gold[Math.floor(rng() * offer.gold.length)] : offer.gold[0]).key; // flow v2: several evolutions are offered at once; the bot picks one at random
  if (offer.start === 'favour') return offer.cards[0].key; // T6 Favoured Spirit: the bot marks its hero's own weapon (listed first)
  // Rerolls: redraw a hand with no weapon card and no stat already in progress. Banish: drop fallback cards.
  if (sim.banishesLeft > 0) { const f = offer.cards.find((c) => c.kind === 'fallback' && c.fallback !== 'heal'); if (f && sim.banish(f.key)) return pick(sim, rng); }
  if (sim.rerollsLeft > 0 && !offer.cards.some((c) => c.kind === 'weapon' || (c.kind === 'stat' && c.rank >= 1)) && sim.reroll()) return pick(sim, rng);
  // prefer to finish a stat pair: weight cards toward stats already ranked
  const cards = offer.cards;
  const focus = process.env.FOCUS === '1';
  const w = cards.map((c) => (c.kind === 'blessing' ? (BPREF[BLESSPICK]?.[c.effect] ?? 0.3) : c.kind === 'stat' ? (focus ? 1 + c.rank * c.rank * 3 : 1 + c.rank * 1.5) : c.kind === 'weapon' ? (focus ? (sim.weapons.length < 2 ? 3 : 0.2) : 2) : 0.3));
  if (PREFER_W) for (let i = 0; i < cards.length; i++) if (cards[i].kind === 'weapon' && cards[i].weaponId === PREFER_W) w[i] *= 30; // PREFER_W=spirit_bolts: a weapon-first bot (default off, rng use unchanged)
  let t = w.reduce((a, b) => a + b, 0) * rng();
  for (let i = 0; i < cards.length; i++) { t -= w[i]; if (t <= 0) return cards[i].key; }
  return cards[0].key;
}

export function playRun(charId, seed, opts = {}) {
  const ret = retireOn(data.balance, opts.retire ?? RETIRE);
  let sw = opts.weapon || startOf(charId, ret);
  if (ret && isRetiredWeapon(data, sw)) sw = kindredOf(data, data.characters[charId], true); // C7: as the game resolves a retired start
  const sd = opts.noCompanion ? { ...data, characters: { ...data.characters, [charId]: { ...data.characters[charId], companion: undefined } } } : data; // C6 budget baseline: companions ON (Bond rewired, no damage row) but no companion
  const sim = new Sim({ data: sd, characterId: charId, seed, meta: opts.meta || {}, tree: withGates(opts.tree !== undefined ? opts.tree : metaTree(undefined, sw)), tier: TIER, startWeapon: sw, bond: opts.bond ?? BOND, assist: opts.assist ?? ASSIST, sites: opts.sites ?? SITES, companion: opts.companion ?? COMPANION, retire: opts.retire ?? RETIRE });
  let s = seed * 9301 + 49297;
  const rng = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const DT = 1 / 60;
  const marks = {};
  const mix = { oR: 0, oB: 0, oF: 0, pR: 0, pB: 0, pF: 0, allUsedLvl: null }; // level-up offers/picks by kind: R real (weapon/stat/evolution), B Blessing, F fallback
  let levelups = 0, filler = 0, dead = 0, short = 0, blessPicks = 0, healSwaps = 0, hpLost = 0; // filler = level-ups whose first-shown offer was only fallback cards (heal/gold/xp)
  const t0 = Date.now();
  const darkMore = () => (opts.endless ?? ENDLESS) && sim.state === 'victory' && !sim.endless && sim.stayInDark();
  while ((sim.state === 'running' || sim.state === 'levelup' || darkMore()) && !(sim.endless && sim.time - sim.endless.t0 > 3600) && !(opts.until && sim.time >= opts.until)) { // opts.until: stop early (probes)
    if (sim.state === 'levelup') {
      if (sim.offer.start && (sim.offer.start.startsWith('chest') || sim.offer.start === 'siteBless')) { const key = pick(sim, rng); if (key.startsWith('b:')) blessPicks++; sim.pickCard(key); continue; } // EN8 chest choices are not level-ups
      levelups++;
      if (!sim.offer.gold.length && sim.offer.cards.every((c) => c.kind === 'fallback')) { filler++; if (marks.filler === undefined) marks.filler = Math.round(sim.time); }
      const real = sim.offer.cards.filter((c) => c.kind === 'weapon' || c.kind === 'stat' || c.kind === 'evolution').length + sim.offer.gold.length;
      if (real === 0) { dead++; if (marks.dead === undefined) marks.dead = Math.round(sim.time); }
      if (real < 3) { short++; if (marks.short === undefined) marks.short = Math.round(sim.time); }
      if (sim.offer.cards.some((c) => c.kind === 'blessing') && marks.bless === undefined) marks.bless = Math.round(sim.time);
      for (const c of sim.offer.cards) mix[c.kind === 'blessing' ? 'oB' : c.kind === 'fallback' ? 'oF' : 'oR']++;
      mix.oR += sim.offer.gold.length;
      if (real === 0 && mix.allUsedLvl === null) mix.allUsedLvl = sim.level; // first offer with no weapon/stat/evolution card left
      if (opts.onOffer) opts.onOffer(sim);
      const key = pick(sim, rng);
      mix[key.startsWith('b:') ? 'pB' : key.startsWith('f:') ? 'pF' : 'pR']++;
      if (key.startsWith('b:')) blessPicks++;
      if (key === 'f:heal' && sim.offer?.cards.some((c) => c.key === key && c.swapped)) healSwaps++;
      sim.pickCard(key);
      continue;
    }
    const hp0 = sim.player.hp;
    sim.step(DT, botInput(sim));
    if (opts.onStep) opts.onStep(sim);
    if (sim.player.hp < hp0) hpLost += hp0 - sim.player.hp;
    if (marks.bossKill === undefined && sim.bossKilled) marks.bossKill = Math.round(sim.time);
    if (marks.evo === undefined && sim.weapons.some((w) => w.evo)) marks.evo = Math.round(sim.time);
    const m = Math.floor(sim.time / 60);
    if (sim.time % 60 < DT && !marks[m]) marks[m] = { lvl: sim.level, hp: Math.round(sim.player.hp), en: sim.enemies.length };
  }
  const r = sim.result();
  const ev = (t) => sim.events.filter((e) => e.type === t).length;
  return { ...r, mix, hurtBy: { ...sim.hurtBy }, levelups, filler, hearts: ev("heart"), magnets: ev("magnet"), hurts: ev("hurt"), dead, short, blessPicks, healSwaps, hpLost, dmg: sim.damageDealt, abilityDmg: sim.dmgBy.ophimbers_rise || 0, comp: sim.companion ? { id: sim.companion.id, dmg: sim.dmgBy[sim.companion.id] || 0, bites: sim.companion.bites, dash: sim.companion.dashBitesDone, mark: sim.markBy[sim.companion.id] || 0, absorbed: sim.companion.absorbed || 0, saved: sim.companion.saved || 0, feeds: sim.companion.feeds || 0, spits: sim.companion.spits || 0, ticks: sim.companion.ticks || 0, cmarkUp: sim.cmarkUp || 0, fetches: sim.companion.fetches || 0, pawT: sim.companion.pawT || 0, howled: sim.companion.howled ? 1 : 0, howlHeld: sim.companion.howlHeld || 0, pushed: sim.companion.pushed || 0, healed: sim.companion.healed || 0, burns: sim.companion.burns || 0, sparkHits: sim.companion.sparkHits || 0, relights: sim.companion.relights || 0 } : null, alive: sim.enemies.length, wall: (Date.now() - t0) / 1000, minis: sim.miniKills, chests: sim.chests, sitesSum: sim.sites ? sim.sites.summary() : null, chestTiers: sim.chestLog.slice(), boss: sim.fight ? { dmgBoss: sim.fight.dmgBoss, dmgAdds: sim.fight.dmgAdds, by: { ...sim.bossDmgBy }, hits: { ...sim.fight.byMove }, moves: sim.fight.moves, hpAtStart: sim.fight.hp0 ?? null } : null, marks, evolved: sim.weapons.filter((w) => w.evo).map((w) => w.evo), weaponIds: sim.weapons.map((w) => w.id) };
}

if (process.argv[1] && process.argv[1].endsWith('bot.mjs')) {
  const char = process.argv[2] || 'wren';
  const seeds = Number(process.argv[3] || 3);
  if (process.argv[4]) process.env.WEAPON = process.argv[4]; // note: WEAPON is read at import; pass it as an env var for scripts
  console.error(`bot: GATES=${GATES} META=${process.env.META || 'none'}`);
  for (let sd = 1; sd <= seeds; sd++) {
    const r = playRun(char, sd);
    console.log(`${char} seed ${sd}: ${r.outcome} at ${Math.round(r.time)}s, level ${r.level}, kills ${r.kills}, gold ${r.gold}, boss killed ${r.bossKilled}, weapons ${r.weaponIds.join('+')} evolutions [${r.evolved.join(',')}] firstEvo ${r.marks.evo ?? '-'}s filler ${r.filler}/${r.levelups} first@${r.marks.filler ?? '-'}s (sim ${r.wall.toFixed(1)}s)`);
  }
}
