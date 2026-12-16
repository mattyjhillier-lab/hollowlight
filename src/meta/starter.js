// CHARACTER SYSTEM v2 (LOCKED 2026-10-24): a NEW profile picks one hero + one weapon as its starter set; everything else starts locked
// (heroes wake with keepsakes, weapons with their tree heart). The starter weapon's grant = its heart (the weapon unlock) + the gate of its
// first evolution socket (if gated), so every starting weapon begins with exactly one evolution, as Wolves and Orbit always did.
// Pure; `info` = composeTree(...).info (clusters with heart + sockets), `def` = compileTree(...).
import { retireOn, isRetiredWeapon, liveIds, kindredOf } from '../sim/retire.js'; // Companions v2 C7 retire switch (data flag only here: these write saves)
const own = (o, k) => o !== null && typeof o === 'object' && Object.hasOwn(o, k);

export function starterNodes(info, weaponId) {
  const c = info && own(info.clusters, weaponId) ? info.clusters[weaponId] : null;
  if (!c) return [];
  const out = [];
  if (typeof c.heart === 'string') out.push(c.heart);
  // S1 garden: the first branch's seal (socket a): its evolution gate, or the zero-power landmark seal of a starter evolution
  const b = Array.isArray(c.branchInfo) ? c.branchInfo.find((x) => x.socket === 'a') || c.branchInfo[0] : null;
  if (b && typeof b.seal === 'string') { out.push(b.seal); return out; }
  const a = c.sockets && c.sockets.a;
  if (a && typeof a.gate === 'string') out.push(a.gate);
  return out;
}

// Weapons the player may START a run with: every weapon whose heart is owned (gate-free weapons are always open).
export function startableWeapons(data, def, tree) {
  const hearts = (def && def.hearts) || {};
  return Object.keys(data.weapons).filter((id) => {
    if (!data.weapons[id].treeGate) return true;
    const h = own(hearts, id) ? hearts[id] : null;
    return !!(h && own(tree, h) && tree[h] >= 1);
  });
}

// Grants the starter set on a save (mutates; caller validates ids and saves). Returns false for an unknown hero/weapon.
export function grantStarter(save, data, info, def, heroId, weaponId) {
  if (!own(data.characters, heroId) || !own(data.weapons, weaponId)) return false;
  if (retireOn(data.balance) && isRetiredWeapon(data, weaponId)) return false; // C7: a retired weapon's heart is never granted
  const ids = starterNodes(info, weaponId).filter((id) => def && own(def.nodes, id));
  if (!save.tree || typeof save.tree !== 'object') save.tree = {};
  for (const id of ids) save.tree[id] = 1;
  if (!save.chars || typeof save.chars !== 'object') save.chars = {};
  const c = own(save.chars, heroId) ? save.chars[heroId] : (save.chars[heroId] = { xp: 0, keep: 0, woke: false });
  c.woke = true;
  save.notes = { ...(save.notes || {}), starter: { hero: heroId, weapon: weaponId }, loadout: { hero: heroId, weapon: weaponId } };
  return true;
}

// The starter pick's offer (balance.starter = { heroes: ['*'] | [ids], weapons: ['*'] | [ids] }): DATA-driven, known ids only, data order.
// A missing / empty / junk list means "all" (never an empty pick).
export function starterPool(data) {
  const S = data && data.balance && data.balance.starter;
  const pick = (list, all) => {
    if (!Array.isArray(list) || !list.length || list.includes('*')) return all;
    const ok = all.filter((id) => list.includes(id));
    return ok.length ? ok : all;
  };
  return { heroes: pick(S && S.heroes, Object.keys(data.characters)), weapons: pick(S && S.weapons, liveIds(data, Object.keys(data.weapons).filter((id) => !data.weapons[id].unreleased), retireOn(data.balance))) }; // C7: no retired starter
}

// The run's starting spirit (app.startRunNow). want = [picked, this hero's last loadout, any last loadout]; startable = startableWeapons(...).
// OFF: the first wanted startable weapon, else the first startable, else the kindred (today's rule). ON (Companions v2 C7 retire switch): retired
// weapons are never a start; a saved loadout / starter naming one falls back to the hero's kindred (Wren: Spirit Bolts), never to some other
// owned heart. Read-time only: the save is never rewritten here (the respirit screen, C9, does the real hand-off).
export function resolveStart(data, startable, want, heroId, on) {
  const ok = liveIds(data, startable, on);
  const w = want.find((x) => typeof x === 'string' && ok.includes(x));
  const kin = kindredOf(data, data.characters[heroId], on);
  return on ? w || kin : w || ok[0] || kin;
}

// Companions v2 C9: the choose-your-new-spirit hand-off (docs/design/companions-v2.md s7). Only with the retire switch on (the data flag: this
// writes saves) and only while the profile carries `notes.respirit` (the C8 step set it because its starter weapon was retired). Grants the
// picked live starter's heart + first seal (only what is missing, never lowers a rank), records it as the new starter + loadout (same hero),
// and deletes the flag, all on the given save object. The caller saves at once. GRANT-ONCE by construction: the flag is the ticket; once it is
// gone every further call refuses (a double tap, a reload: the schema drops the flag for good once the starter is live, a second tab: the
// store adopts the newer copy instead of overwriting it). Returns { ok, granted: [node ids newly lit] }.
export function respiritPending(save, data) {
  if (!retireOn(data && data.balance)) return null;
  const n = save && save.notes;
  const r = n && n.respirit;
  if (!r || typeof r !== 'object' || typeof r.from !== 'string' || !isRetiredWeapon(data, r.from)) return null;
  if (!n.starter || n.starter.weapon !== r.from) return null;
  return { from: r.from, hero: own(data.characters, n.starter.hero) ? n.starter.hero : null };
}

export function grantRespirit(save, data, info, def, weaponId) {
  const p = respiritPending(save, data);
  if (!p || typeof weaponId !== 'string' || !starterPool(data).weapons.includes(weaponId) || isRetiredWeapon(data, weaponId)) return { ok: false, granted: [] };
  const heroId = p.hero || Object.keys(data.characters)[0];
  const ids = starterNodes(info, weaponId).filter((id) => def && own(def.nodes, id));
  if (!save.tree || typeof save.tree !== 'object') save.tree = {};
  const granted = [];
  for (const id of ids) if (!(own(save.tree, id) && save.tree[id] >= 1)) { save.tree[id] = 1; granted.push(id); }
  const notes = { ...(save.notes || {}), starter: { hero: heroId, weapon: weaponId }, loadout: { hero: heroId, weapon: weaponId } };
  delete notes.respirit;
  save.notes = notes;
  return { ok: true, granted };
}
