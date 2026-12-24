#!/usr/bin/env node
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { homedir, tmpdir } from "node:os";
import { readFile, mkdtemp, rm, realpath, mkdir, rmdir } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { forgeLink, parseDiff, reviewFindings } from "../../review/plugin.js";
import { loadHostedDiff } from "../../shared/review-source/index.js";
import { nodeHost } from "../../shared/review-source/node-host.mjs";
import { ChangeRecordRefusal, changeRecords } from "./change-records.mjs";

const exec = promisify(execFile);
const configDir = join(homedir(), ".config", "enrichlayer");
class Refusal extends Error {}
function check(ok, message) { if (!ok) throw new Refusal(message); }
const digest = obj => createHash("sha256").update(JSON.stringify(obj)).digest("hex");
const sha = /^[0-9a-f]{40}$/;
/** Reads of recorded change reviews. Their errors carry a code; a helper from before them answers without one. */
const recordActions = ["change", "changes"];

async function elGit(cwd, args) {
  try {
    const { stdout } = await exec("el-git", args, { cwd, timeout: 45000, maxBuffer: 20 * 1024 * 1024 });
    return JSON.parse(stdout);
  } catch (error) {
    if (error.code === 75) throw new Refusal("CLI request limit reached. Wait five minutes, then refresh before retrying.");
    throw error;
  }
}
async function artifacts(req, config) {
  const url = req.cloneUrls?.find(u => config.artifacts?.includes(u));
  check(typeof url === "string" && /^https:\/\/[a-f0-9]{32}\.artifacts\.cloudflare\.net\/git\/[\w-]+\/[\w.-]+\.git$/.test(url)
    && sha.test(req.commit) && sha.test(req.mergeBase), "Configure this Artifacts repository and supply an exact base and head.");
  // An empty cache requires fresh authorization and cannot serve objects from another repo.
  const directory = await mkdtemp(join(tmpdir(), "buzz-source-"));
  try {
    const result = await loadHostedDiff(nodeHost(), { id: req.id, commit: req.commit, mergeBase: req.mergeBase }, { cloneUrls: [url], cacheDirectory: directory,
      access: async () => {
        const grant = await elGit(homedir(), ["factory", "source-mirror", "read-token", ...(config.mirrorRepos?.[url] ? ["--repo=" + config.mirrorRepos[url]] : []), "--url=" + url]);
        return grant.remote === url ? { token: grant.token } : null;
      } });
    await result.maintenance;
    return { commit: req.commit, diff: result.diff };
  } finally { await rm(directory, { recursive: true, force: true }); }
}

async function pages(api, path) {
  const result = [];
  for (let page = 1; page <= 12; page++) {
    const rows = await api(path + "?per_page=100&page=" + page);
    check(Array.isArray(rows), "Incomplete provider response.");
    result.push(...rows);
    if (rows.length < 100) return result;
  }
  throw new Refusal("Review exceeds the pilot history limit. Open the provider.");
}

function fileModel(file) {
  const patch = file.diff ?? file.patch ?? "";
  const path = file.new_path ?? file.filename;
  const previous = file.old_path ?? file.previous_filename ?? path;
  const parsed = parseDiff("diff --git a/path b/path\n--- a/path\n+++ b/path\n" + patch)[0];
  return { ...parsed, path, previous,
    oldPath: file.new_file || file.status === "added" ? null : previous,
    newPath: file.deleted_file || file.status === "removed" ? null : path,
    partial: !patch || !!file.collapsed || !!file.too_large };
}
function note(n) {
  const p = n.position && typeof n.position === "object" ? n.position : null;
  const side = p ? p.new_line ? "new" : "old" : n.side === "LEFT" ? "old" : "new";
  const line = p ? p.new_line ?? p.old_line : n.original_line;
  const user = n.author ?? n.user;
  return { id: n.id, author: user?.username ?? user?.login, actor: user?.id, content: n.body ?? "",
    // GitLab moves positions after pushes. The marker records author-reported
    // provenance only, never authority to approve or apply a change.
    commit: n.original_commit_id ?? (n.author
      ? /\n\n<!-- buzz-review:[a-f0-9]{64}:([a-f0-9]{40}) -->$/.exec(n.body)?.[1] ?? null
      : n.commit_id),
    anchorRevision: p?.head_sha ?? n.original_commit_id ?? n.commit_id ?? null,
    anchor: line ? { path: p?.new_path ?? n.path, side, line } : null };
}
function gitlabThreads(rows) {
  return rows.filter(d => d.notes.some(n => !n.system)).map(d => {
    const [root, ...replies] = d.notes.filter(n => !n.system).map(note);
    const tracked = d.notes.filter(n => n.resolvable);
    return { id: d.id, root, replies, reply: !d.individual_note, resolvable: !!tracked.length,
      resolved: tracked.length ? tracked.every(n => n.resolved) : null };
  });
}
function githubThreads(comments, general, reviews) {
  const groups = new Map();
  for (const n of comments.filter(n => !n.in_reply_to_id))
    groups.set(n.id, { id: String(n.id), root: note(n), replies: [], reply: true, resolved: null });
  for (const n of comments.filter(n => n.in_reply_to_id)) {
    check(groups.has(n.in_reply_to_id), "Incomplete GitHub discussion.");
    groups.get(n.in_reply_to_id).replies.push(note(n));
  }
  return [...groups.values(), ...general.map(n => ({ id: "issue-" + n.id, root: note(n), replies: [] })),
    ...reviews.filter(n => n.body).map(n => ({ id: "review-" + n.id, root: note(n), replies: [] }))];
}

