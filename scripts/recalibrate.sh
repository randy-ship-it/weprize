#!/usr/bin/env bash
# Recalibrate the site's odds, EV, spin tiers and prize buckets from the tracker CSV. No browsing, ~1 min.
#   scripts/recalibrate.sh            regenerate src/data/spinPool.json + src/data/evCards.json
#   scripts/recalibrate.sh --check    also tsc + vite build, so a bad data file never reaches a deploy
# Env: TRACKER (default /workspace/contests/tracker.csv)  TODAY (default: box date, YYYY-MM-DD)
#      TRIALS (default 200000)  PLACEHOLDERS=0 to leave "coming soon" contests out of the model
#      TIER_VOLUMES (default /workspace/weprize-ev/tier-volumes.json)  today=a_now, coming=a_plus_b
#      OUT_DIR (private audit dir, default /workspace/weprize-ev)
# After it runs: review `git diff --stat src/data`, commit, redeploy. Monthly job: run it, open a PR.
set -euo pipefail
cd "$(dirname "$0")/.."
export TRACKER="${TRACKER:-/workspace/contests/tracker.csv}"
[ -r "$TRACKER" ] || { echo "tracker not found: $TRACKER" >&2; exit 1; }
python3 scripts/recalibrate.py
if [ "${1:-}" = "--check" ]; then npm run build --silent; fi
git --no-pager diff --stat -- src/data || true
