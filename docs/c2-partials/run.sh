#!/bin/sh
# Companions C2 balance (exact commands). Run from the repo root; re-run to resume (finished pairs are skipped).
# Paired same-seed companion OFF vs ON, Wren, BOND=0, fresh Twilight (GATES=starter META=none), the 6 starters of docs/companions-baseline/run.sh,
# random + focus bots, 50 seeds each = 300 pairs per bot (600 pairs). Tag names the Howie numbers tried (data in src/data/characters.json).
set -e
# Tags tried: b3l10 (bite 3, perLevel 0.1), b2l07 (bite 2, perLevel 0.07; OFF_FROM=b3l10 reuses the identical OFF runs). Data must match the tag when resuming.
W="wren:spirit_bolts,wren:chain_lightning,wren:holy_orbit,wren:dragonfire_meteor,wren:ghost_wolves,wren:raven_flock"
OFF_FROM="${OFF_FROM:-}" BOND=0 node scripts/c2-paired.mjs "${TAG:-b3l10}" 50 "$W" 9
node scripts/c2-paired.mjs --sum "${TAG:-b3l10}" > "docs/c2-partials/SUMMARY-${TAG:-b3l10}.txt"
