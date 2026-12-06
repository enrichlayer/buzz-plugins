// Shared relay subscriptions: a coding thread's events, a question's state lines, and a channel's shared prompts and
// coding-answer receipts. Message accessories mount once per visible row, so each subscription is shared per session
// and released when its last user goes.
import type { CodingSession, EventView, HostRelaySnapshot, RelayBinding } from "./host";
import { deliveredEvent, readConfirmed } from "./questions-buzz";
import { AGENT_PROMPT_TYPE, ARTIFACT_KIND, parseArtifactRevision, type ArtifactRevision, type RootedRevision } from "./questions-protocol";
import { errorText } from "./standard/errors";
import type { ReadFilter, VisibleEvent } from "./standard/host";

/** A channel's current prompt artifact or coding-answer receipt; a receipt keeps the event it was read from. */
export type ChannelHead = RootedRevision & { event?: VisibleEvent };
export type PromptChannelStatus = "loading" | "ready" | "limited" | "restricted" | "error";
/** A channel's prompt heads by the anchor message they are rooted at. */
export type PromptChannelState = { status: PromptChannelStatus; anchors: Map<string, ChannelHead[]>; message?: string | undefined };
export type PromptChannelListener = (state: PromptChannelState) => void;
type PromptChannelEntry = { listeners: Set<PromptChannelListener>; state: PromptChannelState; stop: (() => void) | null };
type ChoiceEventsEntry = { view: EventView; users: number };
export type ThreadEventsListener = (events: readonly VisibleEvent[]) => void;

const promptChannels = new WeakMap<CodingSession, Map<string, PromptChannelEntry>>();
const choiceThreads = new WeakMap<CodingSession, Map<string, ChoiceEventsEntry>>();
export const CODING_ANSWER_TYPE = "enrichlayer.coding_answer";
const choiceArtifactTypes = [AGENT_PROMPT_TYPE, CODING_ANSWER_TYPE];
export const emptyThreadEvents: readonly VisibleEvent[] = Object.freeze([]);

export function watchChoiceThread(session: CodingSession, channelId: string, root: string, listener: ThreadEventsListener): () => void {
  return watchChoiceEvents(session, JSON.stringify([channelId, root]),
    { kinds: [9], "#h": [channelId], "#e": [root], limit: 200 }, listener);
}

// A long thread pages a question and its state lines out of the 200-event
// read. State lines reply to the question's own event, so one small read by
// that event and the question's signer still finds them. Shared per question.
export function watchAskStates(session: CodingSession, channelId: string, questionId: string, author: string, listener: ThreadEventsListener): () => void {
  return watchChoiceEvents(session, JSON.stringify([channelId, "states", questionId, author]),
    { kinds: [9], "#h": [channelId], "#e": [questionId], authors: [author], limit: 16 }, listener);
}

function watchChoiceEvents(session: CodingSession, key: string, filter: ReadFilter, listener: ThreadEventsListener): () => void {
  let threads = choiceThreads.get(session);
  if (!threads) choiceThreads.set(session, threads = new Map<string, ChoiceEventsEntry>());
  let entry = threads.get(key);
  if (!entry) {
    const view = session.observe([filter]);
    entry = { view, users: 0 };
    threads.set(key, entry);
    void view.refresh();
  }
  const watched = entry;
  const shared = threads;
  watched.users++;
  const update = () => listener(watched.view.snapshot().events);
  const off = watched.view.subscribe(update);
  update();
  return () => {
    off();
    if (!--watched.users) {
      shared.delete(key);
      watched.view.dispose();
    }
  };
}

export const loadingPrompts: PromptChannelState = { status: "loading", anchors: new Map<string, ChannelHead[]>() };

/** Whether a channel head is one the channel index keeps: a delivered revision that names its anchor. */
function rootedHead(head: ArtifactRevision | boolean | null | undefined): head is RootedRevision {
  return typeof head === "object" && Boolean(head?.root);
}

