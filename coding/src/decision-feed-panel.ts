// The permission requests panel: the decision feed of the channels this viewer reads, reported to the panel's host.
import { readPermissionDecisionFeed } from "./decision-feed";
import type { ChannelList, CodingPanelProps } from "./host";
import { parseStringList } from "./json";
import type { CodingRuntime } from "./runtime";

export function createDecisionFeedPanel({ React, useConnection }: CodingRuntime) {
  function PermissionDecisionFeed({ scope, onSnapshot, refresh }: CodingPanelProps) {
    const connection = useConnection();
    const session = connection.status === "ready" && connection.scope === scope ? connection.session : null;
    const list = React.useSyncExternalStore(session?.channels?.subscribeList ?? noopPermissionSubscribe,
      session?.channels?.list ?? emptyPermissionChannels, session?.channels?.list ?? emptyPermissionChannels);
    const channels = JSON.stringify((list?.channels ?? []).filter((row) => !row.cached).map((row) => row.id).sort());
    const ready = list?.status === "ready" || (list?.status == null && (list?.channels?.length ?? 0) > 0);
    React.useEffect(() => { session?.channels?.ensureList?.(); }, [session]);
    React.useEffect(() => {
      let live = true;
      if (typeof onSnapshot !== "function") return undefined;
      if (!session || !ready) {
        const waiting = connection.status === "connecting" || (session?.channels?.list && list?.status !== "error");
        onSnapshot({ status: waiting ? "loading" : "error", items: [] });
        return undefined;
      }
      onSnapshot({ status: "loading", items: [] });
      readPermissionDecisionFeed(session, parseStringList(channels)).then(
        (snapshot) => { if (live) onSnapshot(snapshot); },
        () => { if (live) onSnapshot({ status: "error", items: [] }); });
      return () => { live = false; };
    }, [session, scope, ready, channels, refresh, connection.status, list?.status, onSnapshot]);
    return null;
  }
  const noopPermissionSubscribe = () => () => {};
  const emptyPermissionChannels = (): ChannelList => null;

  return PermissionDecisionFeed;
}
