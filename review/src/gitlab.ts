// A GitLab merge request read straight from gitlab.com's REST API (api/v4) with the person's own access: the GitLab
// CLI on this computer (`glab api`, the declared process "glab", pinned to gitlab.com and GET) or a personal access
// token saved on this device (ctx.host.request to https://gitlab.com, the token in a header). Both only read. The
// snapshot is the one the desktop review helper's `read` returns (helpers/review-provider/bridge.mjs), field for field,
// with `writable` false: posting stays with the helper.
import { MAX_DIFF } from "./constants";
import { parseDiff, sha256 } from "./diff";
import { spawns, type ReviewHost } from "./host";
import { reviewFindings, type ForgeLink, type ProviderDiscussion, type ProviderFile, type ProviderNote, type ProviderReview } from "./provider";
import { errorText } from "./standard/errors";
import { isPlainObject } from "./standard/json";

export const GITLAB_ORIGIN = "https://gitlab.com";
const API = GITLAB_ORIGIN + "/api/v4/";
/** The most pages of 100 one list is read in, as the helper reads them (its `pages`). */
const MAX_PAGES = 12;
/** One request's deadline. */
const DEADLINE_MS = 60000;

/** How Reviews reaches GitLab: the GitLab CLI, or the token saved on this device. */
export type GitLabTransportKind = "glab" | "token";
/** Why a GitLab read stopped, each told apart for the person reading the panel. */
export type GitLabReason =
  | "missing" | "signed-out" | "rejected" | "scope" | "no-access" | "rate-limited" | "too-large" | "network" | "server"
  | "unreadable" | "changed" | "desktop-only" | "not-connected";

/** What the panel and the Reviews page say for a reason; never GitLab's own text, which may echo what was sent. */
export function gitlabReasonText(reason: GitLabReason, kind?: GitLabTransportKind) {
  switch (reason) {
    case "missing": return "The GitLab CLI (glab) is not installed on this computer.";
    case "signed-out": return "The GitLab CLI on this computer is not signed in to gitlab.com. Run `glab auth login`, or add a GitLab token on the Reviews page.";
    case "rejected": return "GitLab did not accept the token saved for Reviews. It may have expired or been revoked. Replace it on the Reviews page.";
    case "scope": return (kind === "glab" ? "The GitLab CLI's sign-in" : "The token saved for Reviews") + " cannot read the API. It needs the read_api scope.";
    case "no-access": return "GitLab says " + (kind === "glab" ? "the account the GitLab CLI is signed in as" : "the account of the token saved for Reviews") + " cannot see this merge request. Ask for access to the project, or open it on GitLab.";
    case "rate-limited": return "GitLab is rate limiting requests. Wait a few minutes, then refresh.";
    case "too-large": return "This merge request is too large to show here. Open it on GitLab.";
    case "network": return "Could not reach GitLab. Check your connection, then refresh.";
    case "server": return "GitLab could not answer right now. Refresh in a moment.";
    case "unreadable": return "GitLab sent an answer Reviews could not read. Refresh, or open it on GitLab.";
    case "changed": return "The merge request changed while it was loading. Refresh.";
    case "desktop-only": return "Reviews reads GitLab only in Buzz desktop. Open it on GitLab.";
    case "not-connected": return "You can read this merge request here after connecting GitLab on the Reviews page, or open it in GitLab.";
  }
}

/** A GitLab read that stopped for a reason the person can act on. Its message is gitlabReasonText's. */
export class GitLabRefusal extends Error {
  readonly reason: GitLabReason;
  constructor(reason: GitLabReason, kind?: GitLabTransportKind) {
    super(gitlabReasonText(reason, kind));
    this.reason = reason;
  }
}
export const isGitLabRefusal = (value: unknown): value is GitLabRefusal => value instanceof GitLabRefusal;

/** One GET of an api/v4 path, answered with its parsed JSON. */
export type GitLabTransport = Readonly<{ kind: GitLabTransportKind; get(path: string, signal?: AbortSignal): Promise<unknown> }>;

