#!/bin/sh
# Companions C4 balance (exact commands). Run from the repo root; re-run to resume (finished pairs are skipped).
# Paired same-seed companion OFF vs ON, Lucinda (hearthwarden), BOND=0, fresh Twilight (GATES=starter META=none), the 6 starters of
# docs/companions-baseline/run.sh, random + focus bots. SEEDS=10 = 120 pairs (quick tuning check), SEEDS=50 = 600 pairs (confirm).
# Tag names the Ophimber numbers tried (data in src/data/characters.json hearthwarden.companion); data must match the tag when resuming.
# OFF_FROM=<tag> reuses identical OFF runs (companion off = byte-identical).
# Tags tried: d4e4 (dps 4, every 4).
set -e
L="hearthwarden:spirit_bolts,hearthwarden:chain_lightning,hearthwarden:holy_orbit,hearthwarden:dragonfire_meteor,hearthwarden:ghost_wolves,hearthwarden:raven_flock"
T="${TAG:-d4e4}"
PARTIALS=c4-partials ${OFF_FROM:+OFF_FROM=$OFF_FROM} BOND=0 node scripts/c2-paired.mjs "$T" "${SEEDS:-10}" "$L" 9
PARTIALS=c4-partials node scripts/c2-paired.mjs --sum "$T" > "docs/c4-partials/SUMMARY-$T.txt"
