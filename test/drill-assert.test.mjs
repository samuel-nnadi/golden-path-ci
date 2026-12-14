import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { drillAssert } from "../scripts/drill-assert.mjs";

const SCRIPT = fileURLToPath(new URL("../scripts/drill-assert.mjs", import.meta.url));
const cli = (...args) => spawnSync("node", [SCRIPT, ...args], { encoding: "utf8" });

test("passes for rolled-back", () => {
  assert.equal(drillAssert("rolled-back").ok, true);
  const r = cli("--result", "rolled-back");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /rolled back/);
});

test("fails for deployed (the bad build was not caught)", () => {
  const { ok, message } = drillAssert("deployed");
  assert.equal(ok, false);
  assert.match(message, /not caught/);
  assert.equal(cli("--result", "deployed").status, 1);
});

test("fails for failed (rollback did not verify)", () => {
  const { ok, message } = drillAssert("failed");
  assert.equal(ok, false);
  assert.match(message, /rollback did not verify/);
  assert.equal(cli("--result", "failed").status, 1);
});

test("fails for empty", () => {
  assert.equal(drillAssert("").ok, false);
  const r = cli("--result", "");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no result/);
});
