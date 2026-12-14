# golden-path-ci

Reusable GitHub Actions workflows that take a web app from pull request to a verified deploy: checks, security scans, an image built once and deployed by digest, a live check that the site serves the commit, and an automatic rollback. A small demo site in [`demo/`](demo/) runs the whole line on every push to `main`, so every claim below has a run you can open.

```mermaid
flowchart LR
  A[checks] --> B[security scans]
  B --> C[image: build, scan, push by digest]
  C --> D[deploy to Pages]
  D --> E{serves the commit?}
  E -- yes, 3 reads in a row --> F[smoke: page and assets]
  F -- pass --> G[record as verified]
  E -- no --> R[roll back to the newest verified image]
  F -- fail --> R
  R --> V{rollback serves its commit?}
```

## Five decisions

1. **Share the pipeline, don't copy it.** The line lives here as reusable workflows, and an app calls them by tag instead of pasting YAML. The demo calls them exactly as another repo would: [`demo.yml`](.github/workflows/demo.yml).
2. **Prove the pipeline before it ships.** Every pull request runs the workflows against the demo, and the scanners must fail on a planted vulnerable lockfile and a planted fake token, because a scanner that finds nothing proves nothing: [`self-test.yml`](.github/workflows/self-test.yml). A release happens only when the changelog names the version the commits call for: [`release.yml`](.github/workflows/release.yml).
3. **Build once, deploy that exact image.** The image is scanned before it is pushed, deployed by `sha256` digest rather than a tag, and must carry a signed provenance attestation from this repo's [`image.yml`](.github/workflows/image.yml), built from the default branch at the deployed commit: [`verify-provenance.sh`](scripts/verify-provenance.sh).
4. **"Deployed" means the site serves the commit.** A deploy passes only when the live `version.json` reports the commit three reads in a row, and the page and its own assets load with the right types: [`verify.mjs`](scripts/verify.mjs), [`smoke.mjs`](scripts/smoke.mjs), [`deploy-pages.yml`](.github/workflows/deploy-pages.yml).
5. **Roll back images, not data.** A failed deploy redeploys the newest image that passed these checks before, and verifies that too. A monthly drill deploys a build that reports the wrong commit and passes only if it is caught and rolled back: [`rollback-drill.yml`](.github/workflows/rollback-drill.yml).

## Use it

```yaml
jobs:
  checks:
    uses: samuel-nnadi/golden-path-ci/.github/workflows/node-checks.yml@v1
  security:
    uses: samuel-nnadi/golden-path-ci/.github/workflows/security.yml@v1
  image:
    uses: samuel-nnadi/golden-path-ci/.github/workflows/image.yml@v1
    permissions: { contents: read, packages: write, id-token: write, attestations: write }
    with: { context: ., name: web, build-args: "COMMIT=${{ github.sha }}", push: true }
  deploy:
    needs: [checks, security, image]
    uses: samuel-nnadi/golden-path-ci/.github/workflows/deploy-pages.yml@v1.0.0
    concurrency: { group: pages, cancel-in-progress: false }
    permissions: { contents: read, pages: write, id-token: write, deployments: write, packages: read, attestations: read }
    with: { image: "${{ needs.image.outputs.image }}", commit: "${{ github.sha }}", url: "https://<owner>.github.io/<repo>" }
```

**Versioning:** checks and scans follow the moving `v1` tag, so fixes reach every app without a change on its side. Deploys pin a reviewed release (`v1.0.0`), so the step that touches production changes only when someone moves the pin. Releases and their notes come from [`CHANGELOG.md`](CHANGELOG.md).

## See it run

- [Latest green demo run on `main`](https://github.com/samuel-nnadi/golden-path-ci/actions/workflows/demo.yml?query=branch%3Amain+is%3Asuccess)
- [Rollback drill runs](https://github.com/samuel-nnadi/golden-path-ci/actions/workflows/rollback-drill.yml)
- [The live demo](https://samuel-nnadi.github.io/golden-path-ci/) and the commit it serves: [`version.json`](https://samuel-nnadi.github.io/golden-path-ci/version.json)
- The case study behind it: [samuel.grayspacegh.com/cases/golden-path](https://samuel.grayspacegh.com/cases/golden-path)

It is modelled on the pipeline I built at Grayspace, written fresh for a public repo.

## Left out on purpose

Self-hosted runners, monorepos, and pnpm or yarn. Everything runs on GitHub-hosted runners with npm, GHCR and Pages, on the free tier, and the only secret is the built-in `GITHUB_TOKEN`.

## Licence

[MIT](LICENSE)
