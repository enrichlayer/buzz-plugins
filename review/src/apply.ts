// The Reviews page, its panels and the conversation accessories, on the host's React. One closure, as it was: the
// components share the plugin's context, its React hooks and the review state they read.
import type { Context } from "@buzz/author";
import type { ChangeEvent, FocusEvent, FormEvent, MouseEvent, ReactNode } from "react";
import { bundleVerdict, bundleVerdictInput, parseBundle, type BundleVerdict } from "./bundles";
import { HEX64, REVIEW_PANEL_ROUTE, REVIEW_PROTOCOL, REVIEW_THREAD, THREAD_PANEL, isHex64 } from "./constants";
import { computeDiffIdentity, parseDiff, searchDiff, sha256, splitDiffRows } from "./diff";
import {
  ReviewUnavailable, type ReviewCursor, type ReviewThreadLink, type ReviewRoute, type ScopedReviewFilter, channelTag, discoverReviewPage, markedId, readConfirmedReviews, readFeedMemberHistory, readReviewById,
  readReviewDecisionFeed, resolveReviewThread, reviewRoute, reviewThreadInput, reviewsInThread, threadAuthors, topLevelMessage,
  verifyReviewConversation,
} from "./discovery";
import { byTime, roles, tag, tags } from "./events";
import {
  allowedActors, canResolveThread, inChannel, mergeRequestInput, reviewActors, reviewEventInput, reviewModel, reviewRequestInput, sameAnchor,
} from "./model";
import {
  displayBody, loadReviewDiff, providerCall, providerLinks, providerTarget, reviewFindings,
  type ForgeLink, type ProviderInbox, type ProviderInboxItem, type ProviderReview as ProviderReviewData,
} from "./provider";
import { parseReviewOpen, reviewOpenInput } from "./review-open";
import {
  CHANGE_STATUS_TYPE, SERVICE_CONFIG_TYPE, SERVICE_KEYS, SERVICE_KEY_CHANNEL, SERVICE_ROOT_KEYS, serviceKeyConfig,
  serviceKeyOverride, statusForReview, teamServiceTrust, type ReviewStatus,
} from "./service-keys";
import { markFileViewed, readCheckouts, viewedFiles, writeCheckout } from "./storage";
import { BUZZ_COMPONENT_CSS, REVIEW_CSS, styles } from "./styles";
import type {
  BundleDecisionKind, DiffFile, DiffIdentities, DiffIdentity, DiffLine, EventInput, LineAnchor, Review, ReviewBundle,
  ReadFilter, RelaySession, ReviewDecisionKind, ReviewThread, SignedEvent, ThreadReview, ViewedReview,
} from "./types";
import type { FeedbackAction, FeedbackSubmission, VisualDrafts, VisualFeedback } from "./visual-review/types";
import * as VisualReview from "./visual-review";
import { field, isObject } from "./visual-review/protocol";
import { conversation, navigation, panels, type AccessoryProps, type DecisionFeedProps, type ConversationTarget, type PanelProps, type ReviewChannel } from "./host";

declare function announceVersion(): void;

/** Queues a signed review event; resolves to its id, or null when it was not queued (the page shows why). */
type Publish = (input: EventInput, verification?: Verification) => Promise<string | null>;
/** The review whose coding conversation a message's thread is checked against. */
type Verification = Readonly<{ conversationId: string | null; channelId: string | null }>;
/** A comment for the provider: on a diff line, or a reply in a provider discussion. */
type ProviderComment = Readonly<{ action: "comment"; content: string; anchor?: LineAnchor; thread?: string }>;
/** What the provider panel asks the helper to do: read the review, comment, or resolve or reopen a discussion. */
type ProviderAction =
  | Readonly<{ action: "read" }>
  | ProviderComment
  | Readonly<{ action: "resolve" | "reopen"; thread: string; discussionVersion: string }>;
/** Sends a provider action; resolves true once the provider confirms it. */
type ProviderPublish = (input?: ProviderAction) => Promise<boolean>;

/** The model a diff is drawn for: a review (with its discussions), or a provider's read-only or writable change. */
type ReviewDiffModel = ViewedReview & Readonly<{ provider?: undefined; readOnly?: undefined }>;
type ProviderDiffModel = Readonly<{ threads: readonly ReviewThread[]; provider: string; readOnly: boolean; commit?: undefined; viewer?: undefined }>;
/** A diff's model with the way its comments are sent. */
type DiffSide = Readonly<{ model: ReviewDiffModel; publish: Publish }> | Readonly<{ model: ProviderDiffModel; publish: ProviderPublish }>;
/** The session's outbox, for a send that has no other check: a session that cannot write does not accept messages. */
const writableOutbox = (session: RelaySession) => {
  if (!session.outbox) throw new Error("This relay does not accept stock Buzz review messages.");
  return session.outbox;
};
/** A repository's remembered checkout directory (writeCheckout stores only strings). */
const checkoutDirectory = (value: unknown) => typeof value === "string" ? value : "";
/** A loading error's diagnostic (loadLocalDiff puts the checkout's own output in `detail`). */
const errorDetail = (error: unknown) => {
  const detail = field(error, "detail");
  return typeof detail === "string" ? detail : undefined;
};

/** An error's message, as the page shows it (everything this page catches is an Error; anything else is shown as text). */
const errorMessage = (cause: unknown) => cause instanceof Error ? cause.message : String(cause);
/** Whether the diff is a provider's (its model names the provider). */
const providerSide = (side: DiffSide): side is Extract<DiffSide, { model: ProviderDiffModel }> => Boolean(side.model.provider);

const PAGE_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M7 12h4m-2-2v4m5-2h4"/></svg>');

