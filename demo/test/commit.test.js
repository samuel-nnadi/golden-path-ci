import { test } from "node:test";
import assert from "node:assert/strict";
import { shortCommit } from "../src/commit.js";

test("shortCommit keeps the first 7 characters", () => assert.equal(shortCommit({ commit: "abcdef1234" }), "abcdef1"));
test("shortCommit says unknown when the field is missing", () => assert.equal(shortCommit({}), "unknown"));
test("shortCommit says unknown for null", () => assert.equal(shortCommit(null), "unknown"));
