// Companions v2 C10 (docs/design/companions-v2.md section 8): Almanac companion pages (p: keys), resting spirits + live-only completion
// (retire switch), retired titles (LOCKED COMPANIONS Q1-Q3 (3)), Characters page companion panel + Bond-step copy, results Bond beat lines,
// hero-card line, the Summoner branch blurb, and the player-text rules (Flambé with its accent, never a bare "the pup", no Hollowlight).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pinOff, data as shipped, treeDef as shippedDef } from './helpers.mjs';
// C12a: Update B ships ON; `data` / `treeDef` here are pinned to both switches OFF (this file builds its own switch-ON tree from them, as before the flip)
const { data, treeDef } = pinOff();
import { readTreeFiles } from '../src/meta/treefs.mjs';
import { composeTree } from '../src/meta/treedata.js';
import { compileTree } from '../src/meta/tree.js';
import { parseSave, serializeSave, setTreeDef } from '../src/save/schema.js';
import { bondDef, xpToLevel } from '../src/meta/bond.js';
import { almanac, ENTRY_KEYS, liveTitles, retiredTitleIds, withTitles, FULL_ALMANAC } from '../src/meta/codex.js';
import { itemFor } from '../src/meta/celebrate.js';
import { charsView, bondCelebration } from '../src/ui/charcopy.js';
import { heroView } from '../src/ui/titlecopy.js';
import { PET, PETX, petOf } from '../src/ui/companioncopy.js';
import { STEP_AT } from '../src/sim/companion.js';
import { TIER_IDS, MARK_IDS } from '../src/sim/tiers.js';

const ON = { ...data, balance: { ...data.balance, retireSummons: true } };
const onC = composeTree(readTreeFiles(), ON, { retire: true });
const defOn = compileTree(onC.live, ON);
const withOn = (fn) => { setTreeDef(defOn, ON); try { return fn(); } finally { setTreeDef(treeDef, data); } };
const FX = JSON.parse(readFileSync(new URL('./fixtures/saves/c8-v6.json', import.meta.url), 'utf8')).saves;
const plain = (b) => JSON.stringify(b, (k, v) => (v instanceof Set ? [...v].sort() : typeof v === 'function' ? undefined : v));
const vet = () => ({ stats: { runs: 40, wins: 20, evolved: { phantom_stampede: 2, howling_legion: 1, dire_alpha: 1, spirit_tempest: 1 }, weaponsUsed: { ghost_wolves: 30, raven_flock: 0 }, charsUsed: { wren: 30, elias: 10 } },
  chars: { wren: { xp: 99999, woke: true }, elias: { xp: 0, woke: true } }, titles: { got: ['friend_wolves'], pick: 'friend_wolves' } });
const RETIRED_EVOS = ['phantom_stampede', 'howling_legion', 'dire_alpha', 'murder_storm', 'dive_bombers', 'spearhead'];

test('C10 codex keys: p:howie + p:flambe appended after every older key (append-only), p:ophimber kept at its slot', () => {
  const n = ENTRY_KEYS.length;
  assert.deepEqual(ENTRY_KEYS.slice(n - 2), ['p:howie', 'p:flambe']);
  assert.equal(ENTRY_KEYS.indexOf('p:ophimber'), 67);
  for (const id of PET_IDS_OF_DATA()) assert.ok(ENTRY_KEYS.includes(`p:${id}`), id);
});
function PET_IDS_OF_DATA() { return Object.values({ ...data.characters, ...data.hiddenCharacters }).map((c) => c.companion && c.companion.id).filter(Boolean); }

test('C10 switches OFF: the book has no companion pages, retired spirits are ordinary pages, explicit false = default (identical)', () => {
  const s = vet();
  const a = almanac(s, data, treeDef, {});
  const b = almanac(s, data, treeDef, { retire: false, companions: false });
  assert.equal(plain(a), plain(b));
  assert.equal(a.pets, undefined);
  assert.ok(a.spirits.some((w) => w.id === 'ghost_wolves' && !w.resting));
  assert.ok(!a.spirits.some((w) => w.id === 'whirlwinds'), 'Whirlwinds lands only with the retire switch');
  assert.ok(a.earned.includes('friend_wolves'), 'switch off: the wolf page is whole, so the title is earned (today\'s game)');
  assert.equal(liveTitles(s.titles, data, false), s.titles, 'off = the same object');
});

