import { test } from "node:test";
import assert from "node:assert/strict";
import { bumpFor, nextVersion, parseChangelog, releaseNotes } from "../scripts/versioning.mjs";

test("feat gives minor", () => assert.equal(bumpFor(["fix: a", "feat(ui): b"]), "minor"));
test("fix and chore give patch", () => assert.equal(bumpFor(["fix: a", "chore: b"]), "patch"));
test("feat! gives major", () => assert.equal(bumpFor(["fix: a", "feat!: b"]), "major"));
test("a BREAKING CHANGE line in the body gives major", () =>
  assert.equal(bumpFor(["fix: a\n\nBREAKING CHANGE: x"]), "major"));
test("nextVersion starts at 1.0.0", () => assert.equal(nextVersion(null, "patch"), "1.0.0"));
test("nextVersion bumps minor", () => assert.equal(nextVersion("1.2.3", "minor"), "1.3.0"));
test("nextVersion bumps major", () => assert.equal(nextVersion("1.2.3", "major"), "2.0.0"));

const LOG = `# Changelog

## [Unreleased]

## [1.1.0] - 2026-12-20
### Added
- thing two

## [1.0.0] - 2026-12-15
### Added
- thing one
`;

test("parseChangelog lists version headings in file order", () =>
  assert.deepEqual(parseChangelog(LOG).versions, ["1.1.0", "1.0.0"]));
test("releaseNotes returns only that section", () =>
  assert.equal(releaseNotes(LOG, "1.1.0"), "### Added\n- thing two"));

// A squash merge keeps the PR title as the subject and lists the PR's commits in the body
// as "* subject" lines; their markers must still count.
test("a feat! commit listed in a squash body gives major", () =>
  assert.equal(bumpFor(["fix: tidy inputs (#3)\n\n* feat!: drop the url input\n\n* fix: typo"]), "major"));
test("a feat commit listed in a squash body gives minor", () =>
  assert.equal(bumpFor(["docs: notes (#4)\n\n* feat(deploy): add timeout input\n\n* docs: notes"]), "minor"));
