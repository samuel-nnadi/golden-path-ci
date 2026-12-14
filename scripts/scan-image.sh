#!/usr/bin/env bash
# Scan a container image with two scanners; both must pass. Each fails only on
# findings that have a fix (Grype --only-fixed, Trivy --ignore-unfixed).
set -euo pipefail
ref="${1:?usage: scan-image.sh <image-ref> [severity]}"
severity="${2:-HIGH,CRITICAL}"
grype "$ref" --only-fixed --fail-on high
trivy image --quiet --ignore-unfixed --severity "$severity" --exit-code 1 "$ref"
