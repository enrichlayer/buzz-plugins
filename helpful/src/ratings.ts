// The ratings this person gave: each message's state while Buzz runs, and the last ones sent, kept on this device so
// an answer still shows its stars (and a later change of stars keeps the note) after a restart.
import type { Sent } from "./helper";
import { createListeners } from "./listeners";
import { isInteger, list } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";

export const RATINGS_KEY = "enrichlayer.helpful.ratings.v1";
export const MAX_KEPT = 200;
export const MAX_NOTE_LENGTH = 2000;

export type Choice = Readonly<{ rating: number; note: string | null }>;
export type RatingState = Choice & Readonly<{ status: "sending" | "sent" | "kept" | "failed"; error?: string }>;
/** One kept rating: rater, message, stars, note. */
type Kept = readonly [string, string, number, string | null];

const isKept = (value: unknown): value is Kept => {
  const [rater, message, rating, note] = list(value);
  return typeof rater === "string" && typeof message === "string" && isInteger(rating) && rating >= 1 && rating <= 5
    && (note === null || (typeof note === "string" && note.length <= MAX_NOTE_LENGTH));
};
const keyOf = (rater: string, message: string) => `${rater}:${message}`;
const readKept = () => list(readStoredJson(RATINGS_KEY)).filter(isKept);

export function createRatings() {
  const states = new Map<string, RatingState>(readKept().map(([rater, message, rating, note]) => [keyOf(rater, message), { rating, note, status: "kept" }]));
  const { subscribe, notify } = createListeners();
  const set = (key: string, state: RatingState) => { states.set(key, state); notify(); };

  return {
    subscribe,
    get: (rater: string, message: string) => states.get(keyOf(rater, message)),
    /** Sends a choice and records how it went; a choice made while one is being sent is ignored. */
    async send(rater: string, message: string, { rating, note }: Choice, deliver: (choice: Choice) => Promise<Sent>): Promise<void> {
      const key = keyOf(rater, message);
      if (states.get(key)?.status === "sending") return;
      set(key, { rating, note, status: "sending" });
      const sent = await deliver({ rating, note });
      if (!sent.ok) return set(key, { rating, note, status: "failed", error: sent.error });
      // Read again: another Buzz window may have kept ratings since.
      const others = readKept().filter(([by, about]) => by !== rater || about !== message);
      writeStored(RATINGS_KEY, JSON.stringify([...others, [rater, message, rating, note]].slice(-MAX_KEPT)));
      set(key, { rating, note, status: "sent" });
    },
  };
}
export type Ratings = ReturnType<typeof createRatings>;
