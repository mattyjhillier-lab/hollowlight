// Status registry for skill-tree status power nodes (docs/design/skill-tree-v2.md C.10).
// A status node lives inside its OWNER weapon's constellation, so it stays dormant until that weapon is unlocked.
// All statuses share ONE budget category (cap 8, weight 0.15): a new status adds choices, not power.
// T1 only validates and budgets these; the sim hooks arrive in T3/T6.
export const STATUSES = Object.freeze({
  bleed: { owner: 'ghost_wolves', unit: 'pct' },
  burn: { owner: 'holy_orbit', also: ['dragonfire_meteor'], unit: 'pct' }, // DM8: the Meteor's crash and pools apply the same shared Burn, so its constellation carries Burn nodes too (one shared cap)
  mark: { owner: 'raven_flock', unit: 'secs' },
  pin: { owner: null, unit: 'secs' }, // reserved: no node ships at launch (Pin is Rally's, boss-immune)
});

// Companions v2 C7 retire switch (docs/design/companions-v2.md section 1): with the switch on, Bleed (Ghost Wolves) and Mark (Raven Flock) lose
// their owners (owner null, like Pin): nothing applies them until Mara (Howie's Bite Mark is his own fixed data, never tree-scaled). Their tree
// status nodes sit in the retired clusters and retire with them (tree v6, C8). Test: no LIVE node targets an ownerless status.
export const RETIRED_OWNERS = Object.freeze(['ghost_wolves', 'raven_flock']);
const STATUSES_RETIRED = Object.freeze(Object.fromEntries(Object.entries(STATUSES).map(([k, v]) => [k, Object.freeze(RETIRED_OWNERS.includes(v.owner) ? { ...v, owner: null } : v)])));
export const statusTable = (on) => (on ? STATUSES_RETIRED : STATUSES);
