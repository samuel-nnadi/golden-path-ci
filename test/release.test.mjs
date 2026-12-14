import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RELEASE = fileURLToPath(new URL("../scripts/release.mjs", import.meta.url));
const HEAD = "# Changelog\n\n## [Unreleased]\n";
const withVersions = (...vs) => HEAD + vs.map((v) => `\n## [${v}] - 2026-12-15\n- notes for ${v}\n`).join("");

function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), "release-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" }).trim();
  const commit = (msg, changelog) => {
    if (changelog !== undefined) writeFileSync(join(dir, "CHANGELOG.md"), changelog);
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "-m", msg);
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "-b", "main");
  const run = (...args) => spawnSync("node", [RELEASE, ...args], { cwd: dir, encoding: "utf8" });
  return { dir, git, commit, run };
}

test("check passes with no new heading", (t) => {
  const r = repo(t);
  const base = r.commit("chore: start", HEAD);
  r.commit("fix: a thing");
  const out = r.run("check", "--base", base);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /no release in this change/);
});

test("check accepts 1.0.0 as the first release", (t) => {
  const r = repo(t);
  const base = r.commit("chore: start", HEAD);
  r.commit("feat: first feature", withVersions("1.0.0"));
  const out = r.run("check", "--base", base);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("check rejects a heading that disagrees with the commits", (t) => {
  const r = repo(t);
  r.commit("feat: first", withVersions("1.0.0"));
  r.git("tag", "v1.0.0");
  const base = r.commit("feat: new thing");
  r.commit("docs: changelog", withVersions("1.0.1", "1.0.0"));
  const out = r.run("check", "--base", base);
  assert.equal(out.status, 1);
  assert.match(out.stdout + out.stderr, /1\.1\.0/);
});

test("check rejects a heading whose tag exists", (t) => {
  const r = repo(t);
  r.commit("feat: first", withVersions("1.0.0"));
  r.git("tag", "v1.0.0");
  r.git("checkout", "-q", "-b", "side");
  r.commit("fix: elsewhere");
  r.git("tag", "v1.0.1");
  r.git("checkout", "-q", "main");
  const base = r.commit("fix: a bug");
  r.commit("docs: changelog", withVersions("1.0.1", "1.0.0"));
  const out = r.run("check", "--base", base);
  assert.equal(out.status, 1);
  assert.match(out.stdout + out.stderr, /v1\.0\.1 already exists/);
});

test("pending prints nothing when the top heading is tagged", (t) => {
  const r = repo(t);
  r.commit("feat: first", withVersions("1.0.0"));
  r.git("tag", "v1.0.0");
  const out = r.run("pending");
  assert.equal(out.status, 0);
  assert.equal(out.stdout, "");
});