export function watchPromptChannel(session: CodingSession, channelId: string, listener: PromptChannelListener, bounded = false): () => void {
  // Message accessories mount once per visible row, including replies. Share
  // the stock channel subscription and release it when its last row retires.
  let channels = promptChannels.get(session);
  if (!channels) promptChannels.set(session, channels = new Map<string, PromptChannelEntry>());
  const cacheKey = bounded ? JSON.stringify([channelId, "index"]) : channelId;
  let entry = channels.get(cacheKey);
  if (!entry) {
    entry = { listeners: new Set<PromptChannelListener>(), state: loadingPrompts, stop: null };
    channels.set(cacheKey, entry);
  }
  const shared = entry;
  const sharedChannels = channels;
  shared.listeners.add(listener);
  listener(shared.state);
  if (!shared.stop) {
    const filter: Partial<ReadFilter> = { kinds: [ARTIFACT_KIND], "#h": [channelId], "#type": choiceArtifactTypes, artifact: "current" };
    let active = true;
    let readVersion = 0;
    let stopFollow: (() => void) | undefined;
    let stopView: (() => void) | undefined;
    let view: ReturnType<NonNullable<NonNullable<CodingSession["artifacts"]>["sync"]>> | undefined;
    const update = (events: readonly VisibleEvent[], status: PromptChannelStatus, message?: string) => {
      if (!active) return;
      const anchors = new Map<string, ChannelHead[]>();
      const seen = new Set<string>();
      for (const event of events) {
        const head = deliveredEvent(event) && parseArtifactRevision(event);
        if (!rootedHead(head) || head.h !== channelId || !choiceArtifactTypes.includes(head.type) ||
          head.op === "delete" || seen.has(head.d)) continue;
        seen.add(head.d);
        if (!anchors.has(head.root)) anchors.set(head.root, []);
        anchors.get(head.root)?.push(head.type === AGENT_PROMPT_TYPE ? head : { ...head, event });
      }
      shared.state = { status, anchors, message };
      for (const notify of shared.listeners) notify(shared.state);
    };
    const readCurrent = async () => {
      const version = ++readVersion;
      try {
        const events: VisibleEvent[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = await readConfirmed(session, [{ ...filter, limit: 200, offset }]);
          if (!active || version !== readVersion) return;
          events.push(...page);
          if (page.length < 200) break;
          // The session index never scans a whole legacy channel to prove an answer is absent.
          if (bounded) return update([], "limited");
        }
        update(events, "ready");
      } catch (cause) {
        if (version === readVersion) update([], "error", errorText(cause));
      }
    };
    const useFallback = () => {
      if (stopFollow) return;
      // follow can replay while it is being attached. Start the catch-up
      // after attaching so a newer live head invalidates any stale read.
      stopFollow = session.artifacts?.follow?.([channelId], (events) => {
        if (events.some((event) => event.kind === ARTIFACT_KIND &&
          event.tags.some(([name, value]) => name === "type" && choiceArtifactTypes.includes(value)))) void readCurrent();
      }, () => {
        ++readVersion;
        update([], "restricted");
      }) ?? (() => {});
      void readCurrent();
    };
    shared.stop = () => {
      active = false;
      stopFollow?.();
      stopView?.();
      view?.dispose();
    };
    try { view = session.artifacts?.sync?.(filter); } catch { /* Use the finite reader if the host is at its view limit. */ }
    if (view) {
      const synced = view;
      const changed = () => {
        const snap = synced.snapshot();
        if (snap.status === "unsupported") return useFallback();
        if (snap.status === "restricted") return update([], "restricted");
        if (snap.status === "error") return update([], "error", snap.error);
        update(snap.events, snap.status === "loading" ? "loading" : "ready");
      };
      stopView = synced.subscribe(changed);
      changed();
    } else useFallback();
  }
  return () => {
    shared.listeners.delete(listener);
    if (!shared.listeners.size) {
      shared.stop?.();
      sharedChannels.delete(cacheKey);
    }
  };
}

export function messageSession(relay: RelayBinding): HostRelaySnapshot {
  const React = relay.react;
  return React.useSyncExternalStore(
    relay.service.subscribe,
    relay.service.snapshot,
    relay.service.snapshot,
  );
}