// Only paths this module builds: an endpoint, URL-encoded segments and a page query. Never a full URL or `..`.
const PATH = /^[a-z_]+(?:\/[\w.%-]+)*(?:\?[\w=&]+)?$/;
function checkPath(path: string) {
  if (!PATH.test(path) || path.split("/").some(segment => segment === "." || segment === "..")) throw new Error("Reviews refused an unexpected GitLab path.");
}

/** The reason for a refused answer, by its HTTP status (and, for 403, GitLab's error code). */
function statusReason(status: number, kind: GitLabTransportKind, body: string): GitLabReason {
  if (status === 401) return kind === "glab" ? "signed-out" : "rejected";
  if (status === 403 && /"error"\s*:\s*"insufficient_scope"/.test(body)) return "scope";
  if (status === 403 || status === 404) return "no-access";
  if (status === 429) return "rate-limited";
  if (status === 413) return "too-large";
  if (status >= 500 && status < 600) return "server";
  return "unreadable";
}

function json(text: string): unknown {
  try {
    // Untyped boundary: GitLab's JSON answer, checked field by field where it is read.
    const value: unknown = JSON.parse(text);
    return value;
  } catch {
    throw new GitLabRefusal("unreadable");
  }
}

/**
 * `glab api <path>` through the declared process, whose manifest arguments pin `--hostname gitlab.com --method GET`.
 * glab reads its own sign-in; Reviews never reads its configuration or token. A failed call's HTTP status is the one
 * glab writes on stderr ("glab: 404 Not Found (HTTP 404)"); stderr itself is never shown.
 */
export function glabTransport(host: ReviewHost | undefined): GitLabTransport {
  return { kind: "glab", async get(path, signal) {
    checkPath(path);
    signal?.throwIfAborted();
    if (!spawns(host)) throw new GitLabRefusal("desktop-only");
    let out = "", err = "", over = false;
    let child;
    try {
      child = await host.spawn("glab", { args: [path],
        onStdout(chunk) { if (out.length + chunk.length > MAX_DIFF) over = true; else out += chunk; },
        onStderr(chunk) { if (err.length < 4096) err += chunk; } });
    } catch (cause) {
      // Buzz refuses processes outside the desktop app ("…require an installed desktop plugin"); otherwise glab is absent.
      throw new GitLabRefusal(/desktop/i.test(errorText(cause)) ? "desktop-only" : "missing");
    }
    const running = child;
    const stop = () => { void running.kill(); };
    signal?.addEventListener("abort", stop, { once: true });
    const timer = setTimeout(stop, DEADLINE_MS);
    try {
      await running.end();
      const code = await running.exited;
      signal?.throwIfAborted();
      if (over) throw new GitLabRefusal("too-large");
      if (code !== 0) {
        const status = /\(HTTP (\d{3})\)/.exec(err)?.[1];
        throw new GitLabRefusal(status === undefined ? "network" : statusReason(Number(status), "glab", out), "glab");
      }
      return json(out);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
    }
  } };
}

/**
 * ctx.host.request to https://gitlab.com/api/v4 with the token in the PRIVATE-TOKEN header: never in the URL, a log,
 * an error or an event. Buzz follows no redirect and refuses an answer over 16 MB.
 */
export function tokenTransport(host: ReviewHost | undefined, token: string): GitLabTransport {
  return { kind: "token", async get(path, signal) {
    checkPath(path);
    signal?.throwIfAborted();
    if (typeof host?.request !== "function") throw new GitLabRefusal("desktop-only");
    let response;
    try {
      response = await host.request({ url: API + path, method: "GET", headers: { "PRIVATE-TOKEN": token, Accept: "application/json" }, timeoutMs: DEADLINE_MS });
    } catch (cause) {
      const text = errorText(cause);
      throw new GitLabRefusal(/desktop/i.test(text) ? "desktop-only" : /too large|exceed|limit/i.test(text) ? "too-large" : "network");
    }
    signal?.throwIfAborted();
    if (response.status !== 200) throw new GitLabRefusal(statusReason(response.status, "token", response.body), "token");
    return json(response.body);
  } };
}

function mergeRequestPath(link: ForgeLink) {
  return "projects/" + encodeURIComponent(link.repo) + "/merge_requests/" + link.number;
}

