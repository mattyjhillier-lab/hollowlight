// Companions v2 C9: the choose-your-new-spirit hand-off (docs/design/companions-v2.md s7) + the once-only summons notice.
// Grant-once (double tap, reload, two tabs), persistence (5b), switch off = nothing, hostile input, young-reader copy, DOM without innerHTML.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pinOff, data as shipped, treeDef as shippedDef } from './helpers.mjs';
// C12a: Update B ships ON; `data` / `treeDef` here are pinned to both switches OFF (this file builds its own switch-ON tree from them, as before the flip)
const { data, treeDef } = pinOff();
import { readTreeFiles } from '../src/meta/treefs.mjs';
import { composeTree } from '../src/meta/treedata.js';
import { compileTree } from '../src/meta/tree.js';
import { parseSave, serializeSave, setTreeDef } from '../src/save/schema.js';
import { grantRespirit, respiritPending, starterNodes, starterPool } from '../src/meta/starter.js';
import { SaveStore } from '../src/save/store.js';

function mkNode(tag) {
  const n = { tag, children: [], attrs: {}, _cls: new Set(), _text: '', listeners: {}, style: { setProperty() {} },
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    appendChild(c) { this.children.push(c); return c; }, append(...cs) { cs.forEach((c) => this.children.push(c)); }, remove() { n.removed = true; },
    replaceChildren(...cs) { n.children = cs; }, insertBefore(c) { n.children.unshift(c); return c; },
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); },
    fire(t, ev = {}) { (this.listeners[t] || []).forEach((f) => f({ preventDefault() {}, stopPropagation() {}, ...ev })); },
    focus() { globalThis.document.activeElement = n; }, click() { n.fire('click'); }, querySelector() { return null; } };
  n.classList = { add: (...c) => c.forEach((x) => n._cls.add(x)), remove: (...c) => c.forEach((x) => n._cls.delete(x)), contains: (c) => n._cls.has(c) };
  Object.defineProperty(n, 'className', { get: () => [...n._cls].join(' '), set: (v) => { n._cls = new Set(String(v).split(/\s+/).filter(Boolean)); } });
  Object.defineProperty(n, 'textContent', { get: () => n._text + n.children.map((c) => c.textContent).join(''), set: (v) => { n._text = String(v); n.children = []; } });
  Object.defineProperty(n, 'innerHTML', { get() { throw new Error('innerHTML read'); }, set() { throw new Error('innerHTML write'); } });
  return n;
}
globalThis.document = { createElement: mkNode, createElementNS: (ns, t) => Object.assign(mkNode(t), { ns }), activeElement: null };
const { buildSpiritSelect } = await import('../src/ui/title.js');
const { RESPIRIT, SPIRIT_LINES } = await import('../src/ui/titlecopy.js');
const walk = (n, f) => { f(n); n.children.forEach((c) => walk(c, f)); };
const find = (r, p) => { const o = []; walk(r, (n) => { if (p(n)) o.push(n); }); return o; };
const ev = (key) => ({ key, preventDefault() {} });

const FX = JSON.parse(readFileSync(new URL('./fixtures/saves/c8-v6.json', import.meta.url), 'utf8')).saves;
const ON = { ...data, balance: { ...data.balance, retireSummons: true } };
const onC = composeTree(readTreeFiles(), ON, { retire: true });
const defOn = compileTree(onC.live, ON);
const withOn = (fn) => { setTreeDef(defOn, ON); try { return fn(); } finally { setTreeDef(treeDef, data); } };
const load = (text) => { const r = parseSave(text); assert.ok(r.ok, r.error); return r.save; };
const trip = (s) => JSON.stringify(serializeSave(s));
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const KEY = 'hollowlight:save';
const pick = (s, w) => grantRespirit(s, ON, onC.info, defOn, w);

test('C9 switch off: no respirit pending, grant refused, save untouched', () => {
  const s = load(FX.f1_wolves_starter);
  assert.equal(respiritPending(s, data), null);
  const before = trip(s);
  assert.deepEqual(grantRespirit(s, data, onC.info, defOn, 'spirit_bolts'), { ok: false, granted: [] });
  assert.equal(trip(s), before);
});

test('C9 offer: the live starters only (no retired spirit), Whirlwinds with the switch', () => {
  const w = starterPool(ON).weapons;
  for (const id of ['ghost_wolves', 'raven_flock']) assert.ok(!w.includes(id), id);
  for (const id of ['spirit_bolts', 'chain_lightning', 'holy_orbit', 'dragonfire_meteor']) assert.ok(w.includes(id), id);
});

