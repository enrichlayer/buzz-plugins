// The local helper program (manifest.json, host.commands), which holds each community's rating service address and
// its credential. The plugin never sees either: it asks whether a community has one, and hands over a rating.
import { createListeners } from "./listeners";
import { fieldOf, isPlainObject, parseJson } from "./standard/json";

export const COMMAND = "answer-ratings";
/** How long "not set up" stands before a message shown later asks again, so a setup shows without a restart. */
export const RECHECK_MS = 60_000;
export const NO_HELPER = "the rating helper did not answer.";

/** One rating, as the rating service receives it. */
export type Rating = Readonly<{
  message_id: string;
  channel_id: string;
  thread_id: string | null;
  agent_id: string;
  prompt_version: string;
  model: string;
  tools_called: readonly string[];
  rating: number;
  rater_pubkey: string;
  note: string | null;
  created_at: string;
}>;
export type Sent = Readonly<{ ok: true }> | Readonly<{ ok: false; error: string }>;
type RunCommand = (id: string, input: string) => Promise<string | null>;

export function createHelper(runCommand: RunCommand, now: () => number = Date.now) {
  const communities = new Map<string, { configured: boolean; checking: boolean; at: number }>();
  const { subscribe, notify } = createListeners();

  /** The helper's reply, or null when the program is missing, failed, took too long or did not answer in JSON. */
  async function ask(request: object): Promise<unknown> {
    try {
      const reply = parseJson(await runCommand(COMMAND, JSON.stringify(request)));
      return isPlainObject(reply) ? reply : null;
    } catch {
      return null;
    }
  }

  return {
    subscribe,
    /** Whether the community is known to have a rating service. */
    configured: (community: string) => communities.get(community)?.configured === true,
    /** Asks the helper about a community, unless it is asking, knows it is set up, or asked a moment ago. */
    async check(community: string): Promise<void> {
      const known = communities.get(community);
      if (known && (known.checking || known.configured || now() - known.at < RECHECK_MS)) return;
      communities.set(community, { configured: false, checking: true, at: now() });
      const configured = fieldOf(await ask({ action: "status", community }), "configured") === true;
      communities.set(community, { configured, checking: false, at: now() });
      if (configured) notify();
    },
    async send(community: string, rating: Rating): Promise<Sent> {
      const reply = await ask({ action: "rate", community, rating });
      if (fieldOf(reply, "ok") === true) return { ok: true };
      const error = fieldOf(reply, "error");
      return { ok: false, error: typeof error === "string" && error ? error : NO_HELPER };
    },
  };
}
export type Helper = ReturnType<typeof createHelper>;
