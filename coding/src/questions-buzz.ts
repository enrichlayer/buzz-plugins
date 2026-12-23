// Reading and answering shared questions through Buzz's relay session (formerly the generated shared/questions
// block, buzz.js): confirmed reads, a question's artifact and its revisions, an Operator question's state lines in
// its round's thread, and publishing the next revision through the outbox.
import { HEX_64 } from "./constants";
import type { CodingSession, EventView, Outbox } from "./host";
import { MAX_REVISIONS, creationOf, currentHead } from "./question-history";
import { ownedCreation } from "./question-record";
import {
  AGENT_PROMPT_TYPE,
  ARTIFACT_KIND,
  buildArtifactUpdateTags,
  isArtifactConflict,
  operatorOrigin,
  parseAgentPrompt,
  parseArtifactRevision,
  selectArtifactHead,
  singleArtifactTag,
  type ArtifactRevision,
  type OperatorStateLine,
  type PromptArtifact,
  type RootedRevision,
} from "./questions-protocol";
import type { ReadFilter, VisibleEvent } from "./standard/host";

/** A session that reads confirmed events: readRemote where a host has it, else read without local intent. */
export type ConfirmedReader = Pick<CodingSession, "read" | "readRemote">;
/** A session an artifact read and its Operator progress use. */
export type ArtifactSession = ConfirmedReader & Pick<CodingSession, "observe">;
/** What watchOperatorProgress follows with: an event view where a host has one, else finite reads. */
export type ProgressSession = ArtifactSession;
export type ProgressListener = (lines: OperatorStateLine[]) => void;
type ProgressView = { listeners: Set<ProgressListener>; lines: OperatorStateLine[]; stop: () => void };
/** What waitForOutboxDelivery watches: the outbox's items, its send receipts, and send. */
export type DeliveryOutbox = Pick<Outbox, "snapshot" | "subscribe" | "observeSend">;
/** A session publishing a revision: who signs (viewer), its outbox, and a confirmed read to check a lost receipt. */
export type PublishingSession = ConfirmedReader & Pick<CodingSession, "viewer" | "outbox">;

