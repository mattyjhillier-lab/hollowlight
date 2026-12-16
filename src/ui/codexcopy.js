// CX2 / CX7 Almanac copy (docs/design/codex-celebrations-v1.md). Pure data: quiet, warm, a little sad; one line each. Shown via textContent only.
// Riddles (CX7) describe what an evolution will BE (its verb), never a recipe: flow v2 has none (tests/codex.test.mjs checks they name no stat).

export const CX = Object.freeze({
  title: 'The Almanac',
  sub: 'What you have learned of the Hollow',
  back: 'Back',
  readOnly: 'Read only while the night waits',
  tabs: Object.freeze({ foes: 'Foes', spirits: 'Spirits', heroes: 'Wickbearers', nights: 'Nights', places: 'Places' }),
  pages: (a, b) => `${a} / ${b} pages`,
  unknown: '?????',
  notMet: 'not met',
  newTag: 'NEW',
  husk: 'Husk',
  freed: (n) => `${n} freed from their masks`,
  slain: (n) => `${n} slain`,
  nextAt: (at, cur) => `Next page at ${at} slain (${cur})`,
  sealedAt: (at) => `Sealed until ${at} slain`,
  webSame: (name) => `Lantern Web: ${name} lights at the same page`,
  keysFoes: 'foes',
  keysPages: 'pages',
  marks: 'Hollow marks',
  marksWhere: 'Deep Dusk and Long Night',
  marksNone: 'Seen on the harder nights. Not yet met.',
  markUnseen: 'Not yet seen',
  // spirits
  sleeping: 'Sleeping',
  notFound: 'Not yet found',
  awake: 'Its socket is awake in the Lantern Web.',
  riddleNote: 'Riddle from the Full Almanac: what it will be',
  wake: (t) => `Wake its socket in the Lantern Web: ${t}.`,
  stirs: 'Something stirs in the Hollow. Keep playing to find out what.',
  taken: (n) => `Taken ${n} time${n === 1 ? '' : 's'}`,
  awakens: (weapon, n) => `Offered once ${weapon} has grown ${n} ranks`,
  weaponAsleep: 'This spirit still sleeps in the Lantern Web.',
  fullAlmanacOn: 'Full Almanac: riddles are lit',
  // heroes
  heroWalked: (runs, clears) => `${runs} night${runs === 1 ? '' : 's'} walked · ${clears} dawn${clears === 1 ? '' : 's'}`,
  heroNot: 'Not yet walked',
  heroPick: (name) => `Choose ${name} when you begin a night.`,
  heroLocked: 'Wakes when you gather their keepsakes.', // CHARACTER SYSTEM v2: heroes wake by keepsakes, not the tree
  ability: 'Ability',
  // nights
  nightRuns: (runs, clears) => `${runs} walked · ${clears} cleared`,
  best: (t) => `Longest walk ${t}`,
  stars: (n) => `${n} / 3 stars`,
  firstDawn: 'First dawn here',
  nightClosed: 'This night is not open yet.',
  nightUnplayed: 'Open, not yet walked.',
  boss: 'Elder Treant waits at the end of the night',
  lore: 'Lore',
  loreLocked: 'A page not yet written',
  // places (E7; docs/design/events-almanac-v1.md option A). No riddles: rewards are shown in the world before you commit.
  placeUnknown: 'Not yet woken',
  placeHint: (where) => `Somewhere in the ${where}. Keep walking.`,
  placeWhere: (where) => `${where} · a place in the dark`,
  placeWoke: (n) => `Woke ${n} time${n === 1 ? '' : 's'}`,
  placeKeys: 'places',
  placeSeen: 'Seen',
  placeGift: 'Gift',
  placeTells: 'Tells',
  placeTellsNext: (what, at, cur) => `Tells open at ${at} ${what} (${cur})`,
  placeTellsSealed: 'Sealed until you have walked it a few more times.',
  placeLabel: (name, count) => `${name}, ${count}`,
  placeLabelNew: 'Unknown place, not yet woken',
  // results / title links
  open: 'Almanac',
  openHint: 'J',
  written: 'written in the Almanac',
});

