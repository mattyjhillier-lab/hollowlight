#!/bin/sh
# Companions C3 balance (exact commands). Run from the repo root; re-run to resume (finished pairs are skipped).
# Paired same-seed companion OFF vs ON, Elias, BOND=0, fresh Twilight (GATES=starter META=none), the 6 starters of docs/companions-baseline/run.sh,
# random + focus bots, 50 seeds each = 300 pairs per bot (600 pairs). Tag names the Flambe numbers tried (data in src/data/characters.json elias.companion).
set -e
# Tags tried: r20 (whole-hit ward, relight 20 s, feed 1 s; stopped at 332 pairs, +39.2 +-3.4), r120 (relight 120, feed 1; 10 seeds = 120 pairs, OFF_FROM=r20: +17.5 +-5.8), r120f0 (relight 120, feed 0; +8.3 +-5.9). s25r20 (soak 0.25, relight 20: +10.0 +-5.6, 120 pairs), s15r30 (soak 0.15, relight 30: +1.7 +-5.3 at 120 pairs, 600-pair confirm +3.5 +-2.5 ABOVE 1 SE), s10r40 (soak 0.10, relight 40, OFF_FROM=s15r30: +1.8 +-2.5, 600 pairs, WITHIN NOISE = shipped). Data must match the tag when resuming. OFF_FROM=<tag> reuses identical OFF runs.
E="elias:spirit_bolts,elias:chain_lightning,elias:holy_orbit,elias:dragonfire_meteor,elias:ghost_wolves,elias:raven_flock"
PARTIALS=c3-partials OFF_FROM="${OFF_FROM:-s15r30}" BOND=0 node scripts/c2-paired.mjs "${TAG:-s10r40}" 50 "$E" 9
PARTIALS=c3-partials node scripts/c2-paired.mjs --sum "${TAG:-s10r40}" > "docs/c3-partials/SUMMARY-${TAG:-s10r40}.txt"
