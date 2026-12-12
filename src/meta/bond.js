// CHARACTER SYSTEM v2 (LOCKED 2026-10-24; docs/design/characters-v2.md): Bond levels + keepsakes. Pure JS, no DOM, no Phaser.
// Bond XP is earned in a run but banked ONLY at results (bankRun); the level is read once at Sim construction (stats fixed all run).
// Every number lives in balance.json `bond` / `keepsake`; anything missing or malformed fails closed to "no bonus".
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const own = (o, k) => isObj(o) && Object.hasOwn(o, k);
export const BOND_STATS = ['hp', 'ward', 'speed', 'damage', 'companion'];
// Companions v2 C6 (docs/design/companions-v2.md 3): with companions ON the cycle's `damage` slot becomes `companion` IN PLACE (same position,
// same XP curve), so every save keeps identical XP, level, HP, ward and speed at every level; the damage row is gone and each `companion`
// notch is one small capped potency step read by src/sim/companion.js. OFF = the data cycle untouched (today's game).
export const COMPANION_NOTCH_CAP = 10; // hard ceiling on notches a companion reads, whatever the data says
// BOND SIZE (LOCKED 2026-10-24): small named perks at milestone levels; generic effects only (same ladder for every character).
export const PERK_KEYS = { pickup: [1, 30], abilityCd: [1, 20], xp: [1, 15], heartHeal: [1, 30], gold: [1, 20] }; // effect -> [min, max] % per perk
const HARD_CAP = 99;

// balance.bond -> a clean definition (or null = Bond off). opts.companions: true/false = companions on/off for this read (the Sim passes the
// run's own switch, so ?companion=1 rewires too); undefined = the data flag balance.companions (strict true).
export function bondDef(balance, opts = {}) {
  const b = balance && balance.bond;
  if (!isObj(b)) return null;
  const comp = typeof opts.companions === 'boolean' ? opts.companions : balance.companions === true;
  const cap = Number.isInteger(b.cap) && b.cap >= 1 && b.cap <= HARD_CAP ? b.cap : 0;
  let cycle = Array.isArray(b.cycle) ? b.cycle.filter((s) => BOND_STATS.includes(s) && s !== 'companion').slice(0, 8) : []; // `companion` is never read from data
  if (comp) cycle = cycle.map((s) => (s === 'damage' ? 'companion' : s));
  if (!cap || !cycle.length || !isObj(b.cost) || !fin(b.cost.base) || b.cost.base <= 0 || !fin(b.cost.step) || b.cost.step < 0) return null;
  const total = {};
  for (const s of BOND_STATS) total[s] = s !== 'companion' && own(b.total, s) && fin(b.total[s]) ? Math.min(10, Math.max(0, b.total[s])) : 0; // % at cap; hard 10% ceiling
  if (comp) total.damage = 0; // the damage row is replaced, never summed with the companion
  const earn = {};
  for (const k of ['kills', 'chest', 'boss', 'minute', 'dawn']) earn[k] = own(b.earn, k) && fin(b.earn[k]) ? Math.max(0, b.earn[k]) : 0;
  const runCap = fin(b.runCap) ? Math.max(0, Math.min(10000, b.runCap)) : 0;
  const seedPerRun = fin(b.seedPerRun) ? Math.max(0, Math.min(1000, b.seedPerRun)) : 0;
  const seedCap = Number.isInteger(b.seedCap) ? Math.max(0, Math.min(cap, b.seedCap)) : 0;
  const perks = [];
  if (Array.isArray(b.perks)) for (const p of b.perks.slice(0, 10)) {
    if (!isObj(p) || !Number.isInteger(p.lvl) || p.lvl < 1 || p.lvl > cap || !own(PERK_KEYS, p.effect) || !fin(p.pct)) continue;
    const [lo, hi] = PERK_KEYS[p.effect];
    if (p.pct < lo || p.pct > hi || perks.some((q) => q.lvl === p.lvl)) continue;
    perks.push({ lvl: p.lvl, effect: p.effect, pct: p.pct, id: typeof p.id === 'string' && /^[a-z_]{1,24}$/.test(p.id) ? p.id : `b${p.lvl}` });
  }
  perks.sort((a, b2) => a.lvl - b2.lvl);
  return { cap, cycle, companions: comp, cost: { base: b.cost.base, step: b.cost.step }, total, earn, runCap, seedPerRun, seedCap, perks };
}