// E7 Places: one line per place (the intro card's own sentence, shortened), what it gives (as shown in the world), and the staged Tells.
// `at` = how many completions open the Tells page. Times in the Tells come from chapters.json sites (codex.js placeTimes), never typed here.
export const PLACE_IDS = Object.freeze(['lamp', 'road', 'knot']);
export const PLACE = Object.freeze({
  lamp: { name: 'Lamp Posts', line: 'Old lamps wake in the dark. Walk up to one to light it.', done: (n) => `${n} lit`, what: 'lamps lit', at: 8,
    gift: 'Each lamp shows its gift before you go: glowing gems, gold or a heart.',
    tells: (t) => `Lamps wake in three waves: the near ones at ${t.lamp[0]}, farther ones at ${t.lamp[1]}, the farthest at ${t.lamp[2]}.` },
  road: { name: 'Lantern Road', line: 'Three old lanterns glow in a line. Light all three before they fade.', done: (n) => `${n} relit`, what: 'roads relit', at: 3,
    gift: 'Each lantern gives gems and gold. All three give a big prize with a Soul Magnet, and the first road offers a Blessing too.',
    tells: (t) => `A road wakes at ${t.road[0]} and again at ${t.road[1]}. Once the first lantern is lit you have ${t.roadTimer[0]} seconds on the first road and ${t.roadTimer[1]} on the second.` },
  knot: { name: 'Hollow Knot', line: 'A knot of dark roots wakes. Burn it out with your spirits.', done: (n) => `${n} burned out`, what: 'knots burned out', at: 3,
    gift: 'Burning it out gives gems, gold and a heart. The first knot offers a Blessing; the second leaves a soul shard.',
    tells: (t) => `A knot wakes at ${t.knot[0]} and again at ${t.knot[1]}. It wakes when you come near. Step out of its ring when it glows.` },
});

// first-kill line per foe (the entry quote), a hint while unmet, and the staged pages
export const FOE = Object.freeze({
  wolf: { line: 'It still runs with a pack. It no longer knows why.' },
  crow: { line: 'It counts the fallen. It has lost count.' },
  root_crawler: { line: 'Slow, patient, hungry. The Treant\'s fingers.' },
  stoat_piper: { line: 'It plays a song no one asked for, from a safe distance.' },
  puffback_toad: { line: 'It swells with the forest\'s grief and lets it out all at once.' },
  bramble_hart: { line: 'Once it ran from hunters. Now it runs at them.' },
  branch_mane: { line: 'The old leader of a pack that is gone. It still calls them.', hint: 'Something old leads the rival pack.' },
  elder_treant: { line: 'Its bark is every mask in the forest.', hint: 'the end of night' },
  treant_pod: { line: 'A seed that grew up grey. It never chose to.', hint: 'Something falls from the oldest tree.' },
  treant_sapling: { line: 'A Husk too young to know it is one.', hint: 'Something falls from the oldest tree.' },
});
export const UNMET = 'Somewhere in the Cursed Forest.';

export const PAGE_LABEL = Object.freeze({ habits: 'Habits', weakness: 'Weakness', tells: 'Tells' });
export const PAGE = Object.freeze({
  wolf: { habits: 'Hunts in twos and threes. Turns when the lantern turns.', weakness: 'Light from the side scatters it; it only knows how to run straight.', tells: 'It drops its head before it lunges. Step aside, not back.' },
  crow: { habits: 'Comes in clouds after the first howl. Leaves when the light stays.', weakness: 'Hollow bones. One touch of light is enough.', tells: 'No lunge and no warning: a cloud weaves in fast from the edge of the light. The danger is the crowd, so keep moving.' },
  root_crawler: { habits: 'It goes where the ground is soft and the light is thin.', weakness: 'Slow. Keep walking and it never catches you.', tells: 'No lunge and no warning: it plods straight at the lantern, heavy and hard to shove. Give it room.' },
  elder_treant: { habits: 'It waits for the night to be nearly over. It has always waited.', weakness: 'Its heart glows when it rages. That is where the light gets in.', tells: 'It lifts its arms before the ground answers.' },
});

export const MARK_LINE = Object.freeze({
  ironbark: 'Bark plates over the mask: outlast it.',
  swiftshade: 'A cold streak behind it: out-turn it.',
  emberwake: 'Ember cracks in the mask: step out of the ring it leaves.',
  hollowheart: 'A hollow chest that hurries its kin: free it first.',
});

export const LORE = Object.freeze([
  { title: 'Before the Long Dusk', text: 'Colour was simply what life looked like from the outside. Every leaf, wolf and person held a little light, and the sun came back each morning to top it up.', cond: 'Walk your first night.' },
  { title: 'The Hollow wakes', text: 'Something under the world woke hungry and drank colour the way roots drink water. Where it drank, things went grey, then empty, then wrong.', cond: 'See your first dawn.' },
  { title: 'The light that stayed', text: 'The light of the dead did not go into the Hollow. It stayed, waiting for someone living to carry it.', cond: 'Clear the Deep Dusk.' },
  { title: 'Wickbearers', text: 'Each night they walk into the grey with their spirits. Keep the light until dawn, and the sun remembers that place for good.', cond: 'Clear the Long Night.' },
]);