test('C10 companions ON: one page per hero pet, met once its hero walked, steps lit by Bond, counted on the Wickbearers page', () => {
  const s = vet();
  const off = almanac(s, data, treeDef, {});
  const b = almanac(s, data, treeDef, { companions: true });
  assert.deepEqual(b.pets.map((p) => p.id), Object.values(data.characters).map((c) => c.companion.id));
  const howie = b.pets.find((p) => p.id === 'howie');
  assert.equal(howie.met, true); assert.equal(howie.bond, 25); assert.ok(howie.steps.every((x) => x.lit));
  assert.deepEqual(howie.steps.map((x) => x.lvl), Object.values(STEP_AT));
  const fl = b.pets.find((p) => p.id === 'flambe');
  assert.equal(fl.met, true); assert.equal(fl.bond, 0); assert.ok(fl.steps.every((x) => !x.lit));
  assert.equal(fl.name, 'Flambé');
  const op = b.pets.find((p) => p.id === 'ophimber');
  assert.equal(op.met, false, 'Lucinda never walked');
  assert.ok(b.unlocked.has('p:howie') && b.unlocked.has('p:flambe') && !b.unlocked.has('p:ophimber'));
  const ht = (x) => x.tabs.find((t) => t.id === 'heroes');
  assert.equal(ht(b).total, ht(off).total + 3); assert.equal(ht(b).found, ht(off).found + 2);
  assert.equal(b.pages.total, off.pages.total + 3);
  assert.equal(b.heroes.find((h) => h.id === 'wren').pet, 'with Howie, her Tracker');
  assert.equal(itemFor('p:howie', b, data).title, 'Howie', 'the results ledger names a newly met companion');
});

test('C10 retire ON: retired spirits rest (owners only, found evolutions kept), never counted; Whirlwinds is live', () => {
  const s = vet();
  const off = almanac(s, data, treeDef, {});
  const on = almanac(s, data, treeDef, { retire: true });
  const gw = on.spirits.find((w) => w.id === 'ghost_wolves');
  assert.ok(gw.resting && gw.known); assert.deepEqual(gw.evos.map((e) => e.id).sort(), ['dire_alpha', 'howling_legion', 'phantom_stampede']);
  assert.ok(gw.evos.every((e) => e.state === 'found'));
  assert.equal(on.spirits.find((w) => w.id === 'raven_flock'), undefined, 'never walked with ravens: no resting page');
  assert.ok(on.spirits.some((w) => w.id === 'whirlwinds' && !w.resting));
  assert.equal(on.spirits[on.spirits.length - 1].id, 'ghost_wolves', 'resting pages sort last');
  const st = (x) => x.tabs.find((t) => t.id === 'spirits');
  assert.equal(st(on).total, st(off).total - RETIRED_EVOS.length + 3);
  assert.equal(st(on).found, st(off).found - 3);
  assert.equal(on.pages.total, off.pages.total - RETIRED_EVOS.length + 3);
  for (const id of RETIRED_EVOS) assert.ok(!on.complete.has(`c:${data.evolutions[id].weapon}`));
  assert.ok(on.unlocked.has('e:phantom_stampede'), 'a found retired evolution keeps its bit (read / told)');
});

