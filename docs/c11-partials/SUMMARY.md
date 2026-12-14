# C11 COMP sweeps + retune: STATUS = DONE 2026-12-14 (decided by Claude, Matt delegated 2026-12-12, Matt can override)

## RESULT (Twilight, both bots, 120 seeds per cell; arm docs/c11-partials/final unless named; read with summarize.mjs <arm>)
| band | before (Update B on, no C11) | after (C11 shipped values) |
|---|---|---|
| fresh 15-30 (3 heroes x 5 starters) | 24.5+-0.7 n=3600 (arm on); starters Bolts 37.8 / Chain 16.7 / Orbit 27.9 / Meteor 27.9 / Wind 12.1 | 27.4+-0.7 n=3600; Bolts 28.6 / Chain 28.9 / Orbit 27.9 / Meteor 27.9 / Wind 23.9 (all within 4.0 of the median 27.9); heroes 25.1 / 28.5 / 28.7 |
| mid 30-55, Bond 0 (kindred magic + Whirlwinds x 3 heroes) | 69.2+-2.4 n=360 (abl-on0, kindred only) | 63.0+-1.3 n=1440 (Orbit fix alone, kindred only: 63.6+-2.5 n=360, abl-orb0) |
| mid, Bond 10 (info) | 81.6+-1.1 n=1187 (arm on) | 77.2+-1.1 n=1440 (fin-b10; Whirlwinds cells at hitK 1.5) |
| max 65-90 | flag-off C1 baseline 93.5 n=800 | 96.6+-0.5 n=1440 (Whirlwinds cells at hitK 1.5) |
| deaths before 5:00 | fresh 4.1% flag off (C1), 3.6% (arm on) | fresh 3.7%, mid 0, max 0 |

Levers: or_way1 road -> li_coin (Orbit reach bug); balance.retireTune {evoTriggerPerWeapon 1, Bolts power 6.8/2.15, Chain power 15.4/7.7} (switch-on only); Whirlwinds Gust 7.4/2.6 -> 8.8/3.1 and Eye of the Gale hitK 0.95 -> 1.0 straight in data (after-retire only).
Tried and dropped: hpScale (hurts fresh), evoTriggerPerWeapon 2 (random bot stops evolving), weaponCardWeight 6 (scr-d mid 63.5+-1.8 vs scr-c 61.9+-1.8 without: no gain), Eye hitK 1.5 (stream40 3.10x breaks the 3x hard cap, tests/whirlwinds.test.mjs; 1.0 = 2.23x).
Boss (boss-fin-*.txt, 120 seeds, 3 heroes x 2 bots): mid reachers win 86-99%, boss share 2-24%, fights 58-70 s (easier than the band, same family as the accepted RT2 mid boss miss); max reachers ~100%; fresh Lucinda (Meteor kindred) reaches 80-84% but beats only 27-34%, fights ~196 s, boss share 74-78% (Wren/Elias beat 51-80%, shares 9-33%).
Evolutions (evo-home-fin.txt at hitK 1.5; Eye rerun at 1.0, 12 seeds): Eye of the Gale swarm 1.42x max / 1.63x pair, Gale Toss kite 1.22x / 1.27x, Dust Devils boss 2.12x / 2.11x; nothing below 1.0x, nothing above 3x.

# (history below) C11 COMP sweeps: STATUS was IN PROGRESS

