# C8 sweeps (resumable: re-run the same line, finished journeys are skipped). From the repo root.
# identity (switch off must equal the pre-C8 baseline):
node scripts/c8-identity.mjs --check docs/c8-partials/identity-before.json
node scripts/tree-validate.mjs
# pace-v2 dry stretches, switch off (today) vs on (tree v7), 4 journeys per hero x start, cap 70 runs, 6 workers each
RETIRE=0 node scripts/pace-v2.mjs run docs/c8-partials/pace/off.jsonl 4 70 6
RETIRE=1 node scripts/pace-v2.mjs run docs/c8-partials/pace/on.jsonl 4 70 6
node scripts/pace-v2.mjs report docs/c8-partials/pace/off.jsonl > docs/c8-partials/pace/off-report.txt
RETIRE=1 node scripts/pace-v2.mjs report docs/c8-partials/pace/on.jsonl > docs/c8-partials/pace/on-report.txt