export function apply(ctx: Context) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  const { useCallback, useEffect, useRef, useState } = React;
  function useReviewStyles() {
    useEffect(() => {
      const style = document.createElement("style");
      style.textContent = REVIEW_CSS + VisualReview.visualReviewStyles + BUZZ_COMPONENT_CSS;
      document.head.appendChild(style);
      return () => style.remove();
    }, []);
  }
  const { useVisualReviewDocument, VisualReviewTab } = VisualReview.createVisualReview<ReviewThread>(React);
  const plus = () => h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true }, h("path", { d: "M8 3v10M3 8h10", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" }));

  function connectionSnapshot() {
    return useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
  }
  const useSyncExternalStore = React.useSyncExternalStore;

  type CommentFormProps = Readonly<{
    destination?: string | undefined;
    finding?: boolean;
    fixHead?: string | null;
    label: string;
    visible: boolean;
    onCancel(): void;
    /** Sends the comment; a truthy result clears the form. */
    onSend(content: string): Promise<unknown>;
  }>;
  function CommentForm({ destination, finding, fixHead, label, visible, onCancel, onSend }: CommentFormProps) {
    const [draft, setDraft] = useState("");
    const [prefix, setPrefix] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    async function submit(event: FormEvent) {
      event.preventDefault();
      if (!draft.trim() || busy) return;
      setBusy(true);
      setError("");
      try {
        if (await onSend(prefix + draft)) {
          setPrefix("");
          setDraft("");
          onCancel();
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The comment could not be queued.");
      } finally {
        setBusy(false);
      }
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
  type DiffRowProps = Readonly<{ left: DiffLine | null; right: DiffLine | null; file: DiffFile; split: boolean; highlighted?: boolean; query?: string | undefined }> & DiffSide;
  function DiffRow({ left, right, file, split, highlighted = false, query, ...side }: DiffRowProps) {
    const { model } = side;
    const [anchor, setAnchor] = useState<LineAnchor | null>(null);
    const [open, setOpen] = useState(false);
    const oldAnchor: LineAnchor | null = left?.oldLine ? { path: file.path, side: "old", line: left.oldLine } : null;
    const newAnchor: LineAnchor | null = right?.newLine ? { path: file.path, side: "new", line: right.newLine } : null;
    const anchors = [oldAnchor, newAnchor].filter(Boolean);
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
            { style: { display: "grid", gridTemplateColumns: "48px minmax(0,1fr) 48px minmax(0,1fr)", gap: 0, overflowX: "auto" } },
            h("span", { className: "el-review-gutter" }, oldButton, h("span", { className: "el-review-number" }, left?.oldLine ?? "")),
            h("code", { style: styles.code, "data-change": left?.type }, highlightMatch(left?.text ?? "", highlighted && query)),
            h("span", { className: "el-review-gutter" }, newButton, h("span", { className: "el-review-number" }, right?.newLine ?? "")),
            h("code", { style: styles.code, "data-change": right?.type }, highlightMatch(right?.text ?? "", highlighted && query)),
          )
        : h(
            "div",
            { style: { display: "grid", gridTemplateColumns: file.oldPath === null || file.newPath === null ? "48px minmax(0,1fr)" : "48px 48px minmax(0,1fr)", gap: 0, overflowX: "auto" } },
            file.oldPath !== null && h("span", { className: "el-review-gutter" }, oldButton, h("span", { className: "el-review-number" }, left?.oldLine ?? right?.oldLine ?? "")),
            file.newPath !== null && h("span", { className: "el-review-gutter" }, newButton, h("span", { className: "el-review-number" }, right?.newLine ?? left?.newLine ?? "")),
            h("code", { style: styles.code, "data-change": (right ?? left)?.type }, highlightMatch((right ?? left)?.text ?? "", highlighted && query)),
          ),
      // A provider's diff has no review discussions (its threads are empty).
      threads.map((thread) => providerSide(side) ? null : h(Discussion, { key: thread.root.id, thread, model: side.model, publish: side.publish })),
      anchor ? h(CommentForm, {
        label: `Comment on ${anchor.path} ${anchor.side} line ${anchor.line}`,
        visible: open,
        onCancel: () => setOpen(false),
        finding: true, destination: model.provider,
        onSend: (content) => providerSide(side) ? side.publish({ action: "comment", content, anchor }) : side.publish(reviewEventInput(side.model, side.model.viewer, { content, anchor })),
      }) : null,
    );
  }

  type FileDiffProps = Readonly<{ file: DiffFile; split: boolean; query?: string | undefined; highlightSourceIndex?: number | null }> & DiffSide;
  function FileDiff({ file, split, query, highlightSourceIndex = null, ...side }: FileDiffProps) {
    const [expandEmptySide, setExpandEmptySide] = useState(false);
    const oneSide = file.oldPath === null ? "New file · no previous contents" : file.newPath === null ? "Deleted file · no new contents" : null;
    const sideBySide = split && (!oneSide || expandEmptySide);
    const rows: ReactNode[] = [];
    const source = sideBySide ? splitDiffRows(file.rows) : file.rows.map((row) => ({ left: row, right: row }));
    for (let index = 0; index < source.length; index++) {
      const { left, right } = source[index];
      if (left?.type === "hunk") {
        rows.push(h("pre", { key: `h-${index}`, "data-review-search-active": highlightSourceIndex === index ? "true" : undefined,
          style: { ...styles.meta, whiteSpace: "pre-wrap", margin: 0, padding: "8px 12px", background: "var(--neutral-3)", fontSize: "11px" } }, highlightMatch(left.text, highlightSourceIndex === index && query)));
        continue;
      }
      rows.push(h(DiffRow, { key: index, left, right, file, ...side, split: sideBySide, query, highlighted: highlightSourceIndex === index }));
    }
    return h("section", { "aria-label": `Diff for ${file.path}`, style: { marginTop: "12px", border: "1px solid var(--border)", borderRadius: "0", overflow: "hidden" } },
      oneSide && h("div", { style: styles.row }, h("strong", null, oneSide),
        split && h("button", { type: "button", "data-el-button": "outline", "aria-pressed": expandEmptySide,
          onClick: () => setExpandEmptySide(!expandEmptySide) }, expandEmptySide ? "Show changed side only" : "Show both sides")),
      sideBySide && h("div", { className: "el-review-sides" }, h("span", null, "Base"), h("span", null, "Head")),
      rows);
  }

  const decisionIcon = (d: string) => h("svg", { width:16, height:16, viewBox:"0 0 16 16", fill:"none", "aria-hidden":true }, h("path", {d, stroke:"currentColor", strokeWidth:1.6, strokeLinecap:"round", strokeLinejoin:"round"}));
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

  type DecisionProps = Readonly<{
    model: ViewedReview;
    publish: Publish;
    diffIdentity: DiffIdentity | null;
    diffLoaded: boolean;
    status: ReviewStatus | null;
    configured: boolean;
    frameNotice?: string | null;
  }>;
  function Decision({ model, publish, diffIdentity, diffLoaded, status, configured, frameNotice = null }: DecisionProps) {
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const trusted = reviewActors(model).has(model.viewer?.toLowerCase());
    if (!trusted) return h("p", { style: styles.meta }, "You are not a requested reviewer for this change. You can comment, but cannot submit a trusted verdict.");
    async function decide(decision: ReviewDecisionKind) {
      if (busy) return;
      if (decision === "changes-requested" && !draft.trim()) {
        setError("Explain the changes you are requesting.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const content = draft.trim() || "Approved these changes.";
        const sent = await publish(reviewEventInput(model, model.viewer, { content, decision, diffIdentity }));
        if (sent) setDraft("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The review decision could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    const reportedAt = status && Number.isFinite(status.createdAt) ? new Date(status.createdAt * 1000) : null;
    return h(
      "section",
      { "aria-label": "Submit review decision", "data-head-decision": "", tabIndex: -1, style: { display: "grid", gap: "8px", margin: "24px 0 0", paddingTop: "16px", borderTop: "1px solid var(--border)", maxWidth: "680px" } },
      h("h2", { "data-el-section-title": "" }, "Your review decision"),
      h("div", { className: "el-review-decision-facts" },
        h("details", null,
          h("summary", { title: "Show full head revision" }, `Head ${model.commit.slice(0, 12)}`),
          h("code", { className: "el-review-head" }, model.commit)),
        h("span", null, model.owner === model.viewer?.toLowerCase() ? "Your role: repository owner" : "Your role: requested reviewer"),
        h("div", { className: "el-review-decision-evidence" },
          h("p", { style: styles.meta }, configured
            ? status && !status.stale ? `CI for this head: ${status.ci.state}.`
              : status ? `Latest CI is for a different head (${status.headSha.slice(0, 12)}). No CI reported for this head.` : "No CI run for this head."
            : "CI reporting is not configured.",
            configured && reportedAt && Number.isFinite(reportedAt.getTime())
              ? h("time", { dateTime: reportedAt.toISOString() }, ` Reported ${reportedAt.toLocaleString()}.`)
              : null),
          h("p", { style: styles.meta }, diffLoaded ? "Diff loaded for this head." : "Diff has not been loaded for this head.")),
        h("p", { style: styles.meta }, "Your verdict records a review of this head. Merging is a separate action.")),
      h("label", { style: { display: "grid", gap: "8px", fontWeight: 600 } }, "Review summary", h("textarea", { rows: 3, maxLength: 60_000, value: draft, disabled: busy, onInput: (event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value), "aria-label": "Review summary", "aria-describedby": "review-summary-help", placeholder: "Share your review…", className: "el-review-summary", style: { fontWeight: 400 } })),
      h("p", { id: "review-summary-help", style: { ...styles.meta, margin: "0 0 4px" } }, "Optional for approval. Required when requesting changes."),
      error ? h("p", { role: "alert" }, error) : null,
      h(
        "div",
        { style: styles.row },
        h("button", { type: "button", disabled: busy, className: "el-decision-action el-approve", "data-el-button": "primary", style: styles.button, onClick: () => decide("approval") }, decisionIcon("M3 8l3 3 7-7"), "Approve this head"),
        h("button", { type: "button", disabled: busy, className: "el-decision-action el-request", "data-el-button": "destructive", style: styles.button, onClick: () => decide("changes-requested") }, decisionIcon("M3 6h7a3 3 0 010 6H8M3 6l3-3M3 6l3 3"), "Request changes"),
        frameNotice ? h("p", { role: "status", className: "el-visual-notice" }, frameNotice) : null,
      ),
    );
  }

  function ReviewRequest({ model, publish }: { model: ViewedReview; publish: Publish }) {
    const [value, setValue] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    if (!allowedActors(model).has(model.viewer?.toLowerCase())) return null;
    async function submit(event: FormEvent) {
      event.preventDefault();
      if (busy) return;
      setBusy(true);
      setError("");
      try {
        const input = reviewRequestInput(model, model.viewer, value.split(/[\s,]+/).filter(Boolean));
        if (await publish(input)) setValue("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The review request could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    return h("form", { onSubmit: submit, className: "el-review-request", style: styles.row },
      h("input", { "aria-label": "Reviewer public keys", value, required: true, disabled: busy,
        placeholder: "Request reviewer · 64-character public key", onInput: (event: ChangeEvent<HTMLInputElement>) => setValue(event.target.value),
        style: { ...styles.input, flex: "1 1 24rem" } }),
      h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: busy || !value.trim() },
        busy ? "Requesting…" : "Request review"),
      error ? h("span", { role: "alert" }, error) : null);
  }

  type BundleDecisionProps = Readonly<{
    bundle: ReviewBundle;
    members: readonly Review[];
    model: ViewedReview;
    publish: Publish;
    currentIdentity: DiffIdentity | null;
    adapter: string;
    directory: string;
    localSource: boolean;
    onIdentities(identities: DiffIdentities): void;
  }>;
  function BundleDecision({ bundle, members, model, publish, currentIdentity, adapter, directory, localSource, onIdentities }: BundleDecisionProps) {
    const summaryHelp = React.useId();
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const trusted = members.every((member) => reviewActors(member).has(model.viewer?.toLowerCase()));
    if (!trusted) return h("p", { style: styles.meta }, "A bundle verdict requires a reviewer of every member.");
    async function decide(decision: BundleDecisionKind) {
      if (busy || !draft.trim()) {
        if (!draft.trim()) setError("Write a bundle verdict summary first.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        if (members.length > 20) throw new Error("Bundle verdicts are limited to 20 members at a time.");
        const identities: Record<string, DiffIdentity> = {};
        for (const member of members) {
          if (member.id === model.id && currentIdentity) identities[member.id] = currentIdentity;
          else {
            const patch = await loadReviewDiff(ctx.host, { ...member, viewer: model.viewer }, { hosted: member.cloneUrls.length > 0 && !localSource, adapter, directory });
            identities[member.id] = await computeDiffIdentity(ctx.host, patch.diff);
          }
        }
        onIdentities(identities);
        const input = bundleVerdictInput(bundle, members, model.viewer, decision, draft, identities);
        if (await publish(input, { ...model, conversationId: members[0].conversationId })) setDraft("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The bundle verdict could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    return h("div", { className: "el-bundle-decision" },
      h("label", { className: "el-review-field" }, "Bundle verdict summary",
        h("textarea", { rows: 2, maxLength: 60_000, value: draft, disabled: busy, required: true,
          "aria-describedby": summaryHelp, className: "el-review-summary",
          onInput: (event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value) })),
      h("p", { id: summaryHelp, style: { ...styles.meta, margin: 0 } },
        "A summary is required for both actions. Your decision applies to every listed revision."),
      error ? h("p", { role: "alert" }, error) : null,
      h("div", { style: styles.row },
        h("button", { type: "button", className: "el-approve", "data-el-button": "primary", style: styles.button,
          disabled: busy || !draft.trim(), onClick: () => void decide("bundle-approval") }, busy ? "Queueing…" : "Approve bundle"),
        h("button", { type: "button", className: "el-request", "data-el-button": "outline", style: styles.button,
          disabled: busy || !draft.trim(), onClick: () => void decide("bundle-changes-requested") }, "Request bundle changes")));
  }

  const EMPTY_ARTIFACT_EVENTS: readonly SignedEvent[] = Object.freeze([]);
  // Also stands in for a channel list where a session has none (ReviewDecisionFeed), so it says it has no channels.
  const EMPTY_ARTIFACT_SNAPSHOT: Readonly<{ status: "unsupported"; events: readonly SignedEvent[]; channels?: undefined }> =
    Object.freeze({ status: "unsupported", events: EMPTY_ARTIFACT_EVENTS });
  const emptyArtifactSnapshot = () => EMPTY_ARTIFACT_SNAPSHOT;
  const noopArtifactSubscribe = () => () => {};
  const EMPTY_SERVICE_KEYS: ServiceTrust = Object.freeze({ development: false, servicePubkeys: new Set<string>() });

  function useArtifactEvents(session: RelaySession | null, channelId: string | null | undefined, type: string) {
    const view = React.useMemo(() => {
      if (!session?.artifacts?.sync || !channelId) return null;
      return session.artifacts.sync({ artifact: "current", kinds: [45010], "#h": [channelId], "#type": [type] });
    }, [session, channelId, type]);
    useEffect(() => () => view?.dispose(), [view]);
    const snapshot = useSyncExternalStore<Readonly<{ status: string; events: readonly SignedEvent[] }>>(
      view ? view.subscribe : noopArtifactSubscribe,
      view ? view.snapshot : emptyArtifactSnapshot,
      view ? view.snapshot : emptyArtifactSnapshot,
    );
    const [fallback, setFallback] = useState(EMPTY_ARTIFACT_EVENTS);
    useEffect(() => {
      if (!session || !channelId || snapshot.status !== "unsupported") return;
      let live = true;
      const read = async () => {
        try {
          const events = await readConfirmedReviews(session, [{ kinds: [45010], "#h": [channelId], "#type": [type], artifact: "current", limit: 500 }]);
          if (live) setFallback(events);
        } catch { /* No status is better than an invented status. */ }
      };
      void read();
      const stop = session.artifacts?.follow?.([channelId], (events) => {
        if (events.some((event) => tag(event, "type") === type)) void read();
      });
      return () => { live = false; stop?.(); };
    }, [session, channelId, type, snapshot.status]);
    return snapshot.status === "unsupported" ? fallback : snapshot.events;
  }

  // Service keys are read by their shipped root author, so trust does not depend
  // on knowing which channel the team published them in. A finite read is enough:
  // keys rotate rarely, and only a root-signed revision can ever be trusted.
  function useAuthoredServiceKeys(session: RelaySession | null, authors: readonly string[] | null | undefined, type: string) {
    const key = (authors ?? []).join(",");
    const [events, setEvents] = useState(EMPTY_ARTIFACT_EVENTS);
    useEffect(() => {
      if (!session || !key) { setEvents(EMPTY_ARTIFACT_EVENTS); return undefined; }
      let live = true;
      const read = async () => {
        try {
          const found = await readConfirmedReviews(session, [{ kinds: [45010], authors: key.split(","), limit: 50 }]);
          if (live) setEvents(Object.freeze((found ?? []).filter((event) => tag(event, "type") === type)));
        } catch {
          if (live) setEvents(EMPTY_ARTIFACT_EVENTS);
        }
      };
      void read();
      return () => { live = false; };
    }, [session, key, type]);
    return events;
  }

  /** The service keys this page trusts, and whether they come from this device's development override. */
  type ServiceTrust = Readonly<{ development: boolean; servicePubkeys: ReadonlySet<string> }>;
  function useServiceKeys(session: RelaySession | null): ServiceTrust {
    const override = React.useMemo(() => serviceKeyOverride(localStorage), []);
    const channelId = override?.channelId ?? SERVICE_KEY_CHANNEL ?? "";
    const channelEvents = useArtifactEvents(session, channelId, SERVICE_CONFIG_TYPE);
    const authoredEvents = useAuthoredServiceKeys(session, SERVICE_KEY_CHANNEL === null ? SERVICE_ROOT_KEYS : [], SERVICE_CONFIG_TYPE);
    const events = override?.channelId ? channelEvents : SERVICE_KEY_CHANNEL === null ? authoredEvents : channelEvents;
    return React.useMemo(() => {
      // A development override names keys directly; an artifact, when present,
      // is still checked against the roots that override declares.
      if (override) {
        const current = events.map((event) => serviceKeyConfig(event, override.rootPubkeys))
          .filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt)[0];
        return { development: true, servicePubkeys: new Set(current?.servicePubkeys ?? override.servicePubkeys) };
      }
      const team = teamServiceTrust(events, SERVICE_ROOT_KEYS, SERVICE_KEYS);
      if (!team || team.size === 0) return EMPTY_SERVICE_KEYS;
      return { development: false, servicePubkeys: team };
    }, [events, override]);
  }

  // A per-device override replaces the team's trusted service keys.
  function DevelopmentKeysNotice() {
    return h("p", { role: "status", className: "el-review-notice", "data-development-keys": "" },
      "Development service keys are set on this device. CI and merge status shown here is not checked against the team's trusted keys.");
  }

  function ChangeStatusPanel({ status, model, publish, configured }: { status: ReviewStatus | null; model: ViewedReview; publish: Publish; configured: boolean }) {
    const [busy, setBusy] = useState(false);
    if (!configured) return null;
    if (!status) return h("p", { role: "status", className: "el-review-notice" }, "No CI run for this head.");
    const running = new Set(["would_execute", "executed"]);
    const failed = new Set(["failed", "refused"]);
    const passed = status.ci.tasks.filter((task) => task.state === "passed").length;
    const active = status.ci.tasks.filter((task) => running.has(task.state)).length;
    const failures = status.ci.tasks.filter((task) => failed.has(task.state)).length;
    const requestVoid = status.merge.requestHeadSha && status.merge.requestHeadSha !== model.commit;
    return h("section", { "aria-label": "CI and merge status", className: "el-review-notice" },
      h("div", { style: styles.row },
        h("strong", { "data-ci-state": status.ci.state }, status.stale ? `CI ${status.ci.state} · stale head` : `CI ${status.ci.state}`),
        status.ci.runId ? h("span", { style: styles.meta }, `Run ${status.ci.runId}`) : null,
        h("span", { style: styles.meta }, `Head ${status.headSha.slice(0, 12)}`)),
      status.ci.tasks.length ? h("p", { role: "status", style: styles.meta }, `${passed} passed · ${active} running · ${failures} failed · ${status.ci.tasks.length} total`) : null,
      status.ci.tasks.length ? h("div", { role: "table", "aria-label": "Pipeline tasks" }, status.ci.tasks.map((task) => {
        const start = task.startedAt ? Date.parse(task.startedAt) : NaN;
        const end = task.endedAt ? Date.parse(task.endedAt) : NaN;
        const duration = Number.isFinite(start) && Number.isFinite(end) && end >= start ? `${Math.round((end - start) / 1000)}s` : null;
        return h("div", { role: "row", key: task.name, style: { padding: "6px 0", borderTop: "1px solid var(--border)" } },
          h("div", { role: "cell" }, h("strong", null, task.name), " · ", task.state,
            task.reusedFrom ? ` · reused from ${task.reusedFrom}` : "", duration ? ` · ${duration}` : ""),
          task.detail ? h("p", { style: styles.meta }, task.detail) : null,
          task.logExcerpt ? h("pre", null, task.logExcerpt) : null,
          task.logUrl ? h("a", { href: task.logUrl, target: "_blank", rel: "noreferrer" }, "Full logs") : null);
      })) : null,
      status.gates.length ? h("ul", { "aria-label": "Merge gates" }, status.gates.map((gate) =>
        h("li", { key: gate.id, "data-gate-state": gate.state }, `${gate.id}: ${gate.state} · ${gate.reason}`))) : null,
      status.merge.state !== "none" ? h("p", { role: status.merge.state === "refused" ? "alert" : "status" },
        requestVoid ? "Merge request void: the review head changed." :
          status.merge.state === "merged" ? `Merged${status.merge.mergeSha ? ` at ${status.merge.mergeSha}` : ""}` :
            status.merge.state === "refused" ? `Merge refused: ${status.merge.reason}` :
              `Merge requested${status.merge.requestedBy ? ` by ${status.merge.requestedBy.slice(0, 8)}…` : ""}`) : null,
      h("button", { type: "button", "data-el-button": "outline", style: styles.button, disabled: busy,
        onClick: async () => {
          setBusy(true);
          try { await publish(mergeRequestInput(model, model.viewer)); } finally { setBusy(false); }
        } }, busy ? "Queueing…" : "Request merge"),
      h("span", { style: styles.meta }, " The service re-checks authority and gates. A queued request is not a merge."));
  }

  /** A review workspace: the review root it shows and where it was opened from. */
  type WorkspaceProps = Readonly<{
    root: SignedEvent;
    session: RelaySession;
    scope: string | undefined;
    onBack(): void;
    onOpenMember(root: SignedEvent): void;
    servicePubkeys: ReadonlySet<string>;
    developmentKeys: boolean;
    statusEvents: readonly SignedEvent[];
    initialView?: "changes" | "visual";
    threadId?: string | null;
    backLabel?: string;
    publishUnavailable?: boolean;
  }>;
  /** What the workspace has read: the review, its bundle and the events behind them, or why reading failed. */
  type WorkspaceSnapshot = Readonly<{
    status: "loading" | "refreshing" | "ready" | "error";
    model?: Review;
    members?: readonly Review[];
    verdicts?: readonly BundleVerdict[];
    related?: readonly SignedEvent[];
    viewer?: string | undefined;
    message?: string;
  }> & (
    // A bundle is read with its verdicts.
    | Readonly<{ bundle?: null; verdictEvents?: readonly SignedEvent[] }>
    | Readonly<{ bundle: ReviewBundle; verdictEvents: readonly SignedEvent[] }>
  );
  /** The diff as loaded: idle, loading, its files and text, or why it failed. */
  type DiffState = Readonly<{
    status: "idle" | "loading" | "ready" | "error";
    files: DiffFile[];
    raw?: string;
    head?: string;
    label?: string;
    message?: string;
    detail?: string | undefined;
  }>;
  function Workspace({ root, session, scope, onBack, onOpenMember, servicePubkeys, developmentKeys, statusEvents, initialView = "changes", threadId = null, backLabel = "All reviews", publishUnavailable = false }: WorkspaceProps) {
    const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>({ status: "loading" });
    const generation = useRef(0);
    const [notice, setNotice] = useState("");
    const [split, setSplit] = useState(() => {
      try { return localStorage.getItem("enrichlayer.review.diff-layout.v1") === "split"; }
      catch { return false; }
    });
    const workspaceRef = useRef<HTMLElement>(null);
    const [adapter, setAdapter] = useState("jj");
    const [directory, setDirectory] = useState(() => checkoutDirectory(readCheckouts()[String(tag(root, "a"))]));
    const [editingCheckout, setEditingCheckout] = useState(false);
    const [localSource, setLocalSource] = useState(false);
    const [diff, setDiff] = useState<DiffState>({ status: "idle", files: [] });
    const [diffIdentity, setDiffIdentity] = useState<DiffIdentity | null>(null);
    const [bundleIdentities, setBundleIdentities] = useState<DiffIdentities>({});
    const [filePath, setFilePath] = useState("");
    const diffGeneration = useRef(0);
    const diffAbort = useRef<AbortController | null>(null);

    const load = useCallback(async () => {
      const current = ++generation.current;
      setSnapshot((previous) => ({ ...previous, status: previous.model ? "refreshing" : "loading" }));
      try {
        const related = await readConfirmedReviews(session, [
          { kinds: [1], "#e": [root.id], limit: 500 },
          ...(root.tags.some((value) => value[0] === "h")
            ? [{ kinds: [9], "#e": [root.id], "#h": [tag(root, "h")], limit: 500 }] satisfies ScopedReviewFilter[]
            : []),
          { kinds: [1619, 1630, 1631, 1632, 1633], "#E": [root.id], limit: 100 },
          { kinds: [1619, 1630, 1631, 1632, 1633], "#e": [root.id], limit: 100 },
        ]);
        const model = reviewModel(root, related);
        let bundle: ReviewBundle | null = null;
        let members: Review[] = [];
        let verdicts: BundleVerdict[] = [];
        let allRelated = related;
        let verdictEvents: readonly SignedEvent[] = [];
        const bundleEvent = related.map(parseBundle).find((value) => value?.memberIds.includes(model.id));
        if (bundleEvent) {
          const extra = await readConfirmedReviews(session, [
            { ids: bundleEvent.memberIds, kinds: [1618], limit: bundleEvent.memberIds.length },
            { kinds: [1619, 1630, 1631, 1632, 1633], "#E": bundleEvent.memberIds, limit: 100 },
            { kinds: [1619, 1630, 1631, 1632, 1633], "#e": bundleEvent.memberIds, limit: 100 },
            { kinds: [1], "#e": bundleEvent.memberIds, limit: 500 },
            { kinds: [9], "#e": bundleEvent.memberIds, "#h": [model.channelId], limit: 500 },
            { kinds: [1], "#e": [bundleEvent.id], limit: 100 },
            { kinds: [9], "#e": [bundleEvent.id], "#h": [model.channelId], limit: 100 },
          ]);
          const memberEvents = [...new Map([...related, ...extra].map((event) => [event.id, event])).values()];
          const roots = new Map(extra.filter((event) => event.kind === 1618).map((event) => [event.id.toLowerCase(), event]));
          bundle = bundleEvent;
          members = bundle.memberIds.map((id) => {
            const memberRoot = roots.get(id);
            if (!memberRoot) throw new Error(`Bundle member ${id.slice(0, 8)} is unavailable.`);
            return reviewModel(memberRoot, memberEvents);
          });
          verdicts = extra.map((event) => bundleVerdict(event, bundle, members)).filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
          allRelated = memberEvents;
          verdictEvents = extra;
        }
        if (generation.current !== current) return;
        setSnapshot({ status: "ready", model, bundle, members, verdicts,
          related: allRelated, verdictEvents, viewer: session.viewer });
      } catch (error) {
        if (generation.current === current) {
          setSnapshot((previous) => ({ ...previous, status: "error", message: error instanceof Error ? error.message : String(error) }));
        }
      }
    }, [root, session]);
    useEffect(() => { void load(); }, [load]);

    const members = React.useMemo(() => (snapshot.members ?? []).map((member) =>
      reviewModel(member.root, snapshot.related ?? [], bundleIdentities[member.id] ?? null)
    ), [snapshot.members, snapshot.related, bundleIdentities]);
    const model = React.useMemo(() => {
      if (!snapshot.model) return null;
      const selected = members.find((member) => member.id === snapshot.model?.id);
      return { ...(selected ?? reviewModel(root, snapshot.related ?? [], diffIdentity)), viewer: session.viewer };
    }, [snapshot.model, snapshot.related, members, root, diffIdentity, session.viewer]);
    useEffect(() => {
      ++diffGeneration.current;
      diffAbort.current?.abort();
      setEditingCheckout(false);
      setDiff({ status: "idle", files: [] });
      setDiffIdentity(null);
      setBundleIdentities({});
      setFilePath("");
      setNotice("");
    }, [root.id, model?.commit]);
    // A review that names a hosted repository shows its diff without being asked.
    const hasHosted = (model?.cloneUrls.length ?? 0) > 0;
    const useHosted = hasHosted && !localSource;
    useEffect(() => {
      if (useHosted) void readDiff();
      // Choosing the local checkout drops a hosted load still under way.
      return () => {
        ++diffGeneration.current;
        diffAbort.current?.abort();
        setDiff((previous) => (previous.status === "loading" ? { status: "idle", files: [] } : previous));
      };
    }, [root.id, model?.commit, model?.mergeBase, useHosted]);

    async function publish(input: EventInput, verification?: Verification): Promise<string | null> {
      // Controls that publish are drawn only with a review, so there is always one here.
      if (!model) return null;
      setNotice("");
      try {
        if (publishUnavailable) throw new Error("The linked review thread is unavailable. Check the thread before posting.");
        // A session that cannot write (no outbox) is a relay that does not accept review messages.
        if (!session.outbox?.supports(9)) throw new Error("This relay does not accept stock Buzz review messages.");
        if (threadId) {
          const current = await resolveReviewThread(session, root, servicePubkeys);
          if (ctx.relay.snapshot().session !== session) throw new Error("This review session changed. Reopen it before posting.");
          if (current.anchor?.id !== threadId) throw new Error("This thread no longer matches the selected review. Reopen it from Reviews.");
          if (current.model.commit !== model.commit) throw new Error("The review head changed. Refresh the review before posting.");
          input = { ...input, tags: [...input.tags.filter((entry) => entry[0] !== "e" || !["root", "reply"].includes(entry[3])),
            ["e", threadId, "", "root"], ["e", threadId, "", "reply"]] };
        } else await verifyReviewConversation(session, verification ?? model);
        const id = await session.outbox.send(input);
        setNotice(`Signed event ${id.slice(0, 12)} queued. Refresh does not prove relay acceptance.`);
        await load();
        return id;
      } catch (error) {
        setNotice("");
        setSnapshot((previous) => ({ ...previous, status: "error", message: error instanceof Error ? error.message : String(error) }));
        return null;
      }
    }

    async function readDiff() {
      if (!model) return;
      const current = ++diffGeneration.current;
      diffAbort.current?.abort();
      const controller = new AbortController();
      diffAbort.current = controller;
      setDiff({ status: "loading", files: [] });
      setDiffIdentity(null);
      try {
        const loaded = await loadReviewDiff(ctx.host, model, { hosted: useHosted, adapter, directory, signal: controller.signal });
        const content = loaded.diff;
        const files = parseDiff(content);
        const identity = await computeDiffIdentity(ctx.host, content, controller.signal);
        if (diffGeneration.current !== current) return;
        setDiffIdentity(identity);
        setBundleIdentities((previous) => ({ ...previous, [model.id]: identity }));
        if (!useHosted) writeCheckout(model.repoAddress, directory);
        setDiff({ status: "ready", files, raw: content, head: model.commit, label: loaded.label });
        setEditingCheckout(false);
        setFilePath((currentPath) => files.some((file) => file.path === currentPath) ? currentPath : files[0]?.path ?? "");
      } catch (error) {
        if (diffGeneration.current === current) setDiff({ status: "error", message: error instanceof Error ? error.message : String(error), detail: errorDetail(error), files: [] });
      } finally {
        if (diffAbort.current === controller) diffAbort.current = null;
      }
    }
    useEffect(() => () => diffAbort.current?.abort(), []);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchIndex, setSearchIndex] = useState(0);
    const [viewedDigest, setViewedDigest] = useState("");
    const [viewed, setViewed] = useState(new Set());
    const viewedScope = `${scope ?? session.scope ?? session.viewer}:${model?.repoAddress ?? ""}:${root.id}:${model?.commit ?? ""}`;
    useEffect(() => {
      let live = true;
      setViewed(new Set());
      setViewedDigest("");
      if (!diff.raw) return;
      sha256(diff.raw).then((digest) => {
        if (!live) return;
        setViewedDigest(digest);
        setViewed(viewedFiles(localStorage, viewedScope, digest));
      }).catch(() => {});
      return () => { live = false; };
    }, [diff.raw, viewedScope]);
    const search = React.useMemo(
      () => searchDiff(diff.files, searchQuery, split, 200, true),
      [diff.files, searchQuery, split],
    );
    useEffect(() => setSearchIndex(0), [searchQuery, diff.raw]);
    function chooseLayout(next: boolean) {
      if (next === split) return;
      const current = search.matches[searchIndex];
      if (current) {
        const alternate = searchDiff(diff.files, searchQuery, next, 200, true);
        const same = alternate.matches.findIndex((item) => item.filePath === current.filePath && item.rows.some((row) => current.rows.includes(row)));
        setSearchIndex(Math.max(0, same));
      }
      setSplit(next);
      try { localStorage.setItem("enrichlayer.review.diff-layout.v1", next ? "split" : "unified"); } catch { /* Optional layout preference. */ }
    }
    useEffect(() => {
      if (!search.matches.length) return;
      const index = Math.min(searchIndex, search.matches.length - 1);
      setFilePath(search.matches[index].filePath);
    }, [search, searchIndex]);
    useEffect(() => {
      const active = workspaceRef.current?.querySelector("[data-review-search-active='true']");
      const visibleMatch = active?.querySelector("mark") ?? active;
      visibleMatch?.scrollIntoView?.({ block: "center", inline: "nearest" });
    }, [filePath, searchIndex, searchQuery, split]);
    // the latest trusted visual review run and per-frame decisions.
    const [view, setView] = useState(initialView);
    const frameDrafts = React.useMemo((): VisualDrafts => new Map(), [session, scope, model?.id, model?.commit]);
    const [jump, setJump] = useState<string | null>(null);
    useEffect(() => {
      const page = workspaceRef.current;
      const nav = page?.querySelector<HTMLElement>(".el-review-overview");
      // The overview is inside the page, so a page is there whenever the overview is.
      if (!page || !nav || typeof ResizeObserver !== "function") return undefined;
      const measure = () => page.style.setProperty("--el-review-overview-height", nav.offsetHeight + "px");
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(nav);
      return () => observer.disconnect();
    }, [model?.id]);
    useEffect(() => {
      if (!jump) return;
      const target = workspaceRef.current?.querySelector<HTMLElement>(jump);
      if (target) { target.focus({ preventScroll: true }); target.scrollIntoView?.({ block: "center" }); }
      setJump(null);
    }, [jump, view]);
    const visualIdentity = diff.status === "ready" && diff.head === model?.commit ? diffIdentity : null;
    const visualMessages = React.useMemo(() => model ? VisualReview.visualReviewMessages(snapshot.related ?? [], model,
      VisualReview.visualReviewSigners(model, servicePubkeys)) : [], [snapshot.related, model, servicePubkeys]);
    const visualSelection = React.useMemo(() => model ? VisualReview.selectVisualReview(visualMessages, model.commit) : null,
      [visualMessages, model?.commit]);
    const visualLoaded = useVisualReviewDocument(session, visualSelection);
    const visual = React.useMemo(() => VisualReview.visualReviewState(visualSelection, visualLoaded, visualIdentity),
      [visualSelection, visualLoaded, visualIdentity]);
    const visualShots = visual.status === "ready" ? visual.shots : [];
    const submissions = React.useMemo(() => {
      // Feedback names its review's channel, so a review without one has none (no `h` tag matches a missing channel).
      if (!model || !inChannel(model) || visual.status !== "ready" || visual.freshness !== "current") return [];
      const context = { review: model, run: visual.message, document: visual.document, actors: reviewActors(model), threadId };
      const latest = new Map<string, FeedbackSubmission>();
      for (const event of snapshot.related ?? []) {
        const row = VisualReview.parseVisualFeedbackEvent(event, context);
        if (!row) continue;
        const previous = latest.get(row.signer);
        if (!previous || row.createdAt > previous.createdAt || (row.createdAt === previous.createdAt && row.id > previous.id)) latest.set(row.signer, row);
      }
      return [...latest.values()].sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
    }, [model, visual, snapshot.related, threadId]);

    async function saveVisualFeedback(action: FeedbackAction, value: VisualFeedback) {
      // A capture is shown only for a review (no review, no capture: status "none").
      if (!model || visual.status !== "ready" || visual.freshness !== "current" || visual.document.skippedShots) throw new Error("Open the complete current capture to save feedback.");
      const confirmed = await readReviewById(session, model.channelId, model.id);
      const history = await readFeedMemberHistory((filters) => readConfirmedReviews(session, filters), [model.id], [model.channelId]);
      if (!history) throw new Error("The complete review history is unavailable. Refresh before saving feedback.");
      const current = reviewModel(confirmed, history);
      const messages = VisualReview.visualReviewMessages(history, current, VisualReview.visualReviewSigners(current, servicePubkeys));
      const selection = VisualReview.selectVisualReview(messages, current.commit);
      if (!selection?.atHead || selection.message.id !== visual.message.id || ctx.relay.snapshot().session !== session) {
        throw new Error("This capture or review session changed. Refresh before saving feedback.");
      }
      // readReviewById returned the root only from this review's channel, so the review has that channel.
      if (!inChannel(current)) throw new Error("This review does not belong to the selected channel.");
      const context = { review: current, run: selection.message, document: visual.document, actors: reviewActors(current) };
      const input = VisualReview.visualFeedbackInput(context, session.viewer, action, value);
      if (!threadId) {
        const link = await resolveReviewThread(session, confirmed, servicePubkeys);
        const parent = link.anchor?.id ?? current.conversationId;
        if (!parent) throw new Error("Open the review conversation before submitting feedback.");
        input.tags.push(["e", parent, "", "root"], ["e", parent, "", "reply"]);
      }
      return publish(input, current);
    }
    const visualRollup = VisualReview.frameRollup(visualShots, model?.frameDecisions, session.viewer);
    const showVisual = view === "visual" && visualMessages.length > 0;

    if (snapshot.status === "loading") return h("section", { "data-el-review": "", style: styles.page }, h("p", { role: "status", className: "el-review-status" }, "Loading review…"));
    if (!model) return h("section", { "data-el-review": "", style: styles.page }, h("button", { type: "button", className: "el-review-back", onClick: onBack }, decisionIcon("M10 3L5 8l5 5M5 8h9"), backLabel), h("p", { role: "alert", className: "el-review-status" }, snapshot.message), h("button", { type: "button", "data-el-button": "outline", style: styles.button, onClick: load }, "Try again"));
    const file = diff.files.find((candidate) => candidate.path === filePath);
    const loadedForHead = diff.status === "ready" && diff.head === model.commit;
    const status = statusForReview(statusEvents, model, servicePubkeys);
    const match = search.matches[Math.min(searchIndex, search.matches.length - 1)];
    const matchedLine = match?.rows[0];
    const matchLocation = !matchedLine ? "" : matchedLine.type === "hunk" ? "hunk heading" :
      matchedLine.type === "old" ? `base line ${matchedLine.oldLine}` : `head line ${matchedLine.newLine}`;
    const shownFrames = new Set(visualShots.map((shot) => VisualReview.frameKey(shot.frame)));
    const otherThreads = model.threads.filter((thread) => thread.root.commit !== model.commit || !thread.root.anchor ||
      (thread.root.anchor.frame && !shownFrames.has(VisualReview.frameKey(thread.root.anchor.frame))));
    const freshFrames = visual.status === "ready" && visual.freshness !== "stale";
    const rejectedShots = freshFrames ? visualShots.map((shot, index) => ({ shot, index }))
      .filter(({ shot }) => visualRollup.byFrame.get(VisualReview.frameKey(shot.frame))?.state === "rejected") : [];
    const ciLabel = !servicePubkeys.size ? "CI unavailable" : !status ? "No CI reported" : status.stale ? "CI for earlier head" : `CI ${status.ci.state}`;
    const latestVerdict = snapshot.bundle ? snapshot.verdictEvents
      .map((event) => bundleVerdict(event, snapshot.bundle, members, bundleIdentities))
      .filter(Boolean).sort((a, b) => b.createdAt - a.createdAt)[0] : null;
    const jumpButton = (label: string, selector: string, visualView?: boolean) => h("button", { type: "button", "data-el-button": "link", onClick: () => {
      if (visualView) setView("visual");
      if (selector === "[data-review-checks]") { const checks = workspaceRef.current?.querySelector<HTMLDetailsElement>(selector); if (checks) checks.open = true; }
      setJump(selector);
    } }, label);
    return h(
      "section",
      { ref: workspaceRef, "data-el-review": "", style: styles.page, "aria-label": `Review ${model.title}` },
      h("button", { type: "button", className: "el-review-back", onClick: onBack }, decisionIcon("M10 3L5 8l5 5M5 8h9"), backLabel),
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, model.title),
        h("p", { "data-el-page-description": "" }, `${model.branchName ?? model.id.slice(0, 12)} · ${model.commit.slice(0, 12)} · ${model.approvals.length} approvals · ${model.changeRequests.length} change requests`))),
      h("nav", { className: "el-review-overview", "aria-label": "Current revision and decisions" },
        h("strong", { title: model.commit }, `Head ${model.commit.slice(0, 12)}`),
        model.changeRequests.length ? jumpButton(`${model.changeRequests.length} change request${model.changeRequests.length === 1 ? "" : "s"}`, "[data-change-requests]") : null,
        jumpButton(ciLabel, "[data-review-checks]"),
        freshFrames && visualRollup.frames > 0 ? jumpButton(`${visualRollup.rejected ? visualRollup.rejected + " rejected" : visualRollup.pending + " pending"} of ${visualRollup.frames} frames`,
          rejectedShots.length ? `[aria-labelledby="el-visual-shot-${rejectedShots[0].index}"]` : ".el-visual", true) : null,
        snapshot.bundle ? jumpButton(`Bundle · ${members.length} revisions`, "[data-review-bundle]") : null,
        reviewActors(model).has(session.viewer?.toLowerCase()) ? jumpButton("Review this head", "[data-head-decision]") : null),
      rejectedShots.length > 1 && h("details", null, h("summary", null, "Rejected frames"),
        rejectedShots.map(({ shot, index }) => h("div", { key: VisualReview.frameKey(shot.frame) },
          jumpButton(VisualReview.frameTitle(shot.frame), `[aria-labelledby="el-visual-shot-${index}"]`, true)))),
      visualMessages.length ? h("div", { role: "group", "aria-label": "Review view", "data-segments": "" },
        h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": !showVisual, onClick: () => setView("changes") }, "Changes"),
        h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": showVisual, onClick: () => setView("visual") }, "Visual")) : null,

      developmentKeys ? h(DevelopmentKeysNotice) : null,
      h("details", { "data-review-checks": "", tabIndex: -1 }, h("summary", null, "Checks and merge"),
        h(ChangeStatusPanel, { status, model, publish, configured: servicePubkeys.size > 0 })),
      snapshot.bundle ? h(
        "section",
        { "aria-label": "JJ review bundle", "data-review-bundle": "", tabIndex: -1, style: { border: "1px solid var(--border)", padding: "0.65rem", borderRadius: "0" } },
        h("strong", null, snapshot.bundle.title),
        h("div", { style: styles.row }, members.map((member, index) => h("button", { key: member.id, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": member.id === model.id, onClick: () => onOpenMember(member.root) }, `${index + 1}. ${member.title} · ${member.commit.slice(0, 8)}`))),
        latestVerdict ? h("p", { role: "status" }, `${latestVerdict.decision === "bundle-approval" ? "Bundle approved" : "Bundle changes requested"} · ${latestVerdict.current ? "current heads" : "historical heads"}${latestVerdict.trusted ? "" : " · untrusted signer"}`) : h("p", { style: styles.meta }, "No bundle verdict covers these members."),
        h(BundleDecision, { bundle: snapshot.bundle, members, model, publish, currentIdentity: diffIdentity,
          adapter, directory, localSource, onIdentities: setBundleIdentities }),
      ) : null,
      notice ? h("p", { role: "status" }, notice) : null,
      snapshot.status === "error" ? h("p", { role: "alert" }, snapshot.message) : null,
      showVisual ? h(VisualReviewTab, {
        state: visual, rollup: visualRollup, submissions, onFeedback: saveVisualFeedback, viewer: session.viewer, drafts: frameDrafts, media: (url) => session.media?.(url) ?? null,
        canDecide: reviewActors(model).has(session.viewer?.toLowerCase()),
        decideHint: "Only a requested reviewer or the repository owner can accept or reject frames.",
        threadsFor: (frame) => model.threads.filter((thread) => thread.root.commit === model.commit && sameAnchor(thread.root.anchor, { frame })),
        renderThread: (thread) => h(Discussion, { key: thread.root.id, thread, model, publish }),
        onDecide: (frame, frameDecision, note) => publish(reviewEventInput(model, model.viewer, { anchor: { frame }, frameDecision, content: note, diffIdentity: visualIdentity })),
        onAsk: (frame, content) => publish(reviewEventInput(model, model.viewer, { anchor: { frame }, content })),
        buttonStyle: styles.button, inputStyle: { ...styles.input, resize: "vertical" },
      }) : h(React.Fragment, null,
      loadedForHead && h("div", { style: styles.row }, h("span", { style: styles.meta },
        diff.label), h("button", { type: "button", "data-el-button": "outline", style: styles.button,
        "aria-expanded": editingCheckout, onClick: () => setEditingCheckout(!editingCheckout) }, editingCheckout ? "Hide checkout settings" : "Change checkout")),
      hasHosted && (!loadedForHead || editingCheckout) && h("div", { style: { ...styles.row, margin: "20px 0 8px" } },
        h("div", { role: "group", "aria-label": "Read the diff from", "data-segments": "" },
          ([[false, "Hosted repository"], [true, "Local checkout"]] satisfies [boolean, string][]).map(([value, label]) => h("button", { key: label, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": localSource === value, onClick: () => setLocalSource(value) }, label))),
        useHosted && h("button", { type: "button", disabled: diff.status === "loading", "data-el-button": "outline", style: styles.button, onClick: () => void readDiff() }, diff.status === "loading" ? "Loading…" : "Load diff"),
      ),
      !useHosted && (!loadedForHead || editingCheckout) && h(
        "form",
        { className: "el-review-toolbar", style: { ...styles.row, margin: "20px 0 8px" }, onSubmit: (event) => { event.preventDefault(); void readDiff(); } },
        h("input", { "aria-label": "Local checkout path", value: directory, onInput: (event: ChangeEvent<HTMLInputElement>) => setDirectory(event.target.value), placeholder: "/path/to/checkout", required: true, style: { ...styles.input, flex: "1 1 18rem" } }),
        h("div", { role: "group", "aria-label": "Diff source", "data-segments": "" },
          ["jj", "git"].map((value) => h("button", { key: value, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": adapter === value, onClick: () => setAdapter(value) }, value === "jj" ? "JJ" : "Git"))),
        h("button", { type: "submit", disabled: diff.status === "loading", "data-el-button": "outline", style: styles.button }, diff.status === "loading" ? "Loading…" : "Load diff"),
      ),
      (!loadedForHead || editingCheckout) && h("p", { style: styles.meta }, useHosted
        ? "The diff is read from the hosted repository this review names. Nothing is typed, and no checkout is needed."
        : "Load a read-only diff from a local checkout containing this review’s commits."),
      diff.status === "error" && h("div", null, h("p", { role: "alert" }, diff.message), diff.detail &&
        h("details", null, h("summary", null, useHosted ? "Show diagnostic" : "Show checkout diagnostic"), h("pre", { className: "el-review-diagnostic" }, diff.detail))),
      diff.files.length ? h(
        React.Fragment,
        null,
        h("div", { className: "el-review-reading-tools" },
          h("div", { style: styles.row },
            h(FilePicker, { files: diff.files, value: filePath, onChange: (path) => {
              if (path !== filePath) setSearchQuery("");
              setFilePath(path);
            } }),
            file && h("button", { type: "button", "data-el-button": "outline", style: styles.button,
              disabled: !viewedDigest || viewed.has(file.path),
              onClick: () => setViewed(markFileViewed(localStorage, viewedScope, viewedDigest, file.path)) },
              viewed.has(file.path) ? "Viewed" : "Mark file viewed"),
            h("span", { role: "status", style: styles.meta }, `${diff.files.filter((candidate) => viewed.has(candidate.path)).length} of ${diff.files.length} files viewed`)),
          h("div", { style: styles.row },
            h("div", { role: "group", "aria-label": "Diff layout", "data-segments": "" },
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": !split, onClick: () => chooseLayout(false) }, "Unified"),
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": split, onClick: () => chooseLayout(true) }, "Split")),
            h("div", { role: "search", className: "el-review-diff-search" },
              h("input", { type: "search", "aria-label": "Search diff", placeholder: "Search all changed files…",
                value: searchQuery, onInput: (event: ChangeEvent<HTMLInputElement>) => setSearchQuery(event.target.value), style: styles.input }),
              searchQuery && h("span", { role: "status", style: styles.meta }, match
                ? `${Math.min(searchIndex + 1, search.matches.length)} of ${search.matches.length} matches · ${matchLocation}${search.truncated ? " · first 200 shown" : ""}` : "No diff matches."),
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, disabled: search.matches.length < 2,
                onClick: () => setSearchIndex((index) => (index - 1 + search.matches.length) % search.matches.length) }, "Previous"),
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, disabled: search.matches.length < 2,
                onClick: () => setSearchIndex((index) => (index + 1) % search.matches.length) }, "Next")))),
        file && h(FileDiff, { key: file.path, file, model, publish, split, query: searchQuery,
          highlightSourceIndex: match?.filePath === file.path ? match.sourceIndex : null }),
      ) : null,
      diff.status === "ready" && !diff.files.length ? h("pre", { style: { whiteSpace: "pre-wrap" } }, diff.raw || "No file changes.") : null,
      ),
      model.changeRequests.length ? h("section", { "data-change-requests": "", tabIndex: -1, "aria-label": "Changes requested on this head" },
        h("h2", { "data-el-section-title": "" }, "Changes requested on this head"),
        model.changeRequests.map((entry) => h("p", { key: entry.id, className: "el-review-prose" }, entry.content))) : null,
      h(ReviewRequest, { model, publish }),
      h(Decision, { key: model.commit, model, publish, diffIdentity: loadedForHead ? diffIdentity : null,
        diffLoaded: loadedForHead, status, configured: servicePubkeys.size > 0,
        frameNotice: visual.status === "ready" && visual.freshness !== "stale" ? VisualReview.frameRejectionNotice(visualRollup) : null }),
      otherThreads.length ? h("section", null, h("h2", { style: { fontSize: "1rem" } }, "General and earlier discussions"), otherThreads.map((thread) => h(Discussion, { key: thread.root.id, thread, model, publish }))) : null,
    );
  }

  // Stock Buzz cannot sign a review root, so the page queues one. The form is
  // collapsed by default: opening a review is the common path, requesting a
  // root is occasional and needs a worker to consume it.
  type ChannelProps = Readonly<{ session: RelaySession; scope: string | undefined; channel: string }>;
  function ReviewOpenForm({ session, scope, channel, channelName }: ChannelProps & Readonly<{ channelName: string }>) {
    const [fields, setFields] = useState({
      repoAddress: "", subject: "", body: "", commit: "",
      mergeBase: "", branchName: "", clones: "", reviewers: "",
    });
    const [busy, setBusy] = useState(false);
    const [queued, setQueued] = useState("");
    const [error, setError] = useState("");
    type Field = keyof typeof fields;
    const update = (key: Field) => (change: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setFields((value) => ({ ...value, [key]: change.target.value }));
    const submit = async (change: FormEvent) => {
      change.preventDefault();
      setBusy(true);
      setError("");
      setQueued("");
      try {
        // A session that cannot write (no outbox) is a relay that does not accept review messages.
        if (!session.outbox?.supports?.(9)) throw new Error("This relay does not accept stock Buzz review messages.");
        const input = reviewOpenInput({
          viewer: session.viewer,
          channelId: channel,
          repoAddress: fields.repoAddress,
          subject: fields.subject,
          body: fields.body,
          commit: fields.commit,
          mergeBase: fields.mergeBase,
          branchName: fields.branchName,
          cloneUrls: fields.clones.split(/[\s,]+/).filter(Boolean),
          reviewers: fields.reviewers.split(/[\s,]+/).filter(Boolean),
        });
        const id = await session.outbox.send(input);
        setQueued(id);
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : String(problem));
      } finally {
        setBusy(false);
      }
    };
    const field = (key: Field, label: string, extra: Readonly<{ placeholder?: string; maxLength?: number }> = {}) => h("label", { className: "el-review-field" }, label,
      h("input", { "aria-label": label, value: fields[key], onInput: update(key), style: styles.input, ...extra }));
    return h("details", { className: "el-review-open-root" },
      h("summary", null, "Request a review"),
      h("form", { style: { ...styles.row, alignItems: "end", margin: "12px 0 0" }, onSubmit: submit },
        h("p", { style: { ...styles.meta, width: "100%" } }, `Request a review in ${channelName}.`),
        field("repoAddress", "Repository address", { placeholder: `30617:${session.viewer ?? ""}:repository` }),
        field("subject", "Subject", { maxLength: 500 }),
        field("commit", "Head commit", { placeholder: "40–64 hex" }),
        field("mergeBase", "Merge base"),
        field("branchName", "Branch"),
        field("clones", "Clone URLs", { placeholder: "https://… or file:///…" }),
        field("reviewers", "Reviewer public keys"),
        h("label", { className: "el-review-field" }, "Description",
          h("textarea", { "aria-label": "Description", value: fields.body, onInput: update("body"), rows: 4, style: styles.input })),
        h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: busy }, busy ? "Queuing…" : "Request review")),
      error ? h("p", { role: "alert" }, error) : null,
      queued ? h("div", { className: "el-review-notice" },
        h("p", { role: "status" }, `Signed request ${queued} queued. A review worker turns it into the review root.`),
        HEX64.test(queued) && h(OpenThreadButton, { session, scope, channel, thread: queued }, "Open request thread")) : null);
  }

  /** The page's props as it reads them: the route of the target it was opened for (a page target has one). */
  type ReviewPageProps = Readonly<{ navigation?: Readonly<{ target?: Readonly<{ version: 1; route?: Readonly<{ params: unknown }> }> }> | undefined }>;
  function ReviewPage({ navigation }: ReviewPageProps) {
    const route = reviewRoute(navigation?.target?.route?.params);
    useReviewStyles();
    const connection = connectionSnapshot();
    const session = connection.status === "ready" ? connection.session : null;
    if (!session) return h("section", { "data-el-review": "", style: styles.page }, h("h1", { "data-el-page-title": "" }, "Reviews"), h("p", { role: "status", className: "el-review-status" }, "Connect to a community to load reviews."));
    const scope = connection.scope ?? session.scope;
    const storageKey = scope && session.viewer ? "enrichlayer.review.navigation.v1." + JSON.stringify([scope, session.viewer]) : null;
    return h(ReviewBrowser, { key: JSON.stringify([scope, session.viewer, connection.generation, route]), session, scope, storageKey, route });
  }

  /** A review in the list: its root and model. */
  type ListedReview = Readonly<{ event: SignedEvent; model: Review }>;
  type ReviewQueueProps = Readonly<{
    reviews: readonly ListedReview[];
    viewer: string | undefined;
    statusEvents: readonly SignedEvent[];
    servicePubkeys: ReadonlySet<string>;
    openRoot(event: SignedEvent): void;
  }>;
  function ReviewQueue({ reviews, viewer, statusEvents, servicePubkeys, openRoot }: ReviewQueueProps) {
    const requested: (ListedReview & Readonly<{ status: ReviewStatus | null }>)[] = [], authored: typeof requested = [];
    let hasCi = false;
    for (const { event, model } of reviews) {
      const status = statusForReview(statusEvents, model, servicePubkeys);
      if (status) hasCi = true;
      const ownReview = model.author === viewer || model.changeAuthor === viewer;
      (ownReview ? authored : requested).push({ event, model, status });
    }
    return h("div", { className: "el-review-groups" },
      ([["Requested from you", requested], ["Authored by you", authored]] satisfies [string, typeof requested][]).map(([title, rows]) =>
        rows.length > 0 && h("section", { key: title, "aria-label": title },
          h("div", { className: "el-group-title" }, h("h2", { "data-el-section-title": "" }, title), h("span", null, rows.length)),
          rows.map(({ event, model, status }) => h("button", { key: event.id, type: "button",
            className: "el-review-list-item", "data-review-id": event.id, "data-has-ci": hasCi ? "" : undefined,
            onClick: () => openRoot(event) },
            h("span", { className: "el-row-title" }, model.title),
            h("span", { className: "el-row-revision" },
              model.branchName && h("span", { title: `Branch ${model.branchName}` }, model.branchName),
              h("code", { title: `Head ${model.commit}` }, model.commit.slice(0, 12))),
            hasCi && h("span", { className: "el-row-ci", "data-ci-state": status?.ci.state ?? "none" },
              status ? `CI ${status.ci.state}${status.stale ? " (stale)" : ""}` : "No CI run"))))),
      !hasCi && h("p", { style: { ...styles.meta, margin: 0 } }, servicePubkeys.size
        ? "No CI run has been reported for these heads." : "CI reporting is not configured."));
  }

  function ChannelLinks({ session, scope, channel, refresh }: ChannelProps & Readonly<{ refresh: number }>) {
    const [inbox, setInbox] = useState<ProviderInbox | null>(null);
    const [enabled, setEnabled] = useState(false);
    const [filter, setFilter] = useState<"requested" | "authored" | "all">("requested");
    const [queued, setQueued] = useState<Readonly<Record<string, string>>>({});
    const [rows, setRows] = useState<readonly Readonly<{ thread: string; link: ForgeLink }>[]>([]);
    const [notice, setNotice] = useState("");
    useEffect(() => {
      let live = true;
      let pending = false;
      const load = async () => {
        if (pending) return;
        pending = true;
        try {
          const messages = await readConfirmedReviews(session, [{ kinds: [9], "#h": [channel], limit: 250 }]);
          const found = new Map();
          for (const event of messages.filter(e => topLevelMessage(e, channel)).sort(byTime)) {
            for (const link of providerLinks(event)) if (!found.has(link.url)) found.set(link.url, { thread: event.id, link });
          }
          if (live) { setRows([...found.values()].reverse()); setNotice(""); }
          if (enabled) {
            const snapshot = await providerCall(ctx.host, { viewer: session.viewer, action: "inbox" });
            if (live) setInbox(snapshot);
          }
        } catch { if (live) { setInbox(null); setNotice("Check the desktop review helper and channel access, then refresh."); } }
        finally { pending = false; }
      };
      void load();
      const timer = setInterval(() => { if (!document.hidden) void load(); }, 180000);
      return () => { live = false; clearInterval(timer); };
    }, [session, scope, channel, refresh, enabled]);
    async function start(item: ProviderInboxItem) {
      setQueued(q => ({ ...q, [item.url]: "Pending" }));
      try {
        const marker = "review-link-" + await sha256(item.url);
        const prior = await readConfirmedReviews(session, [{ kinds: [9], "#h": [channel], "#t": [marker], limit: 50 }]);
        const previous = prior.find(e => topLevelMessage(e, channel) && providerLinks(e).some(l => l.url === item.url));
        const id = previous?.id ?? await writableOutbox(session).send({ kind: 9, tags: [["h",channel],["t",marker]], content: item.url });
        // Known bug, kept as it was: this read has no `limit`, which Buzz's reader rejects ("Relay read limit must be
        // between 1 and 500"), so a posted link's row is never added here. Fixed in its own release (add `limit: 1`).
        const posted: Partial<ReadFilter> = { ids:[id], kinds:[9], "#h":[channel] };
        // Untyped boundary: Buzz's ReadFilter requires `limit`, which this read lacks (above).
        const events = await readConfirmedReviews(session, [posted as ReadFilter]);
        if (events.some(e => e.id === id && topLevelMessage(e,channel) && providerLinks(e).some(l => l.url === item.url)))
          setRows(rows => [{thread:id,link:item}, ...rows.filter(row => row.link.url !== item.url)]);
      } catch { setQueued(q => ({ ...q, [item.url]: "Check channel before retrying" })); }
    }
    const items = inbox?.items.filter(item => filter === "all" || item[filter]);
    return h("section", { "aria-label": "Linked reviews", style: { overflowWrap: "anywhere" } },
      !enabled && h("button", { "data-el-button":"outline", onClick: () => setEnabled(true) }, "Show my provider inbox"),
      enabled && !inbox && !notice && h("p", {role:"status"}, "Checking open reviews…"),
      inbox && h("div", null, h("h2", null, "Open on GitLab and GitHub"),
        h("div", {role:"group", "aria-label":"Provider reviews", "data-segments":""},
          ([["requested","Assigned to me"],["authored","Mine"],["all","All open"]] satisfies ["requested" | "authored" | "all", string][]).map(([key,text]) =>
            h("button", {key, "data-el-button":"outline","aria-pressed":key === filter,onClick:()=>setFilter(key)}, text))),
        // items is the inbox's, so it is there with the inbox.
        !items?.length && h("p",null,"No matching reviews in configured repositories."),
        items?.map(item => {
          const row = rows.find(row => row.link.url === item.url);
          return h("article", {key:item.url,className:"el-review-discussion"},
            h("strong",null,item.title), h("p",null,item.url),
            h("p",null,item.head.slice(0,12) + " · " + (item.reviewers.join(", ") || "No reviewers assigned")),
            row ? h(OpenThreadButton,{session,scope,channel,thread:row.thread},"Open thread") :
              inbox.destination?.channel === channel && scope === inbox.destination.relay + ":" + session.viewer && h("button",{"data-el-button":"outline",disabled:!!queued[item.url],onClick:()=>start(item)},
                queued[item.url] || "Post link to #reviews"));
        })),
      rows.length > 0 && h("h2", null, "Recent provider threads"),
      notice && h("p", { role: "status" }, notice),
      rows.map(({ thread, link }) => h("div", { key: link.url, style: styles.row },
        h(OpenThreadButton, { session, scope, channel, thread }, link.name + " · " + link.repo + " · " + link.number))));
  }

  /** A channel's reviews as listed: loading, the reviews found so far and where older ones start, or why it failed. */
  type BrowserListing = Readonly<{
    status: "loading" | "ready" | "error";
    reviews: readonly ListedReview[];
    skippedIds?: ReadonlySet<string>;
    skipped?: number;
    next?: ReviewCursor | null;
    crowded?: boolean | null;
    loadingOlder?: boolean;
    moreError?: string;
    message?: string;
  }>;
  type BrowserResult = BrowserListing & Readonly<{ channel: string }>;
  /** What a channel lookup found: the channel, that it is missing, or that the lookup failed, for one intent. */
  type ChannelLookup = Readonly<{ intent: object; found?: ReviewChannel | null; missing?: boolean; failed?: true }>;
  type ReviewBrowserProps = Readonly<{ session: RelaySession; scope: string; storageKey: string | null; route: ReviewRoute | null }>;
  function ReviewBrowser({ session, scope, storageKey, route }: ReviewBrowserProps) {
    const channels = useSyncExternalStore(session.channels.subscribeList, session.channels.list, session.channels.list);
    const [initial] = useState((): Readonly<{ channel: string; review: string }> => {
      if (route) return route;
      try {
        // JSON.parse reads its argument as a string, so a missing entry ("null") parses to null.
        const saved = storageKey && JSON.parse(String(localStorage.getItem(storageKey)));
        if (isObject(saved) && typeof saved.channel === "string" && saved.channel && saved.channel.length <= 128) {
          return { channel: saved.channel, review: typeof saved.review === "string" && HEX64.test(saved.review) ? saved.review : "" };
        }
      } catch { /* Browser storage can be unavailable. */ }
      return { channel: "", review: "" };
    });
    function remember(channel: string, review = "") {
      if (!storageKey) return;
      try { localStorage.setItem(storageKey, JSON.stringify({ channel, review })); } catch { /* Optional navigation history. */ }
    }
    const [channelId, setChannelId] = useState(initial.channel);
    const [pending, setPending] = useState(initial.review);
    const [selected, setSelected] = useState<SignedEvent | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [eventId, setEventId] = useState(initial.review);
    const [openError, setOpenError] = useState("");
    const [snapshot, setResult] = useState<BrowserResult | null>(null);
    const [olderRequest, setOlderRequest] = useState<Readonly<{ channel: string; refresh: number; cursor: ReviewCursor | null | undefined }> | null>(null);
    const listed = channels.channels.some((entry) => entry.id === channelId && !entry.cached);
    const listReady = channels.status === "ready" || (channels.status == null && channels.channels.length > 0);
    const [lookup, setLookup] = useState<ChannelLookup | null>(null);
    const lookupIntent = React.useMemo(() => ({}), [session, channelId, listed, listReady, refresh]);
    const canResolve = typeof session.channels.resolve === "function";
    useEffect(() => {
      if (!listReady || !channelId || listed || !canResolve) return;
      const controller = new AbortController();
      async function resolve() {
        try {
          // The lookup runs only where the session resolves channels (canResolve).
          await session.channels.resolve?.([channelId], { signal: controller.signal, priority: "foreground" });
          if (controller.signal.aborted) return;
          const current = session.channels.list();
          const found = session.channels.get ? session.channels.get(channelId) : current.channels.find((entry) => entry.id === channelId);
          const missing = !found && (typeof session.channels.get === "function" || (current.status === "ready" && current.coverage !== "partial"));
          setLookup({ intent: lookupIntent, found: found?.cached ? null : found, missing });
        } catch {
          if (!controller.signal.aborted) setLookup({ intent: lookupIntent, failed: true });
        }
      }
      void resolve();
      return () => controller.abort();
    }, [lookupIntent, canResolve]);
    const checked = lookup?.intent === lookupIntent ? lookup : null;
    // Exact resolution can authorize a readable channel that never appears in the roster.
    const exact = checked?.found && (session.channels.get ? session.channels.get(channelId) : checked.found);
    const resolvedChannel = exact?.cached ? null : exact;
    const lostResolution = Boolean(checked?.found && !resolvedChannel);
    useEffect(() => { if (lostResolution) setRefresh((value) => value + 1); }, [lostResolution]);
    const availableChannels = resolvedChannel && !listed ? [...channels.channels.filter((entry) => entry.id !== channelId), resolvedChannel] : channels.channels;
    const authorized = listed || Boolean(resolvedChannel);
    const absentFromRoster = !channels.channels.some((entry) => entry.id === channelId);
    const missing = listReady && channelId && !authorized && (checked?.missing || (!canResolve && absentFromRoster && channels.coverage !== "partial"));
    const joined = channels.channels.filter((entry: ReviewChannel) => !entry.cached && entry.viewerMembership?.joined !== false);
    const reviewChannels = joined.filter((entry) => /^#?reviews?$/i.test(entry.name?.trim() ?? ""));
    const defaultChannel = reviewChannels.length === 1 ? reviewChannels[0] : joined[0];
    const channel = authorized ? channelId : listReady && (!channelId || missing) ? defaultChannel?.id ?? "" : "";
    const result: BrowserListing = snapshot?.channel === channel ? snapshot : { status: "loading", reviews: [] };
    const channelName = availableChannels.find((entry) => entry.id === channel)?.name ?? channel;
    const channelSelect = useRef<HTMLSelectElement>(null);
    const listRef = useRef<HTMLElement>(null);
    const returnRow = useRef<Readonly<{ id: string; channel: string; top: number }> | null>(null);
    const returning = useRef(false);
    const opening = Boolean(pending);
    function selectChannel(id: string) {
      setOlderRequest(null);
      setChannelId(id);
      setPending("");
      setSelected(null);
      setEventId("");
      returnRow.current = null;
      remember(id);
    }
    function openRoot(event: SignedEvent) {
      const destination = tags(event, "h");
      const destinationId = destination.length === 1 ? destination[0][1] : null;
      // No channel has a null id, so a review without one channel is never in an available channel.
      if (destinationId === null || !availableChannels.some((entry) => entry.id === destinationId)) {
        setSelected(null);
        setPending("");
        setOpenError("This review has no available channel.");
        return;
      }
      if (!selected) returnRow.current = { id: event.id, channel, top: listRef.current?.scrollTop ?? 0 };
      setSelected(event);
      setChannelId(destinationId);
      setOpenError("");
      setPending("");
      remember(destinationId, event.id);
    }
    function backToList() {
      returning.current = true;
      const previous = returnRow.current?.channel;
      // No channel has an undefined id, so without a remembered row this goes back to the current channel.
      const destination = previous !== undefined && availableChannels.some((entry) => entry.id === previous) ? previous : channel;
      setSelected(null);
      setChannelId(destination);
      remember(destination);
    }
    React.useLayoutEffect(() => {
      if (selected || !returning.current || result.status === "loading") return;
      returning.current = false;
      const page = listRef.current;
      // The list is drawn (no review selected, not loading), so its section is mounted.
      if (!page) return;
      const saved = returnRow.current;
      const row = [...page.querySelectorAll<HTMLElement>("[data-review-id]")].find((node) => node.dataset.reviewId === saved?.id);
      if (saved) page.scrollTop = saved.top;
      (row ?? channelSelect.current)?.focus({ preventScroll: true });
      if (!row) channelSelect.current?.scrollIntoView?.({ block: "nearest" });
    }, [selected, result]);
    useEffect(() => { session.channels.ensureList(); }, [session]);
    useEffect(() => {
      if (!listReady) return;
      if (missing) {
        selectChannel(channel);
        setOpenError("That review channel is no longer available. Choose an available channel.");
        return;
      }
      if (!channel || !pending) return;
      let live = true;
      readReviewById(session, channel, pending).then(
        (event) => { if (live) openRoot(event); },
        (error) => {
          if (!live) return;
          setPending("");
          setOpenError(error instanceof Error ? error.message : String(error));
          if (error instanceof ReviewUnavailable) remember(channel);
        },
      );
      return () => { live = false; };
    }, [session, listReady, missing, channel, pending]);
    const older = olderRequest?.channel === channel && olderRequest.refresh === refresh ? olderRequest : null;
    useEffect(() => {
      if (!channel) return;
      let current = true;
      // Older reviews are asked for from a loaded list, so there is a previous list whenever `older` is set.
      setResult(previous => older && previous ? { ...previous, loadingOlder: true, moreError: "" } : { channel, status: "loading", reviews: [] });
      discoverReviewPage(session, channel, older?.cursor).then(
        (page) => {
          if (!current) return;
          setResult(previous => {
            const records = new Map((older && previous ? previous.reviews : []).map(row => [row.event.id, row]));
            const skipped = new Set(older && previous ? previous.skippedIds : []);
            for (const event of page.reviews) {
              try { records.set(event.id, { event, model: reviewModel(event, []) }); }
              catch { skipped.add(event.id); }
            }
            return { channel, status: "ready", reviews: [...records.values()], skippedIds: skipped, skipped: skipped.size,
              next: page.next, crowded: page.crowded || (older && previous?.crowded) };
          });
        },
        (error) => {
          if (!current) return;
          const message = error instanceof Error ? error.message : String(error);
          setResult(previous => older && previous ? { ...previous, loadingOlder: false, moreError: message } :
            { channel, status: "error", message, reviews: [] });
        },
      );
      return () => { current = false; };
    }, [session, channel, refresh, older]);
    const trust = useServiceKeys(session);
    const statusEvents = useArtifactEvents(session, channel, CHANGE_STATUS_TYPE);
    if (selected && authorized) return h(conversation(ctx)?.ui?.Workspace || conversation(ctx)?.ui?.Thread ? ReviewThreadEntry : Workspace, { key: selected.id, root: selected, session, scope, onBack: backToList, onOpenMember: openRoot, servicePubkeys: trust.servicePubkeys, developmentKeys: trust.development, statusEvents,
      initialView: route?.review === selected.id ? route.view : "changes" });
    return h(
      "section",
      { ref: listRef, "data-el-review": "", style: styles.page, "aria-label": "Reviews" },
      h("header", { "data-el-page-header": "" },
        h("div", null, h("h1", { "data-el-page-title": "" }, "Reviews"),
          h("p", { "data-el-page-description": "" }, result.status === "ready" && channel
            ? `${channelName} · ${result.reviews.length} native ${result.reviews.length === 1 ? "review" : "reviews"}`
            : "Reviews you authored or were asked to review.")),
        h("div", { "data-el-page-actions": "" },
          h("select", { ref: channelSelect, "aria-label": "Review channel", value: channel, onChange: (event) => {
            setOpenError(""); selectChannel(event.target.value);
          }, style: styles.input }, !channel && h("option", { value: "", disabled: true }, "Choose a channel"),
          availableChannels.map((value) => h("option", { key: value.id, value: value.id }, value.name))),
          h("button", { type: "button", "data-el-button": "outline", style: styles.button,
            disabled: result.status === "loading", onClick: () => setRefresh((value) => value + 1) }, "Refresh reviews"))),
      trust.development ? h(DevelopmentKeysNotice) : null,
      h("div", { className: "el-queue-tools" },
        channel && h(ReviewOpenForm, { key: channel, session, scope, channel, channelName }),
        h("details", { className: "el-review-open-form-wrap" }, h("summary", null, "Open by event ID"),
      h("form", { className: "el-review-open-form", style: { ...styles.row, alignItems: "end", marginBottom: "20px" }, onSubmit: (event) => {
        event.preventDefault();
        setOpenError("");
        setPending(eventId.trim().toLowerCase());
      } },
        h("label", { className: "el-review-field" }, "Open a review by event ID", h("input", { "aria-label": "Review event ID", placeholder: "Paste a review event ID", value: eventId, onChange: (event: ChangeEvent<HTMLInputElement>) => setEventId(event.target.value), style: styles.input })),
        h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: opening || !channel || !eventId.trim() }, opening ? "Opening…" : "Open review")))),
      openError ? h("p", { role: "alert" }, openError) : null,
      !channel && channelId && listReady ? h("div", null,
        h("p", { role: "status", className: "el-review-status" }, checked?.failed ? "Could not check access to the selected channel."
          : "Waiting for the selected channel to become available."),
        checked && canResolve ? h("button", { type: "button", style: styles.button, onClick: () => setRefresh((value) => value + 1) }, "Retry channel lookup") : null)
        : !channel ? h("p", { role: "status", className: "el-review-status" }, listReady ? "Join a channel to discover its reviews."
          : ["error", "unavailable"].includes(channels.status) ? "Review channels are unavailable." : "Loading channels…") : null,
      channel && result.status === "loading" ? h("p", { role: "status", className: "el-review-status" }, "Loading reviews…") : null,
      result.status === "error" ? h("p", { role: "alert" }, result.message) : null,
      result.skipped ? h("p", { role: "alert" }, `${result.skipped} malformed review roots were skipped.`) : null,

      result.status === "ready" && !result.reviews.length && !/^#?reviews$/i.test(channelName) && h("div", { className: "el-review-notice" },
        h("p", { role: "status" }, result.next || result.crowded ? "No matching reviews in the history loaded so far." : "No Buzz reviews in this channel."),
        channels.channels.length > 1 && h("button", { type: "button", style: styles.button, onClick: () => channelSelect.current?.focus() }, "Choose another channel")),
      channel && /^#?reviews$/i.test(channelName) && h(ChannelLinks, { key: scope + channel, session, scope, channel, refresh }),
      result.reviews.length > 0 && h(ReviewQueue, { reviews: result.reviews, viewer: session.viewer,
        statusEvents, servicePubkeys: trust.servicePubkeys, openRoot }),
      result.crowded && h("p", { style: styles.meta }, "At least 500 reviews share a timestamp. Use the review event ID to open an omitted review."),
      result.moreError && h("p", { role: "alert" }, result.moreError),
      result.next && h("button", { type: "button", style: styles.button, disabled: result.loadingOlder,
        onClick: () => setOlderRequest({ channel, refresh, cursor: result.next }) }, result.loadingOlder ? "Loading older reviews…" : "Load older reviews"),
    );
  }

  // Resolve through the host panel registry, keeping review discovery inside this plugin.
  type ReviewView = "changes" | "visual";
  function threadTarget(session: Pick<RelaySession, "viewer">, scope: string | undefined, channel: string, thread: string, reviewId?: string, view?: ReviewView): ConversationTarget {
    if (!isHex64(session.viewer) || !scope?.endsWith(":" + session.viewer)) throw new Error("Reconnect to this community to open its review thread.");
    const communityOrigin = scope.slice(0, -(session.viewer.length + 1));
    return { version: 1, kind: "conversation", scope: { communityOrigin, viewer: session.viewer },
      channelId: channel, threadRootId: thread, messageId: thread, context: "channel",
      ...(view ? { detail: { target: THREAD_PANEL + reviewId + (view === "visual" ? "/visual" : ""), rootId: thread } } : {}) };
  }
  type OpenThreadProps = Readonly<{
    session: RelaySession;
    scope: string | undefined;
    channel: string;
    thread: string;
    reviewId?: string;
    view?: ReviewView;
    /** Opens a panel target in place; false (or nothing) when it could not. */
    open?: ((target: string) => boolean | undefined) | undefined;
    children?: ReactNode;
  }>;
  function OpenThreadButton({ session, scope, channel, thread, reviewId, view, open, children }: OpenThreadProps) {
    const [error, setError] = useState("");
    const href = "buzz://message/?" + new URLSearchParams({ channel, id: thread, thread }).toString();
    return h(React.Fragment, null,
      h("a", { href, "data-el-button": "outline", onClick: open || navigation(ctx)?.open ? async (event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        try {
          const target = threadTarget(session, scope, channel, thread, reviewId, view);
          if (open && target.detail && open(target.detail.target)) { setError(""); return; }
          const result = await navigation(ctx)?.open?.(target);
          if (result?.status !== "opened") throw new Error("Buzz could not open this thread in the current community.");
          setError("");
        } catch (cause) { setError(errorMessage(cause)); }
      } : undefined }, children),
      error && h("span", { role: "alert" }, error));
  }
  /** Each session's review threads being started: by review id, "sending" or the queued event's id. */
  const pendingThreads = new WeakMap<RelaySession, Map<string, string>>();
  /** A review root's thread as resolved, or why it could not be, for one intent. */
  type ThreadResolution = Readonly<{ intent: object }> & (
    | ReviewThreadLink & Readonly<{ error?: undefined }>
    | Readonly<{ error: string; model?: undefined; anchor?: undefined }>
  );
  function useReviewThread(session: RelaySession | null, root: SignedEvent | null, keys: ReadonlySet<string>, refresh: number) {
    const [state, setState] = useState<ThreadResolution | null>(null);
    const intent = React.useMemo(() => ({}), [session, root, keys, refresh]);
    useEffect(() => {
      if (!session || !root) return;
      let live = true;
      resolveReviewThread(session, root, keys).then((value) => {
        if (live) setState({ intent, ...value });
      }, (error) => { if (live) setState({ intent, error: errorMessage(error) }); });
      return () => { live = false; };
    }, [intent]);
    return state?.intent === intent ? state : null;
  }

  const WorkspaceRefresh = React.createContext<number | null>(null);
  /** ReviewBrowser opens a review here when Buzz can show its thread: the page always has a community scope. */
  function ReviewThreadEntry(props: WorkspaceProps & Readonly<{ scope: string }>) {
    const { session, scope, root, servicePubkeys, initialView, onBack } = props;
    const NativeWorkspace = conversation(ctx)?.ui?.Workspace;
    const NativeThread = conversation(ctx)?.ui?.Thread;
    const [refresh, setRefresh] = useState(0);
    const [legacy, setLegacy] = useState(false);
    const [composerRefresh, setComposerRefresh] = useState(0);
    const [notice, setNotice] = useState("");
    const [busy, setBusy] = useState(false);
    const active = useRef(false);
    const creating = useRef(false);
    const resolution = useReviewThread(session, root, servicePubkeys, refresh);
    useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
    const model = resolution?.model;
    const anchor = resolution?.anchor;
    function refreshAnchor() { setRefresh((n) => n + 1); }
    const pending = pendingThreads.get(session);
    const queued = pending?.get(root.id);
    useEffect(() => {
      if (anchor) pending?.delete(root.id);
      if (!queued || anchor) return;
      const timer = setTimeout(refreshAnchor, 1800);
      return () => clearTimeout(timer);
    }, [queued, anchor]);
    async function startThread() {
      if (!model || creating.current) return;
      creating.current = true; setBusy(true); setNotice("");
      try {
        const confirmedRoot = await readReviewById(session, model.channelId, model.id);
        const verified = await resolveReviewThread(session, confirmedRoot, servicePubkeys);
        if (!active.current || ctx.relay.snapshot().session !== session) return;
        if (verified.anchor) { refreshAnchor(); return; }
        const sent = pendingThreads.get(session) ?? new Map<string, string>();
        const previous = sent.get(root.id);
        // A queued thread was sent through this session's outbox, so the session has one.
        if (previous && !session.outbox?.snapshot?.().some((item) => item.event?.id === previous && item.delivery === "failed")) {
          setNotice("The thread was queued. Check again after Buzz confirms delivery."); refreshAnchor(); return;
        }
        if (!session.outbox?.supports?.(9)) throw new Error("This relay cannot post a review thread.");
        const input = reviewThreadInput(verified.model, session.viewer);
        pendingThreads.set(session, sent);
        sent.set(root.id, "sending");
        let id: string;
        try { id = await session.outbox.send(input); } catch (error) { sent.delete(root.id); throw error; }
        sent.set(root.id, id);
        if (active.current) { setNotice("Thread queued. Waiting for relay confirmation."); refreshAnchor(); }
      } catch (error) { if (active.current) setNotice(errorMessage(error)); }
      finally { creating.current = false; if (active.current) setBusy(false); }
    }
    const back = h("button", { type: "button", "data-el-button": "link", onClick: onBack }, "All reviews");
    if (!resolution) return h("section", { "data-el-review": "", style: styles.page }, back, h("p", { role: "status" }, "Finding the review thread…"));
    // A resolved thread with an anchor always has its review.
    if (!anchor || !model || legacy) return h(React.Fragment, null,
      h("section", { "data-el-review": "", className: "el-review-thread-entry" },
        resolution.error ? h("p", { role: "alert" }, resolution.error) : null,
        !resolution.error && model && !anchor ? h("p", null, "This review has no discussion thread yet.") : null,
        model && !anchor && threadAuthors(model).has(session.viewer?.toLowerCase()) && session.outbox?.supports?.(9) &&
          h("button", { type: "button", "data-el-button": "outline", disabled: busy, onClick: startThread }, busy ? "Checking…" : "Start review thread"),
        anchor && h("button", { type: "button", "data-el-button": "outline", onClick: () => setLegacy(false) }, "Return to thread"),
        !anchor && h("button", { type: "button", "data-el-button": "link", onClick: refreshAnchor }, "Check for thread"),
        notice && h("p", { role: "status" }, notice)),
      h(Workspace, { ...props, threadId: anchor?.id ?? null, publishUnavailable: Boolean(resolution.error) }));
    const detail = THREAD_PANEL + model.id + (initialView === "visual" ? "/visual" : "");
    const card = h("section", { "data-el-review": "", className: "el-review-thread-entry el-review-thread-intro", "aria-label": "Review conversation" },
      back, h("h1", { "data-el-page-title": "" }, model.title),
      h("p", { className: "el-thread-meta" }, [model.branchName || model.repoAddress, model.commit.slice(0, 12)].join(" · ")),
      h("div", { style: styles.row },
        (!NativeWorkspace || !conversation(ctx)?.registerAccessory) && navigation(ctx)?.open && h(OpenThreadButton, { session, scope, channel: model.channelId, thread: anchor.id, reviewId: model.id, view: "changes" }, "Inspect change"),
        h(OpenThreadButton, { session, scope, channel: model.channelId, thread: anchor.id, reviewId: model.id }, "Open in Channels"),
        !navigation(ctx)?.open && h("button", { type: "button", "data-el-button": "outline", onClick: () => setLegacy(true) }, "Inspect change")));
    if (NativeWorkspace) return h(WorkspaceRefresh.Provider, { value: composerRefresh }, h(NativeWorkspace, { id: "enrichlayer.review:" + model.id,
      session, scope, label: model.title, target: { channelId: model.channelId, threadId: anchor.id },
      intro: card, ...(initialView === "visual" ? { detail: { target: detail, rootId: anchor.id } } : {}),
      actions: [{ label: "All reviews", run: onBack }, { label: "Review details", run: () => setLegacy(true) },
        { label: "Refresh reviews", run: () => setComposerRefresh(n => n + 1) }] }));
    // ReviewBrowser opens this entry only where Buzz has a Workspace or a Thread, and there is no Workspace here.
    return h("div", { className: "el-review-hosted-thread" }, card,
      NativeThread ? h(NativeThread, { session, scope, channelId: model.channelId, messageId: anchor.id }) : null);
  }

  function ThreadPanel(props: PanelProps) {
    return h("div", { "data-el-review-dock": "", style: { display: "contents" } }, h(ThreadPanelContents, props));
  }
  function ThreadPanelContents({ target, context, close }: PanelProps) {
    const parsed = REVIEW_PANEL_ROUTE.exec(target ?? "");
    const connection = connectionSnapshot();
    const session = connection.status === "ready" ? connection.session : null;
    const channel = context?.channelId, thread = context?.rootId;
    const [state, setState] = useState<Readonly<{ intent: object; root?: SignedEvent; error?: string }> | null>(null);
    const [error, setError] = useState("");
    const trust = useServiceKeys(session);
    const statuses = useArtifactEvents(session, channel, CHANGE_STATUS_TYPE);
    useReviewStyles();
    const intent = React.useMemo(() => ({}), [session, connection.scope, channel, thread, target, trust.servicePubkeys]);
    useEffect(() => {
      if (!session || !parsed || !channel || !isHex64(thread)) return;
      let live = true;
      (async () => {
        const root = await readReviewById(session, channel, parsed[1]);
        const result = await resolveReviewThread(session, root, trust.servicePubkeys);
        if (result.anchor?.id !== thread) throw new Error("This review belongs to another discussion thread.");
        if (live) setState({ intent, root });
      })().catch((cause) => { if (live) setState({ intent, error: errorMessage(cause) }); });
      return () => { live = false; };
    }, [intent]);
    if (!session || !parsed || !channel || !isHex64(thread)) return h("p", { role: "status" }, "Open the review from its discussion thread.");
    if (state?.intent !== intent || !state.root) return h("p", { role: state?.intent === intent && state.error ? "alert" : "status" },
      state?.intent === intent && state.error ? state.error : "Loading the linked review…");
    return h(React.Fragment, null, error && h("p", { role: "alert" }, error),
      h(Workspace, { key: target + thread, session, scope: connection.scope, root: state.root, threadId: thread, initialView: parsed[2] ? "visual" : "changes",
        servicePubkeys: trust.servicePubkeys, developmentKeys: trust.development, statusEvents: statuses, onBack: close, backLabel: "Back to thread",
        onOpenMember: async (member: SignedEvent) => {
          try {
            const memberChannel = tag(member, "h");
            if (!memberChannel || !channelTag(member, memberChannel)) throw new Error("The bundle member has no unique review channel.");
            const targetScope = threadTarget(session, connection.scope, channel, thread).scope;
            const result = await navigation(ctx)?.open?.({ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews", scope: targetScope,
              params: { channel: memberChannel, review: member.id } });
            if (result?.status !== "opened") throw new Error("Buzz could not open the bundle member.");
          } catch (cause) { setError(errorMessage(cause)); }
        } }));
  }
  // The host still owns message text, replying and composer state. Only the active
  // review thread reads protocol activity; ordinary messages don't start per-row reads.
  /** A message's review activity in a thread: the review it belongs to and how it is labelled. */
  type ActivityRow = Readonly<{ reviewId: string; label: string; visual?: boolean }>;
  /** Each session's open review threads (by `<channel>/<thread>`), and each one's activity by message id. */
  const visibleActivity = new WeakMap<RelaySession, Map<string, ReadonlyMap<string, ActivityRow>>>();
  const activityListeners = new Set<() => void>();
  function publishActivity(session: RelaySession, key: string, value: ReadonlyMap<string, ActivityRow>) {
    let channels = visibleActivity.get(session);
    if (!channels) { channels = new Map(); visibleActivity.set(session, channels); }
    channels.set(key, value);
    for (const notify of activityListeners) notify();
    return () => {
      if (channels.get(key) !== value) return;
      channels.delete(key);
      for (const notify of activityListeners) notify();
    };
  }
  const subscribeActivity = (notify: () => void) => { activityListeners.add(notify); return () => activityListeners.delete(notify); };
  function ReviewMessageActivity({ session, scope, channelId, threadRootId, message, open }: AccessoryProps) {
    const thread = threadRootId || message?.threadRootId || message?.id;
    const read = () => visibleActivity.get(session)?.get(channelId + "/" + thread)?.get(message?.id) ?? null;
    const row = useSyncExternalStore(subscribeActivity, read, read);
    if (!row || message?.channelId !== channelId) return null;
    return h("span", { "data-el-review": "", className: "el-review-thread-activity" },
      // The message is here (its channel matched), so the thread is its root or the message itself.
      h(OpenThreadButton, { session, scope, channel: channelId, thread: thread ?? message.id, open, reviewId: row.reviewId, view: row.visual ? "visual" : "changes" }, row.label));
  }
  function ProviderPanel({ target, context, close }: PanelProps) {
    const connection = connectionSnapshot();
    const session = connection.status === "ready" ? connection.session : null;
    const channel = context?.channelId, thread = context?.rootId;
    const intent = React.useMemo(() => ({}), [session, connection.scope, channel, thread, target]);
    const [verified, setVerified] = useState<Readonly<{ intent: object; link?: ForgeLink | undefined }> | null>(null);
    useReviewStyles();
    useEffect(() => {
      let live = true;
      if (session && channel && isHex64(thread)) {
        readConfirmedReviews(session, [{ kinds: [9], ids: [thread], "#h": [channel], limit: 1 }]).then(events => {
          const root = events.find(event => event.id === thread && topLevelMessage(event, channel));
          const link = providerLinks(root).find(l => providerTarget(l) === target);
          if (live) setVerified({ intent, link });
        }, () => { if (live) setVerified({ intent }); });
      }
      return () => { live = false; };
    }, [intent]);
    if (!session || verified?.intent !== intent) return h("p", null, "Checking the review thread…");
    return verified.link ? h(ProviderReview, { link: verified.link, viewer: session.viewer, close }) :
      h("p", { role: "alert" }, "This review link could not be verified in this thread.");
  }

  /** A review pass remembered on this device: the head it was at and each file patch's fingerprint, as stored. */
  type ReviewPass = Readonly<{ head?: unknown; hashes: readonly unknown[] }>;
  const isReviewPass = (value: unknown): value is ReviewPass => isObject(value) && Array.isArray(value.hashes);
  /** A provider anchor's line field: `oldLine` or `newLine`, as `side + "Line"`. */
  const lineKey = (side: "old" | "new") => side === "old" ? "oldLine" : "newLine";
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
        setNotice(errorMessage(e) + " Check the desktop review helper and refresh.");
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
      try { localStorage.setItem(fingerprints.key, JSON.stringify(pass)); setBaseline(pass); }
      catch { setNotice("Cannot save your place on this device."); }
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

  function ReviewComposerCard(props: AccessoryProps) {
    const { session, scope, channelId, threadRootId } = props;
    const [seen, setSeen] = useState<Readonly<{ intent: object; anchor?: SignedEvent; links?: ForgeLink[] }> | null>(null);
    const intent = React.useMemo(() => ({}), [session, scope, channelId, threadRootId]);
    useEffect(() => {
      if (!session || !isHex64(threadRootId)) return;
      let live = true;
      readConfirmedReviews(session, [{ kinds: [9], ids: [threadRootId], "#h": [channelId], limit: 1 }]).then((events) => {
        const anchor = events.find((event) => event.id === threadRootId && topLevelMessage(event, channelId));
        if (live && anchor && (parseReviewOpen(anchor, channelId) || roles(anchor).includes(REVIEW_THREAD))) setSeen({ intent, anchor });
        else if (live && anchor) setSeen({ intent, links: providerLinks(anchor) });
      }, () => {});
      return () => { live = false; };
    }, [intent]);
    if (seen?.intent === intent && seen.links) return seen.links.map(link =>
      h("button", { key: link.url, type: "button", "data-el-button": "outline", onClick: () =>
        ctx.panels?.requestOpen ? ctx.panels.requestOpen({ target: providerTarget(link), channelId, rootId: threadRootId }) :
        props.open?.(providerTarget(link)) }, "Inspect " + link.name + " · " + link.repo + " · " + link.number));
    // A thread is seen only for a thread root with an event id, and without links it is seen with its anchor.
    return seen?.intent === intent && isHex64(threadRootId) && seen.anchor ? h(BoundReviewCard, { ...props, threadRootId, anchor: seen.anchor }) : null;
  }
  type BoundReviewCardProps = AccessoryProps & Readonly<{ threadRootId: string; anchor: SignedEvent }>;
  function BoundReviewCard({ session, scope, channelId, threadRootId, anchor, open }: BoundReviewCardProps) {
    const [state, setState] = useState<Readonly<{ intent: object; models: ThreadReview[]; error?: true }> | null>(null);
    const [refresh, setRefresh] = useState(0);
    const keys = useServiceKeys(session);
    const workspaceRefresh = React.useContext(WorkspaceRefresh);
    const intent = React.useMemo(() => ({}), [session, scope, channelId, threadRootId, refresh, workspaceRefresh, keys.servicePubkeys, anchor]);
    const request = parseReviewOpen(anchor, channelId);
    useReviewStyles();
    useEffect(() => {
      let live = true;
      let release: (() => void) | undefined;
      (async () => {
        const models = await reviewsInThread(session, channelId, threadRootId, keys.servicePubkeys, anchor);
        const rows = new Map<string, ActivityRow>();
        if (models.length === 1) rows.set(anchor.id, { reviewId: models[0].id, label: request ? "Review request" : "Review thread" });
        if (models.length) {
          const events = await readConfirmedReviews(session, [
            { kinds: [9], "#e": [threadRootId], "#h": [channelId], "#t": [REVIEW_PROTOCOL], limit: 200 },
            { kinds: [9], "#e": models.map((model) => model.id), "#h": [channelId], "#t": [VisualReview.VISUAL_REVIEW_LABEL], limit: 100 },
          ]);
          for (const model of models) {
            const current = reviewModel(model.root, [...model.related, ...events]);
            const runs = VisualReview.visualReviewMessages(events, model, VisualReview.visualReviewSigners(model, keys.servicePubkeys));
            model.hasVisual = runs.length > 0;
            for (const event of events) {
              if (markedId(event, "root") !== threadRootId || !channelTag(event, channelId) || markedId(event, "review") !== model.id ||
                tag(event, "a") !== model.repoAddress || tag(event, "c") !== model.commit) continue;
              const decision = [...current.approvals, ...current.changeRequests].find((item) => item.id === event.id);
              const comment = current.comments.find((item) => item.id === event.id);
              let label = decision ? (decision.decision === "approval" ? "Head approval" : "Changes requested") : null;
              if (!label && runs.some((run) => run.id === event.id)) label = "Visual evidence";
              if (!label && comment?.anchor?.frame) label = "Frame discussion";
              if (!label && comment?.anchor?.path) label = `Line discussion · ${comment.anchor.path}`;
              if (label) rows.set(event.id, { reviewId: model.id, label, visual: model.hasVisual && (label === "Visual evidence" || Boolean(comment?.anchor?.frame)) });
            }
          }
        }
        if (live) { release = publishActivity(session, channelId + "/" + threadRootId, rows); setState({ intent, models }); }
      })().catch(() => { if (live) setState({ intent, error: true, models: [] }); });
      return () => { live = false; release?.(); };
    }, [intent]);
    const reviewIds = (state?.models ?? []).map((model) => model.id).sort().join(",");
    useEffect(() => {
      let feed: ReturnType<RelaySession["observe"]> | undefined;
      const filters: ReadFilter[] = [{ kinds: [9], "#h": [channelId], "#e": [threadRootId], "#t": [REVIEW_PROTOCOL], limit: 200 }];
      if (reviewIds) {
        const ids = reviewIds.split(",");
        filters.push({ kinds: [9], "#h": [channelId], "#e": ids, "#t": [VisualReview.VISUAL_REVIEW_LABEL, "review-request"], limit: 100 },
          { kinds: [1619, 1630, 1631, 1632, 1633], "#E": ids, limit: 100 },
          { kinds: [1619, 1630, 1631, 1632, 1633], "#e": ids, limit: 100 });
      }
      try { feed = session.observe?.(filters); }
      catch { return; } // The manual refresh also works when the host is at its subscription limit.
      if (!feed) return;
      const version = () => (feed.snapshot()?.events ?? []).map((event: SignedEvent) => [event.id, event.delivery, event.pending].join(":")).sort().join(",");
      let observed = version();
      const stop = feed.subscribe(() => {
        const current = version();
        if (current !== observed) { observed = current; setRefresh((n) => n + 1); }
      });
      return () => { stop(); feed.dispose(); };
    }, [session, channelId, threadRootId, reviewIds]);
    const models = state?.intent === intent ? state.models : [];
    if (!request && !models.length) return null;
    // Composer callbacks can open a panel without its root. Carry the verified
    // thread through the host's panel request or its conversation target.
    const openDetails = panels(ctx)?.requestOpen
      ? (target: string) => panels(ctx)?.requestOpen?.({ target, channelId, rootId: threadRootId })
      : navigation(ctx)?.open ? undefined : open;
    return h("section", { "data-el-review": "", className: "el-review-thread-strip", "aria-label": "Reviews in this thread" },
      !models.length && request && h("div", null, h("strong", null, request.subject),
        h("p", { role: "status", style: styles.meta }, state?.error ? "Review details are unavailable." :
          state?.intent === intent ? "Waiting for the review to open." : "Checking review details…")),
      models.map((model) => h("div", { key: model.id, className: "el-thread-revision" },
        h("span", { className: "el-thread-revision-label" }, h("strong", null, model.title), h("code", null, model.commit.slice(0, 12))),
        h(OpenThreadButton, { session, scope, channel: channelId, thread: threadRootId, open: openDetails, reviewId: model.id, view: "changes" }, "Inspect change"),
        model.hasVisual && h(React.Fragment, null, " ", h(OpenThreadButton, { session, scope, channel: channelId, thread: threadRootId, open: openDetails, reviewId: model.id, view: "visual" }, "Visual evidence")))),
      workspaceRefresh === null && h("button", { type: "button", "data-el-button": "link", className: "el-thread-refresh",
        "aria-label": "Refresh reviews", title: "Refresh reviews", onClick: () => setRefresh((n) => n + 1) },
        decisionIcon("M13 6a5 5 0 1 0 0 5M13 2v4H9")));
  }

  /** A session's channel list (without a status on Buzz versions before it), or the empty stand-in without a session. */
  type ChannelList = ReturnType<RelaySession["channels"]["list"]>;
  type FeedChannels = (Omit<ChannelList, "status"> & Readonly<{ status?: ChannelList["status"] }>) | typeof EMPTY_ARTIFACT_SNAPSHOT;
  function ReviewDecisionFeed({ scope, onSnapshot, refresh, audience = "mine" }: DecisionFeedProps) {
    const connection = connectionSnapshot();
    const session = connection.status === "ready" && connection.scope === scope ? connection.session : null;
    const trust = useServiceKeys(session);
    const list = useSyncExternalStore<FeedChannels>(session?.channels?.subscribeList ?? noopArtifactSubscribe,
      session?.channels?.list ?? emptyArtifactSnapshot, session?.channels?.list ?? emptyArtifactSnapshot);
    const ids = JSON.stringify((list.channels ?? []).filter((channel) => !channel.cached).map((channel) => channel.id).sort());
    // A list without channels has none (undefined > 0 is false).
    const ready = list.status === "ready" || (list.status == null && (list.channels?.length ?? 0) > 0);
    useEffect(() => { session?.channels?.ensureList?.(); }, [session]);
    useEffect(() => {
      let live = true;
      if (typeof onSnapshot !== "function") return undefined;
      if (!session || !ready) {
        const waiting = connection.status === "connecting" || (session?.channels?.list && list.status !== "error");
        onSnapshot({ status: waiting ? "loading" : "error", items: [] });
        return undefined;
      }
      onSnapshot({ status: "loading", items: [] });
      // Untyped boundary: ids is the JSON text of a list of channel ids (above).
      readReviewDecisionFeed(session, JSON.parse(ids) as string[], trust.servicePubkeys, audience).then(
        (snapshot) => { if (live) onSnapshot(snapshot); },
        () => { if (live) onSnapshot({ status: "error", items: [] }); });
      return () => { live = false; };
    }, [session, ready, scope, ids, refresh, audience, trust.servicePubkeys, connection.status, list.status, onSnapshot]);
    return null;
  }
  panels(ctx)?.register({ id: "provider-review", title: "Provider review", matches: target =>
    typeof target === "string" && target.startsWith("enrichlayer.review:provider:"), component: ProviderPanel });
  panels(ctx)?.register({ id: "thread-review", title: "Review details", matches: (target) => typeof target === "string" && REVIEW_PANEL_ROUTE.test(target),
    addressable: true, keepOpen: true, component: ThreadPanel });
  // The message body is a signed interchange record. Give the conversation a
  // readable rendition; authority and action controls live in the review panel.
  /** A visual feedback record as the conversation shows it: its summary and how many pins and responses it has. */
  type FeedbackRecord = Readonly<{ summary: string; pins: readonly unknown[]; findingResponses: readonly unknown[] }>;
  // Anything else is not a record (before, reading a field of null threw, and the catch answered null for it too).
  const isFeedbackRecord = (value: unknown): value is FeedbackRecord => isObject(value) &&
    typeof value.summary === "string" && Array.isArray(value.pins) && Array.isArray(value.findingResponses);
  function messageFeedback(message: Readonly<{ sourceContent?: string; content?: string }> | null | undefined) {
    const body = message?.sourceContent ?? message?.content;
    if (typeof body !== "string" || body.length > 60000 || !body.startsWith('{"version":1,"kind":"enrichlayer.visual-feedback"')) return null;
    try {
      const value = JSON.parse(body);
      if (!isFeedbackRecord(value)) return null;
      return value;
    } catch { return null; }
  }
  ctx.conversation?.registerMessage?.({
    id: "visual-feedback", title: "Visual feedback", matches: message => Boolean(messageFeedback(message)),
    component: ({ message }) => {
      const value = messageFeedback(message);
      if (!value) return null;
      return h("div", null, h("strong", null, "Visual feedback"), value.summary && h("p", null, value.summary),
        h("span", null, value.findingResponses.length + " finding responses · " + value.pins.length + " pins"));
    },
  });
  ctx.conversation?.registerAccessory?.({ id: "thread-activity", title: "Review activity", placement: "message", component: ReviewMessageActivity });
  ctx.conversation?.registerAccessory?.({ id: "thread-review", title: "Review in this thread", placement: "composer", component: ReviewComposerCard });
  panels(ctx)?.register({ id: "decision-feed", title: "Requested reviews", matches: (target) => target === "enrichlayer.review:decision-feed",
    component: ReviewDecisionFeed });
  ctx.pages.register({
    id: "reviews",
    title: "Reviews",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => reviewRoute(params) !== null },
    component: ReviewPage,
  });
}
