// GitLab and GitHub reviews through the desktop review helper (helpers/review-provider/bridge.mjs, run as
// `enrichlayer-review-provider`), and hosted diffs it reads from an Artifacts clone.
import { MAX_DIFF } from "./constants";
import { loadLocalDiff } from "./diff-source";
import { truthy } from "./guards";
import { spawns, type ReviewHost } from "./host";
import type { DiffLine, SignedEvent } from "./types";

export function hostedCloneUrls(values: readonly string[]) {
  return values.filter(url => /^https:\/\/[a-f0-9]{32}\.artifacts\.cloudflare\.net\/git\/[\w-]+\/[\w.-]+\.git$/.test(url));
}

/** A canonical merge request or pull request link (forgeLink). */
export type ForgeLink = Readonly<{ url: string; host: string; repo: string; number: string; name: "GitHub" | "GitLab" }>;

// Only literal, standalone, canonical links. No redirects or inferred repositories.
export function forgeLink(url: string): ForgeLink | null {
  const match = /^https:\/\/(gitlab|github)\.com\/([\w.-]+(?:\/[\w.-]+)+)\/(\-\/merge_requests|pull)\/([1-9]\d{0,8})$/.exec(url);
  if (!match) return null;
  const [, host, repo, type, number] = match;
  if (repo.split("/").some(s => !/^[\w][\w.-]*$/.test(s)) ||
      (host === "github" && repo.split("/").length !== 2) ||
      (host === "github") !== (type === "pull")) return null;
  return { url, host, repo, number, name: host === "github" ? "GitHub" : "GitLab" };
}

/** A request to the helper: its action and that action's fields, sent as JSON on its stdin. */
export type ProviderRequest<A extends keyof ProviderAnswers = keyof ProviderAnswers> = Readonly<{ action: A; [field: string]: unknown }>;

