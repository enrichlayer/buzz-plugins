// The panels Reviews adds to Buzz: a review beside its discussion thread, a provider's review, and the feed of
// reviews requested from you.
import { REVIEW_PANEL_ROUTE, isHex64 } from "./constants";
import {
  channelTag, readReviewById, readReviewDecisionFeed, readTopLevelMessage, resolveReviewThread, type DecisionFeedSnapshot,
} from "./discovery";
import { tag } from "./events";
import { navigation, type DecisionFeedProps, type PanelProps } from "./host";
import { providerLinks, providerTarget, type ForgeLink } from "./provider";
import type { ProviderReviewViews } from "./provider-review";
import { EMPTY_ARTIFACT_SNAPSHOT, emptyArtifactSnapshot, noopArtifactSubscribe, type RelayHooks } from "./relay-hooks";
import type { ReviewRuntime } from "./runtime";
import { CHANGE_STATUS_TYPE } from "./service-keys";
import { errorText } from "./standard/errors";
import { threadTarget } from "./thread";
import type { RelaySession, SignedEvent } from "./types";
import type { WorkspaceViews } from "./workspace";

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
  function ProviderPanel({ target, context, close }: PanelProps) {
    const { connection, session } = useConnection();
    // A channel preview has a message id but Buzz only supplies rootId in a thread.
    const messageId = /^enrichlayer\.review:provider:([0-9a-f]{64}):/.exec(target ?? "")?.[1];
    const channel = context?.channelId, thread = context?.rootId ?? messageId;
    const intent = React.useMemo(() => ({}), [session, connection.scope, channel, thread, target]);
    const [verified, setVerified] = useState<Readonly<{ intent: object; link?: ForgeLink | undefined }> | null>(null);
    useReviewStyles();
    useEffect(() => {
      let live = true;
      if (session && channel && isHex64(thread)) {
        readTopLevelMessage(session, channel, thread).then(root => {
          const link = providerLinks(root).find(l => providerTarget(l, messageId) === target && (!messageId || messageId === root?.id));
          if (live) setVerified({ intent, link });
        }, () => { if (live) setVerified({ intent }); });
      }
      return () => { live = false; };
    }, [intent]);
    if (messageId && !channel) return h("p", { role: "alert" }, "Open this review from its channel or discussion thread.");
    if (!session || verified?.intent !== intent) return h("p", null, "Checking the review thread…");
    return verified.link ? h(ProviderReview, { key: target, fromChannel: !context?.rootId, link: verified.link, viewer: session.viewer, close }) :
      h("p", { role: "alert" }, "This review link could not be verified in this thread.");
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
