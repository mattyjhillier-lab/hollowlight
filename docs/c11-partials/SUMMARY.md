# C11 COMP sweeps: STATUS = IN PROGRESS (measure only, no src/data change)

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
