// The short commit id shown on the page, from the parsed version.json.
export function shortCommit(json) {
  const commit = json && typeof json === "object" ? json.commit : undefined;
  return typeof commit === "string" && commit.length > 0 ? commit.slice(0, 7) : "unknown";
}
