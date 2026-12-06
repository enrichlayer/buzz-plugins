// Cards a person hid for themselves: on someone else's message, or where Buzz gives no `dismiss`, the card's X hides
// that card on this device only. Stored per community (Buzz's `origin:viewer` partition), message and link, read
// synchronously so a hidden card never paints, and followed across windows through the `storage` event.
import { HIDDEN_STORE_KEY, MAX_HIDDEN_CARDS, MAX_HIDDEN_STORE_CHARS, MAX_QUIET_KEY } from "./constants";
import type { QuietEvents } from "./quiet";
import { fieldOf, list } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";
import type { StoreStorage } from "./types";

export type HiddenCards = Readonly<{
  /** Whether the person hid the card for `url` in message `messageId` of the current community. */
  has(messageId: string, url: string): boolean;
  /** Hides that card for the person, in this window and every other. */
  hide(messageId: string, url: string): void;
  subscribe(listener: () => void): () => void;
}>;

/** One hidden card's key: community, message and link, each a string of at most MAX_QUIET_KEY characters. */
const cardKey = (scope: string, messageId: string, url: string) => JSON.stringify([scope, messageId, url]);
const isPart = (value: unknown): value is string => typeof value === "string" && value.length <= MAX_QUIET_KEY;

/** The hidden cards in `storage`, oldest first; anything malformed is dropped, and at most MAX_HIDDEN_CARDS kept. */
export function readHiddenCards(storage: Pick<Storage, "getItem"> | null): Set<string> {
  const saved = readStoredJson(HIDDEN_STORE_KEY, storage);
  const keys = new Set<string>();
  if (fieldOf(saved, "v") !== 1) return keys;
  for (const entry of list(fieldOf(saved, "cards"))) {
    if (!Array.isArray(entry) || entry.length !== 3 || !entry.every(isPart) || !entry[1] || !entry[2]) continue;
    const key = cardKey(entry[0], entry[1], entry[2]);
    keys.delete(key);
    keys.add(key);
  }
  for (const oldest of keys) {
    if (keys.size <= MAX_HIDDEN_CARDS) break;
    keys.delete(oldest);
  }
  return keys;
}

/** Writes the hidden cards, dropping the oldest until they fit MAX_HIDDEN_STORE_CHARS. False when storage refused. */
function writeHiddenCards(storage: StoreStorage | null, keys: Set<string>): boolean {
  for (;;) {
    const value = '{"v":1,"cards":[' + [...keys].join(",") + "]}";
    const oldest = keys.values().next();
    if (value.length > MAX_HIDDEN_STORE_CHARS && !oldest.done) {
      keys.delete(oldest.value);
      continue;
    }
    return storage ? writeStored(HIDDEN_STORE_KEY, value, storage) : false;
  }
}

export function createHiddenCards(
  { storage, events, scope }: Readonly<{ storage: StoreStorage | null; events: QuietEvents | null; scope: () => string }>,
): HiddenCards {
  let keys = readHiddenCards(storage);
  /** False once storage is missing or refused: the cards hidden in memory then hold for this session. */
  let stored = storage !== null;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  const onStorage = (event: Event) => {
    const key = fieldOf(event, "key");
    if (key !== null && key !== HIDDEN_STORE_KEY) return;
    if (stored) keys = readHiddenCards(storage);
    notify();
  };
  return {
    has(messageId, url) {
      // With nothing listening, another window may have hidden cards unseen.
      if (!listeners.size && stored) keys = readHiddenCards(storage);
      return keys.has(cardKey(scope(), messageId, url));
    },
    hide(messageId, url) {
      if (!isPart(messageId) || !isPart(url) || !messageId || !url) return;
      if (stored) keys = readHiddenCards(storage);
      const key = cardKey(scope(), messageId, url);
      keys.delete(key);
      keys.add(key);
      for (const oldest of keys) {
        if (keys.size <= MAX_HIDDEN_CARDS) break;
        keys.delete(oldest);
      }
      if (!writeHiddenCards(storage, keys)) stored = false;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) events?.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) events?.removeEventListener("storage", onStorage);
      };
    },
  };
}
