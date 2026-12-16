import type { RelayEvent, StatusPayload } from "./types";

declare const VERSION: string;

// ---- Team status channel: where each EL Hub posts its person's report, and where everyone's EL Hub reads them ----
//
// Buzz 1.0.16 and later refuse the old kind 30315 report (status-report.ts). Checked against block/buzz-app at
// v1.0.19 and v1.0.20-preview.5 (the same lines at both): an ordinary channel message passes Buzz's desktop signer
// (src-tauri/src/relay/validation.rs:83, kind 7 | 9 | 40003 through valid_message_template: one `h` tag, content up
// to MESSAGE_CONTENT_BYTES = 32 KiB at :15), and a plugin sends one with session.messages.send(channelId, content)
// (src/features/relay/messages.ts:634, which checks write access and outbox.supports(9) at :106-116 and sends kind 9
// with one `h` tag at :504-525). Members read the channel's messages with { kinds: [9], "#h": [channelId] }.
// EL Hub never deletes an earlier report: Buzz removes only a message it has loaded (messages.ts:312-322).
export const STATUS_CHANNEL_NAME = "el-hub-status";
/**
 * Whether EL Hub posts its person's report in the status channel, and tells someone outside it to join. Off: the
 * posts put a machine-written channel in every teammate's sidebar. The reporting code stays, and its tests turn it
 * on, so it can come back; Team status still reads the reports already posted and the old ones.
 */
let channelReporting = false;
export const statusChannelReporting = () => channelReporting;
export const setStatusChannelReporting = (on: boolean) => { channelReporting = on; };
export const STATUS_MESSAGE_KIND = 9;
/** The first words of every report message; a message without them is not a report. */
export const STATUS_MESSAGE_HEADER = "EL Hub status:";
/** The report's JSON stays within what readers accept (parseStatusEvent). */
export const STATUS_JSON_MAX = 16384;
export const STATUS_JOIN_NOTE = `Join #${STATUS_CHANNEL_NAME} so the team can see your plugin status.`;
export const STATUS_MISSING_NOTE = `Join #${STATUS_CHANNEL_NAME} so the team can see your plugin status. If there is no such channel, ask an admin to create it.`;
export const STATUS_SEVERAL_NOTE = `You are in more than one #${STATUS_CHANNEL_NAME} channel. Ask an admin to keep one, so your plugin status goes to the right place.`;
/** The channel list failed or is only a cached copy: whether this person is in the channel is not known, so EL Hub neither sends nor asks them to join. */
export const STATUS_UNCHECKED_NOTE = "Could not check the channel list yet.";

/** A channel in the viewer's list, as far as EL Hub reads it (Buzz's ChannelSummary: every field may be missing). */
export interface StatusChannelSummary {
  readonly id?: string;
  readonly name?: string;
  readonly channelType?: string;
  readonly pending?: true;
  readonly cached?: true;
  readonly metadataPending?: boolean;
  readonly readOnly?: true;
  readonly archived?: true;
  readonly members?: readonly string[];
  readonly viewerMembership?: Readonly<{ joined?: boolean }> | null;
}

/** The session's channel reads EL Hub uses (Buzz's session.channels). */
export interface StatusChannelQueries {
  list?(): Readonly<{ status?: string; channels: readonly (StatusChannelSummary | null | undefined)[] }>;
  ensureList?(): void;
  subscribeList?(listener: () => void): () => void;
}

/** Where this person's report goes: the joined channel, "waiting" while the list loads, or a note saying what to do. */
export type StatusChannelFind = { channel: { id: string; name: string } } | { waiting: true } | { note: string };

/** The status channels in a channel list: every stream named STATUS_CHANNEL_NAME, joined or not. */
export function statusChannels(channels: readonly (StatusChannelSummary | null | undefined)[]) {
  return channels.filter((c): c is StatusChannelSummary & { id: string; name: string } =>
    !!c && typeof c.id === "string" && c.id !== "" && c.name === STATUS_CHANNEL_NAME && !c.pending && (!c.channelType || c.channelType === "stream"));
}