test('C9 grant-once: pick grants heart + first seal, records the new starter, clears the flag; a second pick (double tap) changes nothing', () => withOn(() => {
  for (const [fx, from] of [[FX.f1_wolves_starter, 'ghost_wolves'], [FX.f2_raven_starter, 'raven_flock']]) {
    const s = load(fx);
    assert.deepEqual(respiritPending(s, ON), { from, hero: s.notes.starter.hero });
    const hero = s.notes.starter.hero;
    const r = pick(s, 'chain_lightning');
    assert.ok(r.ok);
    const want = starterNodes(onC.info, 'chain_lightning');
    assert.ok(want.length >= 2, 'heart + seal');
    assert.deepEqual(r.granted, want);
    for (const id of want) assert.equal(s.tree[id], 1);
    assert.deepEqual(s.notes.starter, { hero, weapon: 'chain_lightning' });
    assert.deepEqual(s.notes.loadout, { hero, weapon: 'chain_lightning' });
    assert.equal(s.notes.respirit, undefined);
    const t = trip(s);
    assert.deepEqual(pick(s, 'holy_orbit'), { ok: false, granted: [] }, 'double tap: refused');
    assert.deepEqual(pick(s, 'chain_lightning'), { ok: false, granted: [] });
    assert.equal(trip(s), t);
  }
}));

test('C9 refusals keep the flag: retired, unknown, prototype keys, non-strings, a forged flag on a normal starter', () => withOn(() => {
  const s = load(FX.f1_wolves_starter);
  const t = trip(s);
  for (const w of ['ghost_wolves', 'raven_flock', 'nope', '__proto__', 'constructor', 'toString', null, 7, {}, ['spirit_bolts']]) assert.equal(pick(s, w).ok, false, String(w));
  assert.equal(trip(s), t);
  assert.ok(s.notes.respirit);
  // forged: flag on a profile whose starter is a live weapon (the schema drops it too, N5)
  const f = { ...s, notes: { ...s.notes, starter: { hero: 'wren', weapon: 'holy_orbit' } } };
  assert.equal(respiritPending(f, ON), null);
  assert.equal(pick(f, 'spirit_bolts').ok, false);
  assert.equal(respiritPending({ notes: { respirit: { from: 'holy_orbit' }, starter: { hero: 'wren', weapon: 'holy_orbit' } } }, ON), null);
  assert.equal(respiritPending(null, ON), null);
  assert.equal(respiritPending({ notes: { respirit: 'x', starter: 'y' } }, ON), null);
}));

test('C9 an already-lit heart: only the missing seal is granted, no rank is ever lowered', () => withOn(() => {
  const s = load(FX.f1_wolves_starter);
  const [heart, seal] = starterNodes(onC.info, 'holy_orbit');
  s.tree[heart] = 1;
  const r = pick(s, 'holy_orbit');
  assert.ok(r.ok);
  assert.deepEqual(r.granted, [seal]);
  const s2 = load(FX.f1_wolves_starter);
  s2.tree[heart] = 1; s2.tree[seal] = 1;
  assert.deepEqual(pick(s2, 'holy_orbit').granted, []);
}));

test('C9 persistence (5b): pick, save, reload -> still picked, flag cleared, never returns; reload twice is byte-identical', () => withOn(() => {
  const st = mem();
  st.setItem(KEY, FX.f1_wolves_starter);
  const a = new SaveStore(st); a.load();
  assert.ok(respiritPending(a.data, ON));
  assert.ok(pick(a.data, 'spirit_bolts').ok);
  assert.ok(a.saveNow());
  const b = new SaveStore(st); b.load();
  assert.equal(respiritPending(b.data, ON), null);
  assert.equal(b.data.notes.respirit, undefined);
  assert.equal(b.data.notes.starter.weapon, 'spirit_bolts');
  for (const id of starterNodes(onC.info, 'spirit_bolts')) assert.equal(b.data.tree[id], 1);
  assert.equal(pick(b.data, 'holy_orbit').ok, false, 'reload: no second grant');
  const disk = st.getItem(KEY);
  const c = new SaveStore(st); c.load(); c.saveNow(true);
  const d = new SaveStore(st); d.load();
  assert.deepEqual(d.data.tree, b.data.tree);
  assert.ok(disk.length > 0);
}));

test('C9 a reload BEFORE the pick: the flag (and the screen) stays until a spirit is chosen', () => withOn(() => {
  const st = mem();
  st.setItem(KEY, FX.f2_raven_starter);
  const a = new SaveStore(st); a.load(); a.saveNow(true); // e.g. Later / closed the tab: something else saved
  const b = new SaveStore(st); b.load();
  assert.deepEqual(respiritPending(b.data, ON).from, 'raven_flock');
}));

