// Reviews in Buzz's conversations: the review activity beside a thread's messages, the review card above a review
// thread's composer, and the readable rendition of a visual feedback message.
import { REVIEW_PROTOCOL, REVIEW_THREAD, isHex64 } from "./constants";
import { channelTag, markedId, readConfirmedReviews, readTopLevelMessage, reviewUpdateFilters, reviewsInThread } from "./discovery";
import { roles, tag } from "./events";
import { navigation, panels, type AccessoryProps } from "./host";
import { reviewModel } from "./model";
import type { TargetOpener } from "@buzz/author";
import type { LinkPreviewProps } from "./standard/host";
import { cardAction } from "./gitlab-access";
import type { GitLabConnectionViews } from "./gitlab-connection";
import { forgeLink, messageLinks, providerTarget, reviewRef, type ForgeLink } from "./provider";
import { readShownMessage } from "./provider-link";
import type { RelayHooks } from "./relay-hooks";
import { parseReviewOpen } from "./review-open";
import type { ReviewRuntime } from "./runtime";
import { isPlainObject } from "./standard/json";
import { styles } from "./styles";
import type { ThreadViews } from "./thread";
import type { ReadFilter, RelaySession, SignedEvent, ThreadReview } from "./types";
import * as VisualReview from "./visual-review";

/** A visual feedback record as the conversation shows it: its summary and how many pins and responses it has. */
type FeedbackRecord = Readonly<{ summary: string; pins: readonly unknown[]; findingResponses: readonly unknown[] }>;
// Anything else is not a record (before, reading a field of null threw, and the catch answered null for it too).
const isFeedbackRecord = (value: unknown): value is FeedbackRecord => isPlainObject(value) &&
  typeof value.summary === "string" && Array.isArray(value.pins) && Array.isArray(value.findingResponses);
/** A message's visual feedback record, or null when its body is not one. */
export function messageFeedback(message: Readonly<{ sourceContent?: string; content?: string }> | null | undefined) {
  const body = message?.sourceContent ?? message?.content;
  if (typeof body !== "string" || body.length > 60000 || !body.startsWith('{"version":1,"kind":"enrichlayer.visual-feedback"')) return null;
  try {
    const value = JSON.parse(body);
    if (!isFeedbackRecord(value)) return null;
    return value;
  } catch { return null; }
}

/** What this module draws with from the other modules. */
type ConversationParts = Pick<ThreadViews & RelayHooks & GitLabConnectionViews, "OpenThreadButton" | "useServiceKeys" | "useGitLabAccess" | "openGitLabSection">;

