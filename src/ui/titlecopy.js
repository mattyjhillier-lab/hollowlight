// Title + hero-select copy and the small pure helpers behind them (U3). Voice: plain label + a whisper line (docs/design/ui-identity-v1.md).
// No DOM here, so it is unit-tested in Node. Every string is later set with textContent, never as markup.
export const TITLE = {
  kicker: 'Chapter 1 · The Cursed Forest',
  tagline: 'Spirits of the Dusk',
  begin: { label: 'Begin', whisper: 'Pick a hero and walk the Hollow' },
  continue: { label: 'Continue', whisper: 'Pick a hero and walk back in' },
  tree: { label: 'Skill Tree', whisper: 'Spend what you carried home', firstRun: 'New spirits wake as you play' },
  settings: { label: 'Settings', whisper: 'Sound, motion, saves' },
  hint: 'More weapons and evolutions unlock as you play: slay different enemies and try different heroes.',
  orient: 'Landscape recommended',
};

export const HERO = {
  kicker: 'Chapter 1 · Cursed Forest',
  title: 'Who carries the lantern?',
  whisper: 'Hold the light till 14:00. Then the Elder Treant wakes.',
  back: 'Back',
  chosen: 'Chosen',
  ready: 'Ready',
  health: 'Health',
  speed: 'Speed',
  walk: (name) => `Walk with ${name}`,
  keys: 'to move · weapons fire on their own · Space ability · Esc pause · 1-4 pick cards',
  touch: 'Left thumb: move · weapons fire on their own · right button: ability · II: pause · tap cards to pick',
};

// CHARACTER SYSTEM v2 loadout copy: map -> character -> starting spirit; a new profile first picks its starter hero + spirit.
export const LOADOUT = {
  heroTitle: 'Who walks tonight?',
  heroWhisper: 'Every lantern-bearer has the same body. Each has their own action skill.',
  spiritKicker: 'Starting spirit',
  spiritTitle: 'With which spirit?',
  spiritWhisper: 'Any spirit awake in the Lantern Web. More join from level-up cards.',
  walk: (hero, spirit) => `Walk with ${hero} · ${spirit}`,
  next: 'Next',
  chooseSpirit: 'Choose a spirit to start',
  locked: 'Wake it in the Lantern Web',
  bond: (n) => `Bond ${n}`,
  starterKicker: 'A new lantern',
  starterHeroTitle: 'Who will you walk with first?',
  starterHeroWhisper: 'The others sleep for now. Their keepsakes wake them later.',
  starterSpiritTitle: 'Which spirit wakes with you?',
  starterSpiritWhisper: 'The other spirits wake in the Lantern Web as you play.',
  starterBegin: (hero, spirit) => `Begin with ${hero} · ${spirit}`,
};
// Companions v2 C9: the choose-your-new-spirit screen (a lantern whose first spirit was Ghost Wolves or Raven Flock) and the one-time refund line.
// Young-reader words (short, plain). Every string is set with textContent.
export const RESPIRIT = {
  kicker: 'A new spirit',
  title: (from) => (from === 'raven_flock' ? 'Your ravens are resting now' : 'Your wolves are resting now'),
  whisper: 'Pick a new spirit to walk with you. It is yours to keep.',
  owned: 'You have this one already',
  choose: 'Pick a spirit',
  walk: (hero, spirit) => `Walk with ${spirit}`,
  later: 'Later',
  notice: (gold, shards) => `Your old spirits are resting now. The lanterns you lit for them came back as ${gold} gold${shards ? ` and ${shards} shards` : ''}.`,
  noticeHead: 'Your old spirits rest',
  ok: 'Got it',
};
// One line per launch weapon for the spirit cards (verb + look); unknown weapons fall back to the data desc.
export const SPIRIT_LINES = {
  ghost_wolves: 'The pack hunts the crowd',
  holy_orbit: 'Lights circle you',
  raven_flock: 'Scouts swoop and peck',
  spirit_bolts: 'Glyphs seek the nearest foe',
  dragonfire_meteor: 'A fireball crashes down',
  chain_lightning: 'Storm leaps foe to foe',
  whirlwinds: 'Little winds carry the crowd away',
};

