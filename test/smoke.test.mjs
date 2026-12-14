import { test } from "node:test";
import assert from "node:assert/strict";
import { smoke } from "../scripts/smoke.mjs";
import { scriptedServer } from "./helpers.mjs";

const PAGE = `<!doctype html><html><head>
<link rel="stylesheet" href="style.css">
<link rel="icon" href="favicon.ico">
<script type="module" src="app.js"></script>
<script src="https://cdn.example.invalid/x.js"></script>
</head><body>hi</body></html>`;

// The site lives under /golden-path-ci/ (as on GitHub Pages); `override` changes one path's answer.
function site(override = {}) {
  return (_n, req) => {
    const path = new URL(req.url, "http://x").pathname;
    if (override[path]) return override[path];
    if (path === "/golden-path-ci/") return { type: "text/html", body: PAGE };
    if (path === "/golden-path-ci/style.css") return { type: "text/css", body: "body{}" };
    if (path === "/golden-path-ci/app.js") return { type: "text/javascript", body: "1" };
    return { status: 404, type: "text/html", body: "<h1>404</h1>" };
  };
}

async function run(respond) {
  const srv = await scriptedServer(respond);
  try {
    return await smoke({ url: `${srv.base}/golden-path-ci/` });
  } finally {
    await srv.close();
  }
}

test("passes for a page and its assets under a subpath", async () => {
  const result = await run(site());
  assert.deepEqual(result, { ok: true, failures: [] });
});

test("fails when a linked asset is missing", async () => {
  const result = await run(site({ "/golden-path-ci/app.js": { status: 404, type: "text/html", body: "nope" } }));
  assert.equal(result.ok, false);
  assert.ok(result.failures.some((f) => f.includes("app.js")), result.failures.join("\n"));
});

test("fails when a missing asset comes back as a 200 HTML page", async () => {
  const result = await run(site({ "/golden-path-ci/style.css": { type: "text/html", body: "<html></html>" } }));
  assert.equal(result.ok, false);
  assert.ok(result.failures.some((f) => f.includes("style.css")), result.failures.join("\n"));
});

test("fails when the page itself is not 200", async () => {
  const result = await run(site({ "/golden-path-ci/": { status: 500, type: "text/html", body: "err" } }));
  assert.equal(result.ok, false);
});

// Pages sits behind a CDN that caches the bare URL for minutes; a fresh deploy must not
// be judged by the previous build's cached page.
test("every request carries a cache-busting query", async () => {
  const seen = [];
  const respond = site();
  const result = await run((n, req) => {
    seen.push(req.url);
    return respond(n, req);
  });
  assert.equal(result.ok, true);
  assert.ok(seen.length >= 3, `saw ${seen.length} requests`);
  for (const u of seen) assert.match(u, /[?&]t=\d+/, `${u} has no cache-busting query`);
});
