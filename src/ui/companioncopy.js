// Companions v2 C10 player copy (docs/design/companions-v2.md section 8): the Almanac pet pages, the Characters page companion panel and Bond
// steps, hero-card lines and the results Bond beat. Pure data, shown via textContent only. Young-reader text (short words, short sentences).
// Names: Howie, Flambé (the accent is kept in everything a player reads), Ophimber; never a bare "the pup" (tests/c10-companion-copy.test.mjs).
// Keyed by the companion data id (characters.json <hero>.companion.id). Step levels match src/sim/companion.js STEP_AT (5 / 10 / 15 / 25).
export const PET = Object.freeze({
  howie: Object.freeze({
    name: 'Howie', job: 'Tracker', with: 'with Howie, her Tracker', kicker: (hero) => `${hero}'s Tracker`,
    line: 'A scruffy moon-blue pup with glowing ear tips. He snaps at the foe that is hurt the most.',
    quote: 'He never learned to be afraid of the dark. He just bites it.',
    does: 'Howie bites the most hurt foe near Wren. When Wren dashes, Howie runs with her and bites the foes she passes.',
    notch: 'bites harder',
    steps: Object.freeze([
      { lvl: 5, name: 'Fetch', text: 'Now and then Howie brings Wren a glowing gem.' },
      { lvl: 10, name: 'Pawprints', text: 'Wren runs a little faster when she crosses Howie\'s pawprints.' },
      { lvl: 15, name: 'Mark', text: 'Howie\'s bite marks a foe. Everything hits a marked foe a little harder.' },
      { lvl: 25, name: 'Howl', text: 'Once a night, when Wren is badly hurt, Howie howls. Foes close by stand still for a moment.' },
    ]),
  }),
  flambe: Object.freeze({
    name: 'Flambé', job: 'Wick', with: 'with Flambé, his Wick', kicker: (hero) => `${hero}'s Wick`,
    line: 'A little living candle flame in a brass dish. Flambé floats by Elias and keeps watch.',
    quote: 'A small flame, but it has never once gone out for good.',
    does: 'Flambé catches a little of one hit for Elias, then needs time to light up again. If Flambé is lit when Elias plants his candle ring, the ring lasts a bit longer.',
    notch: 'lights up sooner',
    steps: Object.freeze([
      { lvl: 5, name: 'Quick light', text: 'Flambé lights up again sooner.' },
      { lvl: 10, name: 'Flare', text: 'When Flambé catches a hit, small foes close by are pushed back.' },
      { lvl: 15, name: 'Warm glow', text: 'Each time Flambé lights up again, Elias heals a little.' },
      { lvl: 25, name: 'Two flames', text: 'Flambé can catch two hits before it needs to light up again.' },
    ]),
  }),
  ophimber: Object.freeze({
    name: 'Ophimber', job: 'Ember-spitter', with: 'with Ophimber, her Ember-spitter', kicker: (hero) => `${hero}'s Ember-spitter`,
    line: 'A little dragon who rides on Lucinda\'s shoulder and spits warm embers.',
    quote: 'Small enough to sit on a shoulder. Old enough to remember the first hearth.',
    does: 'Every few seconds Ophimber spits an ember at the biggest crowd near Lucinda. It leaves a small patch of fire for a moment.',
    notch: 'hotter embers',
    steps: Object.freeze([
      { lvl: 5, name: 'Quick spit', text: 'Ophimber spits embers more often.' },
      { lvl: 10, name: 'Two embers', text: 'Ophimber spits two embers at once.' },
      { lvl: 15, name: 'Burn', text: 'Ophimber\'s embers set foes burning for a moment.' },
      { lvl: 25, name: 'Sparks', text: 'Each ember bursts into little sparks when it lands.' },
    ]),
  }),
});
export const PET_IDS = Object.freeze(Object.keys(PET));

// shared lines (Almanac, Characters page, results)
export const PETX = Object.freeze({
  tab: 'Companions',
  job: 'Job',
  bond: (hero, lvl) => `Bond ${lvl} with ${hero}`,
  stepAt: (lvl) => `Bond ${lvl}`,
  stepLocked: (lvl) => `Comes at Bond ${lvl}`,
  unmet: (hero) => `Walks with ${hero}. Walk a night with ${hero} to meet this friend.`,
  unknown: 'A friend not yet met',
  growNote: 'Grows with Bond, never in a night',
  steps: (n, of) => `${n} / ${of} steps`,
  panel: 'Companion',
  boost: (n) => `+${n}`,
  also: (name, step) => `${name} learns ${step}`,
  grows: (name, what) => `${name} ${what}`,
  learns: (name, step) => `New for ${name}: ${step}`,
  heroLine: (w) => w,
  resting: 'Resting',
  restingLine: 'This spirit rests now. Its pages stay in your Almanac.',
  restingFound: (n) => `${n} found before it rested`,
  // Friend of Wolves / Friend of Ravens retired for everyone (LOCKED COMPANIONS Q1-Q3 (3)): the once-only summons notice says so
  titlesRest: (names) => `Your ${names.join(' and ')} title${names.length > 1 ? 's rest' : ' rests'} with them.`,
});

/** The companion copy for a hero's character data (null when the hero has no companion or no copy). */
export function petOf(c) {
  const id = c && c.companion && typeof c.companion.id === 'string' ? c.companion.id : '';
  return Object.hasOwn(PET, id) ? { id, ...PET[id] } : null;
}
