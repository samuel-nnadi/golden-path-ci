// drill-assert: read the rollback drill's deploy result and say whether the drill passed.
// The drill deploys an image whose version.json names the wrong commit, so the only
// good outcome is that verify caught it and the previous verified site came back.
// CLI: node drill-assert.mjs --result <deployed|rolled-back|failed>
// Exits 0 only for rolled-back.
import { parseArgs } from "node:util";

const MEANINGS = {
  "rolled-back": "the bad build was caught and the previous verified site rolled back",
  deployed: "the bad build was not caught: verify passed a site that reports the wrong commit",
  failed: "the bad build was caught, but the rollback did not verify: the site may be broken",
};

export function drillAssert(result) {
  if (!result) return { ok: false, message: "no result from the deploy: it did not run or did not report" };
  const message = MEANINGS[result] ?? `unexpected result: ${result}`;
  return { ok: result === "rolled-back", message };
}

if (/drill-assert\.mjs$/.test(process.argv[1] ?? "")) {
  const { values } = parseArgs({ options: { result: { type: "string", default: "" } } });
  const { ok, message } = drillAssert(values.result);
  if (ok) {
    console.log(`drill passed: ${message}`);
  } else {
    console.error(`drill failed: ${message}`);
    process.exit(1);
  }
}
