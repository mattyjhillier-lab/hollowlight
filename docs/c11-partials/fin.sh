#!/bin/sh
# C11 final confirm (committed data, no env tune): 120 seeds, both bots, 12 workers. fresh 3x5 starters; mid Bond 0 + Bond 10 and max on the 3 magic starters + Whirlwinds.
# Result arm: docs/c11-partials/final = fin (hitK 1.5 run) with the Whirlwinds cells replaced by fin-eye (rerun at the shipped Eye hitK 1.0); fin itself was removed after the merge.
F=""; for h in wren elias hearthwarden; do for w in spirit_bolts chain_lightning holy_orbit dragonfire_meteor whirlwinds; do F="$F,$h:$w"; done; done; F="${F#,}"
MW="wren:spirit_bolts,elias:holy_orbit,hearthwarden:dragonfire_meteor,wren:whirlwinds,elias:whirlwinds,hearthwarden:whirlwinds"
E="COMPANION=1 RETIRE=1"
[ "$SKIP_FRESH" = 1 ] || env $E OUT_DIR=docs/c11-partials/fin node docs/c11-partials/c11.mjs fresh 120 "$F" 12
env $E MID_BOND=0 OUT_DIR=docs/c11-partials/fin node docs/c11-partials/c11.mjs mid 120 "$MW" 12
env $E OUT_DIR=docs/c11-partials/fin node docs/c11-partials/c11.mjs max 120 "$MW" 12
env $E MID_BOND=10 OUT_DIR=docs/c11-partials/fin-b10 node docs/c11-partials/c11.mjs mid 120 "$MW" 12
echo FIN_ALL_DONE
