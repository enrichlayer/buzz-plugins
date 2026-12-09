// The panels Reviews adds to Buzz: a review beside its discussion thread, a provider's review, and the feed of
// reviews requested from you.
import { REVIEW_PANEL_ROUTE, isHex64 } from "./constants";
import {
  channelTag, readReviewById, readReviewDecisionFeed, resolveReviewThread, type DecisionFeedSnapshot,
} from "./discovery";
import { tag } from "./events";
import { navigation, type DecisionFeedProps, type PanelProps } from "./host";
import { reviewRef, type ForgeLink } from "./provider";
import { checkProviderTarget, type LinkCheck, type LinkRefusal } from "./provider-link";
import type { ProviderReviewViews } from "./provider-review";
import { EMPTY_ARTIFACT_SNAPSHOT, emptyArtifactSnapshot, noopArtifactSubscribe, type RelayHooks } from "./relay-hooks";
import type { ReviewRuntime } from "./runtime";
import { CHANGE_STATUS_TYPE } from "./service-keys";
import { errorText } from "./standard/errors";
import { threadTarget } from "./thread";
import type { RelaySession, SignedEvent } from "./types";
import type { WorkspaceViews } from "./workspace";

/** What the provider panel says when it does not open a link: what happened, and what the person can do. */
export function refusalText(refusal: LinkRefusal, link?: ForgeLink) {
  switch (refusal) {
    case "no-channel": return "Open this review from its conversation or discussion thread.";
    case "no-message": return "Open this review from the message that links it.";
    case "unreadable": return "Reviews could not read this message from the relay, so it could not check the link. Check your connection, then choose Review changes again.";
    case "missing-message": return "Reviews could not find this message in this conversation. It may have been deleted, or you may no longer have access to it.";
    case "missing-thread": return "Reviews could not find the thread this reply belongs to in this conversation.";
    case "other-thread": return "This message is not in the thread this review was opened from. Choose Review changes on the message itself.";
    case "missing-link": return (link ? "This message does not link to " + reviewRef(link) : "This message does not contain this link") +
      ", so Reviews will not open it. If the message was edited, use the link it shows now.";
  }
}

/** What this module draws with from the other modules. */
type PanelParts = Pick<WorkspaceViews & ProviderReviewViews & RelayHooks, "Workspace" | "ProviderReview" | "useArtifactEvents" | "useServiceKeys">;

export function createPanels(rt: ReviewRuntime, { Workspace, ProviderReview, useArtifactEvents, useServiceKeys }: PanelParts) {
  const { ctx, React, h, useReviewStyles, useConnection } = rt;
  const { useEffect, useState, useSyncExternalStore } = React;

  function ThreadPanel(props: PanelProps) {
    return h("div", { "data-el-review-dock": "", style: { display: "contents" } }, h(ThreadPanelContents, props));
  }
  function ThreadPanelContents({ target, context, close }: PanelProps) {
    const parsed = REVIEW_PANEL_ROUTE.exec(target ?? "");
    const { connection, session } = useConnection();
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
      })().catch((cause) => { if (live) setState({ intent, error: errorText(cause) }); });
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
          } catch (cause) { setError(errorText(cause)); }
        } }));
  }
  /**
   * Links this session already checked and opened, by account, conversation, thread and target: reopening one draws the
   * review at once while the message is checked again, and a check that now refuses replaces it.
   */
  const verified = new Map<string, LinkCheck>();
  function ProviderPanel({ target, context, close }: PanelProps) {
    const { connection, session } = useConnection();
    // A channel preview has a message id but Buzz only supplies rootId in a thread.
    const messageId = /^enrichlayer\.review:provider:([0-9a-f]{64}):/.exec(target ?? "")?.[1];
    const channel = context?.channelId, rootId = context?.rootId;
    const place = JSON.stringify([connection.scope, session?.viewer, channel, rootId, target]);
    const intent = React.useMemo(() => ({}), [session, connection.scope, channel, rootId, target]);
    const [checked, setChecked] = useState<Readonly<{ intent: object; check: LinkCheck }> | undefined>(undefined);
    useReviewStyles();
    useEffect(() => {
      let live = true;
      if (session && typeof target === "string")
        checkProviderTarget(session, target, { channelId: channel, rootId }).then(check => {
          if (check.verified) verified.set(place, check); else verified.delete(place);
          if (live) setChecked({ intent, check });
        });
      return () => { live = false; };
    }, [intent]);
    if (messageId && !channel) return h("p", { role: "alert" }, refusalText("no-channel"));
    const earlier = session ? verified.get(place) : undefined;
    if (earlier?.verified && checked?.intent !== intent)
      // Drawn from what it showed before, asking the provider nothing until the message check passes again.
      return h(ProviderReview, { key: target, fromChannel: !rootId, link: earlier.link, viewer: session?.viewer, close, hold: true });
    if (!session || checked?.intent !== intent) return h("p", null, "Checking the review thread…");
    const { check } = checked;
    return check.verified ? h(ProviderReview, { key: target, fromChannel: !rootId, link: check.link, viewer: session.viewer, close }) :
      h("p", { role: "alert" }, refusalText(check.refusal, check.link));
  }

  /** A session's channel list (without a status on Buzz versions before it), or the empty stand-in without a session. */
  type ChannelList = ReturnType<RelaySession["channels"]["list"]>;
  type FeedChannels = (Omit<ChannelList, "status"> & Readonly<{ status?: ChannelList["status"] }>) | typeof EMPTY_ARTIFACT_SNAPSHOT;
  function ReviewDecisionFeed({ scope, onSnapshot, refresh, audience = "mine" }: DecisionFeedProps) {
    const { connection } = useConnection();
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
      const callback = onSnapshot;
      // The embedding page's callback is its own code: if it throws, that stays its failure, not this panel's.
      const send = (snapshot: DecisionFeedSnapshot) => {
        try { callback(snapshot); } catch { /* The caller's error; the feed keeps going. */ }
      };
      if (!session || !ready) {
        const waiting = connection.status === "connecting" || (session?.channels?.list && list.status !== "error");
        send({ status: waiting ? "loading" : "error", items: [] });
        return undefined;
      }
      send({ status: "loading", items: [] });
      // ids is the JSON text of a list of channel ids (above), so every entry is a string.
      const channelIds = JSON.parse(ids);
      const readable = Array.isArray(channelIds) ? channelIds.filter((id): id is string => typeof id === "string") : [];
      readReviewDecisionFeed(session, readable, trust.servicePubkeys, audience).then(
        (snapshot) => { if (live) send(snapshot); },
        () => { if (live) send({ status: "error", items: [] }); });
      return () => { live = false; };
    }, [session, ready, scope, ids, refresh, audience, trust.servicePubkeys, connection.status, list.status, onSnapshot]);
    return null;
  }
  return { ThreadPanel, ProviderPanel, ReviewDecisionFeed };
}
