import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../scripts/verify-provenance.sh", import.meta.url));
const IMAGE = `ghcr.io/owner/repo/demo@sha256:${"a".repeat(64)}`;
const COMMIT = "b".repeat(40);

// Run the script with a stub `gh` that records its arguments and exits with `ghExit`.
function run(args, { ghExit = 0, env = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "vp-"));
  const log = join(dir, "gh-args");
  writeFileSync(join(dir, "gh"), `#!/usr/bin/env bash\nprintf '%s\\n' "$@" > "${log}"\nexit ${ghExit}\n`);
  chmodSync(join(dir, "gh"), 0o755);
  const r = spawnSync("bash", [SCRIPT, ...args], {
    encoding: "utf8",
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      REPO: "owner/repo",
      SIGNER_REPO: "owner/golden-path-ci",
      DEFAULT_BRANCH: "main",
      ...env,
    },
  });
  let ghArgs = null;
  try { ghArgs = readFileSync(log, "utf8").trim().split("\n"); } catch {}
  return { ...r, ghArgs };
}

test("asks gh to verify the image was built by image.yml on the default branch from the commit", () => {
  const r = run([IMAGE, COMMIT]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.ghArgs, [
    "attestation", "verify", `oci://${IMAGE}`,
    "--repo", "owner/repo",
    "--signer-workflow", "owner/golden-path-ci/.github/workflows/image.yml",
    "--source-ref", "refs/heads/main",
    "--source-digest", COMMIT,
    "--deny-self-hosted-runners",
  ]);
});

test("fails when gh cannot verify the attestation", () => {
  const r = run([IMAGE, COMMIT], { ghExit: 1 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no valid provenance/);
});

test("refuses a short commit or an image without a digest before calling gh", () => {
  for (const args of [[IMAGE, "abc1234"], [`ghcr.io/owner/repo/demo:latest`, COMMIT]]) {
    const r = run(args);
    assert.equal(r.status, 2, args.join(" "));
    assert.equal(r.ghArgs, null);
  }
});

test("refuses to run without REPO, SIGNER_REPO and DEFAULT_BRANCH", () => {
  const r = run([IMAGE, COMMIT], { env: { SIGNER_REPO: "" } });
  assert.equal(r.status, 2);
  assert.equal(r.ghArgs, null);
});
