#!/usr/bin/env bash
# Write a tiny npm project whose lockfile pins minimist 1.2.5, which has a critical
# advisory fixed in 1.2.6. The scanners must fail on it: this proves they actually look.
set -euo pipefail
dir="${1:?usage: make-vulnerable-lockfile.sh <dir>}"
mkdir -p "$dir"
cat > "$dir/package.json" <<'JSON'
{ "name": "vulnerable-fixture", "version": "1.0.0", "private": true, "dependencies": { "minimist": "1.2.5" } }
JSON
cat > "$dir/package-lock.json" <<'JSON'
{
  "name": "vulnerable-fixture",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": { "name": "vulnerable-fixture", "version": "1.0.0", "dependencies": { "minimist": "1.2.5" } },
    "node_modules/minimist": {
      "version": "1.2.5",
      "resolved": "https://registry.npmjs.org/minimist/-/minimist-1.2.5.tgz"
    }
  }
}
JSON
echo "wrote a lockfile pinning minimist 1.2.5 in $dir"
