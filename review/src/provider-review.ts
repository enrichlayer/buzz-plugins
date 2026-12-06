// A GitLab or GitHub review read through the desktop review helper: its discussions, its diff, and comments and
// resolutions posted back to the provider.
import type { ChangeEvent, FocusEvent } from "react";
import { sha256 } from "./diff";
import type { DiffView, ProviderAction } from "./diff-view";
import { displayBody, providerCall, reviewFindings, type ForgeLink, type ProviderReview as ProviderReviewData } from "./provider";
import type { ReviewRuntime } from "./runtime";
import { errorText } from "./standard/errors";
import { isPlainObject } from "./standard/json";
import { writeStored } from "./standard/storage";
import { styles } from "./styles";

/** A review pass remembered on this device: the head it was at and each file patch's fingerprint, as stored. */
type ReviewPass = Readonly<{ head?: unknown; hashes: readonly unknown[] }>;
const isReviewPass = (value: unknown): value is ReviewPass => isPlainObject(value) && Array.isArray(value.hashes);
/** A provider anchor's line field: `oldLine` or `newLine`, as `side + "Line"`. */
const lineKey = (side: "old" | "new") => side === "old" ? "oldLine" : "newLine";

export function createProviderReview(rt: ReviewRuntime, { CommentForm, FileDiff }: Pick<DiffView, "CommentForm" | "FileDiff">) {
  const { ctx, React, h } = rt;
  const { useEffect, useState } = React;

  function ProviderReview({ link, viewer, close }: Readonly<{ link: ForgeLink; viewer: string | undefined; close(): void }>) {
    const { name, url } = link;
    const [data, setData] = useState<ProviderReviewData | null>(null);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState("");
    const [reply, setReply] = useState<string | null>(null);
    const [path, setPath] = useState("");
    const [anchor, setAnchor] = useState<Readonly<{ path: string; side: "old" | "new"; line: number; head: string }> | null>(null);
    const diffRef = React.useRef<HTMLDivElement>(null);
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
      setNotice(input.action === "read" ? "Loading " + name + "…" : "Pending confirmation from " + name + "…");
      try {
        const snapshot = await providerCall(ctx.host, { viewer, url, version: data?.version, ...input });
        if (snapshot.url !== url || !snapshot.version) throw new Error("Provider returned a different review.");
        setData(snapshot);
        setNotice(input.action === "read" ? "" : "Confirmed on " + name);
        return true;
      } catch (e) {
        if (input.action === "read") setData(null);
        setNotice(errorText(e) + " Check the desktop review helper and refresh.");
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    }
    useEffect(() => { void submit(); }, []);
    useEffect(() => {
      if (!data) return;
      let live = true, checking = false;
      const timer = setInterval(async () => {
        if (document.hidden || running.current || checking) return;
        checking = true;
        try {
          const next = await providerCall(ctx.host, { viewer, url, action:"read" });
          if (!live || running.current || next.url !== url) return;
          if (next.version !== data.version) setNotice("Revision changed. Copy any draft and refresh before posting.");
          else setData(next);
        } catch {
          if (live && !running.current) { setData(null); setNotice("Access or connection changed. Refresh this review."); }
        } finally { checking = false; }
      }, 180000);
      return () => { live = false; clearInterval(timer); };
    }, [data]);
    const file = data?.files.find(f => f.path === path) ?? data?.files[0];
    const button = (text: string, action: () => void) => h("button", { type: "button", "data-el-button": "outline", disabled: busy, onClick: action }, text);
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
      : button(label, () => setReply(id)));
    return h("section", { "data-el-review": "", style: { ...styles.page, overflowWrap: "anywhere", minWidth: 0 }, "aria-label": name + " review" },
      h("div", { style: styles.row }, button("Back to thread", close), button("Refresh", () => submit()),
        h("a", { href: url, "data-el-button": "link" }, "Open in " + name)),
      h("p", { role: "status" }, notice),
      data && h("div", { key: data.version },
        h("header", { "data-el-page-header": "" }, h("div", null,
          h("p", { style: styles.meta }, link.repo + " · " + link.number + " · " + data.state),
          h("h1", { "data-el-page-title": "" }, data.title),
          h("p", null, data.branch + " · " + data.head.slice(0,12)))),
        h("p", null, data.reviewers.length ? "Reviewers · " + data.reviewers.join(", ") : "No reviewers assigned"),
        h("p", { className: "el-review-notice" }, (data.writable ? "Posts to " : "Read-only view of ") + name +
          " as @" + data.actor + ". Buzz replies stay in this channel. Check approvals and merge on " + name + "."),
        compare && h("div", {style:styles.row},
          // Changes are counted only against a remembered pass.
          changed && baseline && h("span", null, changed.size + " current file patches new or changed since " + String(baseline.head).slice(0,12)),
          button("Remember this review pass", rememberPass)),
        h("details", null, h("summary",null,"Coding session handoff"),
          h("p",null,"Send this read request to enrichlayer-review-provider on your computer. The session must verify the branch before editing. This grants no write access."),
          h("textarea",{readOnly:true,rows:4,style:styles.input,"aria-label":"Coding session request",
            onFocus:(e: FocusEvent<HTMLTextAreaElement>)=>e.target.select(),value:JSON.stringify({action:"read",viewer,url,head:data.head})})),
        data.partial && h("p", { role: "alert" }, "Some changes have no complete text diff. Inspect them on " + name + "."),
        h("details", { open: true }, h("summary", null, "Discussions · " + data.discussions.length),
          comment("", "Comment on " + name),
          data.discussions.map(d => { const line = d.root.anchor; return h("details", { key: d.id, className: "el-review-discussion" },
            h("summary", null, "@" + d.root.author + " · " +
              (reviewFindings([d], data.head)[0]?.verificationRequested ? "Ready for verification · " : d.resolved === true ? "Resolved · " : d.resolved === false ? "Open · " : "") +
              (d.root.anchor ? d.root.anchor.path + " · " + d.root.anchor.side + " " + d.root.anchor.line +
                (!d.root.commit ? " · original revision unknown" : " · reviewed " + d.root.commit.slice(0,12)) +
                (d.root.anchorRevision ? " · line at " + d.root.anchorRevision.slice(0,12) : "") : "Discussion") +
              " · " + displayBody(d.root.content).slice(0,96)),
            [d.root,...d.replies].map(n => h("p", { key: n.id, className: "el-review-prose" }, "@" + n.author + "\n" + displayBody(n.content))),
            (d.root.anchorRevision ?? d.root.commit) === data.head && line && data.files.some(f =>
              f.path === line.path && !f.partial && f.rows.some(r => r[lineKey(line.side)] === line.line)) &&
              button("Show line in diff", () => { setPath(line.path); setAnchor({...line,head:data.head}); }),
            d.reply && comment(d.id, "Reply on " + name),
            data.writable && d.resolvable && button((d.resolved ? "Reopen" : "Resolve") + " on " + name,
              () => submit({ action: d.resolved ? "reopen" : "resolve", thread: d.id, discussionVersion: d.version }))); })),
        file && h("label", { className: "el-review-field" }, "Changed files · " + data.files.length,
          h("select", { style: { ...styles.input, maxWidth: "100%" }, value: file.path, onChange: (e: ChangeEvent<HTMLSelectElement>) => setPath(e.target.value) },
            data.files.map(f => h("option", { key: f.path, value: f.path }, (changed?.has(f.path) ? "Changed · " : "") + f.path)))),
        file && (file.partial ? h("p", null, "Open this file on " + name + ".") :
          h("div",{ref:diffRef},h(FileDiff, { key: file.path, file, model: { threads: [], provider: name, readOnly: !data.writable },
            highlightSourceIndex: anchor?.path === file.path && anchor.head === data.head ?
              file.rows.findIndex(r => r[lineKey(anchor.side)] === anchor.line) : null,
            publish: submit, split: false })))));

  }
  return { ProviderReview };
}
export type ProviderReviewViews = ReturnType<typeof createProviderReview>;
