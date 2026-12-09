// The diff and its discussions: a file's rows with their line comments, the comment form, a discussion and the
// changed-file picker, for a review's workspace and for a provider's review.
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { splitDiffRows } from "./diff";
import { canResolveThread, reviewEventInput, sameAnchor } from "./model";
import { reviewFindings } from "./provider";
import type { ReviewRuntime } from "./runtime";
import { styles } from "./styles";
import type { DiffFile, DiffLine, EventInput, LineAnchor, ReviewThread, ViewedReview } from "./types";
import * as VisualReview from "./visual-review";

/** Queues a signed review event; resolves to its id, or null when it was not queued (the page shows why). */
export type Publish = (input: EventInput, verification?: Verification) => Promise<string | null>;
/** The review whose coding conversation a message's thread is checked against. */
export type Verification = Readonly<{ conversationId: string | null; channelId: string | null }>;
/** A comment for the provider: on a diff line, or a reply in a provider discussion. */
type ProviderComment = Readonly<{ action: "comment"; content: string; anchor?: LineAnchor; thread?: string }>;
/** What the provider panel asks the helper to do: read the review, comment, or resolve or reopen a discussion. */
export type ProviderAction =
  | Readonly<{ action: "read" }>
  | ProviderComment
  | Readonly<{ action: "resolve" | "reopen"; thread: string; discussionVersion: string }>;
/** Sends a provider action; resolves true once the provider confirms it. */
export type ProviderPublish = (input?: ProviderAction) => Promise<boolean>;

/** The model a diff is drawn for: a review (with its discussions), or a provider's read-only or writable change. */
type ReviewDiffModel = ViewedReview & Readonly<{ provider?: undefined; readOnly?: undefined }>;
type ProviderDiffModel = Readonly<{ threads: readonly ReviewThread[]; provider: string; readOnly: boolean; commit?: undefined; viewer?: undefined }>;
/** A diff's model with the way its comments are sent. */
export type DiffSide = Readonly<{ model: ReviewDiffModel; publish: Publish }> | Readonly<{ model: ProviderDiffModel; publish: ProviderPublish }>;
/** Whether the diff is a provider's (its model names the provider). */
const providerSide = (side: DiffSide): side is Extract<DiffSide, { model: ProviderDiffModel }> => Boolean(side.model.provider);

export type LineDrafts = Map<string, { draft: string; prefix: string }>;

