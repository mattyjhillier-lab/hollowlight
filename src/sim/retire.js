// Companions v2 C7 RETIRE SWITCH (docs/design/companions-v2.md section 1). Pure, no DOM, no RNG.
// Behind ONE flag: balance.retireSummons (default TRUE since C12a; was false through C11) or a run's debug option (?retire=1 / ?retire=0, a debug run, never banked, never saved).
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

// Chunk W (wind weapon): content that lands WITH the retire switch (weapons.json `afterRetire: true`, Whirlwinds, and its evolutions). Switch OFF:
// left out everywhere (the run's data, offers, starts, the tree cluster, the Almanac), so the game stays byte-identical to before W. ON: live.
export const isAfterRetireWeapon = (data, id) => own(data && data.weapons, id) && data.weapons[id].afterRetire === true;
export const isAfterRetireEvo = (data, id) => own(data && data.evolutions, id) && (data.evolutions[id].afterRetire === true || isAfterRetireWeapon(data, data.evolutions[id].weapon));
export const isAfterRetire = (data, id) => isAfterRetireWeapon(data, id) || isAfterRetireEvo(data, id);
// Hidden for this switch state: retired content when ON, after-retire content when OFF.
export const isOffForSwitch = (data, id, on) => (on ? isRetired(data, id) : isAfterRetire(data, id));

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
  const v = retireTuned({ ...data, weapons: keep(data.weapons, isRetiredWeapon), evolutions: keep(data.evolutions, isRetiredEvo) });
  VIEW.set(data, v);
  return v;
}

// C11 RETIRE TUNE (decided by Claude, Matt delegated 2026-12-12): balance.retireTune holds number overrides that apply ONLY with the switch on
// (this view), so switch-off runs never read it (byte-identical). Shape: { weapons: { id: { stats: { stat: { key: n } }, tune: { key: n } } },
// evolutions: { id: { tune: { key: n } } }, balance: { key: n, table: { key: n } } }. Only existing ids/keys whose current value is a finite number are replaced,
// only by a finite number within x0.25..x4 of it (a 0 by one within -4..4) (bad or out-of-range entries are ignored; sim code clamps every value again). Copies, never mutates.
const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const okNum = (cur, n) => typeof cur === 'number' && Number.isFinite(cur) && typeof n === 'number' && Number.isFinite(n) && (cur === 0 ? Math.abs(n) <= 4 : n / cur >= 0.25 && n / cur <= 4);
function numPatch(base, p) {
  if (!isObj(base) || !isObj(p)) return base;
  let out = base;
  for (const k of Object.keys(p)) if (own(base, k) && okNum(base[k], p[k])) { if (out === base) out = { ...base }; out[k] = p[k]; }
  return out;
}
export function retireTuned(v) {
  const T = v.balance && v.balance.retireTune;
  if (!isObj(T)) return v;
  const out = { ...v };
  if (isObj(T.balance)) { // numbers, plus one level into a number table (e.g. hpScale.linear)
    let b = numPatch(v.balance, T.balance);
    for (const k of Object.keys(T.balance)) if (isObj(T.balance[k]) && own(v.balance, k) && isObj(v.balance[k])) { const nb = numPatch(v.balance[k], T.balance[k]); if (nb !== v.balance[k]) { if (b === v.balance) b = { ...v.balance }; b[k] = nb; } }
    out.balance = b;
  }
  if (isObj(T.weapons)) {
    out.weapons = { ...v.weapons };
    for (const id of Object.keys(T.weapons)) {
      const P = T.weapons[id], w = own(v.weapons, id) ? v.weapons[id] : null;
      if (!w || !isObj(P)) continue;
      const nw = { ...w };
      if (isObj(P.stats) && isObj(w.stats)) { nw.stats = { ...w.stats }; for (const st of Object.keys(P.stats)) if (own(w.stats, st)) nw.stats[st] = numPatch(w.stats[st], P.stats[st]); }
      if (isObj(P.tune) && isObj(w.tune)) nw.tune = numPatch(w.tune, P.tune);
      out.weapons[id] = nw;
    }
  }
  if (isObj(T.evolutions)) {
    out.evolutions = { ...v.evolutions };
    for (const id of Object.keys(T.evolutions)) {
      const P = T.evolutions[id], e = own(v.evolutions, id) ? v.evolutions[id] : null;
      if (e && isObj(P) && isObj(P.tune) && isObj(e.tune)) out.evolutions[id] = { ...e, tune: numPatch(e.tune, P.tune) };
    }
  }
  return out;
}

// The run's data with the after-retire content left out (switch OFF). No such content = the same object (byte-identical runs). Cached per data object.
const PRE = new WeakMap();
export function preRetireView(data) {
  if (!data || typeof data !== 'object') return data;
  if (PRE.has(data)) return PRE.get(data);
  const has = Object.keys(data.weapons || {}).some((id) => isAfterRetireWeapon(data, id)) || Object.keys(data.evolutions || {}).some((id) => isAfterRetireEvo(data, id));
  const keep = (tbl, bad) => Object.fromEntries(Object.entries(tbl || {}).filter(([id]) => !bad(data, id)));
  const v = has ? { ...data, weapons: keep(data.weapons, isAfterRetireWeapon), evolutions: keep(data.evolutions, isAfterRetireEvo) } : data;
  PRE.set(data, v);
  return v;
}
// The run's data for a switch state.
export const switchView = (data, on) => (on ? retireView(data) : preRetireView(data));

// Weapon ids with the retired ones dropped when on, the after-retire ones dropped when off (a copy; unchanged order).
export function liveIds(data, ids, on) {
  return on ? ids.filter((id) => !isRetired(data, id)) : ids.filter((id) => !isAfterRetire(data, id));
}

// A hero's kindred (built-in default) spirit. OFF: `kindred` as today. ON and the kindred is retired: `kindredAfterRetire` (if live), else the
// first live starter weapon. `c` = the character object (heroes may be hidden, so the caller resolves it).
export function kindredOf(data, c, on) {
  const k = c && c.kindred;
  if (!on || !isRetiredWeapon(data, k)) return k;
  const a = c.kindredAfterRetire;
  if (typeof a === 'string' && own(data.weapons, a) && !isRetiredWeapon(data, a)) return a;
  const S = data.balance && data.balance.starter && Array.isArray(data.balance.starter.weapons) ? data.balance.starter.weapons : Object.keys(data.weapons);
  return S.find((id) => own(data.weapons, id) && !isRetiredWeapon(data, id) && !data.weapons[id].unreleased) || k; // (an after-retire weapon is live when ON)
}
