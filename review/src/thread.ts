// A review's discussion thread: the button that opens it in Buzz, and the review page's entry that shows a review in
// its thread (starting the thread when there is none yet).
import type { MouseEvent, ReactNode } from "react";
import { THREAD_PANEL, isHex64 } from "./constants";
import { type ReviewThreadLink, readReviewById, resolveReviewThread, reviewThreadInput, threadAuthors } from "./discovery";
import { conversation, navigation, type ConversationTarget } from "./host";
import { isActor } from "./model";
import type { ReviewRuntime } from "./runtime";
import { errorText } from "./standard/errors";
import { styles } from "./styles";
import type { RelaySession, SignedEvent } from "./types";
import type { WorkspaceProps, WorkspaceViews } from "./workspace";

// Resolve through the host panel registry, keeping review discovery inside this plugin.
type ReviewView = "changes" | "visual";
/** Buzz's target for a review thread in its channel; with a view, the review's panel opens beside the thread. */
export function threadTarget(session: Pick<RelaySession, "viewer">, scope: string | undefined, channel: string, thread: string, reviewId?: string, view?: ReviewView): ConversationTarget {
  if (!isHex64(session.viewer) || !scope?.endsWith(":" + session.viewer)) throw new Error("Reconnect to this community to open its review thread.");
  const communityOrigin = scope.slice(0, -(session.viewer.length + 1));
  return { version: 1, kind: "conversation", scope: { communityOrigin, viewer: session.viewer },
    channelId: channel, threadRootId: thread, messageId: thread,
    // Match Buzz's message deep link. A channel-context detail can select the
    // timeline alone when the requested message is itself the root.
    ...(view ? { context: "channel", detail: { target: THREAD_PANEL + reviewId + (view === "visual" ? "/visual" : ""), rootId: thread } } : { messageLink: true }) };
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
/** A review root's thread as resolved, or why it could not be, for one intent. */
type ThreadResolution = Readonly<{ intent: object }> & (
  | ReviewThreadLink & Readonly<{ error?: undefined }>
  | Readonly<{ error: string; model?: undefined; anchor?: undefined }>
);

export function createThreadViews(rt: ReviewRuntime, { Workspace }: WorkspaceViews) {
  const { ctx, React, h, WorkspaceRefresh, pageSection } = rt;
  const { useEffect, useRef, useState } = React;

  function OpenThreadButton({ session, scope, channel, thread, reviewId, view, open, children }: OpenThreadProps) {
    const [error, setError] = useState("");
    const href = "buzz://message/?" + new URLSearchParams({ channel, id: thread, thread }).toString();
    return h(React.Fragment, null,
      h("a", { href, className: "el-review-thread-link", "data-el-button": "outline", onClick: open || navigation(ctx)?.open ? async (event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        try {
          const target = threadTarget(session, scope, channel, thread, reviewId, view);
          if (open && target.detail && open(target.detail.target)) { setError(""); return; }
          const result = await navigation(ctx)?.open?.(target);
          if (result?.status !== "opened") throw new Error("Buzz could not open this thread in the current community.");
          setError("");
        } catch (cause) { setError(errorText(cause)); }
      } : undefined }, children),
      error && h("span", { role: "alert" }, error));
  }
  /** Each session's review threads being started: by review id, "sending" or the queued event's id. */
  const pendingThreads = new WeakMap<RelaySession, Map<string, string>>();
  function useReviewThread(session: RelaySession | null, root: SignedEvent | null, keys: ReadonlySet<string>, refresh: number) {
    const [state, setState] = useState<ThreadResolution | null>(null);
    const intent = React.useMemo(() => ({}), [session, root, keys, refresh]);
    useEffect(() => {
      if (!session || !root) return;
      let live = true;
      resolveReviewThread(session, root, keys).then((value) => {
        if (live) setState({ intent, ...value });
      }, (error) => { if (live) setState({ intent, error: errorText(error) }); });
      return () => { live = false; };
    }, [intent]);
    return state?.intent === intent ? state : null;
  }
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
      } catch (error) { if (active.current) setNotice(errorText(error)); }
      finally { creating.current = false; if (active.current) setBusy(false); }
    }
    const back = h("button", { type: "button", "data-el-button": "link", onClick: onBack }, "All reviews");
    if (!resolution) return pageSection(back, h("p", { role: "status" }, "Finding the review thread…"));
    // A resolved thread with an anchor always has its review.
    if (!anchor || !model || legacy) return h(React.Fragment, null,
      h("section", { "data-el-review": "", className: "el-review-thread-entry" },
        resolution.error ? h("p", { role: "alert" }, resolution.error) : null,
        !resolution.error && model && !anchor ? h("p", null, "This review has no discussion thread yet.") : null,
        model && !anchor && isActor(threadAuthors(model), session.viewer) && session.outbox?.supports?.(9) &&
          h("button", { type: "button", "data-el-button": "outline", disabled: busy, onClick: startThread }, busy ? "Checking…" : "Start review thread"),
        anchor && h("button", { type: "button", "data-el-button": "outline", onClick: () => setLegacy(false) }, "Return to thread"),
        !anchor && h("button", { type: "button", "data-el-button": "link", onClick: refreshAnchor }, "Check for thread"),
        notice && h("p", { role: "status" }, notice)),
      h(Workspace, { ...props, threadId: anchor?.id ?? null, publishUnavailable: Boolean(resolution.error) }));
    // The desktop conversation workspace can leave just its tab bar mounted.
    // Keep the verified review on the page and let Channels own its conversation.
    if (NativeWorkspace && navigation(ctx)?.open) return h(Workspace, {
      ...props, threadId: anchor.id,
      threadAction: h(OpenThreadButton, { session, scope, channel: model.channelId, thread: anchor.id },
        rt.decisionIcon("M2 3h12v8H7l-4 3v-3H2zM5 6h6M5 8h4"), "Open thread"),
    });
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
  return { OpenThreadButton, ReviewThreadEntry };
}
export type ThreadViews = ReturnType<typeof createThreadViews>;
