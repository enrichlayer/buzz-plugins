// coding_ask_question: a multiple-choice question an agent asks in its coding thread, as an ordinary signed message
// with a !choose fallback, and the answer: the earliest eligible !choose reply, made final by a receipt artifact
// (one create per question, so later or backdated replies cannot replace it).
import { choiceContent, parseChoice, parseChoiceResponse, type ChoicePrompt } from "./choice";
import { HEX_64, ID, isHex64, testsAsText } from "./constants";
import type { ToolArgs } from "./host";
import { ARTIFACT_KIND, boundedText, parseArtifactRevision, singleArtifactTag, type ArtifactEvent } from "./questions-protocol";
import type { ToolClient, ToolContext } from "./standard/host";
import { isObject } from "./standard/json";
import { CODING_ANSWER_TYPE } from "./watch";

/** An accepted answer: the question's and the reply's events, who answered, and the option label or written answer. */
export type CodingAnswer = { state: "answered"; questionEvent: string; answerEvent: string; respondent: string; answer: string | false | null };
/** The thread a coding session works in, as a relay filter. */
export type ThreadFilter = { kinds: number[]; "#h": string[]; "#e": string[] };
/** The thread a tool call writes to, its key, and the lock that serializes writes for that key. */
export type ThreadScope = { channel: string; root: string; key: string; filter: ThreadFilter; lock: string };

// A question and its answers are ordinary signed messages. The relay keeps
// them across runner restarts, and a button reply mentions the asking agent.
export function inCodingThread(event: ArtifactEvent | null | undefined, channel: string | null | false, root: string | undefined): boolean {
  if (event?.kind !== 9 || !Array.isArray(event.tags) || !HEX_64.test(event.id) ||
      !HEX_64.test(event.pubkey) || !Number.isSafeInteger(event.created_at)) return false;
  const channels = event.tags.filter(([name]) => name === "h");
  const roots = event.tags.filter(([name, , , marker]) => name === "e" && marker === "root");
  const replies = event.tags.filter(([name, , , marker]) => name === "e" && marker === "reply");
  return channels.length === 1 && channels[0][1] === channel &&
    replies.length === 1 && HEX_64.test(replies[0][1]) && roots.length <= 1 &&
    (roots[0]?.[1] ?? replies[0][1]) === root;
}

/** The message a thread event replies to: the value of its "reply" e tag. */
export function replyParentOf(event: ArtifactEvent): string | undefined {
  return event.tags.find(([name, , , marker]) => name === "e" && marker === "reply")?.[1];
}

export function codingAnswerFromEvent(event: ArtifactEvent, anchor: ArtifactEvent | null | undefined, prompt: ChoicePrompt | null | undefined): CodingAnswer | null {
  if (!anchor || !Array.isArray(anchor.tags) || !prompt) return null;
  const channel = singleArtifactTag(anchor, "h");
  const root = anchor.tags.find(tag => tag[0] === "e" && tag[3] === "root")?.[1] ??
    anchor.tags.find(tag => tag[0] === "e" && tag[3] === "reply")?.[1];
  if (!inCodingThread(anchor, channel, root) || !inCodingThread(event, channel, root) ||
      event.pubkey === anchor.pubkey || event.created_at < anchor.created_at) return null;
  const response = parseChoiceResponse(event.content);
  if (!response || response.promptId !== prompt.id) return null;
  const option = prompt.options.find(candidate => candidate.id === response.answer);
  const other = prompt.allowOther && response.answer.startsWith("other:") &&
    boundedText(response.answer.slice(6), 4000);
  if (!option && !other) return null;
  return { state: "answered", questionEvent: anchor.id, answerEvent: event.id,
    respondent: event.pubkey, answer: option?.label ?? other };
}


export function acceptedCodingAnswerId(event: ArtifactEvent | null | undefined, anchor: ArtifactEvent | null | undefined): string | null {
  const revision = parseArtifactRevision(event);
  if (!anchor || !Array.isArray(anchor.tags) || !revision || revision.type !== CODING_ANSWER_TYPE || revision.op !== "create" ||
      revision.pubkey !== anchor.pubkey || revision.root !== anchor.id ||
      revision.h !== singleArtifactTag(anchor, "h") || revision.d !== parseChoice(anchor.content)?.id) return null;
  try {
    const content = JSON.parse(revision.content);
    // JSON from a relay event: whatever tests as an ID (an array of one ID too) is returned as the plugin always has.
    return isObject(content) && content.version === 1 && testsAsText(HEX_64, content.answerEvent) ? content.answerEvent as string : null;
  } catch { return null; }
}

