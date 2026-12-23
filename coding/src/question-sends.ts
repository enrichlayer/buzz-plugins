// What became of an answer this person sent. Buzz's outbox goes on trying after a card stops waiting, so an answer that
// is not known to have failed may still arrive, and be the first valid one. Until that is settled, no other is offered.
import type * as ReactNamespace from "react";
import type { CodingSession, Outbox } from "./host";
import { publishPromptArtifact } from "./questions-buzz";
import { AGENT_PROMPT_TYPE, ARTIFACT_KIND, isArtifactConflict, type ArtifactRevision, type PromptArtifact } from "./questions-protocol";

/**
 * An answer that may still count: Buzz is sending it (sending), cannot say whether it arrived (unconfirmed), or knows that
 * the relay took it while the question as read does not have it yet (sent).
 */
export type OutgoingState = "sending" | "unconfirmed" | "sent";
/** The answer on its way, if any, and why the last one failed after its card had stopped waiting for it. */
export type Outgoing = { state: OutgoingState | null; failure: string | null };
export type SendingSession = Pick<CodingSession, "viewer" | "outbox" | "read" | "readRemote">;
type OutboxItem = ReturnType<Outbox["snapshot"]>[number];
/** The last revision sent for a record from this page. late: its card had stopped waiting before the outcome was known. */
type Sent = { id: string; delivered: boolean; dismissed: boolean; failed: boolean; failure: string | null; late: boolean; unfollow(): void };

export const OUTGOING_TEXT: Record<OutgoingState, string> = {
  sending: "Your answer is still being sent and may arrive. You can answer again only if it fails.",
  unconfirmed: "Buzz cannot tell whether your answer arrived, and it may still count. Reply in the thread instead of answering again here.",
  sent: "Your answer was sent and is waiting to be shown.",
};
/** What a card says about an answer that failed after the card had stopped waiting for it. */
export const failureText = (reason: string) => `Your answer did not arrive: ${isArtifactConflict(new Error(reason)) ? "another change to this question was saved first"
  : reason.replace(/[.\s]+$/, "")}. What you entered is still here: send it again.`;

/** Waits before each try to dismiss a failed send: Buzz ignores a dismissal while the failed attempt is still ending. */
const DISMISS_WAITS = [0, 1000, 5000];
const FIRST_READ_MS = 2000;
const LAST_READ_MS = 60_000;

const hasFailed = (item: OutboxItem) => item.delivery === "failed" || item.refused === true;
const hasArrived = (item: OutboxItem) => item.delivery === "accepted" || item.delivery === "seen";
const tagValue = (item: OutboxItem, name: string) => item.event.tags?.find((tag) => tag[0] === name)?.[1];
/** Whether an outbox item is the next revision of a question's record. */
const revises = (item: OutboxItem, head: Pick<ArtifactRevision, "h" | "d">) => item.event.kind === ARTIFACT_KIND &&
  tagValue(item, "type") === AGENT_PROMPT_TYPE && tagValue(item, "op") === "update" && tagValue(item, "h") === head.h && tagValue(item, "d") === head.d;

