#!/usr/bin/env bash
# Make a throwaway git repo with one commit holding a freshly generated, fake GitHub token.
# The secret scanner must fail on it. The token is random and never valid; nothing here is
# committed to this repository.
set -euo pipefail
dir="${1:?usage: make-secret-repo.sh <dir>}"
mkdir -p "$dir"
chars=ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789
token=ghp_
for _ in $(seq 36); do token+="${chars:RANDOM % ${#chars}:1}"; done
git -C "$dir" init -q -b main
printf 'token = "%s"\n' "$token" > "$dir/config.txt"
git -C "$dir" add config.txt
git -C "$dir" -c user.name=fixture -c user.email=fixture@example.invalid -c commit.gpgsign=false commit -q -m "add config"
echo "made a repo with a planted fake token in $dir"