/** Fetch only the title for a composer shortcut, using the same canonical destination as the review panel. */
export async function gitlabReviewTitle(api: GitLabTransport, link: ForgeLink, signal: AbortSignal) {
  const mr = object(await api.get(mergeRequestPath(link), signal));
  return mr.web_url === link.url ? text(mr.title) : undefined;
}

/** A JSON object from GitLab, read field by field. */
type Json = Readonly<Record<string, unknown>>;
function object(value: unknown): Json {
  if (!isPlainObject(value)) throw new GitLabRefusal("unreadable");
  return value;
}
const text = (value: unknown) => typeof value === "string" ? value : undefined;
const SHA = /^[0-9a-f]{40}$/;

/** The signed-in GitLab account: its numeric id and username. */
export type GitLabUser = Readonly<{ id: number; username: string }>;
export async function gitlabUser(api: GitLabTransport, signal?: AbortSignal): Promise<GitLabUser> {
  const user = object(await api.get("user", signal));
  const { id, username } = user;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || typeof username !== "string" || !username) throw new GitLabRefusal("unreadable");
  return { id, username };
}

/** Every row of a list, 100 a page, as the helper reads it; more than 12 pages is too large. */
async function pages(api: GitLabTransport, path: string, signal?: AbortSignal) {
  const rows: unknown[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const answer = await api.get(path + "?per_page=100&page=" + page, signal);
    if (!Array.isArray(answer)) throw new GitLabRefusal("unreadable");
    rows.push(...answer);
    if (answer.length < 100) return rows;
  }
  throw new GitLabRefusal("too-large");
}

/** A changed file as the helper's fileModel makes it: its parsed diff, or partial without a complete one. */
function fileModel(value: unknown): ProviderFile & Readonly<{ previous: string }> {
  const file = object(value);
  const patch = text(file.diff) ?? "";
  const path = text(file.new_path);
  if (path === undefined) throw new GitLabRefusal("unreadable");
  const previous = text(file.old_path) ?? path;
  const [parsed] = parseDiff("diff --git a/path b/path\n--- a/path\n+++ b/path\n" + patch);
  const rows = parsed?.rows ?? [];
  const sides = { path, previous, oldPath: file.new_file ? null : previous, newPath: file.deleted_file ? null : path };
  return !patch || !!file.collapsed || !!file.too_large ? { rows, ...sides, partial: true } : { rows, ...sides, partial: false };
}

/** A discussion note as the helper's `note` makes it, for GitLab; `actor` is the author's id. */
type GitLabNote = ProviderNote & Readonly<{ actor?: number }>;
function note(value: Json): GitLabNote {
  const position = isPlainObject(value.position) ? value.position : null;
  const author = isPlainObject(value.author) ? value.author : undefined;
  const newLine = position?.new_line, oldLine = position?.old_line;
  const side: "old" | "new" = position ? (newLine ? "new" : "old") : value.side === "LEFT" ? "old" : "new";
  const line = position ? newLine ?? oldLine : value.original_line;
  const content = text(value.body) ?? "";
  const id = value.id;
  if (typeof id !== "number" && typeof id !== "string") throw new GitLabRefusal("unreadable");
  const anchorPath = text(position?.new_path) ?? text(value.path);
  // The helper's provenance rule: a GitLab note's revision is the one its buzz-review marker names, if any.
  const commit = text(value.original_commit_id) ?? (author
    ? /\n\n<!-- buzz-review:[a-f0-9]{64}:([a-f0-9]{40}) -->$/.exec(content)?.[1] ?? null
    : text(value.commit_id) ?? null);
  return { id, author: text(author?.username) ?? text(author?.login),
    ...(typeof author?.id === "number" ? { actor: author.id } : {}), content, commit,
    anchorRevision: text(position?.head_sha) ?? text(value.original_commit_id) ?? text(value.commit_id) ?? null,
    anchor: typeof line === "number" && line && anchorPath !== undefined ? { path: anchorPath, side, line } : null };
}

