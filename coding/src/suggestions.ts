// Suggested next prompts: an agent's message may end in a fenced block of up to three prompts the person can add to
// their draft. Only a known agent's latest message offers them.
import { isObject, isOneOf } from "./standard/json";

const SUGGESTION_FENCE = /(?:^|\n)```suggested-prompts\n([\s\S]{1,6000})\n```\s*$/;
const MENTION_START = /(?<![\p{L}\p{N}])@/u;

export type PromptSuggestion = { label: string; prompt: string };

export function parsePromptSuggestions(content: unknown): { body: string; suggestions: PromptSuggestion[] } | null {
  if (typeof content !== "string" || !content.includes("```suggested-prompts\n")) return null;
  const match = SUGGESTION_FENCE.exec(content);
  if (!match) return null;
  let value: unknown;
  try { value = JSON.parse(match[1]); } catch { return null; }
  if (!isObject(value) || value.version !== 1 ||
    !Array.isArray(value.suggestions) || value.suggestions.length > 3) return null;
  const suggestions: PromptSuggestion[] = [];
  const seen = new Set<string>();
  for (const entry of value.suggestions) {
    if (!isObject(entry)) return null;
    const { label, prompt } = entry;
    if (typeof label !== "string" || typeof prompt !== "string" ||
      !label.trim() || label.length > 64 || !prompt.trim() || prompt.length > 1_000 ||
      /[\p{Cf}\p{Zl}\p{Zp}]/u.test(label) || /[\p{Cf}\p{Zl}\p{Zp}]/u.test(prompt) ||
      [...label].some((character) => character.charCodeAt(0) < 32 || (character.charCodeAt(0) >= 127 && character.charCodeAt(0) <= 159)) ||
      [...prompt].some((character) => (character.charCodeAt(0) < 32 && character !== "\n" && character !== "\t") ||
        (character.charCodeAt(0) >= 127 && character.charCodeAt(0) <= 159)) ||
      label.includes("```") || prompt.includes("```") ||
      MENTION_START.test(label) || MENTION_START.test(prompt)) return null;
    const key = prompt.trim().toLowerCase();
    if (seen.has(key)) return null;
    seen.add(key);
    suggestions.push({ label: label.trim(), prompt: prompt.trim() });
  }
  return { body: content.slice(0, match.index).trimEnd(), suggestions };
}

/** A message as latestPromptSuggestions reads it: a channel row, or an event-shaped message (pubkey). */
export type SuggestionMessage = Readonly<{
  id: string;
  createdAt: number;
  pending?: unknown;
  delivery?: string | undefined;
  authorId?: string | undefined;
  pubkey?: string | undefined;
  author?: string | undefined;
  content: string;
  sourceContent?: string | undefined;
}>;
/** The suggestions to offer: the message they came from, its author's key and name, and the prompts. */
export type SuggestionSource = { messageId: string; authorId: string | undefined; author: string; suggestions: PromptSuggestion[] };

export function latestPromptSuggestions(messages: readonly SuggestionMessage[], isKnownAgent: (pubkey: string | undefined) => boolean): SuggestionSource | null {
  const latest = messages.reduce<SuggestionMessage | null>((current, message) =>
    !current || message.createdAt >= current.createdAt ? message : current, null);
  if (!latest || latest.pending || isOneOf(["sending", "failed", "unknown"], latest.delivery) ||
    !isKnownAgent(latest.authorId ?? latest.pubkey)) return null;
  const parsed = parsePromptSuggestions(latest.sourceContent ?? latest.content);
  if (!parsed?.suggestions.length) return null;
  return { messageId: latest.id, authorId: latest.authorId ?? latest.pubkey,
    author: latest.author ?? "agent", suggestions: parsed.suggestions };
}

export function suggestionFooter(content: string, isKnownAgent: boolean): string {
  const parsed = parsePromptSuggestions(content);
  return isKnownAgent && parsed ? parsed.body : content;
}
