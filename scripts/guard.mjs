// guard: refuse a deploy that is not from the default branch or not pinned by digest.
// A tag such as :latest can move between the scan and the deploy; a digest cannot.
// CLI: node scripts/guard.mjs --image <ref> --ref <git-ref> --default-branch <name>
// Exits 0 when the deploy may go ahead, 1 (with the reasons on stderr) when not.
import { parseArgs } from "node:util";

export const DIGEST_REF = /^[^@\s]+@sha256:[0-9a-f]{64}$/;

export function guard({ image, ref, defaultBranch }) {
  const problems = [];
  if (ref !== `refs/heads/${defaultBranch}`) {
    problems.push(`deploys run only from ${defaultBranch}; this run is on ${ref}`);
  }
  if (!DIGEST_REF.test(image ?? "")) {
    problems.push(`image must be pinned by digest (name@sha256:<64 hex>); got ${image}`);
  }
  return problems;
}

if (/guard\.mjs$/.test(process.argv[1] ?? "")) {
  const { values } = parseArgs({
    options: {
      image: { type: "string" },
      ref: { type: "string" },
      "default-branch": { type: "string" },
    },
  });
  const problems = guard({ image: values.image, ref: values.ref, defaultBranch: values["default-branch"] });
  for (const p of problems) console.error(`guard: ${p}`);
  if (problems.length === 0) console.log(`guard: ok, deploying ${values.image}`);
  process.exit(problems.length ? 1 : 0);
}
