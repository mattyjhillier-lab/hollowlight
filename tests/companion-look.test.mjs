// Companions v2 C5: art + look logic for Howie, Flambé and Ophimber's embers (render only). Pure parts run in Node; the canvas drawing is
// checked for frame lists / boxes here and visually by scripts/c5-shots.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { data } from './helpers.mjs';
import { Sim } from '../src/sim/Sim.js';
import { HOWIE_FRAMES, HOWIE_ATLAS, HOWIE_PAL } from '../src/gfx/howieart.js';
import { FLAMBE_FRAMES, FLAMBE_ATLAS, FLAMBE_AT, FLAMBE_PAL } from '../src/gfx/flambeart.js';
import { OPHIMBER_FRAMES } from '../src/gfx/ophimberart.js';
import { newHowie, howieStep, howieHowl, newFlambe, flambeStep, spitting, emberAt, patchAlpha, HOWIE_LOOK, FLAMBE_LOOK, EMBER_LOOK } from '../src/gfx/companionlook.js';
import { MORE_CUES, EVENT_CUE } from '../src/audio/cues.js';

const names = (L) => L.map((f) => f.name);
const DT = 1 / 60;

test('C5 atlases: every frame the look logic can pick exists in both sets (plain = Low / Battery saver, _g = Med/High); pivots inside boxes', () => {
  const h = new Set(names(HOWIE_FRAMES)), f = new Set(names(FLAMBE_FRAMES));
  const hPick = ['h_idle', 'h_blink', 'h_trot0', 'h_trot1', 'h_trot2', 'h_trot3', 'h_dart0', 'h_dart1', 'h_bite0', 'h_bite1', 'h_bite2', 'h_howl0', 'h_howl1'];
  const fPick = ['f_idle0', 'f_idle1', 'f_idle2', 'f_blink', 'f_follow0', 'f_follow1', 'f_follow2', 'f_ward0', 'f_ward1', 'f_ward2', 'f_dim0', 'f_dim1', 'f_relight0', 'f_relight1', 'f_relight2', 'f_feed0', 'f_feed1'];
  for (const n of hPick) { assert.ok(h.has(n), n); assert.ok(h.has(n + '_g'), n + '_g'); }
  for (const n of fPick) { assert.ok(f.has(n), n); assert.ok(f.has(n + '_g'), n + '_g'); }
  assert.equal(h.size, HOWIE_FRAMES.length); assert.equal(f.size, FLAMBE_FRAMES.length);
  assert.equal(HOWIE_FRAMES.length, hPick.length * 2); assert.equal(FLAMBE_FRAMES.length, fPick.length * 2);
  for (const fr of [...HOWIE_FRAMES, ...FLAMBE_FRAMES]) {
    assert.ok(fr.bb[0] < fr.pv[0] && fr.pv[0] < fr.bb[2] && fr.bb[1] < fr.pv[1] && fr.pv[1] < fr.bb[3], `${fr.name} pivot inside its box`);
    assert.ok((fr.bb[2] - fr.bb[0]) * (fr.bb[3] - fr.bb[1]) < 160 * 160, `${fr.name} box stays small`);
    assert.equal(typeof fr.draw, 'function');
  }
  assert.notEqual(HOWIE_ATLAS, FLAMBE_ATLAS);
  const o = names(OPHIMBER_FRAMES);
  for (const n of ['o_spit_sit', 'o_spit_walk', 'o_stand', 'o_sit0', 'o_sleep', 'o_fly0']) assert.ok(o.includes(n), n);
});

test('C5 looks match the locked picks: Lantern Scruff moon-blue with Wren-amber tips; Chamberstick apricot flame in Elias brass + wax', () => {
  assert.equal(HOWIE_PAL.fur, '#bcdcf4'); assert.equal(HOWIE_PAL.tip, '#ffb84a'); assert.equal(HOWIE_PAL.glow, '#9fd8ff');
  assert.equal(FLAMBE_PAL.brass, '#d6a94c'); assert.equal(FLAMBE_PAL.wax, '#f3ead8'); assert.equal(FLAMBE_PAL.fo, '#ffae78');
  assert.deepEqual(FLAMBE_AT.idle, [-46, -66]); assert.ok(FLAMBE_AT.ward[0] > 0, 'the ward swings in front of Elias'); assert.ok(FLAMBE_AT.feed[1] > FLAMBE_AT.idle[1], 'feed dips toward the ring');
});