export async function provider(req, config, transport) {
  const records = recordActions.includes(req.action);
  if (!/^[0-9a-f]{64}$/.test(config.viewer) || config.viewer !== req.viewer) {
    const message = "Buzz identity is not linked on this computer.";
    throw records ? new ChangeRecordRefusal("identity", message) : new Refusal(message);
  }
  if (records) return changeRecords(req, transport);
  if (req.action === "artifacts") return artifacts(req, config);
  if (req.action === "inbox") {
    const items = [];
    for (const host of ["gitlab", "github"]) {
      const grant = config[host];
      if (!grant) continue;
      const gl = host === "gitlab";
      const read = transport ?? (path => elGit(grant.cwd, ["api", path]));
      const user = await read("user");
      check(user.id === grant.actor && (gl ? user.username : user.login), "Provider identity changed.");
      for (const repo of grant.repos) {
        const prefix = "https://" + host + ".com/" + repo + (gl ? "/-/merge_requests/" : "/pull/");
        check(forgeLink(prefix + "1")?.repo === repo, "Invalid repository.");
        const base = gl ? "projects/" + encodeURIComponent(repo) + "/merge_requests" : "repos/" + repo + "/pulls";
        const rows = await pages(path => read(path + "&state=" + (gl ? "opened" : "open")), base);
        for (const mr of rows) {
          const link = forgeLink(mr.web_url ?? mr.html_url);
          check(link?.host === host && link.repo === repo, "Unexpected review destination.");
          if (mr.draft || mr.work_in_progress) continue;
          const reviewers = mr.reviewers ?? mr.requested_reviewers ?? [];
          items.push({ ...link, title: mr.title, head: mr.sha ?? mr.head.sha,
            requested: reviewers.some(r => r.id === user.id), authored: (mr.author ?? mr.user).id === user.id,
            reviewers: reviewers.map(r => r.username ?? r.login) });
        }
      }
    }
    return { items, destination: config.destination };
  }
  const link = forgeLink(req.url);
  check(link, "Use a canonical GitLab MR or GitHub PR link.");
  const { host, repo, number, url } = link;
  const grant = config[host];
  check(grant?.repos?.includes(repo) && isAbsolute(grant.cwd) && Number.isSafeInteger(grant.actor), "Repository or account is not enabled for this pilot.");
  const api = transport ?? ((path, method = "GET", fields = {}) =>
    elGit(grant.cwd, ["api", path, "-X", method, ...Object.entries(fields).flatMap(([key, value]) =>
      typeof value === "string" ? ["-f", key + "=" + value] : ["-F", key + "=" + JSON.stringify(value)])]));
  const gl = host === "gitlab";
  const base = gl ? "projects/" + encodeURIComponent(repo) + "/merge_requests/" + number : "repos/" + repo + "/pulls/" + number;
  const general = "repos/" + repo + "/issues/" + number + "/comments";
  const user = await api("user");
  check(user.id === grant.actor && (gl ? user.username : user.login), "Provider identity changed.");
  if (req.action === "read" && req.titleOnly === true) {
    const mr = await api(base);
    check((gl ? mr.web_url : mr.html_url) === url && typeof mr.title === "string", "Review title is unavailable.");
    return { url, title: mr.title };
  }
  async function revision() {
    const mr = await api(base);
    const head = gl ? mr.sha : mr.head.sha;
    const refs = gl ? mr.diff_refs : { base_sha: mr.base.sha, head_sha: head };
    check((mr.web_url ?? mr.html_url) === url && refs?.head_sha === head && sha.test(head) &&
      sha.test(refs.base_sha) && (!gl || sha.test(refs.start_sha)), "Provider revision is unavailable or changed.");
    return { mr, head, refs, version: digest([url, user.id, refs, mr.state]) };
  }
  const { mr, head, refs, version } = await revision();
  const writable = Array.isArray(grant.writeUrls) && grant.writeUrls.includes(url) && ["opened","open"].includes(mr.state);
  const reading = req.action === "read";
  check(!req.head || req.head === head, "Unexpected head.");
  check(reading || (writable && req.version === version), "Writes disabled or revision changed. Reload the review.");
  async function threads() {
    if (gl) return gitlabThreads(await pages(api, base + "/discussions"));
    return githubThreads(...await Promise.all([base + "/comments", general, base + "/reviews"].map(p => pages(api, p))));
  }
  const [raw, discussions] = await Promise.all([pages(api, base + (gl ? "/diffs" : "/files")), threads()]);
  const files = raw.map(fileModel);
  check((await revision()).version === version, "Revision changed while reading. Reload.");
  const result = { url, head, refs, version, writable, actor: user.username ?? user.login, state: mr.merged ? "merged" : mr.state,
    title: mr.title, branch: mr.source_branch ?? mr.head?.ref, reviewers: (mr.reviewers ?? mr.requested_reviewers ?? []).map(u => u.username ?? u.login),
    files, discussions, partial: files.some(f => f.partial) || Number(mr.changes_count ?? mr.changed_files) !== files.length };
  function report() { return { ...result, discussions: result.discussions.map(d => ({ ...d, version: digest(d) })), findings: reviewFindings(result.discussions, head) }; }
  if (reading) return report();
  const thread = discussions.find(d => d.id === req.thread);
  check(!req.thread || thread, "Discussion no longer exists.");
  let confirmed;
  if (req.action === "resolve" || req.action === "reopen") {
    check(gl && thread?.resolvable, "Use the provider to change this discussion.");
    const resolved = req.action === "resolve";
    confirmed = rows => rows.some(d => d.id === thread.id && d.resolved === resolved);
    if (confirmed(discussions)) return report();
    check(req.discussionVersion === digest(thread), "Discussion changed. Reload before resolving.");
    await api(base + "/discussions/" + encodeURIComponent(thread.id), "PUT", { resolved });
  } else {
    const { content, anchor } = req;
    check(req.action === "comment" && typeof content === "string" && content.trim() && content.length <= 60000 &&
      !/^\s*\//m.test(content) && !content.includes("<!-- buzz-review:") && (!thread || thread.reply && !anchor), "Unsupported comment or provider command.");
    const marker = "<!-- buzz-review:" + digest([version, req.thread, anchor, content]);
    const fields = { body: content + "\n\n" + marker + (gl ? ":" + head : "") + " -->" };
    let path = gl ? base + "/discussions" : general;
    if (thread) path = gl ? path + "/" + encodeURIComponent(thread.id) + "/notes" : base + "/comments/" + thread.root.id + "/replies";
    if (anchor) {
      const file = files.find(f => f.path === anchor.path);
      const row = file?.rows.find(r => r[anchor.side + "Line"] === anchor.line);
      check(row && !file.partial && ["old","new"].includes(anchor.side) && Number.isSafeInteger(anchor.line) && anchor.line > 0, "Line is not on this diff.");
      if (gl) fields.position = { ...refs, position_type: "text", old_path: file.previous, new_path: file.path,
        ...(row.oldLine ? {old_line: row.oldLine} : {}), ...(row.newLine ? {new_line: row.newLine} : {}) };
      else {
        path = base + "/comments";
        Object.assign(fields, { commit_id: head, path: file.path, side: anchor.side === "old" ? "LEFT" : "RIGHT", line: anchor.line });
      }
    }
    confirmed = rows => rows.some(d => (!thread || d.id === thread.id) &&
      (thread ? d.replies : [d.root]).some(n => n.actor === user.id && n.content === fields.body &&
        (!anchor || n.anchorRevision === head && n.anchor?.path === anchor.path && n.anchor.line === (fields.position?.new_line ?? anchor.line) && n.anchor.side === (fields.position?.new_line ? "new" : anchor.side))));
    if (confirmed(discussions)) return report();
    check(!discussions.some(d => [d.root,...d.replies].some(n => n.actor === user.id && n.content.includes(marker))),
      "An earlier post changed. Inspect it before retrying.");
    await api(path, "POST", fields);
  }
  result.discussions = await threads();
  check(confirmed(result.discussions) && (await revision()).version === version, "Write unconfirmed or revision changed. Refresh before retrying.");
  return report();
}

if (process.argv[1] && await realpath(process.argv[1]).catch(() => "") === fileURLToPath(import.meta.url)) {
  let lock, records = false;
  try {
    check(process.argv.length === 2, "This helper accepts only JSON on stdin.");
    let input = "";
    process.stdin.setEncoding("utf8");
    for await (const chunk of process.stdin) { input += chunk; check(input.length <= 500000, "Request too large."); }
    const req = JSON.parse(input);
    records = recordActions.includes(req.action);
    const config = JSON.parse(await readFile(join(configDir, "review-provider.json"), "utf8"));
    if (!["read","inbox","artifacts",...recordActions].includes(req.action)) {
      const path = join(configDir, "review-" + digest(req.url) + ".lock");
      await mkdir(path, { mode: 0o700 });
      lock = path;
    }
    console.log(JSON.stringify(await provider(req, config)));
  } catch (e) {
    console.log(JSON.stringify({ ...(records ? { code: e instanceof ChangeRecordRefusal ? e.code : "setup" } : {}),
      error: e instanceof Refusal || e instanceof ChangeRecordRefusal ? e.message : "Check the local review helper configuration, provider access and pending writes. Refresh before retrying." }));
    process.exitCode = 1;
  } finally { if (lock) await rmdir(lock); }
}
