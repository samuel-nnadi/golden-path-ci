// last-verified: pick the deploy to roll back to.
// Input: deployments newest first, each
//   { ref, payload: { image }, statuses: [state, ...], on_default_branch: boolean }
// with its statuses newest first (the order the GitHub API returns both in).
// Returns the newest record that is safe to redeploy, as { image, commit }, or null.
// A record is only data someone wrote, so each one must also have:
//   - a success status, with nothing newer than it but inactive (GitHub marks every
//     older deployment inactive when a newer one succeeds, so a good older record
//     reads [inactive, success]; a later failure or error disqualifies it),
//   - an image pinned by digest under this repo's own registry path (imagePrefix),
//   - a commit on the default branch.
// verifiedCandidates returns every such record, newest first, so the caller can try the
// next one when a record's image fails its provenance check.
// CLI: node last-verified.mjs [--all] --image-prefix ghcr.io/<owner>/<repo>/ < records.json
// Prints { image, commit } (with --all, an array of them) as JSON; exits 1 when there
// is none, 2 on bad usage.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { DIGEST_REF } from "./guard.mjs";

function stillVerified(statuses = []) {
  const i = statuses.indexOf("success");
  return i !== -1 && statuses.slice(0, i).every((s) => s === "inactive");
}

export function verifiedCandidates(deployments, { imagePrefix } = {}) {
  if (!imagePrefix || !imagePrefix.endsWith("/")) {
    throw new Error("imagePrefix is required and must end with /");
  }
  const found = [];
  for (const d of deployments) {
    const image = d?.payload?.image ?? "";
    if (
      stillVerified(d?.statuses) &&
      d?.on_default_branch === true &&
      image.startsWith(imagePrefix) &&
      DIGEST_REF.test(image)
    ) {
      found.push({ image, commit: d.ref });
    }
  }
  return found;
}

export function lastVerified(deployments, options) {
  return verifiedCandidates(deployments, options)[0] ?? null;
}

if (/last-verified\.mjs$/.test(process.argv[1] ?? "")) {
  const { values } = parseArgs({
    options: { "image-prefix": { type: "string" }, all: { type: "boolean", default: false } },
  });
  if (!values["image-prefix"]?.endsWith("/")) {
    console.error("usage: last-verified.mjs [--all] --image-prefix ghcr.io/<owner>/<repo>/ < records.json");
    process.exit(2);
  }
  const found = verifiedCandidates(JSON.parse(readFileSync(0, "utf8")), { imagePrefix: values["image-prefix"] });
  if (found.length === 0) {
    console.error("no verified deploy to roll back to");
    process.exit(1);
  }
  console.log(JSON.stringify(values.all ? found : found[0]));
}