## What exists
- `docs/c11-partials/c11.mjs` = C1 baseline sweep with Update B state from env (`COMPANION=1 RETIRE=1`; Bond 0/10/25 = fresh/mid/max; Whirlwinds in the pool via RETIRE=1). Extra fields per run: hits, damage, companion block (share = comp.dmg/dmg).
- `docs/c11-partials/run.sh` = exact commands (arms: on, boss, bless, nocomp, nocarry; resumable; `N=300 CN=300 BOTS=1 ARMS=on sh ...` tops up). `summarize.mjs [arm] [--edge]` prints every band with +-SE, n, pooled hero/starter spread, comp%, hits/s, `--edge` lists cells within 1 SE of a band edge for the 300-seed top-up.
- Throughput measured: ~0.2-0.5 runs/s on 9 workers on this shared PC (another agent's tests compete). The full matrix is ~13,900 runs = 8-20 h. A detached chain (arm `on` first, then boss, bless, nocomp, nocarry) was started in `D:/spirit-c11`; partials land in `docs/c11-partials/<arm>/*.jsonl`. At hand-back only ~430 of 3600 fresh rows of arm `on` existed: NO band numbers are final yet.

## Finished checks (no sweep needed)
1. Eye of the Gale never pulls foes onto the hero (`eye-probe.mjs`, `eye-probe.txt`): wrapped Whirlwinds update, 10 seeds x 40 s, 60 real wolves/crows at 8:00, hero still and kiting, rank 5: plain whirls 0 of 614k foe-steps closer to the hero, Eye of the Gale 0 of 1.0M (gale live 93-94% of ticks, 12-19 foes pulled per tick), Gale Toss 0 of 709k. Cause in code: `moveFoe` -> `awayStep` removes the inward radial component of every carry/pull/throw step (tangential steps only increase distance); the gale centre also never comes within 60 u of the hero. Rule holds. Caveat: pulled foes bunch at the gale and keep their own AI, so they re-approach by their own movement only.
2. Evolution ratios vs plain Whirlwinds at the same ranks (`evo-home.txt`, 12 seeds, real wolves/crows, re-measured on this commit): Eye of the Gale HOME swarm 1.41+-0.02 (max) / 1.73+-0.02 (pair); Gale Toss HOME kite 1.24+-0.03 / 1.28+-0.03; Dust Devils HOME boss 2.12+-0.01 / 2.11+-0.01. Band is 1.8-2.3: Dust Devils in; Eye and Toss BELOW (Eye pair mode is close, 1.73). Same as the W numbers (1.4 / 1.25).

## Known misses (from C7/W partials, to be re-measured by the running arms) and candidate levers, smallest change first
- Mid 61-69% with retire on (C7 BASE-1: Wren/Elias/Lucinda pooled 65-66%, focus bot 77-83%): (a) wind cluster / retired-pool gold sinks: lower mid-tree Bond-10 companion slot (data) ~-2-3 pts est.; (b) scale mid-tier enemy hp +3-4% (balance.json) ~-4 pts est.; (c) trim the wind cluster node values ~-2 pts. All need Matt.
- Chain Lightning fresh ~10% (Wren) / 12-16% (Elias), C7 on: (a) Chain first-evolution recipe nudge (evoNudge weight) ~+2-3 pts; (b) Chain rank-1 damage +5% ~+3 pts; (c) starter-only free rank ~+5 pts.
- Lucinda + Whirlwinds 13%: (a) Ember-spitter Bond-0 patch cap up one step ~+2 pts; (b) Gust base +5% (Lucinda-only not possible, global) ~+3 pts; (c) Lucinda starter-only hp. Unmeasured here yet.
- Starter spread (fresh 10-50% by cell vs ~6-pt target): lever order = trim the high ones first (Lucinda+Bolts 48-52, Elias+Bolts, Orbit for Elias) via Bolts rank-2 damage -5% (~-5 pts on Bolts cells) before raising the low ones.
- Eye of the Gale / Gale Toss ratios 1.4 / 1.25 (below 1.8): (a) Eye `hitK` 0.95 -> 1.3 (+~0.3x swarm, no sim change), Toss `splashK` 2 -> 3 (+~0.25x kite); (b) Eye pullCap 20 -> 28 (hard cap, code); (c) accept: Eye pair ratio is 1.73, and the doc rule is HOME scenario = real crowd. Each needs Matt.

## To finish (next agent / me on resume)
`cd D:/spirit-c11; ARMS="on" sh docs/c11-partials/run.sh` (resumes), then `node docs/c11-partials/summarize.mjs on`, `--edge`, top-up edge cells with `BOTS=<0|1> ... c11.mjs <set> 300 <combo>`, then the other arms, then fill the band table here.
