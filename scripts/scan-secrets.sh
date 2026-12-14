#!/usr/bin/env bash
# Scan a repo's git history for secrets, with findings redacted in the log.
# Optional log-opts limits the range, e.g. "<base>..<head>"; without it the whole history is scanned.
set -euo pipefail
repo="${1:?usage: scan-secrets.sh <repo-dir> [log-opts]}"
# Gitleaks reports "no leaks" on a folder that is not a git repo, so check first.
git -C "$repo" rev-parse --git-dir >/dev/null 2>&1 || { echo "scan-secrets: $repo is not a git repository" >&2; exit 2; }
"$(dirname "$0")/report-suppressions.sh" "$repo"
args=(git "$repo" --redact --exit-code 1 --no-banner)
if [ -n "${2:-}" ]; then args+=(--log-opts "$2"); fi
gitleaks "${args[@]}"