export function createQuestionSends(React: typeof ReactNamespace) {
  const sent = new Map<string, Sent>();
  const watchers = new Set<() => void>();
  const dismissing = new Set<string>();
  const changed = () => { for (const watch of watchers) watch(); };
  const keyOf = (session: SendingSession, head: Pick<ArtifactRevision, "h" | "d">) => JSON.stringify([session.viewer, head.h, head.d]);

  /** Takes our failed send out of Buzz's outbox, which stops every send once 256 are left in it. */
  async function dismissFailed(outbox: Outbox, id: string): Promise<void> {
    if (typeof outbox.dismiss !== "function" || dismissing.has(id)) return;
    dismissing.add(id);
    try {
      for (const wait of DISMISS_WAITS) {
        await new Promise((resolve) => { setTimeout(resolve, wait); });
        const item = outbox.snapshot().find((entry) => entry.event.id === id);
        if (!item || !hasFailed(item)) return;
        try { await outbox.dismiss(id); } catch { /* The next try, or EL Hub's outbox watch, reports it. */ }
      }
    } finally {
      dismissing.delete(id);
    }
  }

  /** Follows a send in an outbox until its outcome is known, with or without a card on screen. */
  function follow(entry: Sent, outbox: Outbox): void {
    entry.unfollow();
    const update = () => {
      const item = outbox.snapshot().find((candidate) => candidate.event.id === entry.id);
      if (item && hasArrived(item)) entry.delivered = true;
      if (item && hasFailed(item)) {
        entry.failed = true;
        entry.failure = item.error || "The relay did not take it.";
        void dismissFailed(outbox, entry.id);
      }
      if (entry.delivered || entry.failed) entry.unfollow();
      changed();
    };
    const stops = [outbox.subscribe(update), outbox.observeDismiss?.((item) => {
      if (item.event.id !== entry.id) return;
      entry.dismissed = true;
      entry.unfollow();
      changed();
    })];
    entry.unfollow = () => { for (const stop of stops.splice(0)) stop?.(); };
    update();
  }

  /** Publishes the next revision after head, as publishPromptArtifact does, and keeps track of it when that stops waiting. */
  async function publish(session: SendingSession, head: ArtifactRevision, content: string): Promise<string | undefined> {
    const { outbox } = session;
    const arrived = new Set<string>();
    const queued: { entry?: Sent } = {};
    // Buzz runs this once the relay has the event, however late.
    const stop = outbox?.observeSend?.((event) => () => {
      arrived.add(event.id);
      const { entry } = queued;
      if (event.id !== entry?.id) return;
      entry.delivered = true;
      entry.unfollow();
      changed();
    });
    try {
      return await publishPromptArtifact(session, head, content, undefined, (id) => {
        const key = keyOf(session, head);
        sent.get(key)?.unfollow();
        const entry: Sent = { id, delivered: arrived.has(id), dismissed: false, failed: false, failure: null, late: false, unfollow() {} };
        queued.entry = entry;
        sent.set(key, entry);
        if (outbox) follow(entry, outbox);
      });
    } finally {
      stop?.();
      // The card itself reports a failure it waited for.
      if (queued.entry) queued.entry.late = !queued.entry.failed;
      changed();
    }
  }

  function outgoingOf(session: SendingSession, head: Pick<ArtifactRevision, "h" | "d">, known: ReadonlySet<string>): Outgoing {
    const entry = sent.get(keyOf(session, head));
    const items = session.outbox?.snapshot().filter((item) => revises(item, head) && !known.has(item.event.id)) ?? [];
    const states = new Set(items.filter((item) => !hasFailed(item)).map((item): OutgoingState =>
      hasArrived(item) || item.event.id === entry?.id && entry.delivered ? "sent" : item.delivery === "sending" ? "sending" : "unconfirmed"));
    // Gone from the outbox without a word on how: it may have arrived.
    if (entry && !known.has(entry.id) && !entry.failed && !entry.dismissed && !items.some((item) => item.event.id === entry.id)) states.add(entry.delivered ? "sent" : "unconfirmed");
    const state = (["sending", "unconfirmed", "sent"] as const).find((candidate) => states.has(candidate)) ?? null;
    return { state, failure: state === null && entry?.late ? entry.failure : null };
  }

  /**
   * The state of what this person last sent for a question, wherever it was sent from: also from a card that is gone, or
   * before a restart. While it may have arrived, the question is read again, less and less often, until it shows.
   */
  function useOutgoing(session: SendingSession, head: Pick<ArtifactRevision, "h" | "d">, artifact: PromptArtifact | null, reload: () => Promise<unknown>): Outgoing {
    const { outbox } = session;
    const known = React.useMemo(() => new Set(artifact?.revisions.map((revision) => revision.id)), [artifact]);
    // As text, which stays equal while nothing changed.
    const read = () => JSON.stringify(outgoingOf(session, head, known));
    const subscribe = React.useCallback((watch: () => void) => {
      const clean = () => {
        for (const item of outbox?.snapshot() ?? []) if (outbox && revises(item, head) && hasFailed(item)) void dismissFailed(outbox, item.event.id);
        watch();
      };
      const entry = sent.get(keyOf(session, head));
      // After a reconnection the answer goes on in the new session's outbox.
      if (entry && outbox && !entry.delivered && !entry.dismissed && !entry.failed) follow(entry, outbox);
      watchers.add(watch);
      const stop = outbox?.subscribe(clean);
      clean();
      return () => { watchers.delete(watch); stop?.(); };
    }, [session, outbox, head.h, head.d]);
    const text = React.useSyncExternalStore(subscribe, read, read);
    const outgoing = React.useMemo(() => JSON.parse(text) as Outgoing, [text]);
    React.useEffect(() => {
      if (outgoing.state !== "sent" && outgoing.state !== "unconfirmed") return;
      let timer: ReturnType<typeof setTimeout>;
      const again = (wait: number) => {
        timer = setTimeout(() => {
          void reload().catch(() => {});
          again(Math.min(LAST_READ_MS, wait * 2));
        }, wait);
      };
      again(FIRST_READ_MS);
      return () => clearTimeout(timer);
    }, [outgoing.state, reload]);
    return outgoing;
  }

  return { publish, useOutgoing };
}
