import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { guard } from "../scripts/guard.mjs";

const GUARD = fileURLToPath(new URL("../scripts/guard.mjs", import.meta.url));
const DIGEST = "sha256:" + "a".repeat(64);
const IMAGE = `ghcr.io/owner/repo/demo@${DIGEST}`;
const MAIN = { ref: "refs/heads/main", defaultBranch: "main" };

test("rejects a tag-only ref", () => {
  const problems = guard({ image: "ghcr.io/owner/repo/demo:latest", ...MAIN });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /digest/);
});

test("rejects a short digest", () => {
  const problems = guard({ image: `ghcr.io/owner/repo/demo@sha256:${"a".repeat(12)}`, ...MAIN });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /digest/);
});

test("rejects a tag plus digest with uppercase hex", () => {
  assert.equal(guard({ image: `ghcr.io/owner/repo/demo@sha256:${"A".repeat(64)}`, ...MAIN }).length, 1);
});

test("accepts a full digest", () => {
  assert.deepEqual(guard({ image: IMAGE, ...MAIN }), []);
});

test("rejects a non-default branch", () => {
  const problems = guard({ image: IMAGE, ref: "refs/heads/feature", defaultBranch: "main" });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /main/);
});

test("rejects a tag ref even when named like the default branch", () => {
  assert.equal(guard({ image: IMAGE, ref: "refs/tags/main", defaultBranch: "main" }).length, 1);
});

test("CLI exits 0 for a good deploy and 1 for a bad one", () => {
  const run = (...args) => spawnSync("node", [GUARD, ...args], { encoding: "utf8" });
  const ok = run("--image", IMAGE, "--ref", "refs/heads/main", "--default-branch", "main");
  assert.equal(ok.status, 0, ok.stderr);
  const bad = run("--image", "demo:latest", "--ref", "refs/heads/dev", "--default-branch", "main");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /digest/);
  assert.match(bad.stderr, /main/);
});