const howieC = () => ({ x: 100, y: 100, bites: 0, bx: 0, by: 0, def: { job: 'tracker' } });
test('C5 Howie: idle sit when still, trot when following, dart when fast, bite-snap after each sim bite (faces the foe), howl on the hook', () => {
  const st = newHowie(), C = howieC();
  howieStep(st, C, 1, DT); assert.equal(st.pose, 'idle');
  for (let i = 0; i < 10; i++) { C.x += 3; howieStep(st, C, 1, DT); } // 180 u/s
  assert.equal(st.pose, 'dart');
  for (let i = 0; i < 10; i++) { C.x += 1.8; howieStep(st, C, 1, DT); } // 108 u/s: Wren's walk with boosts is still a trot
  assert.equal(st.pose, 'trot'); assert.match(st.frame, /^h_trot[0-3]$/);
  howieStep(st, C, 1, DT); assert.equal(st.dir, 1);
  C.bites = 1; C.bx = C.x - 20; howieStep(st, C, 1, DT);
  assert.ok(st.newBite); assert.equal(st.pose, 'bite'); assert.equal(st.dir, -1, 'turns to the foe it snaps at');
  for (let i = 0; i < 12; i++) howieStep(st, C, 1, DT);
  assert.equal(st.frame, 'h_bite2', 'the snap frame closes the beat');
  for (let i = 0; i < 30; i++) howieStep(st, C, -1, DT);
  assert.equal(st.pose, 'idle'); assert.equal(st.dir, -1, 'sits facing the way Wren faces');
  howieHowl(st); howieStep(st, C, 1, DT); assert.equal(st.pose, 'howl');
  for (let i = 0; i < Math.ceil(HOWIE_LOOK.howl / DT) + 2; i++) howieStep(st, C, 1, DT);
  assert.notEqual(st.pose, 'howl');
  // a teleport (new run / debug) is not a dart; paused (dt 0) changes nothing; NaN is safe
  C.x += 500; howieStep(st, C, 1, DT); assert.notEqual(st.pose, 'dart');
  const f0 = st.frame; howieStep(st, C, 1, 0); assert.equal(st.frame, f0);
  C.x = NaN; howieStep(st, C, 1, DT); assert.ok(Number.isFinite(st.speed));
});

const wickC = () => ({ charges: 1, flashAt: -1, feeds: 0, relights: 0, def: { job: 'wick' } });
test('C5 Flambé: idle at the far shoulder, follow while Elias walks, ward on a flash (in front), dim when spent, relight, feed on the ring', () => {
  const st = newFlambe(), C = wickC();
  flambeStep(st, C, 500, 500, 1, 0, DT); assert.equal(st.pose, 'idle'); assert.ok(st.x < 500, 'behind Elias when he faces right');
  flambeStep(st, C, 500, 500, 1, 80, DT); assert.equal(st.pose, 'follow');
  C.flashAt = 3; C.charges = 0; flambeStep(st, C, 500, 500, 1, 0, DT); assert.ok(st.newWard); assert.equal(st.pose, 'ward');
  for (let i = 0; i < 20; i++) flambeStep(st, C, 500, 500, 1, 0, DT);
  assert.ok(st.x > 500, 'the dish swings up in front of him'); assert.equal(st.frame, 'f_ward2');
  for (let i = 0; i < 12; i++) flambeStep(st, C, 500, 500, 1, 0, DT);
  assert.equal(st.pose, 'dim');
  C.charges = 1; C.relights = 1; flambeStep(st, C, 500, 500, 1, 0, DT); assert.ok(st.newRelight); assert.equal(st.pose, 'relight');
  for (let i = 0; i < Math.ceil(FLAMBE_LOOK.relight / DT) + 1; i++) flambeStep(st, C, 500, 500, 1, 0, DT);
  assert.equal(st.pose, 'idle');
  C.feeds = 1; flambeStep(st, C, 500, 500, -1, 0, DT); assert.ok(st.newFeed); assert.equal(st.pose, 'feed');
  for (let i = 0; i < 30; i++) flambeStep(st, C, 500, 500, -1, 0, DT);
  assert.ok(st.x > 500, 'behind Elias when he faces left');
  // a ward wins over everything else (the moment players must see)
  C.flashAt = 9; flambeStep(st, C, 500, 500, -1, 0, DT); assert.equal(st.pose, 'ward');
});

