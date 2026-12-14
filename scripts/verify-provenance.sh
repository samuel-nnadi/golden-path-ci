#!/usr/bin/env bash
# Prove an image came from this pipeline before it goes live: a build provenance
# attestation, signed by golden-path's own image.yml, for a build of the default
# branch at exactly this commit, on a GitHub-hosted runner. A deployment record or a
# tag is only a claim; the attestation is signed by the build itself.
# usage: verify-provenance.sh <image@sha256:...> <40-char commit>
# env: REPO (owner/repo that built it), SIGNER_REPO (owner/repo holding image.yml),
#      DEFAULT_BRANCH, GH_TOKEN; TOKEN and ACTOR to read a private GHCR package.
# Exits 0 when verified, 1 when not, 2 on bad usage.
set -euo pipefail
image="${1:-}"
commit="${2:-}"
if ! [[ "$image" =~ ^[^@[:space:]]+@sha256:[0-9a-f]{64}$ ]] || ! [[ "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "usage: verify-provenance.sh <image@sha256:...> <40-char commit>" >&2
  exit 2
fi
if [ -z "${REPO:-}" ] || [ -z "${SIGNER_REPO:-}" ] || [ -z "${DEFAULT_BRANCH:-}" ]; then
  echo "verify-provenance: REPO, SIGNER_REPO and DEFAULT_BRANCH must be set" >&2
  exit 2
fi
if [ -n "${TOKEN:-}" ] && [ -n "${ACTOR:-}" ]; then
  DOCKER_CONFIG="$(mktemp -d)"
  export DOCKER_CONFIG
  trap 'rm -rf "$DOCKER_CONFIG"' EXIT
  echo "$TOKEN" | docker login ghcr.io -u "$ACTOR" --password-stdin >/dev/null
fi
if ! gh attestation verify "oci://$image" \
  --repo "$REPO" \
  --signer-workflow "$SIGNER_REPO/.github/workflows/image.yml" \
  --source-ref "refs/heads/$DEFAULT_BRANCH" \
  --source-digest "$commit" \
  --deny-self-hosted-runners; then
  echo "verify-provenance: no valid provenance for $image from $REPO@$commit on $DEFAULT_BRANCH" >&2
  exit 1
fi
echo "verify-provenance: $image was built by image.yml from $REPO@$commit on $DEFAULT_BRANCH"
