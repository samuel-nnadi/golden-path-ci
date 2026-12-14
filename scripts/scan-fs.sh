#!/usr/bin/env bash
# Scan a directory for vulnerable dependencies, secrets and misconfigurations.
# Fails only on findings that have a fix, at or above the given severity.
set -euo pipefail
dir="${1:?usage: scan-fs.sh <dir> [severity]}"
severity="${2:-HIGH,CRITICAL}"
"$(dirname "$0")/report-suppressions.sh" "$dir"
trivy fs --quiet --scanners vuln,secret,misconfig --ignore-unfixed --severity "$severity" --exit-code 1 "$dir"
