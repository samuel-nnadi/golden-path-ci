#!/usr/bin/env bash
# Copy a static site out of a container image without running the image.
# usage: extract-site.sh <image> <dest-dir> [path-in-image]
# Logs in to GHCR first when TOKEN and ACTOR are set (a private package needs it),
# with the credentials in a throwaway DOCKER_CONFIG that is deleted on exit.
# Refuses a site that holds anything but regular files and directories: the Pages
# upload follows symlinks, so a link in the image could publish a runner file.
set -euo pipefail
image="${1:?usage: extract-site.sh <image> <dest-dir> [path-in-image]}"
dest="${2:?usage: extract-site.sh <image> <dest-dir> [path-in-image]}"
src="${3:-/usr/share/nginx/html}"
if [ -e "$dest" ]; then
  echo "extract-site: $dest already exists; refusing to mix two sites" >&2
  exit 2
fi
if [ -n "${TOKEN:-}" ] && [ -n "${ACTOR:-}" ]; then
  DOCKER_CONFIG="$(mktemp -d)"
  export DOCKER_CONFIG
  trap 'rm -rf "$DOCKER_CONFIG"' EXIT
  echo "$TOKEN" | docker login ghcr.io -u "$ACTOR" --password-stdin >/dev/null
fi
docker pull --quiet --platform linux/amd64 "$image" >/dev/null
cid="$(docker create --platform linux/amd64 "$image")"
docker cp "$cid:$src" "$dest"
docker rm "$cid" >/dev/null
odd="$(find "$dest" ! -type f ! -type d)"
if [ -n "$odd" ]; then
  echo "extract-site: refusing a site with links or special files:" >&2
  echo "$odd" >&2
  rm -rf "$dest"
  exit 1
fi
if [ ! -f "$dest/index.html" ]; then
  echo "extract-site: $image has no index.html under $src" >&2
  exit 1
fi
echo "extract-site: copied $src from $image ($(find "$dest" -type f | wc -l | tr -d ' ') files)"
