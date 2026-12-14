#!/usr/bin/env bash
# Install pinned linux/amd64 releases of Trivy, Grype and Gitleaks, each checked
# against the SHA256 from that release's checksums file. Any mismatch fails.
# Installs to ${RUNNER_TEMP:-/tmp}/bin and adds it to $GITHUB_PATH on Actions.
set -euo pipefail

TRIVY_VERSION=0.77.0
TRIVY_SHA256=c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6
GRYPE_VERSION=0.122.1
GRYPE_SHA256=f1ba7e2917ee1395618de20a98da0aa7c0fb1788927797651047c50502a37538
GITLEAKS_VERSION=8.30.1
GITLEAKS_SHA256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb

bin="${RUNNER_TEMP:-/tmp}/bin"
mkdir -p "$bin"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

fetch() { # fetch <binary> <url> <sha256>
  local name="$1" url="$2" sha="$3" archive="$tmp/$1.tar.gz"
  curl -fsSL --retry 3 -o "$archive" "$url"
  echo "$sha  $archive" | sha256sum -c --quiet -
  tar -xzf "$archive" -C "$bin" "$name"
  echo "installed $name from $url"
}

fetch trivy "https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/trivy_${TRIVY_VERSION}_Linux-64bit.tar.gz" "$TRIVY_SHA256"
fetch grype "https://github.com/anchore/grype/releases/download/v${GRYPE_VERSION}/grype_${GRYPE_VERSION}_linux_amd64.tar.gz" "$GRYPE_SHA256"
fetch gitleaks "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz" "$GITLEAKS_SHA256"

if [ -n "${GITHUB_PATH:-}" ]; then echo "$bin" >> "$GITHUB_PATH"; fi
