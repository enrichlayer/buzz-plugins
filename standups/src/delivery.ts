// Whether a check-in or check-out reached the relay. session.messages.send only queues the message in Buzz's outbox
// and returns its id; the outbox then reports the relay's answer on that id. This follows it the way Buzz's own waiter
// does (src/features/relay/direct-messages.ts:348, `delivered`): accepted or seen is delivered, failed or unknown is
// not. The outbox turns an unanswered attempt into failed or unknown after its 10-second deadline (outbox.ts:258,
// :697-708, :671-689), but two cases never answer: an outbox that is disposed (the session closed) drops its listeners
// without a status (:1536-1553), and a send held for a channel that is still starting pauses the deadline (:769-778).
// So the wait also ends on its own, as the coding plugin's waitForOutboxDelivery does.
import type { DeliveryOutbox } from "./types";

/** The outbox's attempt deadline (outbox.ts:258, `timeoutMs = 10_000`) and a margin for its answer to arrive. */
export const UNCONFIRMED_AFTER_MS = 12_000;

/** Whether an outbox has every method the follow-up uses (a host may lack any of them). */
function canFollow(outbox: Partial<DeliveryOutbox> | undefined): outbox is DeliveryOutbox {
  return typeof outbox?.snapshot === "function" && typeof outbox.subscribe === "function" &&
    typeof outbox.observeSend === "function";
}

/** send(), settled as soon as it returns: what Standups did before it followed the outbox. Not a confirmation. */
const sendOnly = (send: () => string) => Promise.resolve(send()).then(() => false);

/**
 * Sends with send() and settles once the outbox has the relay's answer for the queued message: resolves true when the
 * relay accepted it or it came back from the relay; rejects when it failed, went unanswered, left the outbox with
 * neither, no answer came within UNCONFIRMED_AFTER_MS, or `stop` aborted the wait. Where the outbox is missing, lacks a
 * method, refuses a listener, cannot be read or does not list the message, it resolves false as soon as send() does, as
 * before: the post went out, but nothing confirmed it (Sprint Focus then writes nothing to Linear).
 */
export function deliver(given: Partial<DeliveryOutbox> | undefined, send: () => string, stop?: AbortSignal): Promise<boolean> {
  if (!canFollow(given)) return sendOnly(send);
  const outbox: DeliveryOutbox = given;
  let id: string | undefined;
  let listed = false;
  let done = false;
  const received = new Set<string>();
  const stops: (() => void)[] = [];
  const stopAll = () => {
    for (const stopOne of stops.splice(0)) stopOne();
  };
  try {
    // The outbox runs this work once the relay's receipt or echo of a send arrives (Outbox.observeSend).
    stops.push(outbox.observeSend((event) => () => {
      received.add(event.id);
      check();
    }));
    stops.push(outbox.subscribe(() => check()));
  } catch {
    stopAll();
    return sendOnly(send);
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const aborted = () => settle(new Error("Stopped waiting for the relay."));
  let settle: (error?: Error, confirmed?: boolean) => void = () => {};
  const settled = new Promise<boolean>((resolve, reject) => {
    settle = (error, confirmed = false) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      stop?.removeEventListener("abort", aborted);
      stopAll();
      if (error) reject(error);
      else resolve(confirmed);
    };
  });
  function check() {
    if (id === undefined || done) return;
    if (received.has(id)) return settle(undefined, true);
    let item: ReturnType<DeliveryOutbox["snapshot"]>[number] | undefined;
    try {
      item = outbox.snapshot().find((entry) => entry.event.id === id);
    } catch {
      return settle();
    }
    if (!item) return settle(listed ? new Error("The message left the outbox unconfirmed.") : undefined);
    listed = true;
    if (item.delivery === "accepted" || item.delivery === "seen") settle(undefined, true);
    else if (item.delivery === "failed" || item.delivery === "unknown") settle(new Error(item.error ?? "The relay did not confirm the message."));
  }
  try {
    id = send();
  } catch (error) {
    stopAll();
    throw error;
  }
  timer = setTimeout(() => settle(new Error("The relay did not answer in time.")), UNCONFIRMED_AFTER_MS);
  if (stop?.aborted) aborted();
  else stop?.addEventListener("abort", aborted, { once: true });
  check();
  return settled;
}
