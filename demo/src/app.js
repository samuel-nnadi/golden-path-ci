import { shortCommit } from "./commit.js";

const el = document.getElementById("commit");
try {
  const res = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
  el.textContent = shortCommit(res.ok ? await res.json() : null);
} catch {
  el.textContent = "unknown";
}
