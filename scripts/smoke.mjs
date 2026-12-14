// smoke: fetch a page and every script and stylesheet it links, and check they really load.
//
// Static hosts often answer a missing file with a 200 HTML page (an SPA fallback
// or a custom 404), so "200" alone proves nothing: a script must come back as
// JavaScript and a stylesheet as CSS. Refs are resolved against the page URL,
// which matters when the site lives under a subpath like /golden-path-ci/.
// Cross-origin refs are ignored: they are not part of this deploy.
//
// CLI: node scripts/smoke.mjs --url <page-url>
import { parseArgs } from "node:util";

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find((v) => v !== undefined);

// Two regexes over the HTML; a parser dependency is not worth it for one page.
function assetRefs(html) {
  const refs = [];
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    const src = attr(tag, "src");
    if (src) refs.push({ ref: src, kind: "script" });
  }
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = (attr(tag, "rel") ?? "").toLowerCase().split(/\s+/);
    const href = attr(tag, "href");
    if (rel.includes("stylesheet") && href) refs.push({ ref: href, kind: "stylesheet" });
  }
  return refs;
}

const typeOk = { script: (t) => /javascript|ecmascript/.test(t), stylesheet: (t) => t.startsWith("text/css") };

// The CDN in front of Pages caches the bare URL for minutes, so every request gets a
// throwaway query (the same trick verify uses); static hosts ignore it.
let nonce = 0;
function fresh(url) {
  const u = new URL(url);
  u.searchParams.set("t", `${Date.now()}-${nonce++}`);
  return u;
}

async function get(url, fetchImpl) {
  try {
    const res = await fetchImpl(fresh(url), { headers: { "cache-control": "no-cache" } });
    return { status: res.status, type: (res.headers.get("content-type") ?? "").toLowerCase(), text: await res.text() };
  } catch (err) {
    return { status: 0, type: "", text: "", error: err.message };
  }
}

export async function smoke({ url, fetchImpl = fetch }) {
  const failures = [];
  const page = await get(url, fetchImpl);
  if (page.status !== 200 || !page.type.startsWith("text/html")) {
    failures.push(`page ${url}: ${page.error ?? `HTTP ${page.status} ${page.type || "(no content type)"}`}, want 200 text/html`);
    return { ok: false, failures };
  }
  const origin = new URL(url).origin;
  for (const { ref, kind } of assetRefs(page.text)) {
    const target = new URL(ref, url);
    if (target.origin !== origin) continue;
    const res = await get(target, fetchImpl);
    if (res.status !== 200) {
      failures.push(`${kind} ${ref}: ${res.error ?? `HTTP ${res.status}`}`);
    } else if (!typeOk[kind](res.type)) {
      failures.push(`${kind} ${ref}: served as ${res.type || "(no content type)"}, not ${kind === "script" ? "JavaScript" : "text/css"}`);
    }
  }
  return { ok: failures.length === 0, failures };
}

if (/smoke\.mjs$/.test(process.argv[1] ?? "")) {
  const { values } = parseArgs({ options: { url: { type: "string" } } });
  if (!values.url) {
    console.error("usage: smoke.mjs --url <page-url>");
    process.exit(2);
  }
  const { ok, failures } = await smoke({ url: values.url });
  for (const f of failures) console.error(`smoke: ${f}`);
  console.log(ok ? `smoke: ${values.url} and its assets load` : `smoke: ${failures.length} failure(s)`);
  process.exit(ok ? 0 : 1);
}
