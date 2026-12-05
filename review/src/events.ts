const tags = (event, name) =>
  (Array.isArray(event?.tags) ? event.tags : []).filter((tag) => tag[0] === name);
const tag = (event, name) => tags(event, name)[0]?.[1] ?? null;
function signedChangeAuthor(root) {
  const author = tag(root, "author");
  return SERVICE_KEYS.includes(root.pubkey?.toLowerCase()) && HEX64.test(author ?? "") ? author.toLowerCase() : null;
}
const roles = (event) => tags(event, "t").map((value) => value[1]);
const byTime = (a, b) => a.created_at - b.created_at || a.id.localeCompare(b.id);
const isStockReview = (event) => event?.kind === 9 && roles(event).includes(REVIEW_PROTOCOL);
const referencesReview = (event, id) => tags(event, "e").some((value) =>
  value[1] === id && value[3] === (event.kind === 1 ? "root" : "review")
);