// a lantern that has done everything LIVE (no wolf / raven evolution ever found)
function everything(retire) {
  const D = retire ? ON : data;
  const evolved = {};
  for (const [id, ev] of Object.entries(D.evolutions)) {
    const w = D.weapons[ev.weapon];
    if (w.unreleased || (retire && (w.retired || ev.retired)) || (!retire && w.afterRetire)) continue;
    evolved[id] = 1;
  }
  const killsByEnemy = {}; for (const id of Object.keys(D.enemies)) killsByEnemy[id] = 1e6;
  const heroes = {}; for (const h of Object.keys(D.characters)) heroes[h] = { clears: 1, first: true };
  const tiers = { cursed_forest: Object.fromEntries(TIER_IDS.map((t) => [t, { runs: 5, clears: 5, stars: 7, heroes, best: { t: 900 } }])) };
  return { stats: { runs: 100, wins: 50, killsByEnemy, bossKills: { elder_treant: 100 }, evolved, markedKills: 999, tiers, charsUsed: Object.fromEntries(Object.keys(D.characters).map((h) => [h, 5])),
    sites: { wLamps: 99, lamps: 99, wRoads: 99, roads: 99, wKnots: 99, knots: 99 } }, tree: { [FULL_ALMANAC]: 1 }, chars: Object.fromEntries(Object.keys(D.characters).map((h) => [h, { xp: 10, woke: true }])) };
}
test('C10 live-only completion: a lantern that never had wolves or ravens can still finish the spirits page and the whole book (retire ON)', () => {
  const on = almanac(everything(true), ON, defOn, { retire: true, companions: true });
  assert.ok(on.complete.has('c:spirits'), 'spirits whole without the six retired evolutions');
  assert.ok(on.complete.has('c:book'), `book whole: ${on.pages.found} / ${on.pages.total}`);
  assert.ok(on.complete.has('c:whirlwinds'));
  assert.ok(!on.earned.includes('friend_wolves') && !on.earned.includes('friend_ravens'));
  assert.ok(on.earned.includes('friend_winds') && on.earned.includes('friend_spirits') && on.earned.includes('hollow_remembers'));
  const off = almanac(everything(true), data, treeDef, {});
  assert.ok(!off.complete.has('c:spirits'), 'switch off: the wolf and raven evolutions still count (today\'s game)');
});

test('C10 titles: Friend of Wolves / Ravens retired for everyone with the switch on (view + save), with a line on the summons notice', () => {
  assert.deepEqual(retiredTitleIds(data), ['friend_wolves', 'friend_ravens']);
  assert.deepEqual(liveTitles({ got: ['friend_wolves', 'friend_glyphs'], pick: 'friend_wolves' }, data, true), { got: ['friend_glyphs'], pick: '' });
  assert.deepEqual(withTitles({ got: [], pick: '' }, almanac(vet(), data, treeDef, { retire: true }).earned).got.includes('friend_wolves'), false);
  // save: f3 veteran (refunded by tree step 7, so its summons notice waits) holding both titles
  const raw = JSON.parse(typeof FX.f3_veteran === 'string' ? FX.f3_veteran : JSON.stringify(FX.f3_veteran));
  raw.titles = { got: ['friend_wolves', 'friend_ravens', 'friend_glyphs'], pick: 'friend_ravens' };
  const off = parseSave(JSON.stringify(raw));
  assert.ok(off.ok); assert.deepEqual(off.save.titles.got, ['friend_wolves', 'friend_ravens', 'friend_glyphs'], 'switch off: untouched');
  const on = withOn(() => parseSave(JSON.stringify(raw)));
  assert.ok(on.ok);
  assert.deepEqual(on.save.titles, { got: ['friend_glyphs'], pick: '' });
  assert.equal(on.save.notes.summonsNotice.titles, 3);
  const again = withOn(() => parseSave(JSON.stringify(serializeSave(on.save))));
  assert.equal(again.save.notes.summonsNotice.titles, 3, 'kept until the notice is dismissed');
  const forged = withOn(() => parseSave(JSON.stringify({ ...raw, titles: { got: [] }, notes: { ...on.save.notes, summonsNotice: { gold: 1, titles: 'x' } } })));
  assert.equal(forged.save.notes.summonsNotice.titles, undefined, 'a hostile value is dropped');
  assert.equal(PETX.titlesRest(['Friend of Wolves', 'Friend of Ravens']), 'Your Friend of Wolves and Friend of Ravens titles rest with them.');
});

test('C10 Characters page: companion panel (4 steps lit / dim), named notch row, the step joins its gift row (one gift per level, review N7)', () => {
  const D = bondDef(data.balance, { companions: true });
  const s = { chars: { wren: { xp: xpToLevel(D, 16) + 1, woke: true }, elias: { xp: 0, woke: true } } };
  const off = charsView(s, data, null);
  assert.equal(off.find((v) => v.id === 'wren').companion, undefined);
  assert.ok(off.every((v) => !v.perks || v.perks.every((p) => p.also === undefined)));
  const on = charsView(s, data, null, { companions: true });
  const w = on.find((v) => v.id === 'wren');
  assert.equal(w.companion.line, 'with Howie, her Tracker');
  assert.deepEqual(w.companion.steps.map((x) => [x.lvl, x.lit]), [[5, true], [10, true], [15, true], [25, false]]);
  assert.equal(w.companion.count, '3 / 4 steps');
  assert.equal(w.perks.find((p) => p.lvl === 5).also, 'Howie learns Fetch');
  assert.equal(w.perks.find((p) => p.lvl === 20).also, undefined);
  const e = on.find((v) => v.id === 'elias');
  assert.equal(e.stats[3].label, 'Flambé'); assert.equal(e.companion.steps.filter((x) => x.lit).length, 0);
});

