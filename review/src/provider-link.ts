// Whether a provider review target names a link that really is in the message it names, read as Buzz shows that
// message: its kind, its thread, and its author's latest edit.
import { HEX64, isHex64 } from "./constants";
import { channelTag, readConfirmedReviews } from "./discovery";
import { tags } from "./events";
import { forgeLink, messageLinks, type ForgeLink } from "./provider";
import { isPlainObject } from "./standard/json";
import type { ReviewReader, SignedEvent } from "./types";

/** The kinds Buzz draws as message rows, the rows that show link previews (block/buzz-app src/features/relay/thread-window-fixture.ts, ROW_KINDS). */
const MESSAGE_KINDS = [9, 40002, 45001, 45003];
/** Buzz's message edit (src/features/relay/messages.ts, kind 40003) and the deletions that withdraw one (fold.ts, deletionApplies). */
const EDIT_KIND = 40003;
const DELETION_KINDS = [5, 9005];
/** How many edits, or deletions of them, one read takes; a message with more is not checked. */
const EDIT_LIMIT = 200;

/** The thread a message is a reply in, as Buzz reads it (threadReference, src/features/relay/thread-reference.ts). */
export type ThreadPlace = Readonly<{ reply: false }> | Readonly<{ reply: true; rootId: string }>;
export function threadPlace(event: SignedEvent): ThreadPlace {
  const linked = (marker: string) => tags(event, "e").filter(t => t[3] === marker && HEX64.test(t[1])).map(t => t[1].toLowerCase());
  const [parent] = linked("reply").slice(-1);
  if (parent === undefined) return { reply: false };
  const [root] = linked("root").slice(-1);
  return { reply: true, rootId: root === undefined ? parent : root };
}

/** A message in one channel as Buzz shows it: the event, where it sits, and its text after its author's latest edit. */
export type ShownMessage = Readonly<{ event: SignedEvent; place: ThreadPlace; text: string }>;

const isChannelMessage = (event: SignedEvent, channel: string) =>
  MESSAGE_KINDS.includes(event.kind) && isHex64(event.id) && HEX64.test(event.pubkey) && channelTag(event, channel);
/** A structured message's text (kind 40002: a JSON object whose `content` Buzz shows, fold.ts), or the content itself. */
function bodyText(kind: number, content: string) {
  if (kind !== 40002) return content;
  try {
    // Untyped boundary: a message body Buzz reads as JSON; only a string `content` is used.
    const body: unknown = JSON.parse(content);
    if (isPlainObject(body) && typeof body.content === "string") return body.content;
  } catch { /* Not JSON: Buzz shows the content as written. */ }
  return content;
}
const names = (event: SignedEvent, id: string) => tags(event, "e").some(t => t[1]?.toLowerCase() === id);

/**
 * The message `id` in `channel`, or undefined when the relay has none there. Its text is its author's latest edit
 * that is in the channel and not deleted by its author, as Buzz's message list shows it (fold.ts); an edit by anyone
 * else never counts. Rejects when a read fails.
 */
export async function readShownMessage(session: ReviewReader, channel: string, id: string, signal?: AbortSignal): Promise<ShownMessage | undefined> {
  const [event] = (await readConfirmedReviews(session, [{ kinds: MESSAGE_KINDS, ids: [id], "#h": [channel], limit: 1 }], signal))
    .filter(e => e.id === id && isChannelMessage(e, channel));
  if (event === undefined) return undefined;
  const edits = (await readConfirmedReviews(session, [{ kinds: [EDIT_KIND], "#e": [id], limit: EDIT_LIMIT }], signal))
    .filter(e => e.kind === EDIT_KIND && e.pubkey === event.pubkey && channelTag(e, channel) && names(e, id));
  if (edits.length >= EDIT_LIMIT) throw new Error("The message's edits may be truncated.");
  const deletions = edits.length
    ? await readConfirmedReviews(session, [{ kinds: DELETION_KINDS, "#e": edits.map(e => e.id), limit: EDIT_LIMIT }], signal)
    : [];
  if (deletions.length >= EDIT_LIMIT) throw new Error("The message's edits may be truncated.");
  const [latest] = edits
    .filter(edit => !deletions.some(d => DELETION_KINDS.includes(d.kind) && d.pubkey === edit.pubkey && names(d, edit.id)))
    .sort((a, b) => b.created_at - a.created_at || a.id.localeCompare(b.id));
  return { event, place: threadPlace(event), text: bodyText(event.kind, latest === undefined ? event.content : latest.content) };
}

/** Where a provider panel was opened: the channel, and the thread when Buzz names one. */
export type PanelPlace = Readonly<{ channelId?: string | undefined; rootId?: string | undefined }>;
/** Why a provider target was not opened, each told apart for the person reading the panel. */
export type LinkRefusal =
  | "no-channel" | "no-message" | "unreadable" | "missing-message" | "missing-thread" | "other-thread" | "missing-link";
export type LinkCheck = Readonly<{ verified: true; link: ForgeLink }> | Readonly<{ verified: false; refusal: LinkRefusal; link?: ForgeLink }>;

const TARGET = /^enrichlayer\.review:provider:(?:([0-9a-f]{64}):)?(.*)$/s;

/**
 * Whether `target` names a canonical link that is in the message it names, in the panel's channel and thread. A
 * link preview's target names its message, a top-level message or a reply; the card above a thread's composer names
 * none, and its thread's root is the message. A reply counts only in its own thread, whose root is a top-level
 * message in the same channel.
 */
export async function checkProviderTarget(session: ReviewReader, target: string, place: PanelPlace, signal?: AbortSignal): Promise<LinkCheck> {
  const parsed = TARGET.exec(target);
  const link = parsed === null ? undefined : forgeLink(parsed[2]);
  if (parsed === null || link === null || link === undefined) return { verified: false, refusal: "missing-link" };
  const messageId = parsed[1];
  const { channelId, rootId } = place;
  if (channelId === undefined || channelId === "") return { verified: false, refusal: "no-channel", link };
  const id = messageId === undefined ? rootId : messageId;
  if (!isHex64(id)) return { verified: false, refusal: "no-message", link };
  try {
    const message = await readShownMessage(session, channelId, id, signal);
    if (message === undefined) return { verified: false, refusal: "missing-message", link };
    const thread = message.place.reply ? message.place.rootId : message.event.id;
    // A composer target is read from its thread's root, never from a reply.
    if ((messageId === undefined && message.place.reply) || (isHex64(rootId) && rootId.toLowerCase() !== thread))
      return { verified: false, refusal: "other-thread", link };
    if (message.place.reply) {
      const root = await readShownMessage(session, channelId, message.place.rootId, signal);
      if (root === undefined || root.place.reply) return { verified: false, refusal: "missing-thread", link };
    }
    const found = messageLinks(message.text).find(l => l.url === link.url);
    return found === undefined ? { verified: false, refusal: "missing-link", link } : { verified: true, link: found };
  } catch {
    return { verified: false, refusal: "unreadable", link };
  }
}
