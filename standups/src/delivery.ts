// Whether a check-in or check-out reached the relay. session.messages.send only queues the message in Buzz's outbox
// and returns its id; the outbox then reports the relay's answer on that id. This follows it the way Buzz's own waiter
// does (src/features/relay/direct-messages.ts:348, `delivered`): accepted or seen is delivered, failed or unknown is
// not, and the outbox owns the deadline that turns an unanswered send into unknown.
import type { DeliveryOutbox } from "./types";

/**
 * Sends with send() and settles once the outbox has the relay's answer for the queued message: resolves when the relay
 * accepted it or it came back from the relay, rejects when it failed, went unanswered, or left the outbox with
 * neither. Where Buzz gives no outbox, or the outbox does not list the message, it settles as soon as send() does.
 */
export function deliver(outbox: DeliveryOutbox | undefined, send: () => string): Promise<void> {
  if (!outbox) return Promise.resolve(send()).then(() => undefined);
  return new Promise((resolve, reject) => {
    let id: string | undefined;
    let listed = false;
    let done = false;
    const received = new Set<string>();
    const stops: (() => void)[] = [];
    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      for (const stop of stops.splice(0)) stop();
      if (error) reject(error);
      else resolve();
    };
    const check = () => {
      if (id === undefined || done) return;
      if (received.has(id)) return finish();
      const item = outbox.snapshot().find((entry) => entry.event.id === id);
      if (!item) return finish(listed ? new Error("The message left the outbox unconfirmed.") : undefined);
      listed = true;
      if (item.delivery === "accepted" || item.delivery === "seen") finish();
      else if (item.delivery === "failed" || item.delivery === "unknown") finish(new Error(item.error ?? "The relay did not confirm the message."));
    };
    try {
      // The outbox runs this work once the relay's receipt or echo of a send arrives (Outbox.observeSend).
      stops.push(outbox.observeSend((event) => () => {
        received.add(event.id);
        check();
      }));
      stops.push(outbox.subscribe(check));
      id = send();
      check();
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
