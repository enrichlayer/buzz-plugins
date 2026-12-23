// Reviews in Buzz's conversations: the review activity beside a thread's messages, the review card above a review
// thread's composer, and the readable rendition of a visual feedback message.
import { createCardReader, pipelineLink } from "./card-summary";
import { createComposerReviews } from "./composer-reviews";
import { HIDDEN_PREVIEWS_STORAGE, REVIEW_PROTOCOL, REVIEW_THREAD, isHex64 } from "./constants";
import { channelTag, markedId, readConfirmedReviews, readTopLevelMessage, reviewUpdateFilters, reviewsInThread } from "./discovery";
import { roles, tag } from "./events";
import { navigation, panels, smallCardUi, type AccessoryProps } from "./host";
import { reviewModel } from "./model";
import type { TargetOpener } from "@buzz/author";
import type { ComponentType, KeyboardEvent, MouseEvent } from "react";
import type { LinkPreviewProps, PluginButtonProps } from "./standard/host";
import { cardAction } from "./gitlab-access";
import type { GitLabConnectionViews } from "./gitlab-connection";
import { forgeLink, messageLinks, providerTarget, reviewRef, type ForgeLink } from "./provider";
import { readShownMessage } from "./provider-link";
import type { RelayHooks } from "./relay-hooks";
import { parseReviewOpen } from "./review-open";
import type { ReviewRuntime } from "./runtime";
import { fieldOf, isPlainObject, list } from "./standard/json";
import { LINK_MARKS } from "./standard/link-marks";
import { shortLink } from "./standard/short-links";
import { readStoredJson, writeStored } from "./standard/storage";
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
type ConversationParts = Pick<ThreadViews & RelayHooks & GitLabConnectionViews, "OpenThreadButton" | "useServiceKeys" | "useGitLabAccess">;

type DismissableReviewPreviewProps = LinkPreviewProps & {
  opener?: TargetOpener;
  dismiss?: (() => Promise<void>) | undefined;
  /** The slot Buzz draws the card in (contracts.ts LinkPreviewProps.size, Buzz 1.0.16 and later); absent before. */
  size?: "small" | "large" | undefined;
};

const MAX_HIDDEN_PREVIEWS = 500;
const MAX_HIDDEN_CHARS = 32_000;
const MAX_KEY_PART = 512;
const isKeyPart = (v: unknown): v is string => typeof v === "string" && v.length <= MAX_KEY_PART;
const hiddenKey = (scope: string, messageId: string, target: string) => JSON.stringify([scope, messageId, target]);

function readHiddenPreviewKeys(): Set<string> {
  const saved = readStoredJson(HIDDEN_PREVIEWS_STORAGE);
  const keys = new Set<string>();
  if (fieldOf(saved, "v") !== 1) return keys;
  for (const entry of list(fieldOf(saved, "cards"))) {
    if (!Array.isArray(entry) || entry.length !== 3 || !entry.every(isKeyPart) || !entry[1] || !entry[2]) continue;
    const k = hiddenKey(entry[0], entry[1], entry[2]);
    keys.delete(k);
    keys.add(k);
  }
  for (const oldest of keys) {
    if (keys.size <= MAX_HIDDEN_PREVIEWS) break;
    keys.delete(oldest);
  }
  return keys;
}

function writeHiddenPreviewKeys(keys: Set<string>): boolean {
  for (;;) {
    const raw = '{"v":1,"cards":[' + [...keys].join(",") + "]}";
    const oldest = keys.values().next();
    if (raw.length > MAX_HIDDEN_CHARS && !oldest.done) {
      keys.delete(oldest.value);
      continue;
    }
    return writeStored(HIDDEN_PREVIEWS_STORAGE, raw);
  }
}

