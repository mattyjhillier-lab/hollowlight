#!/bin/sh
# Companions C7 BASE-1 (retire switch ON vs OFF, companions flag off). Run from the repo root; re-run to resume (finished seeds are skipped).
# OFF = BASE-0 (today's game, 6 starters); ON = RETIRE=1 (4 magic starters; wolves/ravens are not a start any more).
set -e
F6=""; F4=""
for h in wren elias hearthwarden; do
  for w in spirit_bolts chain_lightning holy_orbit dragonfire_meteor; do F6="$F6,$h:$w"; F4="$F4,$h:$w"; done
  for w in ghost_wolves raven_flock; do F6="$F6,$h:$w"; done
done
M="wren:spirit_bolts,elias:holy_orbit,hearthwarden:dragonfire_meteor"
for set in fresh mid max; do
  [ $set = fresh ] && C0="${F6#,}" C1="${F4#,}" || { C0="wren:ghost_wolves,$M"; C1="$M"; }
  OUT_DIR=docs/c7-partials/off RETIRE=0 node scripts/companions-baseline.mjs $set 120 "$C0" 8
  OUT_DIR=docs/c7-partials/on  RETIRE=1 node scripts/companions-baseline.mjs $set 120 "$C1" 8
done
# Kindled Spirits before/after (same commit): kindred start as each switch reads it, and a fixed Spirit Bolts start (isolates the Blessing change)
RETIRE=0 node scripts/bless-sweep.mjs 120 off-kindred > docs/c7-partials/bless-off-kindred.txt
RETIRE=1 node scripts/bless-sweep.mjs 120 on-kindred > docs/c7-partials/bless-on-kindred.txt
RETIRE=0 WEAPON=spirit_bolts node scripts/bless-sweep.mjs 120 off-bolts > docs/c7-partials/bless-off-bolts.txt
RETIRE=1 WEAPON=spirit_bolts node scripts/bless-sweep.mjs 120 on-bolts > docs/c7-partials/bless-on-bolts.txt
OUT_DIR=docs/c7-partials/off node scripts/companions-baseline.mjs --sum > docs/c7-partials/SUMMARY-off.txt
OUT_DIR=docs/c7-partials/on  node scripts/companions-baseline.mjs --sum > docs/c7-partials/SUMMARY-on.txt