export function deliveredEvent(event: Readonly<{ delivery?: string | undefined }> | null | undefined): boolean | null | undefined {
  return event && (!event.delivery || event.delivery === "accepted" || event.delivery === "seen");
}
export async function readConfirmed(session: ConfirmedReader, filters: readonly ReadFilter[]): Promise<readonly VisibleEvent[]> {
  if (session.readRemote) return session.readRemote(filters, { fresh: true });
  return (await session.read(filters, { fresh: true })).filter(deliveredEvent);
}
/** Whether the message at rootId is signer's own kind 9 message in this channel: what a version 2 question is attached to. */
async function readAnchored(session: ConfirmedReader, channelId: string, rootId: string, signer: string): Promise<boolean> {
  const events = await readConfirmed(session, [{ kinds: [9], ids: [rootId], "#h": [channelId], limit: 1 }]);
  return events.some((event) => event.id === rootId && event.kind === 9 && event.pubkey === signer && singleArtifactTag(event, "h") === channelId);
}
/** Reads a question and its revisions. current is the channel's current revision, where the caller has it. */
export async function readPromptArtifact(session: ArtifactSession, channelId: string, rootId: string, d: string | null = null, current?: ArtifactRevision): Promise<PromptArtifact> {
  if (!d) {
    const events2 = await readConfirmed(session, [{
      kinds: [ARTIFACT_KIND],
      "#h": [channelId],
      "#type": [AGENT_PROMPT_TYPE],
      "#root": [rootId],
      artifact: "current",
      limit: 2
    }]);
    const ids = new Set(events2.map(parseArtifactRevision).filter((head2): head2 is ArtifactRevision => head2?.root === rootId && head2.h === channelId && head2.type === AGENT_PROMPT_TYPE && head2.op !== "delete").map((head2) => head2.d));
    if (ids.size > 1) throw new Error("This message has ambiguous prompt artifacts.");
    if (!ids.size) return { head: null, revisions: [] };
    [d] = ids;
  }
  const events = await readConfirmed(session, [
    { kinds: [ARTIFACT_KIND], "#h": [channelId], "#d": [d], artifact: "history", limit: MAX_REVISIONS + 1 }
  ]);
  const revisions = events.map(parseArtifactRevision).filter((revision): revision is ArtifactRevision => revision?.d === d && revision.type === AGENT_PROMPT_TYPE && revision.h === channelId);
  // An owned question is read as its whole chain, up to the channel's own current revision when the read lags behind it.
  const known = current?.d === d && !revisions.some((revision) => revision.id === current.id) ? [...revisions, current] : revisions;
  const newest = currentHead(known, current);
  const owned = (newest && creationOf(newest, known)) ?? known.find((revision) => revision.op === "create");
  const kind = ownedCreation(owned);
  if (owned && kind) {
    return { head: newest ?? owned, revisions: known, forked: !newest,
      ...kind === "question" ? { anchored: await readAnchored(session, channelId, rootId, owned.pubkey) } : {} };
  }
  const head = selectArtifactHead(revisions, d);
  const artifact: PromptArtifact = { head: head?.root === rootId ? head : null, revisions };
  const creation = revisions.find((r): r is RootedRevision => r.op === "create" && r.root === rootId);
  const prompt = creation && parseAgentPrompt(creation.content, creation.pubkey);
  if (artifact.head && creation && operatorOrigin(prompt)) {
    artifact.subscribeProgress = (listener) => watchOperatorProgress(session, creation, prompt.raw.operator.round, listener);
  }
  return artifact;
}
const progressViews = /* @__PURE__ */ new WeakMap<ProgressSession, Map<string, ProgressView>>();
export function watchOperatorProgress(session: ProgressSession | null | undefined, creation: Pick<RootedRevision, "h" | "pubkey" | "root">, round: string, listener: ProgressListener): (() => void) | undefined {
  if (!session || !session.observe && !session.readRemote && !session.read) return;
  let views = progressViews.get(session);
  if (!views) progressViews.set(session, views = /* @__PURE__ */ new Map<string, ProgressView>());
  const key = JSON.stringify([creation.h, creation.pubkey, creation.root, round]);
  let view = views.get(key);
  if (!view) {
    const filter: ReadFilter = { kinds: [9], authors: [creation.pubkey], "#h": [creation.h], "#e": [creation.root], limit: 64 };
    const listeners = /* @__PURE__ */ new Set<ProgressListener>();
    const created: ProgressView = { listeners, lines: [], stop: () => {
    } };
    view = created;
    views.set(key, view);
    const update = (events: readonly VisibleEvent[]) => {
      const lines = events.map((e) => operatorStateLine(e, creation, round)).filter((line) => line !== null).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
      if (lines.length === created.lines.length && lines.every((line, index) => line.id === created.lines[index].id)) return;
      created.lines = lines;
      for (const notify of listeners) notify(lines);
    };
    let stopped = false, timer: ReturnType<typeof setTimeout> | undefined, stopObservation: (() => void) | undefined;
    let retryMs = 1e3;
    const follow = async () => {
      let source: EventView | undefined;
      try {
        source = session.observe?.([filter]);
      } catch {
      }
      if (source) {
        const changed = () => {
          if (stopped) return;
          const snapshot = source.snapshot();
          if (snapshot.status === "restricted") return update([]);
          if (snapshot.status === "ready" || snapshot.status == null && snapshot.events?.length) update(snapshot.events ?? []);
        };
        const off = source.subscribe(changed);
        const observed = source;
        stopObservation = () => {
          off();
          observed.dispose();
        };
        changed();
        if (!stopped) void Promise.resolve().then((): unknown => !stopped && observed.refresh()).catch(() => {
        });
        return;
      }
      try {
        const events = await readConfirmed(session, [filter]);
        if (!stopped) update(events);
      } catch {
      }
      if (!stopped) {
        timer = setTimeout(follow, retryMs);
        retryMs = Math.min(3e4, retryMs * 2);
      }
    };
    created.stop = () => {
      stopped = true;
      clearTimeout(timer);
      stopObservation?.();
    };
    void follow();
  }
  const watched = view;
  const shared = views;
  watched.listeners.add(listener);
  listener(watched.lines);
  return () => {
    if (!watched.listeners.delete(listener)) return;
    if (!watched.listeners.size) {
      shared.delete(key);
      watched.stop();
    }
  };
}
export function waitForOutboxDelivery(outbox: DeliveryOutbox, send: () => string, timeoutMs = 12e3): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    let done = false;
    let id: string | undefined;
    const receipts = /* @__PURE__ */ new Set<string>();
    const cleanups: (() => void)[] = [];
    const finish = (error?: unknown) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      for (const stop of cleanups.splice(0)) stop();
      if (error) reject(error);
      else resolve(id);
    };
    const watch = (stop: () => void) => {
      if (done) stop();
      else cleanups.push(stop);
    };
    const check = () => {
      if (!id || done) return;
      if (receipts.has(id)) return finish();
      const item = outbox.snapshot().find((entry) => entry.event.id === id);
      if (!item) return;
      if (["accepted", "seen"].includes(item.delivery)) finish();
      else if (["failed", "unknown"].includes(item.delivery) || item.refused) {
        finish(Object.assign(
          new Error(item.error || "The relay could not confirm this event."),
          { delivery: item.refused ? "failed" : item.delivery }
        ));
      }
    };
    const timer = setTimeout(() => finish(new Error("Timed out while saving the shared answer.")), timeoutMs);
    try {
      watch(outbox.observeSend((event) => () => {
        receipts.add(event.id);
        check();
      }));
      watch(outbox.subscribe(check));
      id = send();
      check();
    } catch (error) {
      finish(error);
    }
  });
}
export async function publishPromptArtifact(session: PublishingSession, head: ArtifactRevision | null | undefined, content: string, timeoutMs?: number,
  onQueued?: (id: string) => void): Promise<string | undefined> {
  if (!head || !session.viewer) throw new Error("A connected Buzz identity is required.");
  // A session that cannot sign (no writer) has no outbox: it cannot publish an answer either.
  const outbox = session.outbox;
  if (!outbox?.supports(ARTIFACT_KIND)) {
    throw new Error("This relay does not accept shared prompt artifacts.");
  }
  let id: string | undefined;
  try {
    return await waitForOutboxDelivery(outbox, () => {
      id = outbox.send({ kind: ARTIFACT_KIND, content, tags: buildArtifactUpdateTags(head) });
      onQueued?.(id);
      return id;
    }, timeoutMs);
  } catch (cause) {
    if (id && !isArtifactConflict(cause)) {
      const sent = id;
      try {
        const events = await readConfirmed(session, [
          { ids: [sent], kinds: [ARTIFACT_KIND], "#h": [head.h], limit: 1 }
        ]);
        const recorded = events.map(parseArtifactRevision).find((revision) => revision?.id === sent && revision.pubkey === session.viewer && revision.content === content && revision.d === head.d && revision.h === head.h && revision.root === head.root && revision.prev === head.id && revision.type === head.type && revision.op === "update");
        if (recorded) return sent;
      } catch {
      }
    }
    throw cause;
  }
}
export function operatorStateLine(event: VisibleEvent, creation: Pick<RootedRevision, "h" | "pubkey" | "root">, round: string): OperatorStateLine | null {
  if (!deliveredEvent(event) || event.kind !== 9 || event.pubkey !== creation.pubkey || !Array.isArray(event.tags) || typeof event.content !== "string") return null;
  const tagged = (name: string, value: string | null, mark?: string) => {
    const matches = event.tags.filter((t) => t[0] === name && (mark === void 0 || t[3] === mark));
    return matches.length === 1 && matches[0][1] === value;
  };
  if (!tagged("h", creation.h) || !tagged("e", round, "root") || !tagged("e", creation.root, "reply")) return null;
  const content = event.content.trimEnd();
  const closed = /\n<!-- enrichlayer\.ask\.closed ([0-9a-f]{64}) -->$/.exec(content);
  if (closed && closed[1] !== creation.root) return null;
  const body = closed ? content.slice(0, closed.index).trimEnd() : content;
  const match = /\n<!-- enrichlayer\.ask\.state ([0-9a-f]{64}) (answered|passed-on|not-passed-on|done|blocked|withdrawn|expired) -->\s*$/.exec(body);
  if (!match || match[1] !== creation.root) return null;
  const text = body.slice(0, match.index).trim();
  if (!text) return null;
  const line: OperatorStateLine = { id: event.id, state: match[2], text, at: event.created_at };
  if (line.state === "answered") {
    const receipts = event.tags.filter((tag) => tag[0] === "operator-session-receipt");
    if (receipts.length === 1 && receipts[0].length === 2 && HEX_64.test(receipts[0][1])) {
      line.sessionReceipt = receipts[0][1];
    }
  }
  return line;
}
