#!/bin/sh
# C11 ablation (mid only, 3 magic starters, both bots). Usage: sh docs/c11-partials/abl.sh <lane 1|2> ; N seeds (default 60)
N="${N:-60}"; M="wren:spirit_bolts,elias:holy_orbit,hearthwarden:dragonfire_meteor"
a() { arm=$1; shift; env "$@" OUT_DIR=docs/c11-partials/$arm node docs/c11-partials/c11.mjs mid "$N" "$M" 6; }
if [ "$1" = 1 ]; then
  a abl-off10 COMPANION=0 RETIRE=0 MID_BOND=10
  a abl-nocomp10 COMPANION=0 RETIRE=1 MID_BOND=10
  a abl-on0 COMPANION=1 RETIRE=1 MID_BOND=0
else
  a abl-retoff10 COMPANION=1 RETIRE=0 MID_BOND=10
  a abl-nowind10 COMPANION=1 RETIRE=1 NO_WIND=1 MID_BOND=10
fi
