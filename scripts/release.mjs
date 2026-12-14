// release: keep CHANGELOG.md, tags and commits in agreement.
//
//   release.mjs check --base <sha>  a PR may add at most one version heading, and it
//                                   must be the version its commits call for
//   release.mjs pending             print the top heading if it has no tag yet
//   release.mjs notes <version>     print that version's changelog section
//
// Runs in the current directory's git repo. Git is called with argument lists, never a shell.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { bumpFor, compareVersions, nextVersion, parseChangelog, releaseNotes } from "./versioning.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

function changelogAt(rev) {
  try {
    return git("show", `${rev}:CHANGELOG.md`);
  } catch {
    return ""; // no changelog at that commit yet
  }
}

const tagExists = (tag) => git("tag", "--list", tag).trim() === tag;

function lastTagMergedInto(rev) {
  const versions = git("tag", "--merged", rev, "--list", "v*")
    .split("\n")
    .map((t) => t.trim())
    .filter((t) => /^v\d+\.\d+\.\d+$/.test(t))
    .map((t) => t.slice(1))
    .sort(compareVersions);
  return versions.at(-1) ?? null;
}

function messagesSince(last) {
  const range = last === null ? ["HEAD"] : [`v${last}..HEAD`];
  return git("log", ...range, "--no-merges", "--format=%B%x1e")
    .split("\x1e")
    .map((m) => m.trim())
    .filter(Boolean);
}

function check(base) {
  const before = new Set(parseChangelog(changelogAt(base)).versions);
  const added = parseChangelog(readFileSync("CHANGELOG.md", "utf8")).versions.filter((v) => !before.has(v));
  if (added.length === 0) {
    console.log("no release in this change");
    return 0;
  }
  if (added.length > 1) {
    console.error(`one release per change: this adds ${added.join(", ")}`);
    return 1;
  }
  const [heading] = added;
  if (tagExists(`v${heading}`)) {
    console.error(`changelog adds ${heading}, but tag v${heading} already exists`);
    return 1;
  }
  const last = lastTagMergedInto(base);
  const kind = bumpFor(messagesSince(last));
  const expected = nextVersion(last, kind);
  if (heading !== expected) {
    console.error(`changelog adds ${heading}, but the commits since ${last ? `v${last}` : "the start"} call for a ${kind} release: ${expected}`);
    return 1;
  }
  console.log(`release ${heading} matches the commits (${kind})`);
  return 0;
}

function pending() {
  const [top] = parseChangelog(readFileSync("CHANGELOG.md", "utf8")).versions;
  if (top && !tagExists(`v${top}`)) console.log(top);
  return 0;
}

const [cmd, ...rest] = process.argv.slice(2);
let code;
if (cmd === "check" && rest[0] === "--base" && rest[1]) code = check(rest[1]);
else if (cmd === "pending") code = pending();
else if (cmd === "notes" && rest[0]) {
  console.log(releaseNotes(readFileSync("CHANGELOG.md", "utf8"), rest[0]));
  code = 0;
} else {
  console.error("usage: release.mjs check --base <sha> | pending | notes <version>");
  code = 2;
}
process.exit(code);
