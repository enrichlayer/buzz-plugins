// A GitLab or GitHub review: its discussions, its diff, and comments and resolutions posted back to the provider.
// Posting, GitHub and hosted diffs go through the desktop review helper as before. A GitLab merge request is read
// through the helper when it is installed and answers, and otherwise straight from gitlab.com with the person's own
// access (gitlab.ts), read-only.
import type { FocusEvent } from "react";
import { sha256 } from "./diff";
import type { DiffView, ProviderAction } from "./diff-view";
import { fileChange, lineCounts, splitPath, type FileViews } from "./file-list";
import { GitLabRefusal, isGitLabRefusal, readGitLabReview, type GitLabReason, type GitLabTransport, type GitLabTransportKind } from "./gitlab";
import type { GitLabConnectionViews } from "./gitlab-connection";
import type { AccordionItem } from "./host-controls";
import { displayBody, providerCall, reviewFindings, reviewRef, type ProviderDiscussion, type ForgeLink, type ProviderReview as ProviderReviewData } from "./provider";
import type { ReviewRuntime } from "./runtime";
import { errorText } from "./standard/errors";
import { isPlainObject } from "./standard/json";
import { writeStored } from "./standard/storage";

/** A review pass remembered on this device: the head it was at and each file patch's fingerprint, as stored. */
type ReviewPass = Readonly<{ head?: unknown; hashes: readonly unknown[] }>;
const isReviewPass = (value: unknown): value is ReviewPass => isPlainObject(value) && Array.isArray(value.hashes);
/** A provider anchor's line field: `oldLine` or `newLine`, as `side + "Line"`. */
const lineKey = (side: "old" | "new") => side === "old" ? "oldLine" : "newLine";

// Only fold standalone integration updates. Keep findings, replies and resolvable threads in the main list.
function integrationUpdate(d: ProviderDiscussion) {
  return !d.root.anchor && !d.resolvable && !d.replies.length &&
    /^\s*<!--\s*(?:linear-linkback\b|tools-bot-reviewer-worker:)/.test(d.root.content);
}

function readableNote(content: string) {
  const body = displayBody(content);
  if (!/^\s*<!--\s*(?:linear-linkback\b|tools-bot-reviewer-worker:)/.test(body)) return body;
  return body.replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?(?:p|a|br)\b[^>]*>/gi, "").trim() || "Review metadata";
}