async function recordedCodingAnswer(client: ToolClient, channel: string, anchor: ArtifactEvent, prompt: ChoicePrompt): Promise<CodingAnswer | null> {
  const receipts = await client.query([{ kinds: [ARTIFACT_KIND], "#h": [channel], "#d": [prompt.id],
    authors: [anchor.pubkey], artifact: "history", consistency: "strong", limit: 64 }]);
  const id = receipts.map(event => acceptedCodingAnswerId(event, anchor)).find(Boolean);
  if (!id) return null;
  const [event] = await client.query([{ kinds: [9], ids: [id], "#h": [channel], consistency: "strong", limit: 1 }]);
  const answer = event?.id === id && codingAnswerFromEvent(event, anchor, prompt);
  if (!answer) throw new Error("The recorded coding answer could not be verified in this thread.");
  return answer;
}

async function* codingThreadPages(client: ToolClient, filter: Readonly<Record<string, unknown>>): AsyncGenerator<readonly ArtifactEvent[], void> {
  let cursor: { until?: number; before_id?: string } = {};
  while (true) {
    client.signal?.throwIfAborted();
    const rows = await client.query([{ ...filter, ...cursor, consistency: "strong", limit: 200 }]);
    yield rows;
    if (rows.length < 200) return;
    const last = rows[rows.length - 1];
    if (last.id === cursor.before_id || !HEX_64.test(last.id)) throw new Error("The Buzz thread read did not advance.");
    cursor = { until: last.created_at, before_id: last.id };
  }
}

async function settleCodingAnswer(client: ToolClient, filter: ThreadFilter, anchor: ArtifactEvent, prompt: ChoicePrompt): Promise<CodingAnswer | null> {
  const channel = filter["#h"][0];
  const recorded = await recordedCodingAnswer(client, channel, anchor, prompt);
  if (recorded) return recorded;
  let first: { event: ArtifactEvent; answer: CodingAnswer } | undefined;
  // The earliest eligible event across all pages, including timestamp ties.
  for await (const rows of codingThreadPages(client, { ...filter, since: anchor.created_at })) {
    for (const event of rows) {
      const answer = codingAnswerFromEvent(event, anchor, prompt);
      if (answer && (!first || event.created_at < first.event.created_at ||
          (event.created_at === first.event.created_at && event.id < first.event.id))) first = { event, answer };
    }
  }
  if (!first) return null;
  client.signal?.throwIfAborted();
  try {
    // Relay admits one create per artifact ID. Later or backdated replies
    // cannot replace it, and two running reads converge on that same create.
    const receipt = await client.publish({ kind: ARTIFACT_KIND,
      tags: [["ar", "1"], ["d", prompt.id], ["h", channel], ["type", CODING_ANSWER_TYPE],
        ["title", "Coding answer"], ["op", "create"], ["root", anchor.id]],
      content: JSON.stringify({ version: 1, answerEvent: first.event.id }) });
    if (acceptedCodingAnswerId(receipt, anchor) === first.event.id) return first.answer;
    throw new Error("The accepted-answer receipt did not match the coding question.");
  } catch (error) {
    client.signal?.throwIfAborted();
    const winner = await recordedCodingAnswer(client, channel, anchor, prompt);
    if (winner) return winner;
    throw error;
  }
}

function questionForTool(args: ToolArgs, id: string): ChoicePrompt {
  if (typeof args.key !== "string" || !ID.test(args.key) ||
      typeof args.question !== "string" || !Array.isArray(args.options) || args.options.length < 1 || args.options.length > 8 ||
      (args.allowOther !== undefined && typeof args.allowOther !== "boolean") ||
      (args.answerEvent !== undefined && !testsAsText(HEX_64, args.answerEvent)) ||
      !args.options.every((label): label is string => typeof label === "string" && Boolean(label.trim()) && label.trim().length <= 80) ||
      new Set(args.options.map(label => label.trim())).size !== args.options.length) {
    throw new Error("Give the question a unique key and distinct, nonempty option labels.");
  }
  return { id, kind: "question", title: args.question.trim(), multiple: false,
    allowOther: args.allowOther === true,
    options: args.options.map((label, i) => ({ id: `option${i + 1}`, label: label.trim() })) };
}

