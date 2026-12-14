import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const load = (n) => JSON.parse(readFileSync(join(dir, `${n}.json`), 'utf8'));

// Mirror of src/data/index.js: unreleased (hidden) heroes are split out of data.characters.
const allChars = load('characters');
const hiddenCharacters = Object.fromEntries(Object.entries(allChars).filter(([, c]) => c.unreleased === true));
const releasedChars = Object.fromEntries(Object.entries(allChars).filter(([, c]) => c.unreleased !== true));

export const data = {
  balance: load('balance'),
  weapons: load('weapons'),
  evolutions: load('evolutions'),
  characters: releasedChars,
  hiddenCharacters,
  enemies: load('enemies'),
  chapters: load('chapters'),
};
data.tree = loadTree(data, undefined, { retire: data.balance.retireSummons === true }).live; // fragments in src/data/tree/ (W: the wind cluster composes with the retire switch, as src/data/index.js)
data.blessings = load('blessings');
data.tiers = load('tiers');
data.cosmetics = load('cosmetics'); // EXTRAS v1
import { compileTree } from '../src/meta/tree.js';
import { loadTree } from '../src/meta/treefs.mjs';
import { setTreeDef } from '../src/save/schema.js';
export const treeDef = compileTree(data.tree, data);
setTreeDef(treeDef, data);

// Shipped data gates 3 weapons + 9 evolutions behind the skill tree (G1b). Synthetic-tree tests use a copy
// with the gates removed (so a small made-up tree is not "unreachable"); gameplay tests that want the old
// everything-open behaviour use allOpen() on a card context.
const strip = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => { const { treeGate, ...rest } = v; return [k, rest]; }));
export const ungated = (d = data) => ({ ...d, weapons: strip(d.weapons), evolutions: strip(d.evolutions) });
export const allOpen = (ctx) => ({
  ...ctx,
  unlockedWeapons: new Set(Object.keys(data.weapons)),
  unlockedEvolutions: new Set(Object.keys(data.evolutions)),
});

// C12a (Update B on by default): the shipped data now has balance.companions and balance.retireSummons ON. Tests about the OLD game
// (Ghost Wolves / Raven Flock as live spirits, no companion, tree v6) pin both switches OFF explicitly with these: `dataOff` is the same
// data with both flags false and the tree composed with retire off (= the game before the flip); `treeDefOff` is its compiled tree.
// `pinOff()` also points the save schema at the switch-off tree (node --test runs every file in its own process, so it is file-wide).
const balanceOff = { ...data.balance, companions: false, retireSummons: false };
export const dataOff = { ...data, balance: balanceOff };
dataOff.tree = loadTree(dataOff, undefined, { retire: false }).live;
export const treeDefOff = compileTree(dataOff.tree, dataOff);
export function pinOff() { setTreeDef(treeDefOff, dataOff); return { data: dataOff, treeDef: treeDefOff }; }
export function pinOn() { setTreeDef(treeDef, data); return { data, treeDef }; }
// The same pin for a test file's own data object (one built from the JSON or from a script harness): both switches OFF.
export const pinData = (d) => ({ ...d, balance: { ...d.balance, companions: false, retireSummons: false } });