test('C10 results Bond beat: names the companion (notch line + new step line); off = unchanged', () => {
  const on = (from, to) => bondCelebration({ hero: 'wren', from, to, gain: 80 }, data, { companions: true })[0].sub;
  assert.ok(on(3, 4).includes('Howie bites harder'));
  assert.ok(on(4, 5).includes('New for Howie: Fetch'));
  assert.ok(on(24, 25).includes('New for Howie: Howl'));
  const fl = bondCelebration({ hero: 'elias', from: 9, to: 10, gain: 80 }, data, { companions: true })[0].sub;
  assert.ok(fl.includes('New for Flambé: Flare'));
  const off = bondCelebration({ hero: 'wren', from: 4, to: 5, gain: 80 }, data)[0].sub;
  assert.ok(!/Howie/.test(off));
  assert.equal(JSON.stringify(bondCelebration({ hero: 'wren', from: 4, to: 5, gain: 80 }, data, { companions: false })), JSON.stringify(bondCelebration({ hero: 'wren', from: 4, to: 5, gain: 80 }, data)));
});

test('C10 hero card: companion line only when asked (switch on); Summoner branch blurb switch-on only', () => {
  const c = data.characters.wren;
  assert.equal(heroView('wren', c, '').companion, undefined);
  const v = heroView('wren', c, '', { companion: petOf(c).with, petImg: '' });
  assert.equal(v.companion, 'with Howie, her Tracker');
  assert.match(treeDef.branches.summoner.blurb, /Wolves, ravens/, 'switch off: unchanged');
  assert.ok(!/wolves|ravens/i.test(defOn.branches.summoner.blurb), defOn.branches.summoner.blurb);
  assert.ok(defOn.branches.summoner.blurb.length <= 160);
});

// ---- player-text rules: Flambé keeps its accent, never a bare "the pup", nothing says Hollowlight
function strings(v, out = [], key = '') {
  if (typeof v === 'string') { if (!key.startsWith('_') && key !== 'id' && key !== 'note') out.push(v); }
  else if (typeof v === 'function') { try { out.push(String(v(...Array(Math.max(1, v.length)).fill('Wren')))); } catch { out.push(String(v(['Wren', 'Elias']))); } }
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strings(x, out, k);
  return out;
}
test('C10 copy rules: Flambé with the accent, never a bare "the pup", no Hollowlight, short young-reader sentences', () => {
  const texts = [...strings(PET), ...strings(PETX)];
  for (const n of ['characters', 'cosmetics', 'weapons', 'evolutions', 'blessings']) strings(JSON.parse(readFileSync(new URL(`../src/data/${n}.json`, import.meta.url), 'utf8')), texts);
  for (const f of readdirSync(new URL('../src/data/tree/', import.meta.url))) if (f.endsWith('.json')) strings(JSON.parse(readFileSync(new URL(`../src/data/tree/${f}`, import.meta.url), 'utf8')), texts);
  // copy modules: string literals outside comments
  for (const f of readdirSync(new URL('../src/ui/', import.meta.url)).filter((x) => /copy\.js$/.test(x))) {
    const src = readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
    for (const m of src.matchAll(/'([^'\\\n]|\\.)*'|`([^`\\]|\\.)*`/g)) texts.push(m[0]);
  }
  const bad = texts.filter((t) => /Flambe(?!́)/.test(t) || /\bthe pup\b/i.test(t) || /hollowlight/i.test(t.replace(/hollowlight[:.-]/gi, '')));
  assert.deepEqual(bad, []);
  for (const p of Object.values(PET)) {
    for (const t of [p.line, p.does, ...p.steps.map((x) => x.text)]) for (const sentence of t.split(/(?<=\.)\s/)) assert.ok(sentence.split(/\s+/).length <= 22, `long sentence: ${sentence}`);
  }
  assert.ok(PET.flambe.name === 'Flambé' && PET.flambe.steps.every((x) => !/Flambe(?!é)/.test(x.text)));
});
