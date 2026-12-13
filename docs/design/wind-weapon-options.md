# Wind weapon (chunk W): three-options round (design sheet, NOT locked)

**PROVISIONAL picks by Claude overnight (Matt delegated 2026-12-12); Matt confirms or swaps before build.**

| Slot | Provisional pick |
|---|---|
| Weapon | **A. Whirlwinds** (verb SWEEP): little spirit whirlwinds wander out from you, carry small foes away and grind them |
| Evolution 1 (Whirls + Width) | **1A. Eye of the Gale** (verb PULL): the whirls join into one great slow gale that pulls the crowd into it |
| Evolution 2 (Gust + Wind speed) | **2A. Gale Toss** (verb FLING): foes the whirls carry are thrown out and knock down the foes they land on |
| Evolution 3 (Whirls + Wind speed) | **3A. Dust Devils** (verb GRIND): the whirls hunt the toughest foe and stay on it |

Date 2026-12-13. DESIGN ONLY: no src/, data or tests touched. Chunk W of docs/design/companions-v2.md section 10 (build after Matt's picks: weapon + 3 evolutions + tree cluster on the `tz_wind` teaser, additive, zero v6 fingerprint change).
Checked against: CLAUDE.md (new content = three options; everything must fit; ability design principle: evolutions 1.8-2.3x home, cap 3x, never below base), docs/IDENTITY.md, docs/BIBLE.md (light is warmth, colour is earned, readable at 40 px, gold reserved for evolutions, role colours), LOCKED rows SUMMONER BRANCH REPLACEMENT, COMPANIONS DECISIONS 1-3, RELEASE SPLIT, FIRE WEAPON picks, QUEUE 2026-11-15 wind idea ("spirit-wind that carries colour/light, not generic elemental"; element not already covered: Bolts/Chain = lightning, Meteor = fire, Orbit = holy light), src/data/weapons.json, evolutions.json, characters.json, src/meta/status.js, Sim.js control rules (bosses and control-immune states ignore fear/pin). docs/research/: nothing on wind (only the visual ambient wind of src/gfx/wind.js, which stays visual-only and unrelated).
Rule kept: NO HERO WEAPON (character system v2): any hero can carry it; "fits" below means flavour only. Wren's kindred stays Spirit Bolts (locked).

## 0. What the numbers are anchored to (measured tonight)
Probe: `scripts/stat-ranks.mjs` `run()` (god mode, one weapon alone, all four stats at the same rank), 3 seeds, dev @ 8aaf87a. DPS, rounded. Noise is large at 3 seeds (about +-15%); these are anchors for estimates, not targets.

| Weapon | ranks | single | sparse | swarm | kite | boss |
|---|---|---|---|---|---|---|
| Spirit Bolts | all 0 | 6 | 6 | 7 | 6 | 6 |
| | all 2 | 34 | 61 | 96 | 92 | 33 |
| | all 5 | 112 | 192 | 584 | 541 | 112 |
| Chain Lightning | all 0 | 13 | 21 | 20 | 17 | 38 |
| | all 2 | 32 | 78 | 72 | 63 | 91 |
| | all 5 | 83 | 213 | 298 | 284 | 243 |
| Holy Orbit | all 0 | 11 | 0 | 22 | 3 | 34 |
| | all 2 | 0 | 0 | 81 | 28 | 124 |
| | all 5 | 0 | 0 | 296 | 236 | 383 |
| Dragonfire Meteor | all 0 | 0* | 37 | 39 | 166 | 1* |
| | all 2 | 0* | 100 | 287 | 399 | 3* |
| | all 5 | 0* | 283 | 1182 | 1025 | 8* |

*Meteor single/boss read ~0 because the probe's target stands 30-70 u from the hero, inside the Meteor's 50 u minimum throw; not its real boss number (boss-sweep measures that). Target band for a new weapon: **maxed swarm ~350-500 (between Chain/Orbit and Bolts, well under Meteor), single 50-90, boss 80-150, rank 0 swarm 12-25** (Chain 20, Orbit 22, Meteor 39, Bolts 7).

## 1. QUESTION 1: which wind weapon? (one tap)

**A (Recommended) WHIRLWINDS, verb SWEEP: "little winds that carry the crowd away".**
Fantasy: you breathe on your light and small spirit whirlwinds spin off it and wander out into the dark, scooping up small foes, spinning them and carrying them away from you while they grind. A spirit wind that carries colour: grey petals and leaves it passes over are lifted, turn coloured inside it and fall as restored ground (life-map hook, visual only).
- **Rules:** a volley every 3.2 s (data `cd`), first volley 0.6 s after the pick. Each whirl starts at the hero and heads for a different nearby foe (nearest distinct targets within 200 u; none = it drifts out along your facing), then wanders on a smooth curve (deterministic: noise from whirl id + time, NO draws on the main RNG stream, so other weapons' sweeps stay byte-identical). Life 4.0 s fixed. Max 6 live (a 7th fades the oldest).
- **Hits:** every foe inside a whirl is hit every 0.5 s by that whirl; a global per-foe lockout of 0.2 s across all whirls, so stacking whirls never multiplies past 5 hits/s.
- **Carry (the verb):** a non-boss foe with mass <= 1 touched by a whirl is carried at 50% of the whirl's speed for up to 1.2 s (cap 4 carried per whirl), then dropped and cannot be carried again for 1.5 s (same immunity as the old fear rule). The carry NEVER moves a foe closer to the hero (the radial component toward the hero is clamped to 0). Bosses, mini-bosses, Branch-Mane and control-immune states are never carried; a whirl that touches a boss snags on it for 0.8 s (stops moving) so it still delivers.
- **Stats (4 x 5 ranks, base + perRank x rank):**

| key | card name | base | per rank | rank 5 | hint (draft) |
|---|---|---|---|---|---|
| count | Whirls | 1 | 0.6 (ceil, like Fireballs) | 4 | "More whirlwinds each breath ({old} → {new})" |
| power | Gust | 4.2 | 1.5 | 11.7 | "Each spin hits for {old} → {new}" |
| area | Width | 14 | 3 | 29 | "Whirlwinds are {old} → {new} wide and carry more" |
| speed | Wind speed | 55 | 8 | 95 | "Whirlwinds travel {old} → {new} and come {rate} sooner" (rate 0.03/rank: 3.2 s → 2.75 s) |

- **Estimated DPS** (to be measured): rank 0 swarm ~14-18, single ~5; all 2 swarm ~90-120; all 5 swarm ~420-480, kite ~380-460 (whirls run into the chasers), sparse ~150-200, single ~55-70 (5 hits/s x 11.7 cap), boss ~90-130 (`boss: 1.5`, snag). Sum check at rank 5: 4 whirls x 4.0 s / 2.75 s = 5.8 live (cap 6) x ~3-4 foes held x 2 hits/s x 11.7 = ~420-560 before overkill.
- **Look:** a soft spiral of 2-3 curved cream-white strokes (Style v1 tinted outline in pale mint #bff2d6, the weapon colour; mint is free: Bolts/Chain are cyan, Orbit lilac-white, Meteor amber, Lantern Wisps olive-amber) with a warm lantern-cream core and a faint cool shadow on the ground so it reads on both grey Hollow and restored grass; 3 petals spinning in it (High), 1 (Medium), 0 (Low, one baked spinning sprite). Carried foes tilt and bob with the spin. No gold (reserved for evolutions). Calm motion: slower spin, no petals.
- **Sound:** soft breathy "fff-woo" (filtered-noise sweep) on each breath; one quiet airy whistle loop shared by all whirls (max 1 voice, volume by live count); a light flutter tick on carry pick-up (budgeted, not per hit).
- **Fits:** flavour best with Wren (always on the move: kiting drags the whirls through the chasers; her scarf trail and the whirls share the "light that trails" idea); also the Stormcasters family later (Isolde/Vane) as a gentler cousin of their storm. Status: **owns none.** The carry is a movement effect under the existing control rules (bosses immune), not a status-registry entry: it does not touch `burn`, the now ownerless `bleed`/`mark` (Howie's Mark keeps its own numbers, so wind must not adopt `mark` tree nodes) or the reserved `pin` (Rally).
- **Different from:** Spirit Bolts (homing shots that pop on one foe; Whirlwinds linger, move slowly, hold several foes); Chain Lightning (instant jumps, no travel); Holy Orbit (circles YOU; whirls leave you and roam); Dragonfire Meteor (aimed at the densest spot, static burning pools; whirls start at you, aim at the nearest foes, move and displace, leave nothing behind).
- **Risks:** (1) carry = hidden survival power not seen in DPS: bounded by cap 4 per whirl, 1.2 s, immunity 1.5 s, never toward the hero; measured as hits taken/s (stat-ranks reports `taken`) and win-rate, not just DPS. (2) Phone readability: a 14 u whirl is ~14 px on a 360 px-tall phone at rank 0; the cool ground shadow and mint outline keep it readable; carried foes moving sideways may surprise a young player, hence "never toward you". (3) Perf: 6 whirls x (1 sprite + <= 3 petals) + up to 24 position writes per frame, grid query per whirl per 0.25 s: cheap.

**B CROSSWIND, verb SHOVE: "a gust that clears the road ahead".**
A gust lane blows from the hero in the direction she is moving (last direction when standing still), hits everything in the lane once and shoves non-boss foes sideways out of it, opening a path to run through.
| key | card | base | per rank | rank 5 |
|---|---|---|---|---|
| power | Gust | 16 | 6.4 | 48 |
| area | Reach (lane length) | 110 | 16 | 190 |
| width | Width | 24 | 4 | 44 |
| cooldown | Gust rate | 2.4 s | -0.18 | 1.5 s |
Estimates: rank 0 swarm ~15-25; rank 5 swarm ~250-350 (depends on where you walk), single ~30 only when walking at it, boss ~45-60. Look: a long pale streak of mint wind lines with leaves riding it; sound: a short whoosh. Fits Wren (run-and-gun). Status: none. Different from Bolts/Chain (you aim it with your feet), Meteor (a lane, not a spot). Risks: overlaps the retired Spearhead lane and Soul Lance's line; the sideways shove overlaps Flambé's Bond 10 push-back; aim-by-movement is hard on touch for a young player; weak whenever you stand still (Elias's style).

**C UPDRAFT, verb LIFT: "the air lifts them off their feet".**
Columns of rising air open under the foes nearest to you (threat first); small foes float up helpless, then fall and hit the ground (and their neighbours).
| key | card | base | per rank | rank 5 |
|---|---|---|---|---|
| count | Columns | 1 | 0.6 (ceil) | 4 |
| power | Fall | 14 | 5.6 | 42 |
| area | Column size | 22 | 4 | 42 |
| duration | Hang time | 0.6 s | 0.12 | 1.2 s |
Estimates: rank 5 swarm ~250-320 plus a big survival effect (up to ~16 foes near you harmless for 1.2 s every 3 s); boss: columns do not lift bosses, fall damage only, ~60-90. Look: a soft column of rising petals and pale light, foes bob above their shadows. Status: needs a "held" state, which is exactly the reserved `pin` (Rally's); would have to adopt it or add a new one. Risks: the strongest survival effect of the three and the hardest to bound (control stacks with Sanctuary's slow); clashes with the pin reservation; columns at a crowd read like the Meteor's target ring.

**Why A:** it is the tornado Matt named; it is the only one whose verb (carry) is not already a neighbour's (B's lane = Spearhead/Lance, C's hold = pin/Rally); it moves and roams, so it is the first magic weapon that shapes the crowd without being aimed or circling you; it paints colour along its path (identity). B and C stay on file for a future hero weapon.

## 2. Evolutions for A (Whirlwinds). Three slots, three options each (one tap per slot)
Recipe pairs (distinct across the three slots, and none equal to a Meteor pair): slot 1 = **Whirls + Width** (count + area), slot 2 = **Gust + Wind speed** (power + speed), slot 3 = **Whirls + Wind speed** (count + speed). Recipes hidden until discovered (codex). Each slot has a different home scenario so the three are a real choice: dense crowd / kiting / boss and elites. Every option keeps at least half the base volley, so it is never below the base weapon at the same ranks (checked in 3 scenarios: its home, swarm, boss). All looks add a gold rim (gold = evolution).

### QUESTION 2: evolution 1 (Whirls + Width), home = dense crowd
- **1A (Recommended) EYE OF THE GALE, verb PULL.** When no great gale is live, the next volley's whirls merge into ONE big gale: radius 2.2 x Width (64 at rank 5), lives 6 s, drifts at 25 u/s toward the densest spot within 200 u but never closer than 60 u to you. It pulls non-boss foes within 1.5 x its radius inward at 45 u/s (cap 20 pulled, never toward the hero) and hits everyone inside every 0.5 s for 0.8 x Gust, +2% per foe inside (cap +30%). The small whirls keep coming at 50% rate. Estimate dense swarm: ~15 inside x 11.7 x 0.8 x 1.3 x 2/s ≈ 365 + half base ≈ 230 → **~1.9-2.1x**; boss ~1.0-1.2x (boss is not pulled, gale snags). Look: a tall soft spiral with a ring of gold-edged petals circling it, foes leaning in. Sound: low rising "hoooo". Codex: "Every small wind remembers it was once the storm."
- **1B CYCLONE ARMS, verb SPIRAL.** Each volley leaves you as a three-armed spiral that turns slowly outward to the screen edge, sweeping everything it crosses (1.0 x Gust, no carry). Home: surrounded; ~1.8-2.0x. Risk: a rotating pattern around you reads close to Holy Orbit / Vesper Tide.
- **1C THISTLEDOWN, verb SCATTER.** The first time a whirl hits, it bursts into 3 half-size thistle whirls (0.6 x Gust, one generation, cap 12 live). Home: medium crowds; ~1.8-2.1x. Risk: multiplication reads like Spirit Tempest and Wildfire; 12 small whirls is clutter on a phone.

### QUESTION 3: evolution 2 (Gust + Wind speed), home = kiting (foes chasing you)
- **2A (Recommended) GALE TOSS, verb FLING.** Whirls carry up to 6 foes (base 4); when a carry ends, the foe is thrown 50 u straight away from you over 0.3 s, takes 1.0 x Gust, and on landing hits every foe within 18 u for 1.6 x Gust. Global cap 8 throws/s; a foe takes landing splash at most once per 0.5 s; bosses and mini-bosses are never thrown. Estimate kite: 8 throws/s x (1 + 1.6 x ~2 neighbours) x 11.7 ≈ 390 + base ≈ 450 → **~1.9-2.0x**; dense swarm ~1.5x; boss ~1.0x. Look: a tumbling foe with a gold wind streak and a small dust-of-petals puff where it lands. Sound: a "whup" then a soft thud. Codex: "The wind does not fight. It returns things to where they came from."
- **2B TAILWIND WAKE, verb WAKE.** Whirls follow your path behind you instead of wandering, sweeping whatever chases you. Home: kite; ~1.8-2.0x. Risk: a trail behind the hero overlaps Howie's Pawprints and the retired Lightfoot Pack; the whirls stop clearing ahead.
- **2C SQUALL BURST, verb BURST.** A whirl that ends bursts in a gust ring (radius 40) that hits for 1.8 x Gust and pushes foes 30 u back. Home: surrounded; ~1.8-2.1x. Risk: expanding rings and push-back overlap Lucinda's Hearth Rings and Flambé's Bond 10 push.

### QUESTION 4: evolution 3 (Whirls + Wind speed), home = boss and elites
- **3A (Recommended) DUST DEVILS, verb GRIND.** Each whirl hunts the toughest foe within 240 u (highest current HP: boss, mini-boss, Bramble Hart, Root Crawler) and stays on it for its whole life, hitting every 0.25 s for 0.7 x Gust (boss clause 1.5 applies); at most 3 whirls per target, the rest hunt the next toughest; trash they cross is still hit and carried as base. Estimate boss: 3 x 4/s x 0.7 x 11.7 x 1.5 ≈ 150 + others ≈ 50 → **~2.0-2.2x** vs base on a boss; swarm ~1.0-1.2x (never below). Look: whirls tighten into narrow gold-rimmed dust devils that lean into the big foe; a small ring of grit circles it. Sound: a grinding hiss that rises while three are on one target. Codex: "Even a breeze wears the mountain down."
- **3B WEATHERVANE, verb TURN.** Whirls turn and chase whatever last hurt you. Home: elites that reach you; ~1.8-2.0x. Risk: depends on getting hit (rewards bad play), hard for a young player to read.
- **3C DOWNDRAFT, verb SLAM.** At the end of its life each whirl collapses onto the toughest foe within 120 u for 3 x Gust in radius 30. Home: boss; ~1.9-2.1x. Risk: a falling area hit is the Meteor's verb.

## 3. Tree, codex, release (shape only; numbers in the build chunk)
Cluster `src/data/tree/clusters/<windId>.json` on the `tz_wind` spot: heart `gt_<windId>` `requiresAny: [wf_way6, rv_way5]`, `tz_wind` hides once it composes (companions-v2 section 6); sockets for the three evolutions like the Meteor; small stat nodes (+2%) on Whirls/Gust/Width/Wind speed and 2 cooldown nodes; **no status nodes** (wind owns no status). Per-weapon budget pools: wolves and ravens retire, so wind is the 5th live pool (refWeapons stays inside the current rule; verify `tree-validate --table`). Codex keys append-only: `weapon:<windId>`, `evo:` x3. Release switch = add to `balance.starter.weapons` only after the fresh-starter check (15-30% and within 6 points of the median starter). Working ids (reversible): weapon `whirlwinds`, evolutions `eye_of_the_gale`, `gale_toss`, `dust_devils`.

## 4. Review (Claude as independent reviewer, fixes folded in above)
1. **Stat sheet was a Meteor copy** (first draft had count/power/area/duration, the Meteor's exact four). FIXED: 4th stat is Wind speed (travel + volley rate), life fixed; evolution pairs re-cut so none equals a Meteor pair.
2. **Carry could pull foes onto the hero** (unfair hits, confusing for a child). FIXED: radial clamp on carry, pull and throw ("never toward you"), in all three recommended picks.
3. **Hidden survival power** of carry/pull/throw is the biggest balance risk: DPS ablation alone would miss it. FIXED in the plan: bounded by caps (4/6 per whirl, 20 pulled, 8 throws/s, 1.5 s immunity) and the W sweeps must report hits taken/s and win-rate on/off, not just DPS. Still the top risk.
4. **Status clash:** first idea was to give wind the ownerless `mark`; rejected (Howie's Bond 15 Mark would then be boosted by tree nodes, breaking "no tree node touches a companion"). Wind owns no status; `pin` stays Rally's.
5. **Overlaps checked:** Eye of the Gale vs Cinder Wyrm (one big roaming thing): Wyrm loops and burns, the Gale stays and pulls; acceptable. Dust Devils vs Talon Mark (retired). Options flagged with overlap risk (1B, 1C, 2B, 2C, 3C) are not recommended for that reason.
6. **Combo ceiling:** Eye of the Gale piles foes for Meteor pools and Holy Orbit; each evolution's 3x cap is measured solo, combos in the mid/max-tree sweeps (Elias max already 96%, accepted miss); any band move goes to Matt.
7. **RNG determinism:** wandering must not draw from the main stream (would shift every other sweep); stated in rules, needs a test.
8. **Numbers are estimates** from a 3-seed probe; the anchor table has Meteor single/boss artefacts (noted). Real targets: evo-home 1.8-2.3x, starter fresh cell, mid/max with wind (companions-v2 chunk W row).
9. **Readability:** mint on restored green could blur; FIXED: cream core + cool ground shadow + tinted outline; screenshot at true size and phone size before Matt's look.

Fit check: a spirit wind that lifts grey petals into colour (identity, life map), warm cream core with restrained mint outline, no gold except on evolutions, magic not a creature, any hero can carry it; mechanically a new verb (carry/displace) that no live weapon has, bounded and boss-immune.
Security check: docs only; no code, data, dependencies or secrets; a probe script was run from a temp file and deleted (nothing committed but this doc).

## 5. BUILT (chunk W, 2026-12-13, dev, behind the retire switch)
Built from the provisional picks (A + 1A/2A/3A; LOCKED 'WIND WEAPON PICKS', Matt can swap). Deviations from the sheet above, each measured:
- **Gust 7.4 + 2.6/rank** (sheet 4.2 + 1.5): at the sheet numbers a fresh Whirlwinds start won 0% (64 bot runs); 7.4/2.6 lands ~22% (96 runs), inside 15-30. `boss: 2.5` (sheet 1.5) puts the rank-5 boss DPS near the other weapons' (~195 effective vs the Treant).
- **Per-whirl hit cap 4 per 0.5 s + whirls slow to 40% while holding foes** (not in the sheet): without them swarm DPS ran away with Width.
- **Whirls take the Fireball rule** (`sameDmg 0.04`): a Whirls pick that adds no whole whirl makes every spin 4% harder, said on the card.
- **Plain whirls re-seek** the nearest foe they are not already holding (0.4 s, reach 140, leash 220 from the hero) instead of wandering off.
- **Eye of the Gale** forms only when the densest cell holds 3+ foes (`crowd`), else plain whirls (a lone foe / a boss alone never sees a weaker weapon); gale hit 0.95 x Gust (sheet 0.8); a gale that ends lets the next breath come within 0.3 s.
- **Gale Toss** throw capped at 100 u from the hero (`far`), splash 2.0 x Gust (sheet 1.6 est., first build 3.2 was 2.65x at home), splash once per foe per 1.2 s.
- **Dust Devils** hunt only what the wind cannot carry (boss, mini-boss, mass > 1: Root Crawler, Bramble Hart), highest HP, max 3 per target, 0.6 x Gust every 0.25 s; no such foe = plain whirls.
- **Home ratios** are measured the repo way (scripts/evo-same-ranks.mjs stream40, all ranks 5, the evo-promises guard) for Eye and Toss, and scripts/wind-ablate.mjs boss for Dust Devils. Real wolves/crows (wind-ablate swarm/kite) give lower ratios (Eye ~1.5-1.6x, Toss ~1.2-1.3x) because the base already kills most of a refilled crowd (overkill), and immortal walkers give >3x (carry/pull stack without end): both are info only, recorded for C11.
- **Tree:** cluster src/data/tree/clusters/whirlwinds.json (prefix ww, emblem gust, 39 ids appended to tests/fixtures/tree-ids.json), composed only with the retire switch. DEVIATION: the heart's `requiresAny [wf_way6, rv_way5]` fails the far-link rule while the wolf/raven clusters still exist (1667 / 1825 u > 440), so a 4-node road (ww_way1-4) leads from wf_way6; C8 (tree v6) re-roots it when the wolf/raven clusters go.
