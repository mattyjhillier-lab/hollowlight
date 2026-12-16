// C10b: Howie's pawprints, Fetch carry and Howl ring + the howl / spark sounds (render and audio only; the sim is only read).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { data } from './helpers.mjs';
import { Sim } from '../src/sim/Sim.js';
import { pawAlpha, pawShown, PAW_LOOK, newCarry, carryStart, carryStep, carriedGem, CARRY_LOOK, howlRing, HOWL_LOOK, newHowie, howieStep } from '../src/gfx/companionlook.js';
import { MORE_CUES, EVENT_CUE } from '../src/audio/cues.js';

const DT = 1 / 60;
const P = { life: 2.5, age: 0.6 };

test('C10b prints: warm in, dimmer until they count (age), fade out at the end of life; Low shows every other print', () => {
  const q = { live: true, born: 0, ttl: 2.5, side: 0 };
  assert.equal(pawAlpha(q, -0.1, P), 0);
  assert.ok(pawAlpha(q, 0.3, P) > 0 && pawAlpha(q, 0.3, P) < 1, 'dim before it counts');
  q.ttl = 1.5; assert.equal(pawAlpha(q, 1, P), 1);
  q.ttl = 0.25; assert.ok(pawAlpha(q, 2.25, P) < 0.3, 'fading at the end');
  assert.equal(pawAlpha({ ...q, live: false }, 1, P), 0);
  assert.equal(pawAlpha(q, 1, null), 0);
  assert.equal(pawShown({ side: 1 }, true), false); assert.equal(pawShown({ side: 0 }, true), true); assert.equal(pawShown({ side: 1 }, false), true);
  assert.ok(PAW_LOOK.low >= 2);
});

test('C10b carry: a new fetch starts a dart to the flying gem, then he holds it at the mouth until it is taken, then eases home', () => {
  const g = { id: 4, x: 100, y: 0, mag: true }, gems = [g, { id: 5, x: 300, y: 0, mag: false }];
  const C = { fetchAt: -1, fx: 100, fy: 0 };
  const cs = newCarry();
  assert.equal(carryStart(cs, C, gems, 0, 0), false, 'no fetch yet');
  C.fetchAt = 8;
  assert.equal(carryStart(cs, C, gems, 0, 0), true); assert.equal(cs.gem, g); assert.equal(cs.phase, 1);
  assert.equal(carryStart(cs, C, gems, 0, 0), false, 'the same fetch only once');
  let n = 0;
  while (cs.phase === 1 && n++ < 60) { g.x -= 260 * DT; carryStep(cs, gems, 0, 0, DT); }
  assert.equal(cs.phase, 2, 'caught the gem'); assert.equal(carriedGem(cs), g);
  carryStep(cs, gems, 0, 0, DT);
  assert.ok(Math.abs(cs.x + CARRY_LOOK.mouthX * cs.dir - g.x) < 1e-9 && Math.abs(cs.y + CARRY_LOOK.mouthY - g.y) < 1e-9, 'mouth on the gem');
  gems.splice(0, 1); // taken
  carryStep(cs, gems, 0, 0, DT); assert.equal(cs.phase, 3); assert.equal(carriedGem(cs), null);
  for (let i = 0; i < 30; i++) carryStep(cs, gems, 0, 0, DT);
  assert.equal(cs.phase, 0); assert.equal(cs.x, 0);
  const cs2 = newCarry(); C.fetchAt = 16; C.fx = 999; assert.equal(carryStart(cs2, C, gems, 0, 0), false, 'no flying gem near the fetch point: no carry');
});

test('C10b howl ring: two rings swell to the howl radius and are gone after the beat; Calm motion = one still ring', () => {
  const o = { r: 0, a: 0 };
  assert.ok(howlRing(0.1, 0, false, o).a > 0); assert.ok(o.r > 0 && o.r <= 1);
  assert.equal(howlRing(0.05, 1, false, o).a, 0, 'the second ring a beat behind');
  assert.equal(howlRing(HOWL_LOOK.t + HOWL_LOOK.lag + 0.01, 1, false, o).a, 0);
  howlRing(0.2, 0, true, o); assert.equal(o.r, 1); assert.equal(howlRing(0.2, 1, true, o).a, 0);
  assert.equal(howlRing(-1, 0, false, o).a, 0);
});

test('C10b look logic never writes the sim: a Bond 25 Howie run with prints + carry stepped is byte-identical to one without', () => {
  const run = (look) => {
    const sim = new Sim({ data, characterId: 'wren', seed: 11, companion: true, bond: 25 });
    const st = newHowie(), cs = newCarry(); let carries = 0, prints = 0;
    for (let i = 0; i < 60 * 45; i++) {
      sim.step(DT, { x: Math.sin(i / 70), y: Math.cos(i / 110) });
      if (!look || !sim.companion) continue;
      const C = sim.companion; howieStep(st, C, sim.player.faceX, DT);
      if (carryStart(cs, C, sim.gems, st.x, st.y)) carries++;
      carryStep(cs, sim.gems, st.x, st.y, DT);
      for (const q of C.prints) if (pawAlpha(q, sim.time, C.def.paw) > 0) prints++;
    }
    return { h: JSON.stringify([sim.time, sim.kills, sim.player.x, sim.player.y, sim.player.hp, sim.xp, sim.gems.length, sim.companion && sim.companion.fetches]), carries, prints };
  };
  const a = run(false), b = run(true);
  assert.equal(a.h, b.h);
  assert.ok(b.prints > 0, 'prints were drawn');
});

test('C10b sounds: howl (a moment) + sparks (quiet, first dropped), mapped from the sim events; view keeps its pools and reads only', () => {
  assert.deepEqual(MORE_CUES.howie_howl, { cap: 1, gap: 3, pri: 0 });
  assert.equal(MORE_CUES.ember_sparks.cap, 1); assert.equal(MORE_CUES.ember_sparks.pri, 2); assert.ok(MORE_CUES.ember_sparks.gap >= 0.5);
  assert.equal(EVENT_CUE.howieHowl, 'howie_howl'); assert.equal(EVENT_CUE.emberSparks, 'ember_sparks');
  const sim = readFileSync(new URL('../src/sim/companion.js', import.meta.url), 'utf8');
  assert.ok(sim.includes("pushEvent('howieHowl'") && sim.includes("pushEvent('emberSparks'"));
  const v = readFileSync(new URL('../src/gfx/companionview.js', import.meta.url), 'utf8');
  assert.ok(!/\bC\.[a-zA-Z]+\s*=[^=]/.test(v) && !/\bg\.[a-zA-Z]+\s*=[^=]/.test(v), 'the view never assigns into sim.companion or a gem');
  assert.ok(!/rng|Math\.random/.test(v));
  const L = readFileSync(new URL('../src/gfx/companionlook.js', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\/\*\*)/.test(l)).join('\n');
  assert.ok(!/\b(C|g|q)\.[a-zA-Z]+\s*=[^=]/.test(L), 'look logic never assigns into the sim objects');
});