// CX7 riddles: { line } about the evolution's nature (flow v2: no stat, no recipe). Polished by Claude under Matt's Almanac delegation (2026-10-28). Shown only with the Full Almanac lantern.
export const RIDDLE = Object.freeze({
  phantom_stampede: { line: 'The pack runs, and the light it sheds stays behind.' },
  howling_legion: { line: 'What the pack brings down rises again, howling.' },
  dire_alpha: { line: 'Seven hungers become one, and one bite is enough.' },
  murder_storm: { line: 'The flock closes into rings, and the dark flees the wings.' },
  dive_bombers: { line: 'One raven picks the largest shadow and falls on it.' },
  spearhead: { line: 'The flock narrows to a point and drives into the crowd.' },
  spirit_tempest: { line: 'Eight glyphs scatter, and each finds its own name.' },
  soul_lance: { line: 'One light, spoken through the densest line of them.' },
  returning_pages: { line: 'What is sent out reads itself home again.' },
  thunder_judgment: { line: 'The sky holds its breath, then strikes all that are near.' },
  static_storm: { line: 'The air itself crackles and takes your side.' },
  storm_tether: { line: 'Arcs that reach out, and do not let go.' },
  vesper_tide: { line: 'The ring swells outward and draws back, like evening breath.' },
  sanctum_halo: { line: 'The candles walk, and the ground they cross burns holy.' },
  judgement_wheel: { line: 'The lights burst and re-form, each one a verdict.' },
  wildfire: { line: 'Where the fire is fed, it finds the next hearth.' },
  cinder_wyrm: { line: 'An old hearth rises in a coil and walks the crowd.' },
  cinder_brand: { line: 'What the fire marks, it comes back for, in gold.' },
  eye_of_the_gale: { line: 'The small winds remember the storm, and the crowd leans in.' },
  gale_toss: { line: 'What the wind lifts, it sends back where it came from.' },
  dust_devils: { line: 'A breeze that will not leave the mountain alone.' },
});

// CX6 titles (fixed list; the save keeps only these ids). weapon: Almanac weapon page complete (3 / 3); tab / book completion.
export const TITLES = Object.freeze({
  friend_wolves: { name: 'Friend of Wolves', ornament: 'wolf-ear charm', weapon: 'ghost_wolves' },
  friend_ravens: { name: 'Friend of Ravens', ornament: 'raven feather', weapon: 'raven_flock' },
  friend_glyphs: { name: 'Keeper of Glyphs', ornament: 'glyph seal', weapon: 'spirit_bolts' },
  friend_storms: { name: 'Storm-holder', ornament: 'copper spark', weapon: 'chain_lightning' },
  friend_candles: { name: 'Candle-bearer', ornament: 'candle stub', weapon: 'holy_orbit' },
  friend_embers: { name: 'Ember-keeper', ornament: 'warm ember', weapon: 'dragonfire_meteor' },
  friend_winds: { name: 'Wind-walker', ornament: 'thistle seed', weapon: 'whirlwinds' }, // W
  keeper_foes: { name: 'Keeper of Foes', ornament: 'bark mask', tab: 'foes' },
  friend_spirits: { name: 'Friend of Spirits', ornament: 'spirit thread', tab: 'spirits' },
  walker_nights: { name: 'Walker of Nights', ornament: 'moon pin', tab: 'nights' },
  hollow_remembers: { name: 'The Hollow Remembers', ornament: 'pressed flower', book: true },
});

// celebration copy (CX4 / CX5)
export const CEL = Object.freeze({
  remembers: 'The Hollow remembers',
  more: (n) => `+${n} more in the Almanac`,
  next: (what, i, n) => `Next: ${what} · ${i} of ${n}`,
  last: (i, n) => `${i} of ${n}`,
  cont: 'any key',
  tap: '/ tap to continue',
  skip: 'skip all',
  away: 'While you were away',
  kinds: Object.freeze({ evo: 'Evolution found', title: 'Title earned', weapon: 'Spirit wakes', socket: 'Socket wakes', heart: 'Heart wakes', gate: 'A way opens', key: 'Lantern lit', hero: 'Wickbearer awakes', night: 'A new night', bond: 'Bond deepens', keepsake: 'Keepsake found', wake: 'Wickbearer awakes' }),
  whole: (name) => `${name} ${/s$/.test(name) ? 'are' : 'is'} whole`,
  wholeLine: Object.freeze({
    ghost_wolves: 'Every hunger in the pack has a name again.',
    raven_flock: 'The flock remembers every road in the sky.',
    spirit_bolts: 'Every page is written, every name read out.',
    chain_lightning: 'The storm answers when you call it now.',
    holy_orbit: 'Every candle in the ring is lit.',
    dragonfire_meteor: 'Every ember that fell has found its hearth.',
    whirlwinds: 'Every small wind has carried its colour home.',
    foes: 'You know every mask in the forest by its name.',
    spirits: 'Every spirit has shown you all it can be.',
    nights: 'Every night here has been walked, and remembered.',
    places: 'Every lamp is lit, every road walked, every knot burned out.',
    book: 'The whole Almanac is written. The Hollow remembers you.',
  }),
  tabWhole: Object.freeze({ foes: 'The bestiary is whole', spirits: 'The spirits are whole', nights: 'The nights are whole', places: 'The places are whole', book: 'The Almanac is whole' }),
  titlePill: (t) => `Title: ${t}`,
  ornPill: (o) => `Lantern ornament: ${o}`,
  constWhole: (name) => `${name} is whole again`,
});
