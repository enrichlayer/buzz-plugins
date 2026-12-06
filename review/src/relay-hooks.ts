// What the pages read from the relay as it changes: a channel's current artifacts, and the service keys to trust.
import { readConfirmedReviews } from "./discovery";
import { tag } from "./events";
import { SERVICE_CONFIG_TYPE, SERVICE_KEYS, SERVICE_KEY_CHANNEL, SERVICE_ROOT_KEYS, latestServiceKeyConfig, serviceKeyOverride, teamServiceTrust } from "./service-keys";
import type { RelaySession, SignedEvent } from "./types";
import type { ReviewRuntime } from "./runtime";

/** The service keys this page trusts, and whether they come from this device's development override. */
export type ServiceTrust = Readonly<{ development: boolean; servicePubkeys: ReadonlySet<string> }>;
const EMPTY_ARTIFACT_EVENTS: readonly SignedEvent[] = Object.freeze([]);
// Also stands in for a channel list where a session has none (ReviewDecisionFeed), so it says it has no channels.
export const EMPTY_ARTIFACT_SNAPSHOT: Readonly<{ status: "unsupported"; events: readonly SignedEvent[]; channels?: undefined }> =
  Object.freeze({ status: "unsupported", events: EMPTY_ARTIFACT_EVENTS });
export const emptyArtifactSnapshot = () => EMPTY_ARTIFACT_SNAPSHOT;
export const noopArtifactSubscribe = () => () => {};
const EMPTY_SERVICE_KEYS: ServiceTrust = Object.freeze({ development: false, servicePubkeys: new Set<string>() });

export function createRelayHooks(rt: ReviewRuntime) {
  const { React } = rt;
  const { useEffect, useState, useSyncExternalStore } = React;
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
        const current = latestServiceKeyConfig(events, override.rootPubkeys);
        return { development: true, servicePubkeys: new Set(current?.servicePubkeys ?? override.servicePubkeys) };
      }
      const team = teamServiceTrust(events, SERVICE_ROOT_KEYS, SERVICE_KEYS);
      if (!team || team.size === 0) return EMPTY_SERVICE_KEYS;
      return { development: false, servicePubkeys: team };
    }, [events, override]);
  }
  return { useArtifactEvents, useServiceKeys };
}
export type RelayHooks = ReturnType<typeof createRelayHooks>;
