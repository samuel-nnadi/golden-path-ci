// Pure helpers for releases: the version bump a set of conventional commits
// asks for, and reading a Keep a Changelog file.

/** @param {string[]} messages full commit messages (subject + body) */
export function bumpFor(messages) {
  // A squash merge lists the PR's commits in its body as "* subject" lines; count them too.
  const subjects = messages.flatMap((m) => {
    const [first, ...rest] = m.split("\n");
    return [first, ...rest.filter((l) => l.startsWith("* ")).map((l) => l.slice(2))];
  });
  const breaking =
    subjects.some((s) => /^\w+(\([^)]*\))?!:/.test(s)) || messages.some((m) => /^BREAKING CHANGE:/m.test(m));
  if (breaking) return "major";
  if (subjects.some((s) => /^feat(\([^)]*\))?:/.test(s))) return "minor";
  return "patch";
}

/** @param {string | null} last @param {"major" | "minor" | "patch"} kind */
export function nextVersion(last, kind) {
  if (last === null) return "1.0.0";
  const [major, minor, patch] = last.split(".").map(Number);
  if (kind === "major") return `${major + 1}.0.0`;
  if (kind === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

const HEADING = /^## \[(\d+\.\d+\.\d+)\]/;

export function parseChangelog(text) {
  const versions = [];
  for (const line of text.split("\n")) {
    const m = line.match(HEADING);
    if (m) versions.push(m[1]);
  }
  return { versions };
}

export function releaseNotes(text, version) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.match(HEADING)?.[1] === version);
  if (start === -1) return "";
  let end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  if (end === -1) end = lines.length;
  return lines.slice(start + 1, end).join("\n").trim();
}

/** Compare two X.Y.Z strings. */
export function compareVersions(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}
