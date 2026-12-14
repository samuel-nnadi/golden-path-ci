#!/usr/bin/env bash
# List scanner suppression files in a directory, as warnings on GitHub Actions.
# A repo may legitimately accept a risk this way, but it must never be silent:
# a PR that adds or edits one of these should be read as closely as code.
set -uo pipefail
dir="${1:?usage: report-suppressions.sh <dir>}"
for f in trivy.yaml trivy.yml .trivyignore .trivyignore.yaml .gitleaks.toml .gitleaksignore; do
  if [ -e "$dir/$f" ]; then
    msg="scanner suppression file present: $f (findings it lists are not reported)"
    if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::warning file=$f::$msg"; else echo "warning: $msg" >&2; fi
  fi
done
exit 0
