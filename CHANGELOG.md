# Changelog

## [Unreleased]

### Changed

- `demo.yml`, `rollback-drill.yml` and the README example deploy with `deploy-pages.yml@v1.1.0`, and the README example does the same, so the demo, the drill and new callers get the 1.1.0 fixes.

## [1.1.0] - 2026-12-14

### Fixed

- `deploy-pages.yml`: rollback can reach past the newest verified deploy. GitHub marks older deployments inactive when a newer one succeeds; a record whose success was only followed by `inactive` now still counts.
- `deploy-pages.yml`, `rollback-drill.yml`: scheduled runs carry no repository in their event, so the default branch is read from the API when the event lacks it. Before, the monthly drill would have been refused.
- `smoke`: every request carries a throwaway query, so a fresh deploy is never judged by the previous build's page from the CDN cache.
- `release`: a `feat!:` or `feat:` commit listed in a squash-merge body now counts toward the version bump, not only the PR title.

### Added

- `demo.yml`: the demo site's own pipeline, calling the reusable workflows by tag the way another repo would, and deploying to GitHub Pages from main.
- A README that records the five decisions behind the line, with links to the files and runs that show each one.
- `rollback-drill.yml`: a monthly drill that deploys a build reporting the wrong commit and passes only when it is caught and rolled back.

## [1.0.0] - 2026-12-14

### Added

- `verify.mjs`: checks that a URL's `version.json` reports the expected commit several reads in a row.
- `smoke.mjs`: checks that a page loads and its own scripts and styles come back with the right content types.
- `versioning.mjs` and `release.mjs`: work out the next version from conventional commits and check it against `CHANGELOG.md`.
- `node-checks.yml`: install, lint, test and build a Node project.
- `security.yml`: Trivy and Grype on dependencies, Gitleaks on the history. Suppression files are reported as warnings.
- `image.yml`: build an image, scan it with Grype and Trivy, and push it to GHCR by digest only after both pass. Each pushed image gets a signed build provenance attestation.
- `deploy-pages.yml`: publish a scanned image's site to GitHub Pages from the default branch. It checks the image's provenance first, verifies and smoke-tests the live site, and rolls back to the newest verified deploy when the checks fail.
- `release.yml`: publish the changelog's new version as a GitHub release and move the major tag.
- A demo site and a `self-test` workflow that runs every reusable workflow on it, including scanners that must fail on planted findings.

### Caller requirements

- `image.yml` needs `contents: read`, `packages: write`, `id-token: write` and `attestations: write`, even with `push: false`.
- `deploy-pages.yml` needs `pages: write`, `id-token: write`, `deployments: write`, `packages: read` and `attestations: read`. Its `commit` input must be the full 40-character SHA the image was built from.
- `release.yml` needs `contents: write`.
- Artifact attestations need a public repository, or GitHub Enterprise Cloud for a private one.
