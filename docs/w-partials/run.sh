#!/bin/sh
# Chunk W sweeps (Whirlwinds, retire switch ON, companions flag off, Twilight, 120 seeds per cell, both bots). Run from the repo root; re-run to
# resume (finished seeds are skipped). The 4 old magic starters' fresh cells are NOT re-run: wind is not in a fresh pool (GATES=starter opens only
# the start weapon), so they are byte-identical to C7's ON rows (checked: 16/16 runs identical) and docs/c7-partials/on/fresh.jsonl is reused.
set -e
M="wren:spirit_bolts,elias:holy_orbit,hearthwarden:dragonfire_meteor"
WW="wren:whirlwinds,elias:whirlwinds,hearthwarden:whirlwinds"
OUT_DIR=docs/w-partials/on RETIRE=1 node scripts/w-sweep.mjs fresh 120 "$WW" 8
OUT_DIR=docs/w-partials/nocarry RETIRE=1 WIND_CARRY=0 node scripts/w-sweep.mjs fresh 120 "$WW" 8   # carry/pull/throw OFF arm (hidden survival)
OUT_DIR=docs/w-partials/on RETIRE=1 node scripts/w-sweep.mjs mid 120 "$M" 8   # wind now in the mid/max pool (the cluster composes with RETIRE=1)
OUT_DIR=docs/w-partials/on RETIRE=1 node scripts/w-sweep.mjs max 120 "$M" 8
node scripts/wind-ablate.mjs 12 > docs/w-partials/evo-home.txt
OUT_DIR=docs/w-partials/on node scripts/w-sweep.mjs --sum > docs/w-partials/SUMMARY-on.txt
OUT_DIR=docs/w-partials/nocarry node scripts/w-sweep.mjs --sum > docs/w-partials/SUMMARY-nocarry.txt