test('C5 Ophimber: spit beat window, ember arc lands on the aim point, patch alpha fades in and out', () => {
  const C = { def: { job: 'ember' }, spitAt: 10 };
  assert.ok(spitting(C, 10.1)); assert.ok(!spitting(C, 10 + EMBER_LOOK.spit + 0.01)); assert.ok(!spitting(C, 9.9)); assert.ok(!spitting(null, 1)); assert.ok(!spitting({ def: { job: 'wick' }, spitAt: 1 }, 1.1));
  const o = {};
  emberAt({ x: 100, y: 50, t: 0.4, T: 0.4 }, 0, 0, o); assert.equal(o.x, 0); assert.equal(o.h, 0);
  emberAt({ x: 100, y: 50, t: 0.2, T: 0.4 }, 0, 0, o); assert.ok(Math.abs(o.x - 50) < 1e-9); assert.ok(Math.abs(o.h - EMBER_LOOK.arc) < 1e-9);
  emberAt({ x: 100, y: 50, t: 0, T: 0.4 }, 0, 0, o); assert.equal(o.x, 100); assert.ok(Math.abs(o.y - 50) < 1e-9);
  assert.equal(patchAlpha({ live: false }, 5), 0);
  assert.equal(patchAlpha({ live: true, born: 5, ttl: 1.5 }, 5), 0);
  assert.equal(patchAlpha({ live: true, born: 5, ttl: 1.0 }, 5.5), 1);
  assert.ok(patchAlpha({ live: true, born: 5, ttl: 0.1 }, 6.4) < 0.5);
});

test('C5 look logic never writes the sim: a companion run with the view steps is byte-identical to one without', () => {
  const run = (look) => {
    const sim = new Sim({ data, characterId: 'wren', seed: 7, companion: true });
    const st = newHowie();
    for (let i = 0; i < 60 * 40; i++) { sim.step(DT, { x: Math.sin(i / 90), y: 0 }); if (look) howieStep(st, sim.companion, sim.player.faceX, DT); }
    return JSON.stringify([sim.time, sim.kills, sim.player.x, sim.player.y, sim.player.hp, sim.companion.bites, sim.enemies.length]);
  };
  assert.equal(run(true), run(false));
});

test('C5 sounds: four quiet companion cues, rate-limited, mapped from the sim events; the gfx/audio files never import the sim RNG', () => {
  for (const id of ['howie_snap', 'ward_chime', 'wick_relight', 'ember_spit']) { assert.ok(MORE_CUES[id], id); assert.equal(MORE_CUES[id].cap, 1); assert.ok(MORE_CUES[id].gap >= 0.35, id + ' gap'); assert.ok(MORE_CUES[id].pri >= 1, id + ' drops before hero cues'); }
  assert.equal(EVENT_CUE.wardFlash, 'ward_chime'); assert.equal(EVENT_CUE.wardRelight, 'wick_relight'); assert.equal(EVENT_CUE.emberSpit, 'ember_spit');
  for (const f of ['src/gfx/companionview.js', 'src/gfx/companionlook.js', 'src/gfx/howieart.js', 'src/gfx/flambeart.js']) {
    const s = readFileSync(f, 'utf8');
    assert.ok(!/sim\/rng|\.rng\b|Math\.random/.test(s), f + ' uses no RNG');
    assert.ok(!/innerHTML/.test(s), f + ' no innerHTML');
  }
  const v = readFileSync('src/gfx/companionview.js', 'utf8');
  assert.ok(!/sim\.companion\.[a-zA-Z]+\s*=[^=]/.test(v) && !/\bC\.[a-zA-Z]+\s*=[^=]/.test(v), 'the view never assigns into sim.companion');
});

test('C5 flag / C12a: companions are ON by default (Update B); an explicit switch-off still gives none', () => {
  assert.equal(data.balance.companions, true);
  assert.equal(new Sim({ data, characterId: 'wren', seed: 1 }).companion.id, 'howie');
  assert.equal(new Sim({ data, characterId: 'wren', seed: 1, companion: false }).companion, null);
});