/** The helper's gitlabThreads: discussions with a person's note, their first note, replies and resolution. */
type GitLabThread = Omit<ProviderDiscussion, "version" | "root" | "replies"> & Readonly<{ root: GitLabNote; replies: readonly GitLabNote[] }>;
function gitlabThreads(rows: readonly unknown[]): GitLabThread[] {
  const threads: GitLabThread[] = [];
  for (const row of rows) {
    const discussion = object(row);
    if (!Array.isArray(discussion.notes)) throw new GitLabRefusal("unreadable");
    const notes = discussion.notes.map(object);
    const people = notes.filter(n => !n.system).map(note);
    const [root, ...replies] = people;
    if (root === undefined) continue;
    const id = discussion.id;
    if (typeof id !== "string") throw new GitLabRefusal("unreadable");
    const tracked = notes.filter(n => n.resolvable);
    threads.push({ id, root, replies, reply: !discussion.individual_note, resolvable: !!tracked.length,
      resolved: tracked.length ? tracked.every(n => n.resolved) : null });
  }
  return threads;
}

/** What the reader returns: the helper's `read` snapshot, with how it was read. */
export type GitLabSnapshot = ProviderReview & Readonly<{
  refs: Json;
  findings: ReturnType<typeof reviewFindings>;
  via: GitLabTransportKind;
}>;

/**
 * Reads a GitLab merge request as the helper's `read` does: the account, the merge request at one revision, its
 * changes and its discussions, then the revision again (a change while reading refuses). Writes nothing. With a
 * `previous` snapshot at the same revision, its changes are reused rather than read again.
 */
export async function readGitLabReview(api: GitLabTransport, link: ForgeLink, signal?: AbortSignal,
  previous?: Pick<ProviderReview, "version" | "files">): Promise<GitLabSnapshot> {
  if (link.name !== "GitLab") throw new Error("Reviews reads only GitLab merge requests this way.");
  const { url } = link;
  const base = mergeRequestPath(link);
  const user = await gitlabUser(api, signal);
  async function revision() {
    const mr = object(await api.get(base, signal));
    const head = text(mr.sha);
    const refs = isPlainObject(mr.diff_refs) ? mr.diff_refs : undefined;
    const baseSha = text(refs?.base_sha), headSha = text(refs?.head_sha), startSha = text(refs?.start_sha);
    if (refs === undefined || mr.web_url !== url || head === undefined || headSha !== head || !SHA.test(head) || baseSha === undefined || !SHA.test(baseSha) ||
        startSha === undefined || !SHA.test(startSha)) throw new GitLabRefusal("changed");
    // The helper's digest: the same JSON (GitLab's diff_refs as sent), hashed the same way.
    const version = await sha256(JSON.stringify([url, user.id, refs, mr.state]));
    return { mr, head, refs, version };
  }
  const { mr, head, refs, version } = await revision();
  // The diff is fixed by the revision: when `previous` was read at this same version, its files are reused and only the
  // discussions (which change without a new revision) are read again.
  const same = previous?.version === version;
  const [files, threads] = await Promise.all([
    same ? previous.files : pages(api, base + "/diffs", signal).then(raw => raw.map(fileModel)),
    pages(api, base + "/discussions", signal).then(gitlabThreads)]);
  if ((await revision()).version !== version) throw new GitLabRefusal("changed");
  const discussions: ProviderDiscussion[] = await Promise.all(threads.map(async d => ({ ...d, version: await sha256(JSON.stringify(d)) })));
  const reviewers = Array.isArray(mr.reviewers) ? mr.reviewers.map(r => isPlainObject(r) ? text(r.username) ?? text(r.login) : undefined) : [];
  const state = mr.merged ? "merged" : text(mr.state) ?? "";
  return {
    url, head,
    // As GitLab sent them: the helper's snapshot carries diff_refs unchanged.
    refs,
    version, writable: false, actor: user.username, state, title: text(mr.title) ?? "", branch: text(mr.source_branch) ?? "",
    reviewers: reviewers.filter((r): r is string => r !== undefined),
    files, discussions,
    partial: files.some(f => f.partial) || Number(mr.changes_count ?? mr.changed_files) !== files.length,
    findings: reviewFindings(threads, head),
    via: api.kind,
  };
}