/** The status channel this person posts to, from their session's channel list (as Standups finds its channel). Never throws. */
export function findStatusChannel(queries: StatusChannelQueries | null | undefined, viewer: unknown): StatusChannelFind {
  let read: ReturnType<NonNullable<StatusChannelQueries["list"]>> | undefined;
  try { read = queries?.list?.(); } catch {}
  if (!read || !Array.isArray(read.channels)) return { note: STATUS_MISSING_NOTE };
  const named = statusChannels(read.channels);
  const joined = named.filter((c) => !c.cached && !c.metadataPending && !c.readOnly && !c.archived &&
    (c.viewerMembership?.joined ?? (typeof viewer === "string" && !!c.members?.includes(viewer))));
  if (joined.length === 1) return { channel: { id: joined[0].id, name: joined[0].name } };
  if (joined.length > 1) return { note: STATUS_SEVERAL_NOTE };
  if (read.status !== undefined && read.status !== "ready" && read.status !== "error" && read.status !== "unavailable") return { waiting: true };
  if (read.status === "error" || read.status === "unavailable" || named.some((c) => c.cached || c.metadataPending)) return { note: STATUS_UNCHECKED_NOTE };
  return { note: named.length ? STATUS_JOIN_NOTE : STATUS_MISSING_NOTE };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The report message: one line a person reading the channel understands, then the payload in a json block that
 * EL Hub parses (parseStatusMessage). The first line ends with the sending EL Hub's version ("· EL Hub 2.2.0"); readers
 * need only the header and the json block, so messages without it still parse. required: the team's required plugin
 * ids, so an optional plugin left out is not "not installed".
 */
export function statusMessageContent(payload: StatusPayload, required: readonly string[]) {
  const entries = Object.entries(payload.plugins);
  const outOfDate = entries.filter(([, e]) => e.state === "installed" && e.update === "available").length;
  const missing = entries.filter(([id, e]) => e.state === "not-installed" && required.includes(id)).length;
  const parts = [outOfDate ? `${plural(outOfDate, "plugin")} out of date` : "", missing ? `${plural(missing, "plugin")} not installed` : ""].filter(Boolean);
  return `${STATUS_MESSAGE_HEADER} ${parts.length ? parts.join(", ") : "up to date"} · EL Hub ${VERSION}\n\n\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``;
}

const JSON_BLOCK = /^```json\n([^\n]+)\n```$/m;

/** The report JSON inside a status message's content, or null for any other message. */
export function statusMessageJson(content: unknown) {
  if (typeof content !== "string" || !content.startsWith(STATUS_MESSAGE_HEADER) || content.length > STATUS_JSON_MAX + 512) return null;
  const json = JSON_BLOCK.exec(content)?.[1];
  return json && json.length <= STATUS_JSON_MAX ? json : null;
}

/** Whether an event is a status message: kind 9, exactly one `h` tag, content with a report. */
export function isStatusMessage(event: RelayEvent | null | undefined) {
  return !!event && event.kind === STATUS_MESSAGE_KIND && Array.isArray(event.tags) &&
    event.tags.filter((t) => Array.isArray(t) && t[0] === "h").length === 1 && statusMessageJson(event.content) !== null;
}

/**
 * Whether an event is EL Hub's own report in a status channel: a status message whose one `h` tag names one of
 * channelIds (statusChannels' ids) and that replies to nothing (no `e` tag). A report pasted into another channel or a
 * thread is the person's own message.
 */
export function isOwnStatusMessage(event: RelayEvent | null | undefined, channelIds: readonly string[]) {
  return isStatusMessage(event) && !!event && !event.tags.some((t) => Array.isArray(t) && t[0] === "e") &&
    event.tags.some((t) => Array.isArray(t) && t[0] === "h" && channelIds.includes(t[1] ?? ""));
}