/** Runs the helper once and returns its answer to the action. */
export async function providerCall<A extends keyof ProviderAnswers>(host: ReviewHost, input: ProviderRequest<A>, signal?: AbortSignal): Promise<ProviderAnswers[A]> {
  let data = "";
  signal?.throwIfAborted();
  // Processes are desktop only.
  if (!spawns(host)) throw new Error("The review helper requires the desktop host.");
  const child = await host.spawn("review-provider", { args: [], onStdout(chunk) {
    if (data.length <= MAX_DIFF * 4) data += chunk;
  } });
  const stop = () => child.kill();
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, 180000);
  try {
    if (signal?.aborted) stop();
    await child.end(JSON.stringify(input));
    const code = await child.exited;
    signal?.throwIfAborted();
    if (data.length > MAX_DIFF * 4) throw new Error("Review exceeds the desktop size limit.");
    // Untyped boundary: the desktop helper's JSON answer (helpers/review-provider/bridge.mjs), read as it always was.
    const result = JSON.parse(data || "{}") as ProviderAnswers[A] & Readonly<{ error?: string }>;
    if (code || result.error) throw new Error(result.error || "Review helper stopped. Refresh before retrying.");
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

/** The review a hosted or local diff is read for. */
export type DiffTarget = Readonly<{ id: string; commit: string; mergeBase: string | null; viewer?: string | undefined; cloneUrls: readonly string[] }>;
export type DiffSource = Readonly<{ hosted?: boolean; adapter?: string; directory?: string; signal?: AbortSignal }>;

export async function loadReviewDiff(host: ReviewHost, review: DiffTarget, { hosted, adapter, directory, signal }: DiffSource = {}) {
  if (!hosted) return { diff: await loadLocalDiff(host, String(adapter), String(directory), review, signal),
    label: String(adapter).toUpperCase() + " · " + directory };
  const { id, commit, mergeBase, viewer, cloneUrls } = review;
  const result = await providerCall(host, { action: "artifacts", id, commit, mergeBase, viewer, cloneUrls }, signal);
  if (result.commit !== commit || typeof result.diff !== "string") throw new Error("Hosted revision was not confirmed.");
  return { diff: result.diff, label: "Artifacts · " + commit.slice(0, 12) };
}

export function providerTarget(link: ForgeLink, messageId?: string) {
  return "enrichlayer.review:provider:" + (messageId ? messageId + ":" : "") + link.url;
}
export function reviewRef(link: ForgeLink) {
  return link.repo + (link.name === "GitHub" ? "#" : "!") + link.number;
}
export function providerLinks(root: SignedEvent | null | undefined) {
  return [...new Set((root?.content ?? "").split(/\s+/))].map(forgeLink).filter(truthy).slice(0, 12);
}
export function displayBody(body: string) { return body.replace(/\n\n<!-- buzz-review:[a-f0-9]{64}(?::[a-f0-9]{40})? -->$/, ""); }

/** A discussion comment as reviewFindings reads it: a review comment, or a provider note. */
type FindingNote = Readonly<{
  id: string | number;
  author?: string;
  content: string;
  commit?: string | null;
  anchorRevision?: string | null;
  anchor?: unknown;
}>;
/** A discussion as reviewFindings reads it: a review thread, or a provider discussion. */
export type FindingThread = Readonly<{ id?: string | number | null; resolved?: boolean | null; root: FindingNote; replies: readonly FindingNote[] }>;

// A repair claim is evidence for a reviewer, never a resolution or approval.
export function reviewFindings(threads: readonly FindingThread[], head: string | null | undefined) {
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

// The helper's answers, as bridge.mjs writes them (its `provider` function): fields an answer may lack are optional.

/** An open merge request or pull request in the helper's inbox: its link, title, head and reviewers. */
export type ProviderInboxItem = ForgeLink & Readonly<{
  title: string;
  head: string;
  requested: boolean;
  authored: boolean;
  reviewers: readonly string[];
}>;
/** The inbox: open reviews in the configured repositories, and the channel links are posted to. */
export type ProviderInbox = Readonly<{
  items: readonly ProviderInboxItem[];
  destination?: Readonly<{ relay: string; channel: string }>;
}>;

/** A provider comment: the first of a discussion, or a reply; ids and authors are the provider's. */
export type ProviderNote = Readonly<{
  id: string | number;
  author?: string;
  content: string;
  commit?: string | null;
  anchorRevision: string | null;
  anchor: Readonly<{ path: string; side: "old" | "new"; line: number }> | null;
}>;
/** A provider discussion, with the version a resolve or reopen names; GitHub's general comments lack the flags. */
export type ProviderDiscussion = Readonly<{
  id: string;
  version: string;
  root: ProviderNote;
  replies: readonly ProviderNote[];
  reply?: boolean;
  resolvable?: boolean;
  resolved?: boolean | null;
}>;
/** A changed file: its parsed diff, or `partial` when the provider sent no complete text diff. */
export type ProviderFile = Readonly<{ path: string; oldPath: string | null; newPath: string | null }> & (
  | Readonly<{ partial: false; rows: DiffLine[] }>
  | Readonly<{ partial: true; rows?: DiffLine[] }>
);
/** A merge request or pull request at one version, as read or after a confirmed write. */
export type ProviderReview = Readonly<{
  url: string;
  version: string;
  title: string;
  state: string;
  branch: string;
  head: string;
  actor: string;
  writable: boolean;
  partial: boolean;
  reviewers: readonly string[];
  files: readonly ProviderFile[];
  discussions: readonly ProviderDiscussion[];
}>;
/** A hosted diff read from an Artifacts clone. */
export type ProviderDiff = Readonly<{ commit: string; diff: string }>;

/** Each action's answer. */
export type ProviderAnswers = {
  inbox: ProviderInbox;
  artifacts: ProviderDiff;
  read: ProviderReview;
  comment: ProviderReview;
  resolve: ProviderReview;
  reopen: ProviderReview;
};
