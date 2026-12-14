import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lastVerified, verifiedCandidates } from "../scripts/last-verified.mjs";

const SCRIPT = fileURLToPath(new URL("../scripts/last-verified.mjs", import.meta.url));
const PREFIX = "ghcr.io/owner/repo/";
const OPTS = { imagePrefix: PREFIX };
const img = (c, prefix = PREFIX) => `${prefix}demo@sha256:${c.repeat(64)}`;
// Newest first, as the GitHub API returns both deployments and their statuses.
const dep = (ref, c, statuses, extra = {}) => ({
  ref,
  payload: { image: img(c) },
  statuses,
  on_default_branch: true,
  ...extra,
});

test("returns null with no deployments", () => {
  assert.equal(lastVerified([], OPTS), null);
});

test("skips deployments whose latest status is not success", () => {
  const deployments = [
    dep("ccc", "c", ["failure", "success"]),
    dep("bbb", "b", []),
    dep("aaa", "a", ["success", "in_progress"]),
  ];
  assert.deepEqual(lastVerified(deployments, OPTS), { image: img("a"), commit: "aaa" });
});

test("returns the newest successful one", () => {
  const deployments = [dep("bbb", "b", ["success"]), dep("aaa", "a", ["success"])];
  assert.deepEqual(lastVerified(deployments, OPTS), { image: img("b"), commit: "bbb" });
});

test("skips a deployment whose payload has no digest image", () => {
  const bad = dep("bbb", "b", ["success"], { payload: { image: `${PREFIX}demo:latest` } });
  assert.deepEqual(lastVerified([bad, dep("aaa", "a", ["success"])], OPTS), { image: img("a"), commit: "aaa" });
});

test("skips an image outside this repo's registry path", () => {
  const foreign = dep("bbb", "b", ["success"], { payload: { image: img("b", "ghcr.io/someone-else/repo/") } });
  const lookalike = dep("ccc", "c", ["success"], { payload: { image: img("c", "ghcr.io/owner/repo-evil/") } });
  assert.deepEqual(lastVerified([lookalike, foreign, dep("aaa", "a", ["success"])], OPTS), { image: img("a"), commit: "aaa" });
});

test("skips a commit that is not on the default branch", () => {
  const offBranch = dep("bbb", "b", ["success"], { on_default_branch: false });
  const unknown = dep("ccc", "c", ["success"], { on_default_branch: undefined });
  assert.deepEqual(lastVerified([unknown, offBranch, dep("aaa", "a", ["success"])], OPTS), { image: img("a"), commit: "aaa" });
});

test("refuses to run without an image prefix", () => {
  assert.throws(() => lastVerified([dep("aaa", "a", ["success"])], {}), /imagePrefix/);
});

test("CLI prints the record as JSON, or fails with a clear message", () => {
  const run = (input, ...args) => spawnSync("node", [SCRIPT, ...args], { input, encoding: "utf8" });
  const found = run(JSON.stringify([dep("aaa", "a", ["success"])]), "--image-prefix", PREFIX);
  assert.equal(found.status, 0, found.stderr);
  assert.deepEqual(JSON.parse(found.stdout), { image: img("a"), commit: "aaa" });
  const none = run("[]", "--image-prefix", PREFIX);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no verified deploy to roll back to/);
  assert.equal(run("[]").status, 2);
});

test("verifiedCandidates lists every safe record, newest first", () => {
  const deployments = [
    dep("ccc", "c", ["success"]),
    dep("bbb", "b", ["failure"]),
    dep("aaa", "a", ["success"]),
  ];
  assert.deepEqual(verifiedCandidates(deployments, OPTS), [
    { image: img("c"), commit: "ccc" },
    { image: img("a"), commit: "aaa" },
  ]);
});

test("CLI --all prints every candidate and exits 1 when there is none", () => {
  const input = JSON.stringify([dep("bbb", "b", ["success"]), dep("aaa", "a", ["success"])]);
  const ok = spawnSync("node", [SCRIPT, "--all", "--image-prefix", PREFIX], { input, encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(JSON.parse(ok.stdout), [
    { image: img("b"), commit: "bbb" },
    { image: img("a"), commit: "aaa" },
  ]);
  const none = spawnSync("node", [SCRIPT, "--all", "--image-prefix", PREFIX], { input: "[]", encoding: "utf8" });
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no verified deploy to roll back to/);
});

// A new success status marks every older deployment in the environment inactive, so an
// older good record reads [inactive, success]. It is still a rollback target.
test("a success later marked inactive by a newer deploy is still a candidate", () => {
  const deployments = [
    dep("ccc", "c", ["success"]),
    dep("bbb", "b", ["inactive", "success"]),
    dep("ddd", "d", ["inactive"]),
    dep("eee", "e", ["inactive", "failure", "success"]),
  ];
  assert.deepEqual(verifiedCandidates(deployments, OPTS), [
    { image: img("c"), commit: "ccc" },
    { image: img("b"), commit: "bbb" },
  ]);
});
