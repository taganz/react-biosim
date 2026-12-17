#!/bin/sh
# Runs experiments/oasis-tune.ts for several seeds in parallel and prints one line per run.
#   sh experiments/oasis-batch.sh "<seeds>" <oasis-tune arguments...>
seeds=$1; shift
for s in $seeds; do (timeout 900 npx tsx experiments/oasis-tune.ts seed=$s quiet=1 "$@" 2>/dev/null | grep seed) & done; wait
