#!/bin/sh
# C12a sanity sweep: the C11 confirm matrix at 60 seeds with NO COMPANION / RETIRE env (the data defaults, now ON). Both bots, 12 workers.
F=""; for h in wren elias hearthwarden; do for w in spirit_bolts chain_lightning holy_orbit dragonfire_meteor whirlwinds; do F="$F,$h:$w"; done; done; F="${F#,}"
MW="wren:spirit_bolts,elias:holy_orbit,hearthwarden:dragonfire_meteor,wren:whirlwinds,elias:whirlwinds,hearthwarden:whirlwinds"
unset COMPANION RETIRE
OUT_DIR=docs/c12-partials/sanity node docs/c11-partials/c11.mjs fresh 60 "$F" 12
MID_BOND=0 OUT_DIR=docs/c12-partials/sanity node docs/c11-partials/c11.mjs mid 60 "$MW" 12
echo SANITY_ALL_DONE