test('C9 two tabs: both show the screen, A picks Bolts, B picks Orbit: B adopts A\'s save, only Bolts is granted, the flag is gone', () => withOn(() => {
  const st = mem();
  st.setItem(KEY, FX.f1_wolves_starter);
  const A = new SaveStore(st); A.load();
  const B = new SaveStore(st); B.load();
  const before = { ...A.data.tree };
  assert.ok(pick(A.data, 'spirit_bolts').ok); assert.ok(A.saveNow());
  assert.ok(pick(B.data, 'holy_orbit').ok, 'B still holds its stale copy');
  assert.equal(B.saveNow(), false, 'the store refuses to overwrite the newer copy');
  assert.equal(respiritPending(B.data, ON), null, 'B adopted A: no flag');
  assert.equal(B.data.notes.starter.weapon, 'spirit_bolts');
  const disk = withOn(() => load(st.getItem(KEY)));
  const orbit = starterNodes(onC.info, 'holy_orbit').filter((id) => !before[id]);
  for (const id of orbit) assert.equal(disk.tree[id], undefined, `${id} never granted`);
  for (const id of starterNodes(onC.info, 'spirit_bolts')) assert.equal(disk.tree[id], 1);
  assert.equal(disk.notes.respirit, undefined);
}));

test('C9 screen DOM: medallion cards, owned badge, Later, keys 1-4 / Enter / Space, tap again confirms; no innerHTML', () => {
  const ids = starterPool(ON).weapons;
  const out = [];
  const mk = () => buildSpiritSelect({
    spirits: ids.map((id, i) => ({ id, name: ON.weapons[id].name, line: SPIRIT_LINES[id], open: true, badge: i === 2 ? RESPIRIT.owned : '' })),
    selected: null, spaceStarts: true,
    copy: { kicker: RESPIRIT.kicker, title: RESPIRIT.title('ghost_wolves'), whisper: RESPIRIT.whisper, choose: RESPIRIT.choose, walk: RESPIRIT.walk, back: RESPIRIT.later },
    onStart: (w) => out.push(w), onBack: () => out.push('later'),
  });
  const v = mk();
  assert.equal(v.cards.length, ids.length);
  assert.equal(find(v.root, (n) => n.tag === 'svg' && n.attrs.class === 'u3-emb').length, ids.length, 'one code-drawn medallion per card');
  assert.equal(find(v.root, (n) => n._cls && n._cls.has('ld-spirit__badge')).length, 1);
  assert.ok(v.root.textContent.includes('Your wolves are resting now'));
  assert.ok(v.back.textContent.includes('Later'));
  assert.equal(v.start.disabled, true, 'nothing preselected');
  v.onKey(ev('Enter')); assert.deepEqual(out, []);
  v.onKey(ev('2')); assert.equal(v.current(), ids[1]);
  v.onKey(ev(' ')); assert.deepEqual(out, [ids[1]], 'Space confirms');
  v.onKey(ev('1')); v.onKey(ev('Enter')); assert.deepEqual(out.at(-1), ids[0]);
  v.cards[3].el.click(); assert.equal(out.length, 2, 'first tap selects'); v.cards[3].el.click(); assert.equal(out.at(-1), ids[3], 'second tap confirms');
  v.onKey(ev('Escape')); assert.equal(out.at(-1), 'later');
  assert.equal(RESPIRIT.title('raven_flock'), 'Your ravens are resting now');
});

test('C9 summons notice copy (tree home, once): gold always, shards only when some came back', () => {
  assert.equal(RESPIRIT.notice('18,460', '5'), 'Your old spirits are resting now. The lanterns you lit for them came back as 18,460 gold and 5 shards.');
  assert.ok(!RESPIRIT.notice('150', '').includes('shards'));
  const src = readFileSync(new URL('../src/ui/treescreen.js', import.meta.url), 'utf8');
  const fn = src.slice(src.indexOf('  summonsNote() {'), src.indexOf('  dismissNotice() {'));
  assert.ok(fn.includes('Number.isFinite(x) && x > 0 ? Math.min(x, 1e9) : 0'), 'numbers re-validated before display');
  assert.ok(!/innerHTML/.test(fn));
});

test('C9 young-reader copy: short plain sentences, no brand slip, no jargon', () => {
  const lines = [RESPIRIT.kicker, RESPIRIT.title('ghost_wolves'), RESPIRIT.title('raven_flock'), RESPIRIT.whisper, RESPIRIT.owned, RESPIRIT.choose, RESPIRIT.walk('Wren', 'Spirit Bolts'), RESPIRIT.later, RESPIRIT.notice('150', ''), RESPIRIT.noticeHead, RESPIRIT.ok];
  for (const l of lines) {
    assert.ok(!/hollowlight|retire|respirit|refund|migrat|node|tombstone/i.test(l), l);
    for (const sentence of l.split(/[.!?]\s*/).filter(Boolean)) assert.ok(sentence.split(/\s+/).length <= 16, `short: ${sentence}`);
  }
});
