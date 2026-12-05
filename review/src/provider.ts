// Only literal, standalone, canonical links. No redirects or inferred repositories.
export function forgeLink(url) {
  const match = /^https:\/\/(gitlab|github)\.com\/([\w.-]+(?:\/[\w.-]+)+)\/(\-\/merge_requests|pull)\/([1-9]\d{0,8})$/.exec(url);
  if (!match) return null;
  const [, host, repo, type, number] = match;
  if (repo.split("/").some(s => !/^[\w][\w.-]*$/.test(s)) ||
      (host === "github" && repo.split("/").length !== 2) ||
      (host === "github") !== (type === "pull")) return null;
  return { url, host, repo, number, name: host === "github" ? "GitHub" : "GitLab" };
}


function providerTarget(link) { return "enrichlayer.review:provider:" + link.url; }
function providerLinks(root) {
  return [...new Set((root?.content ?? "").split(/\s+/))].map(forgeLink).filter(Boolean).slice(0, 12);
}
function displayBody(body) { return body.replace(/\n\n<!-- buzz-review:[a-f0-9]{64}(?::[a-f0-9]{40})? -->$/, ""); }

// A repair claim is evidence for a reviewer, never a resolution or approval.
export function reviewFindings(threads, head) {
  return threads.filter(d => d.resolved !== true).map(d => {
    const { root, replies } = d;
    const severity = /^\[(Blocking|Advisory)\] /.exec(root.content)?.[1].toLowerCase() ?? "unclassified";
    const claim = replies.findLast(n => /^Fixed in [0-9a-f]{40}\b/.test(n.content));
    return { id: String(d.id ?? root.id), author: root.author, revision: root.commit ?? null, anchorRevision: root.anchorRevision ?? root.commit ?? null, anchor: root.anchor,
      severity, content: displayBody(root.content), resolution: d.resolved === false ? "open" : "unknown",
      replies: replies.map(n => ({ id: n.id, author: n.author, content: displayBody(n.content) })),
      verificationRequested: !!claim && claim.content.startsWith("Fixed in " + head) };
  });
}
