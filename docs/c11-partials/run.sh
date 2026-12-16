#!/bin/sh
# C11 COMP sweeps (measure only, no src/data change). Run from the repo root; re-run to resume (finished seeds are skipped).
# State: COMPANION=1 RETIRE=1 (Update B fully on: companion at the tier's Bond, wolves/ravens retired, Whirlwinds in the pool). Twilight, both bots (random/focus), ability + blessings on.
# Tiers: fresh = GATES=starter META=none BOND=0 | mid = GATES=preset META=half BOND=10 | max = GATES=preset META=full BOND=25. 4 magic starters + Whirlwinds.
# N=120 first (default); top-up cells near a band edge with N=300 on the same command (extra seeds only).
set -e
N="${N:-120}"; WK="${WK:-9}"; ARMS="${ARMS:-on boss bless nocomp nocarry}"
F=""; for h in wren elias hearthwarden; do for w in spirit_bolts chain_lightning holy_orbit dragonfire_meteor whirlwinds; do F="$F,$h:$w"; done; done; F="${F#,}"
M="wren:spirit_bolts,elias:holy_orbit,hearthwarden:dragonfire_meteor"; WW="wren:whirlwinds,elias:whirlwinds,hearthwarden:whirlwinds"; MW="$M,$WW"
run() { arm=$1; shift; for set in fresh mid max; do c="$MW"; [ $set = fresh ] && c="$F"; [ "$arm" = nocarry ] && c="$WW"; [ "$arm" = nocomp ] && { c="$MW"; [ $set = fresh ] || c="$M"; }; env "$@" OUT_DIR=docs/c11-partials/$arm node docs/c11-partials/c11.mjs $set "${CN:-$N}" "$c" $WK; done; }
for a in $ARMS; do case $a in
  on) run on COMPANION=1 RETIRE=1 ;;
  nocomp) run nocomp COMPANION=0 RETIRE=1 ;;
  nocarry) run nocarry COMPANION=1 RETIRE=1 WIND_CARRY=0 ;;
  boss) # boss-sweep at each tier (wren/elias x random/focus; kindred start under the retire switch), fresh/mid/max
    COMPANION=1 RETIRE=1 GATES=starter META=none BOND=0 node scripts/boss-sweep.mjs "$N" c11-fresh > docs/c11-partials/boss-fresh.txt
    COMPANION=1 RETIRE=1 GATES=preset META=half BOND=10 node scripts/boss-sweep.mjs "$N" c11-mid > docs/c11-partials/boss-mid.txt
    COMPANION=1 RETIRE=1 GATES=preset META=full BOND=25 node scripts/boss-sweep.mjs "$N" c11-max > docs/c11-partials/boss-max.txt ;;
  bless) COMPANION=1 RETIRE=1 BOND=0 node scripts/bless-sweep.mjs "$N" c11-on > docs/c11-partials/bless-on.txt
    COMPANION=0 RETIRE=1 BOND=0 node scripts/bless-sweep.mjs "$N" c11-nocomp > docs/c11-partials/bless-nocomp.txt ;;
esac; done