// XP needed to go from level L-1 to L (L >= 1).
export const levelCost = (D, L) => Math.round(D.cost.base + D.cost.step * (L - 1));
// Total XP to reach level L from 0.
export function xpToLevel(D, L) { let t = 0; for (let k = 1; k <= Math.min(L, D.cap); k++) t += levelCost(D, k); return t; }
export const maxXp = (D) => xpToLevel(D, D.cap);
export function levelOf(D, xp) {
  if (!D || !fin(xp) || xp <= 0) return 0;
  let L = 0, need = 0;
  while (L < D.cap && xp >= need + levelCost(D, L + 1)) { need += levelCost(D, L + 1); L++; }
  return L;
}

// The stat step a level gives (cycle order), and the full bonus at a level: { hpMul, ward (fraction of damage taken removed), speedMul }.
export const levelStat = (D, L) => D.cycle[(L - 1) % D.cycle.length];
export const perkAt = (D, L) => (D ? D.perks.find((p) => p.lvl === L) || null : null);
function stepsAt(D, L) {
  const n = {};
  for (const s of BOND_STATS) n[s] = 0;
  for (let k = 1; k <= L; k++) n[levelStat(D, k)]++;
  return n;
}
export function stepPct(D, stat) {
  const atCap = stepsAt(D, D.cap)[stat];
  return atCap ? D.total[stat] / atCap : 0;
}
export function bondBonus(D, level) {
  const out = { hpMul: 1, ward: 0, speedMul: 1, damageMul: 1, companion: 0, level: 0, perks: [], mods: {} };
  if (!D || !Number.isInteger(level) || level <= 0) return out;
  const L = Math.min(D.cap, level);
  const n = stepsAt(D, L);
  out.level = L;
  out.hpMul = 1 + (n.hp * stepPct(D, 'hp')) / 100;
  out.ward = (n.ward * stepPct(D, 'ward')) / 100;
  out.speedMul = 1 + (n.speed * stepPct(D, 'speed')) / 100;
  out.damageMul = 1 + (n.damage * stepPct(D, 'damage')) / 100;
  out.companion = Math.min(COMPANION_NOTCH_CAP, n.companion); // notches (a count; the companion data sizes each step)
  for (const p of D.perks) if (p.lvl <= L) { out.perks.push(p); out.mods[p.effect] = (out.mods[p.effect] || 0) + p.pct; }
  return out;
}

// Bond XP a finished run earns (untrusted result: every field clamped). Debug runs never reach this (app.bankRun).
export function runBondXp(D, r) {
  if (!D || !isObj(r)) return 0;
  const pos = (v, max = 1e6) => (fin(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const E = D.earn;
  let xp = 0;
  if (E.kills > 0) xp += Math.floor(pos(r.kills) / E.kills);
  xp += pos(r.chests, 50) * E.chest;
  if (r.bossKilled === true) xp += E.boss;
  xp += Math.floor((fin(r.time) ? Math.max(0, Math.min(3600, r.time)) : 0) / 60) * E.minute;
  if (r.outcome === 'victory') xp += E.dawn;
  return Math.floor(Math.min(D.runCap, xp));
}

// Keepsakes (balance.keepsake): { need, chest, boss } -> clean, or null (no drops).
export function keepsakeDef(balance) {
  const k = balance && balance.keepsake;
  if (!isObj(k) || !Number.isInteger(k.need) || k.need < 1 || k.need > 20) return null;
  const p = (v) => (fin(v) ? Math.max(0, Math.min(1, v)) : 0);
  return { need: k.need, chest: p(k.chest), boss: p(k.boss) };
}