function createHiddenPreviews() {
  let keys = readHiddenPreviewKeys();
  let version = 0;
  let stored = true;
  const listeners = new Set<() => void>();
  const notify = () => {
    version++;
    for (const fn of [...listeners]) fn();
  };
  const onStorage = (event: Event) => {
    const key = fieldOf(event, "key");
    if (key !== null && key !== HIDDEN_PREVIEWS_STORAGE) return;
    if (stored) keys = readHiddenPreviewKeys();
    notify();
  };
  return {
    version: () => version,
    has(scope: string, messageId: string, target: string): boolean {
      if (!listeners.size && stored) keys = readHiddenPreviewKeys();
      return keys.has(hiddenKey(scope, messageId, target));
    },
    hide(scope: string, messageId: string, target: string) {
      if (!isKeyPart(scope) || !isKeyPart(messageId) || !isKeyPart(target) || !messageId || !target) return;
      if (stored) keys = readHiddenPreviewKeys();
      const k = hiddenKey(scope, messageId, target);
      keys.delete(k);
      keys.add(k);
      for (const oldest of keys) {
        if (keys.size <= MAX_HIDDEN_PREVIEWS) break;
        keys.delete(oldest);
      }
      if (!writeHiddenPreviewKeys(keys)) stored = false;
      notify();
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      if (listeners.size === 1 && typeof window?.addEventListener === "function") {
        window.addEventListener("storage", onStorage);
      }
      return () => {
        listeners.delete(fn);
        if (!listeners.size && typeof window?.removeEventListener === "function") {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
  };
}

const hasButtonUi = (ui: unknown): ui is Readonly<{ Button: ComponentType<PluginButtonProps> }> =>
  typeof fieldOf(ui, "Button") === "function";

export function createConversationViews(rt: ReviewRuntime, { OpenThreadButton, useServiceKeys, useGitLabAccess }: ConversationParts) {
  const { ctx, React, h, useReviewStyles, decisionIcon, WorkspaceRefresh } = rt;
  const { useEffect, useState, useSyncExternalStore } = React;
  const hidden = createHiddenPreviews();
  ctx.effect?.(() => hidden.subscribe(() => {}));

  const currentViewer = () => {
    try { return ctx.relay?.snapshot?.()?.session?.viewer ?? ""; } catch { return ""; }
  };
  const currentRelayScope = () => {
    try {
      const snap = ctx.relay?.snapshot?.();
      return typeof fieldOf(snap, "scope") === "string" ? String(fieldOf(snap, "scope")) : "";
    } catch {
      return "";
    }
  };

  const ComposerReviews = createComposerReviews(rt, useGitLabAccess);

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
  const SmallCard = smallCardUi(ctx);
  /** A forge's mark for the small card's tile: 20px in the tile's colour, as SmallCard asks of a service's mark. */
  const useCard = createCardReader(rt);
  const forgeMark = (link: Pick<ForgeLink, "name">) => h("svg", {
    viewBox: "0 0 24 24", width: "20", height: "20", fill: "currentColor", "aria-hidden": "true", focusable: "false",
  }, h("path", { d: LINK_MARKS[link.name === "GitHub" ? "github" : "gitlab"], fillRule: "evenodd" }));
  /**
   * A merge request or pull request card. Without a confirmed reader (gitlab-access.ts, cardAction) it is a plain link
   * card, a real link that opens the site as Buzz's own link previews do (LinkPreview.tsx: open() first, the browser
   * when Buzz declines or a modifier is held). Review changes joins it once a reader is confirmed; nothing here ever
   * asks a person to set something up.
   *
   * In Buzz's preview rail (Buzz 1.0.16 and later) every card gets the small slot, a fixed box that clips what does
   * not fit (LinkPreviews.module.css .slot), so there the card is Buzz's own SmallCard: the forge's mark, the name
   * the link reads as in the message (the standard's short name) over its kind, Review changes as the card's one
   * control, and Buzz's X. Before the rail it is Reviews' own card.
   */
  function ReviewPreview({ url, messageId, open, opener, dismiss, size }: DismissableReviewPreviewProps) {
    useReviewStyles();
    const access = useGitLabAccess();
    useSyncExternalStore(hidden.subscribe, hidden.version, hidden.version);
    const link = forgeLink(url);
    const pipeline = pipelineLink(url);
    const scope = currentRelayScope();
    const hiddenHere = messageId !== undefined && hidden.has(scope, messageId, link?.url ?? url);
    const compact = size === "small" && SmallCard && messageId && !hiddenHere;
    const data = useCard(compact ? link ?? pipeline : null, access, currentViewer());
    if (hiddenHere) return null;
    if (pipeline && compact && SmallCard) {
      return h(SmallCard, { url, open: () => open?.() === true, icon: forgeMark(pipeline),
        title: data?.title ?? "Pipeline #" + pipeline.number, caption: data?.caption ?? pipeline.repo,
        dismiss: async () => {
          const hide = () => hidden.hide(scope, messageId, url);
          if (dismiss) await dismiss().catch(hide); else hide();
        },
      });
    }
    if (!link) return null;
    const hide = () => { if (messageId !== undefined) hidden.hide(scope, messageId, link.url); };
    const kind = link.name === "GitHub" ? "GitHub pull request" : "GitLab merge request";
    const target = isHex64(messageId) ? providerTarget(link, messageId) : null;
    const review = target && opener?.canOpen(target) && cardAction(access, link.name) === "review" ? () => opener.open(target) : null;
    if (size === "small" && SmallCard) return h(SmallCard, {
      url, open: () => open?.() === true, title: data?.title ?? shortLink(link.url)?.name ?? reviewRef(link), caption: data?.caption ?? kind,
      // The slot is 24rem beside another card, and the control takes its width from the name: the short label keeps
      // group/project!123 whole there. Its accessible name is still Review changes in <reference>.
      icon: forgeMark(link), action: review && reviewChanges(link, review, "Review"),
      // Buzz's X: the link is rewritten as <url> where Buzz can edit the message, else the card is hidden on this device.
      dismiss: messageId === undefined ? undefined : async () => {
        if (typeof dismiss === "function") await dismiss().catch(hide);
        else hide();
      },
    });
    const close = messageId !== undefined
      ? (typeof dismiss === "function"
          ? { label: "Remove preview for everyone" as const, run: () => { dismiss().catch(hide); } }
          : { label: "Hide preview" as const, run: hide })
      : null;
    let ui: unknown;
    try { ui = ctx.reflect?.get?.("ui"); } catch { ui = undefined; }
    const xIcon = h("svg", {
      viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor",
      strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false",
    }, h("path", { d: "M18 6l-12 12" }), h("path", { d: "M6 6l12 12" }));
    return h("div", { className: "el-review-preview" },
      h("a", { href: url, target: "_blank", rel: "noopener noreferrer", title: "Open in " + link.name, onClick: openThroughHost(open) },
        h("span", null, kind),
        h("strong", null, reviewRef(link))),
      review && reviewChanges(link, review),
      close && h("span", { className: "el-review-preview-close" },
        hasButtonUi(ui)
          ? h(ui.Button, { variant: "ghost", size: "sm", "aria-label": close.label, title: close.label, onClick: close.run }, xIcon)
          : h("span", {
              role: "button", tabIndex: 0, className: "el-review-preview-close-btn", "aria-label": close.label, title: close.label,
              onClick: (event) => { event.preventDefault(); event.stopPropagation(); close.run(); },
              onKeyDown: (event: KeyboardEvent<HTMLSpanElement>) => {
                if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); close.run(); }
              },
            }, xIcon)));
  }
  /** A link's click: Buzz's open() first; when it declines, or a modifier key is held, the native click opens the browser. */
  function openThroughHost(open: LinkPreviewProps["open"]) {
    return (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (open?.() === true) event.preventDefault();
    };
  }
  const reviewChanges = (link: ForgeLink, open: () => void, label = "Review changes") => h(rt.ReviewButton, { size: "sm", variant: "prominent",
    "aria-label": "Review changes in " + reviewRef(link), title: "Review changes", onClick: open }, decisionIcon("M2 2h12v12H2zM5 6h6M8 3v6M5 11h6"), label);

  function ReviewMessageActivity({ session, scope, channelId, threadRootId, message, open }: AccessoryProps) {
    const thread = threadRootId || message?.threadRootId || message?.id;
    const read = () => {
      const id = message?.id;
      return id === undefined ? null : visibleActivity.get(session)?.get(channelId + "/" + thread)?.get(id) ?? null;
    };
    const row = useSyncExternalStore(subscribeActivity, read, read);
    if (!row || message?.channelId !== channelId) return null;
    const isOwn = Boolean(session?.viewer && message?.authorId === session.viewer && !fieldOf(message, "workflowOwnerId"));
    return h("span", { "data-el-review": "", className: "el-review-thread-activity", "data-el-own": isOwn ? "" : undefined },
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
    if (seen?.intent === intent && seen.links) return h(ComposerReviews, {
      key: threadRootId, links: seen.links, viewer: session.viewer,
      open: link => ctx.panels?.requestOpen ? ctx.panels.requestOpen({ target: providerTarget(link), channelId, rootId: threadRootId }) :
        props.open?.(providerTarget(link)),
    });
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