export function createConversationViews(rt: ReviewRuntime, { OpenThreadButton, useServiceKeys, useGitLabAccess, openGitLabSection }: ConversationParts) {
  const { ctx, React, h, useReviewStyles, decisionIcon, WorkspaceRefresh } = rt;
  const { useEffect, useState, useSyncExternalStore } = React;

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
  function ReviewPreview({ url, messageId, opener }: LinkPreviewProps & { opener?: TargetOpener }) {
    useReviewStyles();
    const link = forgeLink(url);
    if (!link) return null;
    const target = isHex64(messageId) ? providerTarget(link, messageId) : null;
    return h("div", { className: "el-review-preview" },
      h("a", { href: url, title: "Open in " + link.name },
        h("span", null, link.name === "GitHub" ? "GitHub pull request" : "GitLab merge request"),
        h("strong", null, reviewRef(link))),
      target && opener?.canOpen(target) && (link.name === "GitLab" ? h(GitLabReviewAction, { link, open: () => opener.open(target) })
        : reviewChanges(link, () => opener.open(target))));
  }
  const reviewChanges = (link: ForgeLink, open: () => void) => h(rt.ReviewButton, { size: "sm", variant: "prominent",
    "aria-label": "Review changes in " + reviewRef(link), onClick: open }, decisionIcon("M2 2h12v12H2zM5 6h6M8 3v6M5 11h6"), "Review changes");
  /**
   * A GitLab merge request card's action, agreeing with what can load it (gitlab-access.ts, cardAction): Review changes,
   * Connect GitLab (the Reviews page's GitLab section), or nothing beyond the link where Buzz cannot read GitLab.
   */
  function GitLabReviewAction({ link, open }: Readonly<{ link: ForgeLink; open(): void }>) {
    const action = cardAction(useGitLabAccess());
    if (action === "review") return reviewChanges(link, open);
    if (action === "link") return null;
    return h(rt.ReviewButton, { size: "sm", variant: "subtle", "aria-label": "Connect GitLab to review " + reviewRef(link),
      onClick: () => { void openGitLabSection(); } }, "Connect GitLab");
  }

  function ReviewMessageActivity({ session, scope, channelId, threadRootId, message, open }: AccessoryProps) {
    const thread = threadRootId || message?.threadRootId || message?.id;
    const read = () => {
      const id = message?.id;
      return id === undefined ? null : visibleActivity.get(session)?.get(channelId + "/" + thread)?.get(id) ?? null;
    };
    const row = useSyncExternalStore(subscribeActivity, read, read);
    if (!row || message?.channelId !== channelId) return null;
    return h("span", { "data-el-review": "", className: "el-review-thread-activity" },
      // The message is here (its channel matched), so the thread is its root or the message itself.
      h(OpenThreadButton, { session, scope, channel: channelId, thread: thread ?? message.id, open, reviewId: row.reviewId, view: row.visual ? "visual" : "changes" }, decisionIcon("M2 2h12v12H2zM5 6h6M8 3v6M5 11h6"), row.label));
  }
  function ReviewComposerCard(props: AccessoryProps) {
    const { session, scope, channelId, threadRootId } = props;
    const [seen, setSeen] = useState<Readonly<{ intent: object; anchor?: SignedEvent; links?: ForgeLink[] }> | null>(null);
    const intent = React.useMemo(() => ({}), [session, scope, channelId, threadRootId]);
    useEffect(() => {
      if (!session || !isHex64(threadRootId)) return;
      let live = true;
      readTopLevelMessage(session, channelId, threadRootId).then(async (anchor) => {
        if (live && anchor && (parseReviewOpen(anchor, channelId) || roles(anchor).includes(REVIEW_THREAD))) setSeen({ intent, anchor });
        // The links the root shows, after its author's latest edit, as the provider panel checks them.
        else if (live && anchor) {
          const shown = await readShownMessage(session, channelId, threadRootId);
          if (live && shown) setSeen({ intent, links: messageLinks(shown.text).slice(0, 12) });
        }
      }).catch(() => {});
      return () => { live = false; };
    }, [intent]);
    if (seen?.intent === intent && seen.links) return seen.links.map(link =>
      h(link.name === "GitLab" ? ComposerGitLabLink : ComposerLink, { key: link.url, link, open: () =>
        ctx.panels?.requestOpen ? ctx.panels.requestOpen({ target: providerTarget(link), channelId, rootId: threadRootId }) :
        props.open?.(providerTarget(link)) }));
    // A thread is seen only for a thread root with an event id, and without links it is seen with its anchor.
    return seen?.intent === intent && isHex64(threadRootId) && seen.anchor ? h(BoundReviewCard, { ...props, threadRootId, anchor: seen.anchor }) : null;
  }
  type ComposerLinkProps = Readonly<{ link: ForgeLink; open(): void }>;
  const ComposerLink = ({ link, open }: ComposerLinkProps) =>
    h(rt.ReviewButton, { size: "sm", variant: "subtle", onClick: open }, "Review " + reviewRef(link));
  /** The composer card's button for a GitLab link, as the link card decides it. */
  function ComposerGitLabLink({ link, open }: ComposerLinkProps) {
    const action = cardAction(useGitLabAccess());
    if (action === "review") return h(ComposerLink, { link, open });
    if (action === "link") return null;
    return h(rt.ReviewButton, { size: "sm", variant: "subtle", onClick: () => { void openGitLabSection(); } }, "Connect GitLab to review " + reviewRef(link));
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
        if (models.length === 1) rows.set(anchor.id, { reviewId: models[0].id, label: request ? "Review request" : "Inspect change" });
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
          ...reviewUpdateFilters(ids, 100));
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
        h("span", { className: "el-thread-revision-label" }, h("strong", null, model.title), h("code", null, model.cloneUrls.length ? "Artifacts · " : null, model.commit.slice(0, 12))),
        h(OpenThreadButton, { session, scope, channel: channelId, thread: threadRootId, open: openDetails, reviewId: model.id, view: "changes" }, decisionIcon("M2 2h12v12H2zM5 6h6M8 3v6M5 11h6"), "Inspect change"),
        model.hasVisual && h(React.Fragment, null, " ", h(OpenThreadButton, { session, scope, channel: channelId, thread: threadRootId, open: openDetails, reviewId: model.id, view: "visual" }, decisionIcon("M2 2h12v12H2zM2 11l4-4 3 3 2-2 3 3"), "Visual evidence")))),
      workspaceRefresh === null && h("button", { type: "button", "data-el-button": "link", className: "el-thread-refresh",
        "aria-label": "Refresh reviews", title: "Refresh reviews", onClick: () => setRefresh((n) => n + 1) },
        decisionIcon("M13 6a5 5 0 1 0 0 5M13 2v4H9")));
  }
  return { ReviewMessageActivity, ReviewComposerCard, ReviewPreview };
}