export function createDiffView(rt: ReviewRuntime) {
  const { React, h, useQueuedAction, plus, decisionIcon } = rt;
  const { useRef, useState } = React;

  type CommentFormProps = Readonly<{
    drafts?: LineDrafts | undefined;
    destination?: string | undefined;
    finding?: boolean;
    fixHead?: string | null;
    label: string;
    visible: boolean;
    onCancel(): void;
    /** Sends the comment; a truthy result clears the form. */
    onSend(content: string): Promise<unknown>;
  }>;
  function CommentForm({ drafts, destination, finding, fixHead, label, visible, onCancel, onSend }: CommentFormProps) {
    const [draft, setDraft] = useState(() => drafts?.get(label)?.draft ?? "");
    const [prefix, setPrefix] = useState(() => drafts?.get(label)?.prefix ?? "");
    React.useEffect(() => {
      if (draft || prefix) drafts?.set(label, { draft, prefix });
      else drafts?.delete(label);
    }, [drafts, label, draft, prefix]);
    const { busy, error, run } = useQueuedAction();
    async function submit(event: FormEvent) {
      event.preventDefault();
      if (!draft.trim() || busy) return;
      await run(async () => {
        if (await onSend(prefix + draft)) {
          drafts?.delete(label);
          setPrefix("");
          setDraft("");
          onCancel();
        }
      }, "The comment could not be queued.");
    }
    return h(
      "form",
      { onSubmit: submit, style: { display: visible ? "grid" : "none", gap: "0.5rem", margin: "0.5rem 0" } },
      (finding || fixHead) && h("select", { "aria-label": "Feedback type", value: prefix, style: styles.input, onChange: (e: ChangeEvent<HTMLSelectElement>) => setPrefix(e.target.value) },
        h("option", { value: "" }, "Discussion"),
        finding && h("option", { value: "[Blocking] " }, "Blocking finding"),
        finding && h("option", { value: "[Advisory] " }, "Advisory finding"),
        fixHead && h("option", { value: "Fixed in " + fixHead + "\n" }, "Submit fix at " + fixHead.slice(0, 12) + " for verification")),
      h("label", { className: "el-review-field" }, label, h("textarea", {
        rows: 3, maxLength: 60_000, value: draft, disabled: busy,
        "aria-label": label, placeholder: label,
        onInput: (event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value),
        className: "el-review-comment-input", style: { ...styles.input, resize: "vertical" },
      })),
      error ? h("p", { role: "alert" }, error) : null,
      h(
        "div",
        { style: styles.row },
        h("button", { type: "submit", disabled: busy || !draft.trim(), className: "el-review-primary", "data-el-button": "primary", style: styles.button }, busy ? "Sending…" : destination ? "Post to " + destination : "Comment"),
        h("button", { type: "button", disabled: busy, onClick: onCancel, className: "el-review-quiet", "data-el-button": "link", style: styles.button }, "Cancel"),
      ),
    );
  }

  function Discussion({ thread, model, publish }: { thread: ReviewThread; model: ViewedReview; publish: Publish }) {
    const [replyOpen, setReplyOpen] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);
    const viewer = model.viewer;
    const permitted = canResolveThread(viewer, model, thread.root);
    return h(
      "article",
      { "aria-label": "Review discussion", className: "el-review-discussion" },
      h("p", { className: "el-review-prose" }, thread.root.content),
      reviewFindings([thread], model.commit)[0]?.verificationRequested && h("strong", null, "Ready for verification"),
      thread.root.anchor ? h("p", { style: styles.meta }, `${thread.root.anchor.frame ? `${VisualReview.frameTitle(thread.root.anchor.frame)} frame` : `${thread.root.anchor.path} · ${thread.root.anchor.side} line ${thread.root.anchor.line}`}${thread.root.commit !== model.commit ? " · earlier revision" : ""}`) : null,
      thread.replies.map((reply) => h("p", { key: reply.id, className: "el-review-prose" }, reply.content)),
      h(
        "div",
        { className: "el-review-discussion-actions", style: styles.row },
        h("span", { style: styles.meta }, thread.resolved ? "Resolved" : "Open"),
        permitted ? h(
          "button",
          {
            type: "button", "data-el-button": "outline", style: styles.button,
            disabled: actionBusy,
            onClick: async () => {
              setActionBusy(true);
              try {
                await publish(reviewEventInput(model, viewer, {
                  thread,
                  action: thread.resolved ? "reopen" : "resolve",
                }));
              } finally {
                setActionBusy(false);
              }
            },
          },
          thread.resolved ? "Reopen" : "Resolve",
        ) : null,
        h("button", { type: "button", style: styles.button, "data-el-button": "link", className: "el-review-quiet", onClick: () => setReplyOpen(true) }, "Reply"),
      ),
      h(CommentForm, {
        fixHead: model.commit, label: "Reply to discussion", visible: replyOpen,
        onCancel: () => setReplyOpen(false),
        onSend: (content) => publish(reviewEventInput(model, viewer, { thread, content })),
      }),
    );
  }

  function highlightMatch(text: string, query: string | false | undefined) {
    if (!query || !text) return text;
    const start = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
    return start < 0 ? text : h(React.Fragment, null, text.slice(0, start), h("mark", null, text.slice(start, start + query.length)), text.slice(start + query.length));
  }
  type DiffRowProps = Readonly<{ drafts?: LineDrafts | undefined; gutter: string; left: DiffLine | null; right: DiffLine | null; file: DiffFile; split: boolean; highlighted?: boolean; query?: string | undefined }> & DiffSide;
  function DiffRow({ drafts, gutter, left, right, file, split, highlighted = false, query, ...side }: DiffRowProps) {
    const { model } = side;
    const oldAnchor: LineAnchor | null = left?.oldLine ? { path: file.path, side: "old", line: left.oldLine } : null;
    const newAnchor: LineAnchor | null = right?.newLine ? { path: file.path, side: "new", line: right.newLine } : null;
    const anchors = [oldAnchor, newAnchor].filter(Boolean);
    const lineLabel = (a: LineAnchor) => `Comment on ${a.path} ${a.side} line ${a.line}`;
    const [anchor, setAnchor] = useState(() => anchors.find(a => a && drafts?.get(lineLabel(a))?.draft) ?? null);
    const [open, setOpen] = useState(Boolean(anchor));
    const threads = model.threads.filter((thread) =>
      thread.root.commit === model.commit && anchors.some((anchor) => sameAnchor(anchor, thread.root.anchor))
    );
    const choose = (value: LineAnchor) => {
      setAnchor(value);
      setOpen(true);
    };
    const oldButton = !model.readOnly && oldAnchor && h("button", { type: "button", className: "el-review-line-action", "aria-label": `Comment on old line ${oldAnchor.line}`, onClick: () => choose(oldAnchor) }, plus());
    const newButton = !model.readOnly && newAnchor && h("button", { type: "button", className: "el-review-line-action", "aria-label": `Comment on new line ${newAnchor.line}`, onClick: () => choose(newAnchor) }, plus());
    return h(
      "div",
      { className: "el-review-line", "data-review-search-active": highlighted ? "true" : undefined },
      split
        ? h(
            "div",
            { style: { display: "grid", gridTemplateColumns: gutter + " minmax(0,1fr) " + gutter + " minmax(0,1fr)", gap: 0, overflowX: "auto" } },
            h("span", { className: "el-review-gutter" }, oldButton, h("span", { className: "el-review-number" }, left?.oldLine ?? "")),
            h("code", { style: styles.code, "data-change": left?.type }, highlightMatch(left?.text ?? "", highlighted && query)),
            h("span", { className: "el-review-gutter" }, newButton, h("span", { className: "el-review-number" }, right?.newLine ?? "")),
            h("code", { style: styles.code, "data-change": right?.type }, highlightMatch(right?.text ?? "", highlighted && query)),
          )
        : h(
            "div",
            { style: { display: "grid", gridTemplateColumns: file.oldPath === null || file.newPath === null ? gutter + " minmax(0,1fr)" : gutter + " " + gutter + " minmax(0,1fr)", gap: 0, overflowX: "auto" } },
            file.oldPath !== null && h("span", { className: "el-review-gutter" }, oldButton, h("span", { className: "el-review-number" }, left?.oldLine ?? right?.oldLine ?? "")),
            file.newPath !== null && h("span", { className: "el-review-gutter" }, newButton, h("span", { className: "el-review-number" }, right?.newLine ?? left?.newLine ?? "")),
            h("code", { style: styles.code, "data-change": (right ?? left)?.type }, highlightMatch((right ?? left)?.text ?? "", highlighted && query)),
          ),
      // A provider's diff has no review discussions (its threads are empty).
      threads.map((thread) => providerSide(side) ? null : h(Discussion, { key: thread.root.id, thread, model: side.model, publish: side.publish })),
      anchor ? h(CommentForm, {
        drafts, key: lineLabel(anchor), label: lineLabel(anchor),
        visible: open,
        onCancel: () => setOpen(false),
        finding: true, destination: model.provider,
        onSend: (content) => providerSide(side) ? side.publish({ action: "comment", content, anchor }) : side.publish(reviewEventInput(side.model, side.model.viewer, { content, anchor })),
      }) : null,
    );
  }

  type FileDiffProps = Readonly<{ drafts?: LineDrafts; file: DiffFile; split: boolean; query?: string | undefined; highlightSourceIndex?: number | null }> & DiffSide;
  function FileDiff({ drafts, file, split, query, highlightSourceIndex = null, ...side }: FileDiffProps) {
    const [expandEmptySide, setExpandEmptySide] = useState(false);
    const oneSide = file.oldPath === null ? "New file · no previous contents" : file.newPath === null ? "Deleted file · no new contents" : null;
    const sideBySide = split && (!oneSide || expandEmptySide);
    // Keep every row aligned, reserving space for the comment control only when it can appear.
    const largest = file.rows.reduce((n, row) => Math.max(n, row.oldLine ?? 0, row.newLine ?? 0), 0);
    const gutter = Math.max(48, String(largest).length * 8 + (side.model.readOnly ? 10 : 30)) + "px";
    const rows: ReactNode[] = [];
    const source = sideBySide ? splitDiffRows(file.rows) : file.rows.map((row) => ({ left: row, right: row }));
    for (let index = 0; index < source.length; index++) {
      const { left, right } = source[index];
      if (left?.type === "hunk") {
        rows.push(h("pre", { key: `h-${index}`, "data-review-search-active": highlightSourceIndex === index ? "true" : undefined,
          style: { ...styles.meta, whiteSpace: "pre-wrap", margin: 0, padding: "8px 12px", background: "var(--neutral-3)", fontSize: "11px" } }, highlightMatch(left.text, highlightSourceIndex === index && query)));
        continue;
      }
      rows.push(h(DiffRow, { drafts, key: index, gutter, left, right, file, ...side, split: sideBySide, query, highlighted: highlightSourceIndex === index }));
    }
    return h("section", { "aria-label": `Diff for ${file.path}`, className: /\.(mdx?|rst|txt|adoc)$/i.test(file.path) ? "el-prose-diff" : undefined, style: { marginTop: "12px", border: "1px solid var(--border)", borderRadius: "0", overflow: "hidden" } },
      oneSide && h("div", { style: styles.row }, h("strong", null, oneSide),
        split && h("button", { type: "button", "data-el-button": "outline", "aria-pressed": expandEmptySide,
          onClick: () => setExpandEmptySide(!expandEmptySide) }, expandEmptySide ? "Show changed side only" : "Show both sides")),
      sideBySide && h("div", { className: "el-review-sides" }, h("span", null, "Base"), h("span", null, "Head")),
      rows);
  }

  function FilePicker({ files, value, onChange }: { files: readonly DiffFile[]; value: string; onChange(path: string): void }) {
    const [filter, setFilter] = useState("");
    const ref = useRef<HTMLDetailsElement>(null);
    // Closes the open picker and returns focus to its summary (the picker is mounted while its controls are used).
    const close = () => { const picker = ref.current; if (picker) { picker.open = false; picker.querySelector("summary")?.focus(); } };
    return h("details", { className:"el-file-picker", ref, onToggle: e => { if (e.currentTarget.open) e.currentTarget.querySelector("input")?.focus(); }, onKeyDown: e => { if(e.key === "Escape") { close(); } } },
      h("summary", { "aria-label":"Changed file" }, decisionIcon("M4 2h5l3 3v9H4zM9 2v4h3"), h("span", { title: value }, value), decisionIcon("M4 6l4 4 4-4")),
      h("div", { className:"el-file-menu" },
        h("input", { type:"search", "aria-label":"Filter changed files", placeholder:"Find a file…", value:filter, onChange:(e: ChangeEvent<HTMLInputElement>)=>setFilter(e.target.value), style:styles.input }),
        h("div", { className:"el-file-options", role:"group", "aria-label":"Changed files" },
          files.filter(f=>f.path.toLowerCase().includes(filter.toLowerCase())).map(f=>h("button", { key:f.path, type:"button", "aria-pressed":f.path===value, onClick:()=>{onChange(f.path);close();} },f.path)),
          !files.some(f=>f.path.toLowerCase().includes(filter.toLowerCase())) ? h("p", {role:"status"},"No matching files.") : null)));
  }
  return { CommentForm, Discussion, FileDiff, FilePicker };
}
export type DiffView = ReturnType<typeof createDiffView>;
