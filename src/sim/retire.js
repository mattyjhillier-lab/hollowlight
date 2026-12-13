// Companions v2 C7 RETIRE SWITCH (docs/design/companions-v2.md section 1). Pure, no DOM, no RNG.
// Behind ONE flag: balance.retireSummons (default false) or a run's debug option (?retire=1, a debug run, never banked, never saved).
// OFF = today's game, byte-identical (every helper below returns its input unchanged). ON = weapons and evolutions marked `retired: true`
// (Ghost Wolves, Raven Flock and their six evolutions) are never offered, never granted, never a start; Wren's kindred becomes
// `kindredAfterRetire` (spirit_bolts, locked). Data and sim code stay one release for codex pages and Mara's later raven.
const own = (o, k) => o !== null && typeof o === 'object' && Object.hasOwn(o, k);

// strict: only true turns it on; false forces off; anything else = the data flag
export function retireOn(balance, opt) {
  return opt === true || (opt !== false && !!balance && balance.retireSummons === true);
}

export const isRetiredWeapon = (data, id) => own(data && data.weapons, id) && data.weapons[id].retired === true;
// an evolution is retired if it is marked, or if its weapon is
export const isRetiredEvo = (data, id) => own(data && data.evolutions, id) && (data.evolutions[id].retired === true || isRetiredWeapon(data, data.evolutions[id].weapon));
export const isRetired = (data, id) => isRetiredWeapon(data, id) || isRetiredEvo(data, id);

// Every retired id (weapons + evolutions), data order.
export function retiredIds(data) {
  const w = Object.keys((data && data.weapons) || {}).filter((id) => isRetiredWeapon(data, id));
  const e = Object.keys((data && data.evolutions) || {}).filter((id) => isRetiredEvo(data, id));
  return [...w, ...e];
}

// The run's data with retired weapons and evolutions left out (shallow: every other table is the same object). Cached per data object.
const VIEW = new WeakMap();
export function retireView(data) {
  if (!data || typeof data !== 'object') return data;
  if (VIEW.has(data)) return VIEW.get(data);
  const keep = (tbl, bad) => Object.fromEntries(Object.entries(tbl || {}).filter(([id]) => !bad(data, id)));
  const v = { ...data, weapons: keep(data.weapons, isRetiredWeapon), evolutions: keep(data.evolutions, isRetiredEvo) };
  VIEW.set(data, v);
  return v;
}

// Weapon ids with the retired ones dropped when on (a copy; unchanged order).
export function liveIds(data, ids, on) {
  return on ? ids.filter((id) => !isRetired(data, id)) : ids;
}

// A hero's kindred (built-in default) spirit. OFF: `kindred` as today. ON and the kindred is retired: `kindredAfterRetire` (if live), else the
// first live starter weapon. `c` = the character object (heroes may be hidden, so the caller resolves it).
export function kindredOf(data, c, on) {
  const k = c && c.kindred;
  if (!on || !isRetiredWeapon(data, k)) return k;
  const a = c.kindredAfterRetire;
  if (typeof a === 'string' && own(data.weapons, a) && !isRetiredWeapon(data, a)) return a;
  const S = data.balance && data.balance.starter && Array.isArray(data.balance.starter.weapons) ? data.balance.starter.weapons : Object.keys(data.weapons);
  return S.find((id) => own(data.weapons, id) && !isRetiredWeapon(data, id) && !data.weapons[id].unreleased) || k;
}
