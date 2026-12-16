# Shared paths for the verify-app scripts (sourced, not run).
# The skill lives in dcvault/.claude/skills/verify-app. The workspace is dcvault's parent folder,
# with the mobile app at polevaultapp/DCVault next to it. Evidence goes outside both repos.
SKILL_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
DCVAULT_DIR=$(cd "$SKILL_DIR/../../.." && pwd -P)
WORKSPACE_DIR=$(dirname "$DCVAULT_DIR")
APP_DIR=${VERIFY_APP_MOBILE_DIR:-$WORKSPACE_DIR/polevaultapp/DCVault}
EVIDENCE_DIR=${VERIFY_APP_EVIDENCE_DIR:-$WORKSPACE_DIR/qa-evidence}
STATE="$EVIDENCE_DIR/.stack"
mkdir -p "$STATE"
