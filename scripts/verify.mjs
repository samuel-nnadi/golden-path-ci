// verify: poll a URL until it reports the expected commit several times in a row.
//
// A deploy is not done when the upload finishes; it is done when the live site
// serves the new build. CDNs and Pages keep serving the old build for a while,
// so one matching read is not enough: we need N consecutive ones, and any read
// that disagrees (old commit, 404 page, bad JSON, network error) starts the
// count again. Every read is cache-busted.
//
// CLI: node scripts/verify.mjs --url <url> --commit <sha>
//        [--consecutive N] [--timeout-seconds S] [--interval-seconds S]
import { parseArgs } from "node:util";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readCommit(url, n, fetchImpl) {
  const u = new URL(url);
  u.searchParams.set("t", `${Date.now()}-${n}`);
  try {
    const res = await fetchImpl(u, { headers: { "cache-control": "no-cache" } });
    const text = await res.text();
    if (res.status !== 200) return { commit: null, note: `HTTP ${res.status}` };
    const commit = JSON.parse(text)?.commit;
    return typeof commit === "string" ? { commit, note: commit } : { commit: null, note: "no commit field" };
  } catch (err) {
    return { commit: null, note: err instanceof SyntaxError ? "invalid JSON" : `fetch failed: ${err.message}` };
  }
}

export async function verify({
  url,
  commit,
  consecutive = 3,
  timeoutMs = 600000,
  intervalMs = 5000,
  fetchImpl = fetch,
  log = console.log,
}) {
  const deadline = Date.now() + timeoutMs;
  let reads = 0;
  let streak = 0;
  let last = null;
  while (Date.now() < deadline) {
    const read = await readCommit(url, reads, fetchImpl);
    reads += 1;
    last = read.note;
    streak = read.commit === commit ? streak + 1 : 0;
    log(`read ${reads}: ${read.note} (${streak}/${consecutive})`);
    if (streak >= consecutive) return { ok: true, reads, last };
    await sleep(intervalMs);
  }
  return { ok: false, reads, last };
}

if (/verify\.mjs$/.test(process.argv[1] ?? "")) {
  const { values } = parseArgs({
    options: {
      url: { type: "string" },
      commit: { type: "string" },
      consecutive: { type: "string", default: "3" },
      "timeout-seconds": { type: "string", default: "600" },
      "interval-seconds": { type: "string", default: "5" },
    },
  });
  if (!values.url || !values.commit) {
    console.error("usage: verify.mjs --url <url> --commit <sha> [--consecutive N] [--timeout-seconds S] [--interval-seconds S]");
    process.exit(2);
  }
  const result = await verify({
    url: values.url,
    commit: values.commit,
    consecutive: Number(values.consecutive),
    timeoutMs: Number(values["timeout-seconds"]) * 1000,
    intervalMs: Number(values["interval-seconds"]) * 1000,
  });
  if (result.ok) {
    console.log(`verified: ${values.url} served ${values.commit} ${values.consecutive} times in a row`);
  } else {
    console.error(`not verified: ${values.commit} not seen ${values.consecutive} times in a row before the timeout (last read: ${result.last})`);
    process.exit(1);
  }
}
