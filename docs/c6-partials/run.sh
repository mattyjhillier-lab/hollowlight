#!/bin/sh
# Companions C6 budget rule (exact commands). Run from the repo root; re-run to resume (finished seeds are skipped).
# Per hero at BOND 10 (mid tree) and 25 (max tree): 3 runs per seed (A today = companions off with the Bond damage row; B = companions on,
# no pet, no damage row; C = companion with its Bond steps + notches). 2 magic starters per hero x random + focus bots.
# SEEDS=30 = 120 seeds (quick tuning check), SEEDS=75 = 300 seeds (confirm). TAG suffix names the data state (data must match when resuming).
# Bond 0 = C2/C3/C4 (600 pairs each): companion ON at Bond 0 is byte-identical to C2-C5 (tests/companion-bond.test.mjs on0 hashes) and the
# damage row is worth 0 at Bond 0 (A = B), so those sweeps are the Bond 0 budget check.
set -e
S="${SEEDS:-30}"; V="${TAG:-v1}"
W="wren:spirit_bolts,wren:chain_lightning"; E="elias:holy_orbit,elias:spirit_bolts"; L="hearthwarden:dragonfire_meteor,hearthwarden:spirit_bolts"
for b in 10 25; do
  node scripts/c6-budget.mjs "wren-b$b-$V" $b "$S" "$W" 9
  node scripts/c6-budget.mjs "elias-b$b-$V" $b "$S" "$E" 9
  node scripts/c6-budget.mjs "lucinda-b$b-$V" $b "$S" "$L" 9
done
for h in wren elias lucinda; do for b in 10 25; do node scripts/c6-budget.mjs --sum "$h-b$b-$V" > "docs/c6-partials/SUMMARY-$h-b$b-$V.txt"; done; done
# Wren trim (v2 = Pawprints count prints >= 0.6 s old): C only, A/B reused from v1 (they never read companion data); Bond 10 extended to 600.
# AB_FROM=wren-b25-v1 node scripts/c6-budget.mjs wren-b25-v2 25 75 "$W" 9
# AB_FROM=wren-b10-v1 node scripts/c6-budget.mjs wren-b10-v2 10 75 "$W" 9 ; node scripts/c6-budget.mjs wren-b10-v2 10 150 "$W" 9
# Ablations (Bond 25, v1 data + COMP_PATCH): wren-b25-nopaw / nohowl / nofetch / nonotch
