import { test } from "node:test";
import assert from "node:assert/strict";
import { verify } from "../scripts/verify.mjs";
import { scriptedServer } from "./helpers.mjs";

const json = (commit) => ({ body: JSON.stringify({ commit }) });
const quiet = () => {};

async function run(respond, opts = {}) {
  const srv = await scriptedServer(respond);
  try {
    const result = await verify({ url: `${srv.base}/version.json`, commit: "abc", intervalMs: 5, log: quiet, ...opts });
    return { result, seen: srv.seen };
  } finally {
    await srv.close();
  }
}

test("passes after N consecutive matching reads", async () => {
  const { result } = await run(() => json("abc"));
  assert.equal(result.ok, true);
  assert.equal(result.reads, 3);
});

test("keeps polling while the old commit is served", async () => {
  const { result } = await run((n) => json(n < 4 ? "old" : "abc"));
  assert.equal(result.ok, true);
  assert.equal(result.reads, 7);
});

test("resets the count when a read disagrees", async () => {
  const seq = ["abc", "abc", "old", "abc", "abc", "abc"];
  const { result } = await run((n) => json(seq[n] ?? "abc"));
  assert.equal(result.ok, true);
  assert.equal(result.reads, 6);
});

test("treats an HTML 404 or invalid JSON as not yet", async () => {
  const { result } = await run((n) => {
    if (n < 2) return { status: 404, type: "text/html", body: "<h1>404</h1>" };
    if (n === 2) return { body: "not json" };
    return json("abc");
  });
  assert.equal(result.ok, true);
});

test("fails on timeout when the commit never appears", async () => {
  const { result } = await run(() => json("old"), { timeoutMs: 200 });
  assert.equal(result.ok, false);
  assert.equal(result.last, "old");
});

test("cache-busts every read", async () => {
  const { seen } = await run((n) => json(n < 2 ? "old" : "abc"));
  const queries = seen.map((u) => new URL(u, "http://x").search);
  assert.ok(queries.every((q) => q.length > 0));
  assert.equal(new Set(queries).size, queries.length);
});
