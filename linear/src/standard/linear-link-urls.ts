// Copied from shared/standard/linear-link-urls.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Linear's issue links, from one URL: the identifier in a linear.app issue link and the workspace it belongs to. It
// needs nothing else of the standard, so a plugin that only recognises links (el-unfurl) carries this module alone.
const ISSUE_URL = /^https:\/\/linear\.app\/[^/]+\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)(?:[/?#]|$)/;

/** An issue a link or a message refers to: its identifier and, from a link, its workspace. */
export interface IssueReference {
  id: string;
  workspace: string | null;
}

/** The identifier in a linear.app issue link, or null. */
export function issueIdFromUrl(url: unknown): string | null {
  const match = ISSUE_URL.exec(String(url));
  return match ? match[1].toUpperCase() : null;
}

/** Strict single-URL matcher for Buzz's link preview registry. */
export function linearIssueReferenceFromUrl(value: unknown): IssueReference | null {
  if (typeof value !== "string" || !/^https:\/\/linear\.app\//i.test(value) || /[\s\\]/.test(value)) return null;
  const url = new URL(value);
  const id = issueIdFromUrl(url.href);
  const workspace = url.pathname.split("/")[1];
  if (!id || !/^[a-z0-9_-]+$/i.test(workspace)) return null;
  return { id, workspace: workspace.toLowerCase() };
}
