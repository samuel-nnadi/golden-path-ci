#!/usr/bin/env bash
# Local check that the scan scripts fail on bad input and pass on this repo.
# Run from the repo root, in the same OS the runners use:
#   docker run --rm --platform linux/amd64 -v "$PWD:/repo" -w /repo ubuntu:24.04 scripts/test-scanners.sh
set -uo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq >/dev/null && apt-get install -y -qq curl ca-certificates git >/dev/null || exit 1
git config --global --add safe.directory '*'
scripts/install-tools.sh || exit 1
export PATH="${RUNNER_TEMP:-/tmp}/bin:$PATH"
work="$(mktemp -d)"
fixtures/make-vulnerable-lockfile.sh "$work/vuln" || exit 1
fixtures/make-secret-repo.sh "$work/secret" || exit 1

fail=0
expect() { # expect <0|nonzero> <label> <command...>
  local want="$1" label="$2"; shift 2
  "$@" >"$work/out.log" 2>&1; local got=$?
  if { [ "$want" = 0 ] && [ "$got" = 0 ]; } || { [ "$want" = nonzero ] && [ "$got" != 0 ]; }; then
    echo "PASS $label (exit $got)"
  else
    echo "FAIL $label (exit $got, wanted $want)"; tail -20 "$work/out.log"; fail=1
  fi
}
expect nonzero "scan-fs finds the vulnerable lockfile" scripts/scan-fs.sh "$work/vuln"
expect nonzero "scan-secrets finds the planted token"  scripts/scan-secrets.sh "$work/secret"
expect 0       "scan-fs passes the demo"               scripts/scan-fs.sh demo
expect 0       "scan-secrets passes this repo"         scripts/scan-secrets.sh .
expect nonzero "scan-secrets refuses a non-repo"       scripts/scan-secrets.sh "$work/vuln"
exit $fail