export async function codingThreadScope(client: ToolClient, { channel, root, topLevel, wholeChannel, session }: ToolContext, key: string): Promise<ThreadScope> {
  if (!channel || !isHex64(root) || topLevel || wholeChannel) {
    throw new Error("Use a coding session bound to one Buzz thread.");
  }
  if (session) {
    if (!session.router || !session.sessionKey) throw new Error("The host supplied an incomplete coding-session binding.");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([session.router, session.sessionKey])));
    key += ":" + Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  }
  return { channel, root, key, filter: { kinds: [9], "#h": [channel], "#e": [root] },
    lock: JSON.stringify([client.key, client.pubkey, channel, root, key]) };
}

export async function findCodingAnchor(client: ToolClient, { channel, root, key, filter }: ThreadScope): Promise<ArtifactEvent | undefined> {
  // The HTTP relay applies kind-9 #d after the SQL limit. Page the indexed
  // thread/author set so an older anchor is still found after a restart.
  const anchors: ArtifactEvent[] = [];
  for await (const rows of codingThreadPages(client, { ...filter, authors: [client.pubkey] })) {
    anchors.push(...rows.filter(event => inCodingThread(event, channel, root) &&
      event.pubkey === client.pubkey && event.tags.some(([name, value]) => name === "d" && value === key)));
    if (anchors.length > 1) throw new Error("This key has conflicting posts in the thread.");
  }
  return anchors[0];
}

export async function serializeCodingWrite<T>(locks: Map<string, Promise<unknown>>, key: string, action: () => Promise<T>): Promise<T> {
  const operation = (locks.get(key) ?? Promise.resolve()).catch(() => {}).then(action);
  locks.set(key, operation);
  try { return await operation; }
  finally { if (locks.get(key) === operation) locks.delete(key); }
}

export async function codingQuestion(client: ToolClient, context: ToolContext, args: ToolArgs, locks: Map<string, Promise<unknown>>): Promise<string> {
  const draft = questionForTool(args, crypto.randomUUID());
  const content = choiceContent(draft);
  const scope = await codingThreadScope(client, context, `coding-question:${args.key}`);
  const { channel, root, key, filter } = scope;
  // Only serialize lookup and publication, never the wait for human input.
  const { prompt, anchor } = await serializeCodingWrite(locks, scope.lock, async (): Promise<{ prompt: ChoicePrompt; anchor: ArtifactEvent }> => {
    const existing = await findCodingAnchor(client, scope);
    if (existing) {
      const prompt = parseChoice(existing.content);
      if (!prompt || choiceContent({ ...draft, id: prompt.id }) !== existing.content) {
        throw new Error("This key belongs to a different question. Give the new question its own key.");
      }
      return { prompt, anchor: existing };
    }
    client.signal?.throwIfAborted();
    const anchor = await client.publish({ kind: 9, content,
      tags: [["h", channel], ["e", root, "", "reply"], ["d", key]] });
    if (!inCodingThread(anchor, channel, root) || anchor.pubkey !== client.pubkey || anchor.content !== content) {
      throw new Error("The question publication receipt did not match this agent and thread.");
    }
    return { prompt: draft, anchor };
  });
  const deadline = Date.now() + 30_000;
  do {
    client.signal?.throwIfAborted();
    const answer = await settleCodingAnswer(client, filter, anchor, prompt);
    client.signal?.throwIfAborted();
    if (answer) return JSON.stringify(answer);
    if (args.answerEvent || Date.now() >= deadline) break;
    await new Promise<void>(resolve => {
      const done = () => {
        clearTimeout(timer);
        client.signal?.removeEventListener("abort", done);
        resolve();
      };
      const timer = setTimeout(done, 2000);
      client.signal?.addEventListener("abort", done, { once: true });
      if (client.signal?.aborted) done();
    });
  } while (true);
  return JSON.stringify({ state: "pending", questionEvent: anchor.id, prompt: prompt.id,
    next: "Wait for a thread reply. Call again with the same key and choices to read the answer." });
}
