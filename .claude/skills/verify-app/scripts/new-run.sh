#!/usr/bin/env bash
# Creates qa-evidence/<date>-<slug>/ with a REPORT.md from the template and prints its path.
#   new-run.sh <slug>      e.g. new-run.sh staff-reserve-for-athlete
set -euo pipefail
slug=${1:?usage: new-run.sh <slug>}
slug=$(echo "$slug" | tr '[:upper:]' '[:lower:]' | tr ' _' '--' | tr -cd 'a-z0-9-')
source "$(dirname "$0")/paths.sh"
ROOT="$EVIDENCE_DIR"
dir="$ROOT/$(date +%Y-%m-%d)-$slug"
n=2; base=$dir
while [ -e "$dir" ]; do dir="$base-$n"; n=$((n + 1)); done
mkdir -p "$dir"
sed -e "s|{{DATE}}|$(date "+%Y-%m-%d %H:%M")|" \
    -e "s|{{BRANCH}}|$(git -C "$DCVAULT_DIR" branch --show-current 2>/dev/null || echo '?') (dcvault), $(git -C "$APP_DIR" branch --show-current 2>/dev/null || echo '?') (polevaultapp)|" \
    "$SKILL_DIR/REPORT_TEMPLATE.md" >"$dir/REPORT.md"
echo "$dir"
