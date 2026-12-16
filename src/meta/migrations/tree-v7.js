// Tree migration step 7: Companions v2 C8 `retireSummons` (docs/design/companions-v2.md sections 6-7). Runs ONLY when the live tree is
// content version 7, which the tree composes only with the retire switch on (balance.retireSummons); switch off = version 6, no step 7.
// The Ghost Wolves + Raven Flock constellations (31 ids) and the 5 summons ring lanterns retire as tombstones. Every one of the 36 that the
// save owns is refunded in full at the price PAID (FROZEN v6 table x the rising-price steps it was bought at, bounded by what was legally
// possible), gold + soul shards; nodes the starter pick GAVE for free (frozen STARTER_V5 of the save's starter weapon) are never refunded.
// Nothing else changes: the wolf / raven roads stay owned, re-pointed links (Holy Orbit road, Deep Dusk road, tz_marsh, ma_key ...) keep their
// owners, keepsakes, Bond, codex, stats and Dawnglass are untouched, and no node is ever granted here (the choose-your-new-spirit screen, C9,
// does that once, from the respirit flag).
// FREE HEARTS (C8 refund fix): a free heart is never refunded. Two ways a v6 save owns one of the 36 for free:
//   1. the starter pick (grantStarter, the v5 restart's re-grant, the v6 repair): frozen STARTER_V5 of notes.starter.weapon;
//   2. the CHARACTER SYSTEM v2 legacy seed (src/save/chars.js legacySeed, LEGACY_POOL): a pre-v2 profile first loaded by a v5 or v6 build got
//      BOTH old run-1 pool hearts (Ghost Wolves + Holy Orbit) free, whatever its starter, and the save records NO marker of the gift. Its
//      fingerprint: Wren AND Elias both awake (the seed wakes both; a new profile wakes only its pick) and createdAt before the character
//      system reached players (LEGACY_BEFORE). A profile seeded by a v4 build had that free wolves heart refunded once already by the v5
//      restart (its free set held only the starter heart), so if it bought the heart again its net cost is 0: not refunding it is exact too.
// Notes: `summonsNotice` {gold, shards, nodes} when something was refunded; `respirit` {from} when the save's starter weapon is retired.
// Pure, idempotent (a stepped tree owns none of the 36, so a second run refunds 0), untrusted-input safe (own keys of a node-id shape only,
// ranks clamped to the frozen max), never reads live data. A tree that owns an id no version 6 tree could hold was written by version 7+ with
// its stamp forged down: the 36 are cleared WITHOUT a refund (no replay).
import { PRICES_V6, CREEP_V6, V6_IDS } from './tree-v7.prices.js';
import { STARTER_V5 } from './tree-v5.js';

export const MAX_BANK = 1e12;
export const LEGACY_HEARTS_V6 = Object.freeze(['gt_ghost_wolves', 'gt_holy_orbit']); // FROZEN: the old run-1 pool's hearts (legacy seed)
export const LEGACY_BEFORE = 1793498400000; // FROZEN: 2026-11-01T02:00Z, the character system's main merge (0a0d9ef, 01:04Z) + deploy margin
export const RETIRED_STARTERS = Object.freeze(['ghost_wolves', 'raven_flock']); // FROZEN: starter weapons the step hands to the respirit screen

const ID = /^[a-z0-9]{1,4}_[a-z0-9_]{1,40}$/;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const rankIn = (t, id, max) => (Object.hasOwn(t, id) ? Math.min(max, Math.max(0, Math.floor(fin(t[id]) ? t[id] : t[id] === true ? 1 : 0))) : 0);
const stepsOf = (creep, id) => (isObj(creep) && Object.hasOwn(creep, id) && fin(creep[id]) ? Math.max(0, Math.min(1e4, Math.floor(creep[id]))) : 0);

// The legacy-seed fingerprint of an untrusted raw save (chars block + createdAt). A forged value can only lower the refund (or give back
// 150 gold the save could have edited in directly): no new power either way.
export function legacySeeded(chars, createdAt) {
  const awake = (id) => isObj(chars) && Object.hasOwn(chars, id) && isObj(chars[id]) && chars[id].woke === true;
  return awake('wren') && awake('elias') && fin(createdAt) && createdAt >= 0 && createdAt < LEGACY_BEFORE;
}

export function frozenCostV6(p, rank, st) {
  const m = st > 0 && p.grp ? Math.pow(1 + CREEP_V6, st) : 1;
  let gold = 0;
  for (let k = 1; k <= rank; k++) gold += p.g === 0 ? 0 : Math.max(10, Math.round((p.g * Math.pow(p.c, k - 1) * m) / 10) * 10);
  return { gold, shards: p.s * rank, glass: (p.gl || 0) * rank };
}

// rawTree: object-form { id: rank } (untrusted). ctx: { creep (untrusted), starter: the save's starter weapon id (untrusted),
// legacy: true when the save carries the legacy-seed fingerprint (legacySeeded) }.
// -> { tree, gold, shards, glass, refunded, respirit: weapon id | null, replay? }
export function retireSummons(rawTree, ctx = {}) {
  const tree = {};
  if (isObj(rawTree)) for (const id of Object.keys(rawTree)) if (ID.test(id)) tree[id] = rawTree[id];
  const starter = typeof ctx.starter === 'string' && Object.hasOwn(STARTER_V5, ctx.starter) ? ctx.starter : null;
  const respirit = starter && RETIRED_STARTERS.includes(starter) ? starter : null;
  const out = { tree, gold: 0, shards: 0, glass: 0, refunded: 0, respirit };
  const replay = Object.keys(tree).some((id) => !V6_IDS.has(id) && rankIn(tree, id, 1e4) > 0);
  const free = new Set([...(starter ? STARTER_V5[starter] : []), ...(ctx.legacy === true ? LEGACY_HEARTS_V6 : [])]);
  const owned = Object.create(null); // rising-price group -> ranks owned (the most steps any member can have been bought at)
  for (const [id, p] of Object.entries(PRICES_V6)) { const r = rankIn(tree, id, p.m); if (r > 0 && p.grp) owned[p.grp] = (owned[p.grp] || 0) + r; }
  for (const [id, p] of Object.entries(PRICES_V6)) {
    const rank = rankIn(tree, id, p.m);
    delete tree[id];
    if (replay || rank < 1 || free.has(id)) continue;
    const c = frozenCostV6(p, rank, Math.min(stepsOf(ctx.creep, id), p.grp ? owned[p.grp] - rank : 0));
    out.gold = Math.min(MAX_BANK, out.gold + c.gold);
    out.shards = Math.min(MAX_BANK, out.shards + c.shards);
    out.glass = Math.min(MAX_BANK, out.glass + c.glass);
    out.refunded += 1;
  }
  if (replay) out.replay = true;
  return out;
}