// One whisper line per launch hero (what they are like to play). Unknown future heroes fall back to the data blurb.
export const HERO_LINES = {
  // CHARACTER SYSTEM v2: same body for all; the line + gift speak of the ability (the one thing that differs) and the look
  wren: { line: 'Quick and forward, a ghost pup at her heels.', gift: 'Darts out of trouble' },
  elias: { line: 'Still and tall, a lamplighter who stands his ground.', gift: 'Shelters in candlelight' },
  hearthwarden: { line: 'Warm and bold, her little dragon Ophimber at her shoulder.', gift: 'Rings of warm fire' },
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const num = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

/** Primary button copy: Begin on a fresh save, Continue once the player has run at least once or owns anything. */
export function primaryCopy(hasProgress) { return hasProgress ? TITLE.continue : TITLE.begin; }

/** Whisper under Skill Tree: first run hints that things unlock; later it names what the player can spend. */
export function treeWhisper(bank, firstRun) {
  const gold = num(bank && bank.gold);
  const shards = num(bank && bank.shards);
  if (gold || shards) return `${[gold && plural(gold, 'gold', 'gold'), shards && plural(shards, 'soul shard', 'soul shards')].filter(Boolean).join(' · ')} to spend`;
  return firstRun ? TITLE.tree.firstRun : TITLE.tree.whisper;
}

/** "Wren, the Orphan" -> { name: 'Wren', epithet: 'the Orphan' }. Never throws; non-strings give a safe fallback. */
export function splitName(full) {
  const s = typeof full === 'string' ? full.slice(0, 80) : '';
  const i = s.indexOf(', ');
  return i > 0 ? { name: s.slice(0, i), epithet: s.slice(i + 2) } : { name: s || 'Hero', epithet: '' };
}

const clampPips = (v) => Math.max(1, Math.min(5, Math.round(v)));
/** Health 60..130+ -> 2..5 pips (150 clamps to 5); speed 76..96 -> 2..5 pips (fixed scales so a future hero lands on the same ruler). */
export function heroPips(c) {
  // CHARACTER SYSTEM v2: every hero has the same body (balance.body 100 HP / 92 speed), so a row without hp/speed reads as that body
  const hp = Number(c && c.hp) || 100, sp = Number(c && c.speed) || 92;
  return { health: clampPips(hp / 26), speed: clampPips((sp - 60) / 7.5) };
}

/** Everything a hero card shows, from the data row; strings only. */
// opts.companion: Companions v2 C10 hero-card line ('with Howie, her Tracker'), passed only while the companions switch is on.
export function heroView(id, c, weaponName, opts = {}) {
  const n = splitName(c && c.name);
  const copy = HERO_LINES[id] || null;
  const trait = typeof (c && c.traitText) === 'string' ? c.traitText : '';
  const cd = c && c.ability && Number(c.ability.cooldown) > 0 ? ` · ${Math.floor(Number(c.ability.cooldown))}s` : '';
  return {
    id, name: n.name, epithet: n.epithet,
    line: copy ? copy.line : (c && typeof c.blurb === 'string' ? c.blurb : ''),
    gift: trait ? (copy ? `${copy.gift}: ${trait}` : trait) : copy ? copy.gift : '',
    weapon: typeof weaponName === 'string' ? weaponName : '',
    ability: c && c.ability && typeof c.ability.name === 'string' ? `${c.ability.name}${cd}` : '',
    abilityId: c && c.ability && typeof c.ability.id === 'string' ? c.ability.id.slice(0, 40) : '',
    pips: heroPips(c),
    ...(opts && typeof opts.companion === 'string' && opts.companion ? { companion: opts.companion, petImg: typeof opts.petImg === 'string' ? opts.petImg : '' } : {}),
  };
}