function discussionPreview(content: string) {
  const text = displayBody(content).replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
    .replace(/<\/?(?:p|a|br|div|span|strong|details|summary)\b[^>]*>/gi, " ")
    .replace(/^#+\s+|[*\x60]+/gm, "").replace(/\s+/g, " ").trim();
  if (!text) return content.includes("linear-linkback") ? "Linked Linear issue" : "Review metadata";
  return text.length > 112 ? text.slice(0, 111) + "…" : text;
}

/** A review as the panel holds it: the snapshot, and what read it. */
type LoadedReview = ProviderReviewData & Readonly<{ via: "helper" | GitLabTransportKind }>;
/** Refusals of a sign-in or token in use, which the GitLab section on the Reviews page fixes. Not connected at all is a
 * normal state, said calmly with no button (gitlab.ts, "not-connected"). */
const CONNECT_REASONS: readonly GitLabReason[] = ["signed-out", "rejected", "scope", "missing"];
/** A review this device has no reader for: a normal state, said calmly, never an error. */
class NoReader extends Error {}

export function createProviderReview(rt: ReviewRuntime, { CommentForm, FileDiff, FileList, LineCounts }: Pick<DiffView, "CommentForm" | "FileDiff"> & Pick<FileViews, "FileList" | "LineCounts">,
  { openGitLabSection }: Pick<GitLabConnectionViews, "openGitLabSection">) {
  const { ctx, React, h, gitlab } = rt;
  const { Accordion, Badge, IconButton } = rt.controls;
  const { useEffect, useState } = React;

  /**
   * The last review each panel loaded this session, by viewer and link, newest last: reopening a review draws it at
   * once from here while the panel checks the provider for anything new. Kept in memory only (a diff can be megabytes),
   * and only the last few.
   */
  const loaded = new Map<string, LoadedReview>();
  const CACHED_REVIEWS = 8;
  const cacheKey = (viewer: string | undefined, url: string) => (viewer ?? "") + " " + url;
  function remember(key: string, review: LoadedReview) {
    loaded.delete(key);
    loaded.set(key, review);
    for (const old of loaded.keys()) { if (loaded.size <= CACHED_REVIEWS) break; loaded.delete(old); }
  }
  /** Reasons a check that failed leaves the copy already shown in place: GitLab was not reached, access is unchanged. */
  const TRANSIENT: readonly GitLabReason[] = ["network", "server", "rate-limited"];

  /** A GitLab read with the person's own access: the CLI when signed in, else the token; a signed-out CLI falls back. */
  async function readDirect(link: ForgeLink, previous?: LoadedReview): Promise<LoadedReview> {
    const access = await gitlab.ready();
    const api = gitlab.reader();
    if (!api) throw new GitLabRefusal(access.glab.state === "desktop-only" ? "desktop-only" : access.token === "rejected" ? "rejected" : "not-connected");
    try {
      return await readWith(api, link, previous);
    } catch (cause) {
      if (!isGitLabRefusal(cause) || api.kind !== "glab") throw cause;
      gitlab.glabRefused(cause.reason);
      const token = gitlab.tokenReader();
      if (!token || !["signed-out", "missing"].includes(cause.reason)) throw cause;
      return readWith(token, link, previous);
    }
  }
  /** One read; GitLab rejecting the saved token is recorded, so no card offers it again until it is replaced. */
  async function readWith(api: GitLabTransport, link: ForgeLink, previous?: LoadedReview): Promise<LoadedReview> {
    try {
      // A copy read the same way at the same revision lends its diff; discussions are always read again.
      return await readGitLabReview(api, link, undefined, previous?.via === api.kind ? previous : undefined);
    } catch (cause) {
      if (api.kind === "token" && isGitLabRefusal(cause) && cause.reason === "rejected") gitlab.tokenRejected();
      throw cause;
    }
  }

  /**
   * Reads a review, or posts and reads it back. A GitLab read goes to the helper when it is installed (it alone can
   * post); when it refuses or is absent, to gitlab.com directly. Nothing else changes from before.
   */
  type LoadRequest = ProviderAction & Readonly<{ viewer: string | undefined; url: string; version?: string | undefined }>;
  async function load(link: ForgeLink, request: LoadRequest, previous?: LoadedReview): Promise<LoadedReview> {
    if (link.name === "GitHub") {
      // Only the helper reads GitHub; without it the panel says so calmly, as the card offers no button then.
      const access = await gitlab.ready();
      if (access.helper !== "present") throw new NoReader(access.glab.state === "desktop-only"
        ? "Reviews reads GitHub pull requests only in Buzz desktop. Open it in GitHub."
        : "You can read this pull request here once the desktop review helper is installed on this computer, or open it in GitHub.");
    }
    if (link.name !== "GitLab" || request.action !== "read") return { ...await providerCall(ctx.host, request), via: "helper" };
    const access = await gitlab.ready();
    if (access.helper === "present") {
      try {
        return { ...await providerCall(ctx.host, request), via: "helper" };
      } catch (cause) {
        if (!gitlab.reader() && !gitlab.tokenReader()) throw cause;
      }
    }
    return readDirect(link, previous);
  }

  /** `hold`: draw what was shown before, but ask the provider nothing yet (the link's message is being checked again). */
  function ProviderReview({ link, viewer, close, fromChannel, hold = false }: Readonly<{ fromChannel: boolean; link: ForgeLink; viewer: string | undefined; close(): void; hold?: boolean }>) {
    const { name, url } = link;
    const key = cacheKey(viewer, url);
    // What this panel showed last time it was open, drawn in the first frame; the first read checks it is still current.
    const [data, setLoaded] = useState<LoadedReview | null>(() => loaded.get(key) ?? null);
    const setData = (next: LoadedReview | null) => {
      if (next) remember(key, next); else loaded.delete(key);
      setLoaded(next);
    };
    const shown = React.useRef(data);
    shown.current = data;
    const [connect, setConnect] = useState(false);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState(() => hold && !loaded.has(cacheKey(viewer, url)) ? "Loading " + name + "…" : "");
    const [reply, setReply] = useState<string | null>(null);
    const [path, setPath] = useState("");
    const [anchor, setAnchor] = useState<Readonly<{ path: string; side: "old" | "new"; line: number; head: string }> | null>(null);
    const diffRef = React.useRef<HTMLDivElement>(null);
    const fileRef = React.useRef<HTMLDivElement>(null);
    const stepsRef = React.useRef<HTMLSpanElement>(null);
    // The notice a missed background check left, which the next one that gets through takes down.
    const unreached = React.useRef("");
    const [baseline, setBaseline] = useState<ReviewPass | null>(null);
    const [fingerprints, setFingerprints] = useState<Readonly<{ key: string; version: string; hashes: string[] }> | null>(null);
    useEffect(() => {
      if (!data) return;
      let live = true;
      const compare = async () => {
        const key = "review-pass:" + await sha256(viewer + "/" + url);
        const hashes = await Promise.all(data.files.map(f => sha256(JSON.stringify(f))));
        const saved = JSON.parse(localStorage.getItem(key) || "null");
        if (!live) return;
        setBaseline(isReviewPass(saved) ? saved : null);
        setFingerprints({ key, version:data.version, hashes });
      };
      compare().catch(() => { if (live) setFingerprints(null); });
      return () => { live = false; };
    }, [data?.version, viewer, url]);
    useEffect(() => {
      if (!anchor) return;
      const row = diffRef.current?.querySelector<HTMLElement>('[data-review-search-active="true"]');
      if (row) { row.tabIndex = -1; row.focus(); row.scrollIntoView({block:"center"}); }
    }, [anchor]);
    const running = React.useRef(false);
    async function submit(input: ProviderAction = { action: "read" }) {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      // With a copy on screen a read is a check for anything new, not a load: the copy stays readable meanwhile.
      const current = shown.current;
      setNotice(input.action !== "read" ? "Pending confirmation from " + name + "…" :
        current ? "Checking " + name + " for updates…" : "Loading " + name + "…");
      setConnect(false);
      try {
        const snapshot = await load(link, { viewer, url, version: current?.version, ...input }, current ?? undefined);
        if (snapshot.url !== url || !snapshot.version) throw new Error("Provider returned a different review.");
        setData(snapshot);
        setNotice(input.action !== "read" ? "Confirmed on " + name :
          current && snapshot.version !== current.version ? "Updated: " + name + " has a new revision since you last looked." : "");
        return true;
      } catch (e) {
        if (input.action === "read" && current && current.via !== "helper" && isGitLabRefusal(e) && TRANSIENT.includes(e.reason)) {
          // GitLab was not reached: keep the copy, and say it may be out of date.
          setNotice(unreached.current = e.message + " Showing what was loaded before.");
          return false;
        }
        if (input.action === "read") setData(null);
        if (e instanceof NoReader) {
          setNotice(e.message);
          return false;
        }
        const message = errorText(e);
        if (isGitLabRefusal(e)) {
          // gitlab.ts's sentence for the reason: never GitLab's answer, the token or glab's output.
          setNotice(e.message);
          setConnect(CONNECT_REASONS.includes(e.reason));
          if (e.reason !== "network") gitlab.forget();
          return false;
        }
        setNotice(message.includes("not enabled for this pilot")
          ? "Enable " + link.repo + " for your " + name + " account in the desktop review helper, then refresh."
          : message + " Check the desktop review helper and refresh.");
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    }
    useEffect(() => { if (!hold) void submit(); }, [hold]);
    useEffect(() => {
      if (!data || hold) return;
      let live = true, checking = false;
      const timer = setInterval(async () => {
        if (document.hidden || running.current || checking) return;
        checking = true;
        try {
          const next = await load(link, { viewer, url, action:"read" }, data);
          if (!live || running.current || next.url !== url) return;
          if (next.version !== data.version) setNotice("Revision changed. Copy any draft and refresh before posting.");
          else { setData(next); setNotice(shown => shown === unreached.current ? "" : shown); }
        } catch (cause) {
          if (!live || running.current) return;
          // Not reached is not refused: a review read from gitlab.com stays. The desktop helper
          // gives no reason for a failure, so one it read is removed: that failure may be a refusal.
          const reason = data.via !== "helper" && isGitLabRefusal(cause) ? cause.reason : null;
          if (reason === "changed") setNotice(unreached.current = "Revision changed. Copy any draft and refresh before posting.");
          else if (reason && TRANSIENT.includes(reason)) setNotice(unreached.current = (cause as Error).message + " Showing what was loaded before.");
          else { setData(null); setNotice("Access or connection changed. Refresh this review."); }
        } finally { checking = false; }
      }, 180000);
      return () => { live = false; clearInterval(timer); };
    }, [data, hold]);
    const file = data?.files.find(f => f.path === path) ?? data?.files[0];
    // The nearest entry that way with another path: Git can list one path twice (a file replaced by a link).
    const beside = (by: number) => {
      const files = data?.files ?? [];
      let i = file ? files.indexOf(file) : 0;
      while (files[i] && files[i].path === file?.path) i += by;
      return files[i];
    };
    // Another file from the bar over the diff, which stays in view while a long diff scrolls: start that file at its top.
    const step = (by: number) => {
      const next = beside(by);
      if (!next) return;
      setPath(next.path);
      const view = fileRef.current;
      if (view && view.getBoundingClientRect().top < (view.closest(".el-provider")?.getBoundingClientRect().top ?? 0)) view.scrollIntoView({ block: "start" });
    };
    // At the first or last file the button just used turns off: focus moves to the other one rather than being lost.
    useEffect(() => {
      const steps = [...stepsRef.current?.querySelectorAll("button") ?? []];
      const used = steps.find(b => b === document.activeElement);
      if (used?.disabled) steps.find(b => !b.disabled)?.focus();
    }, [path]);
    const button = (text: string, action: () => void, icon?: string) => h(rt.ReviewButton,
      { size: "sm", variant: "subtle", disabled: busy, onClick: action }, icon && rt.decisionIcon(icon), text);
    const compare = data && fingerprints?.version === data.version;
    const changed = compare && baseline ? new Set(data.files.filter((f,i) =>
      f.partial || !baseline.hashes.includes(fingerprints.hashes[i])).map(f => f.path)) : null;
    function rememberPass() {
      // The button that calls this is drawn only for a review with its fingerprints.
      if (!data || !fingerprints) return;
      const pass = {head:data.head,hashes:fingerprints.hashes};
      if (writeStored(fingerprints.key, JSON.stringify(pass))) setBaseline(pass);
      else setNotice("Cannot save your place on this device.");
    }
    // Comment controls are drawn inside the review, so its data is there.
    const comment = (id: string, label: string) => data?.writable && (reply === id
      ? h(CommentForm, { key: id, finding: !id, fixHead: id ? data.head : null, visible: true, destination: name, label, onCancel: () => setReply(null),
        onSend: content => submit({ action: "comment", content, thread: id || undefined }) })
      : button(label, () => setReply(id), "M6 3L2 7l4 4M2 7h7q5 0 5 6"));
    const updates = data?.discussions.filter(integrationUpdate) ?? [];
    const discussions = data?.discussions.filter(d => !integrationUpdate(d))
      .sort((a, b) => Number(a.resolved === true) - Number(b.resolved === true)) ?? [];
    function discussion(d: ProviderDiscussion): AccordionItem {
      const line = d.root.anchor;
      const status = reviewFindings([d], data?.head)[0]?.verificationRequested ? "Ready for verification" :
        d.resolved === true ? "Resolved" : d.resolved === false ? "Open" : "";
      const author = d.root.author || "Unknown";
      const by = integrationUpdate(d) ? (d.root.content.includes("linear-linkback") ? "Linear" : "Review bot") : "@" + author;
      const facts = [by, status, line && splitPath(line.path).name + " " + line.side + " line " + line.line].filter(Boolean).join(" · ");
      const excerpt = discussionPreview(d.root.content);
      return { value: d.id, label: facts + ": " + excerpt,
        title: h("span", { className: "el-provider-thread" }, h("span", { className: "el-provider-meta" }, facts), h("span", { className: "el-provider-excerpt" }, excerpt)),
        content: data && h("div", { className: "el-provider-notes" },
          line && h("p", { className: "el-provider-meta" }, line.path + " · ",
            d.root.commit ? "Reviewed " + d.root.commit.slice(0,12) : "Original revision unknown",
            d.root.anchorRevision && " · Line at " + d.root.anchorRevision.slice(0,12)),
          [d.root, ...d.replies].map(n => {
            const body = readableNote(n.content);
            return h("div", { key: n.id },
              h("p", { className: "el-provider-author" }, "@" + (n.author || "Unknown")),
              h("p", { className: "el-review-prose" }, body),
              body !== displayBody(n.content) && h(Accordion, { items: [{ value: "original", title: "Original message",
                content: h("p", { className: "el-review-prose" }, displayBody(n.content)) }] }));
          }),
          h("div", { className: "el-provider-bar" },
            (d.root.anchorRevision ?? d.root.commit) === data.head && line && data.files.some(f =>
              f.path === line.path && !f.partial && f.rows.some(r => r[lineKey(line.side)] === line.line)) &&
              button("Show line in diff", () => { setPath(line.path); setAnchor({...line,head:data.head}); }),
            d.reply && reply !== d.id && comment(d.id, "Reply on " + name),
            data.writable && d.resolvable && button((d.resolved ? "Reopen" : "Resolve") + " on " + name,
              () => submit({ action: d.resolved ? "reopen" : "resolve", thread: d.id, discussionVersion: d.version }))),
          d.reply && reply === d.id && comment(d.id, "Reply on " + name)) };
    }
    const totals = data?.files.reduce((sum, f) => ({ added: sum.added + lineCounts(f).added, removed: sum.removed + lineCounts(f).removed }), { added: 0, removed: 0 });
    return h("section", { className: "el-provider", "aria-label": name + " review" },
      h("div", { className: "el-provider-bar el-provider-top" },
        h(rt.ReviewButton, { size: "sm", variant: "ghost", onClick: close }, rt.decisionIcon("M10 3L5 8l5 5M5 8h9"), fromChannel ? "Back to conversation" : "Back to thread"),
        h(IconButton, { icon: rt.decisionIcon("M13 6a5 5 0 1 0 0 5M13 2v4H9"), "aria-label": "Refresh", title: "Refresh", disabled: busy, onClick: () => { void submit(); } }), h("a", { href: url }, "Open in " + name, rt.decisionIcon("M9 2h5v5M14 2L7 9M6 4H2v10h10v-4"))),
      notice && h("p", { role: "status" }, notice),
      connect && !busy && h("div", { className: "el-provider-bar" },
        h(rt.ReviewButton, { size: "sm", variant: "subtle", onClick: () => { void openGitLabSection(); } }, "Connect GitLab")),
      data && h("div", { key: data.version, className: "el-provider-content" },
        h("header", null,
          h("div", { className: "el-provider-ref" }, reviewRef(link), h(Badge, null, data.state)),
          h("h1", null, data.title),
          h("div", { className: "el-provider-meta" }, data.branch, " · ", h("code", null, data.head.slice(0,12))),
          h("div", null, data.reviewers.length ? "Reviewers · " + data.reviewers.join(", ") : "No reviewers assigned")),
        h("div", { className: "el-provider-bar" },
          compare && button("Save review progress", rememberPass, "M4 2h8v12l-4-3-4 3z"),
          changed && baseline && h("span", { role: "status" }, changed.size + (changed.size === 1 ? " file new or changed since " : " files new or changed since ") + String(baseline.head).slice(0,12))),
        h("div", { className: "el-provider-discussions" }, h(Accordion, { keepMounted: true, headingLevel: 2, variant: "section", items: [{ value: "access",
          title: (data.writable ? "Posts to " : "Read-only on ") + name + " as @" + data.actor,
          content: h("div", { className: "el-provider-notes" },
            h("p", null, data.via === "helper"
              ? "Buzz replies stay in this conversation." + (["merged", "closed"].includes(data.state) ? "" : " Approve and merge on " + name + ".")
              : "Read " + (data.via === "glab" ? "through the GitLab CLI on this computer" : "with your GitLab token") +
                ". Commenting and resolving from Buzz need the desktop review helper. Buzz replies stay in this conversation."),
            data.via === "helper" && h("label", { className: "el-provider-handoff" }, "Coding session handoff",
              h("span", { className: "el-provider-meta" }, "Send this read request to enrichlayer-review-provider on your computer. The session must verify the branch before editing. This grants no write access."),
              h("textarea", { readOnly: true, rows: 4, className: "el-review-control", "aria-label": "Coding session request",
                onFocus: (e: FocusEvent<HTMLTextAreaElement>) => e.target.select(), value: JSON.stringify({ action: "read", viewer, url, head: data.head }) }))) }, { value: "discussions",
          title: "Discussions · " + discussions.length + (updates.length ? " · " + updates.length + (updates.length === 1 ? " automated update" : " automated updates") : ""),
          content: h("div", { className: "el-provider-notes" },
            comment("", "Comment on " + name),
            discussions.length > 0 && h(Accordion, { keepMounted: true, items: discussions.map(discussion) }),
            updates.length > 0 && h(Accordion, { keepMounted: true, items: [{ value: "updates", title: "Automated updates · " + updates.length,
              content: h(Accordion, { keepMounted: true, items: updates.map(discussion) }) }] })) }] })),
        data.partial && h("p", { role: "alert", className: "el-provider-meta" }, "Some changes have no complete text diff. Inspect them on " + name + "."),
        file && totals && h("section", { className: "el-provider-files", "aria-label": "Changed files" },
          h("div", { className: "el-provider-files-title" }, h("h2", null, "Changed files · " + data.files.length),
            h("span", { className: "el-file-counts" }, h("span", { "data-added": "" }, "+" + totals.added), h("span", { "data-removed": "" }, "−" + totals.removed))),
          h(FileList, { files: data.files, value: file.path, changed, onChoose: setPath })),
        file && h("div", { ref: fileRef, className: "el-provider-file" },
          h("div", { className: "el-provider-file-bar" },
            h("span", { className: "el-file-name", title: file.path }, h("span", null, splitPath(file.path).name),
              h("span", { className: "el-file-folder" }, [fileChange(file), splitPath(file.path).folder].filter(Boolean).join(" · "))),
            h(LineCounts, { file }),
            data.files.length > 1 && h("span", { ref: stepsRef, className: "el-provider-steps" },
              h(IconButton, { icon: rt.decisionIcon("M10 3L5 8l5 5"), "aria-label": "Previous file", title: "Previous file", disabled: !beside(-1), onClick: () => step(-1) }),
              h(IconButton, { icon: rt.decisionIcon("M6 3l5 5-5 5"), "aria-label": "Next file", title: "Next file", disabled: !beside(1), onClick: () => step(1) }))),
          file.partial ? h("p", { className: "el-provider-empty" }, "No complete text diff. ", h("a", { href: url }, "Open this file on " + name)) :
          h("div", { ref: diffRef, "data-el-review": "" }, h(FileDiff, { key: file.path, file, model: { threads: [], provider: name, readOnly: !data.writable },
            highlightSourceIndex: anchor?.path === file.path && anchor.head === data.head ?
              file.rows.findIndex(r => r[lineKey(anchor.side)] === anchor.line) : null,
            publish: submit, split: false })))));

  }
  return { ProviderReview };
}
export type ProviderReviewViews = ReturnType<typeof createProviderReview>;
