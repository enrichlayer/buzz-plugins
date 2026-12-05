// The Buzz work on a Linear issue: reviews that link it and messages that mention it, read from the relay with
// exact matches only.
import type { RelaySnapshot } from "@buzz/author";
import { issueIdFromUrl } from "./links";

/** Buzz's relay session (ctx.relay.snapshot().session) and the parts readIssueWork reads. */
export type RelaySession = RelaySnapshot["session"];
type Channels = RelaySession["channels"];
/** Buzz's channel list (session.channels.list()). */
export type ChannelList = ReturnType<Channels["list"]>;
/** A relay event as session.read returns it. */
type RelayEvent = Awaited<ReturnType<RelaySession["read"]>>[number];

/** The issue readIssueWork looks for: its exact identifier and canonical URL. */
export interface WorkIssue {
  identifier: string;
  url: string;
}
/** A review that links the issue. */
export interface IssueReview {
  id: string;
  channelId: string;
  title: string;
  conversationId: string | null;
}
/** A message that mentions the issue. */
export interface IssueMessage {
  id: string;
  channelId: string;
  threadRootId: string | null;
  directLink: boolean;
  content: string;
  createdAt: number;
}
/** What readIssueWork found, and how far it searched. */
export interface FoundWork {
  reviews: IssueReview[];
  messages: IssueMessage[];
  channelsSearched: number;
  truncated: boolean;
}

const eventTags = (event: RelayEvent, name: string) => event.tags.filter((tag) => tag[0] === name);
const eventTag = (event: RelayEvent, name: string) => eventTags(event, name)[0]?.[1] ?? null;

function contentReferencesIssue(content: string, issue: WorkIssue) {
  if (content.includes(issue.url)) return true;
  const identifier = issue.identifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9])${identifier}(?![A-Za-z0-9])`, "i").test(content);
}

export async function readyChannelList(channels: Channels): Promise<ChannelList> {
  channels.ensureList();
  const current = channels.list();
  if (current.status === "ready") return current;
  if (current.status === "error" || current.status === "unavailable") {
    throw new Error("Buzz channels are unavailable. Reopen this issue after the channel list recovers.");
  }
  return new Promise<ChannelList>((resolve, reject) => {
    let release = () => {};
    let finished = false;
    const timer = setTimeout(() => finish(new Error("Buzz channels are still loading. Reopen this issue to retry.")), 10_000);
    // Either an error, or none and the ready list.
    function finish(...[error, result]: [error: Error] | [error: null, result: ChannelList]) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      release();
      if (error) reject(error); else resolve(result);
    }
    function check() {
      const next = channels.list();
      if (next.status === "ready") finish(null, next);
      else if (next.status === "error" || next.status === "unavailable") {
        finish(new Error("Buzz channels are unavailable. Reopen this issue after the channel list recovers."));
      }
    }
    release = channels.subscribeList(check);
    if (finished) release();
    else check(); // Close the race between the first snapshot and subscription.
  });
}

/** Exact signed Linear associations only; never infer work from similar titles. */
export async function readIssueWork(session: RelaySession, issue: WorkIssue): Promise<FoundWork> {
  if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(issue.identifier ?? "") ||
    issueIdFromUrl(issue.url) !== issue.identifier.toUpperCase()) {
    throw new Error("The Linear issue has no valid canonical URL and identifier.");
  }
  const channelList = await readyChannelList(session.channels);
  const channels = channelList.channels;
  const searched = channels.slice(0, 25);
  const filters = [
    { kinds: [1618], "#r": [issue.url], limit: 50 },
    ...searched.map((channel) => ({
      kinds: [9, 40002], "#h": [channel.id], search: issue.identifier, limit: 20,
    })),
  ];
  // The relay rejects mixed search/non-search requests. Stock Buzz also
  // accepts at most four filters per read. Keep the exact URL read separate
  // from bounded channel searches; never broaden their visibility constraints.
  const events = [...await session.read([filters[0]], { fresh: true })];
  for (let offset = 1; offset < filters.length; offset += 4) {
    events.push(...await session.read(filters.slice(offset, offset + 4), { fresh: true }));
  }
  // Full-text indexing does not reliably index identifiers inside URLs. Read
  // a bounded recent window as well, then apply the same exact-match predicate.
  const recentFilters = searched.map((channel) => ({
    kinds: [9, 40002], "#h": [channel.id], limit: 50,
  }));
  for (let offset = 0; offset < recentFilters.length; offset += 4) {
    events.push(...await session.read(recentFilters.slice(offset, offset + 4), { fresh: true }));
  }
  // A channel id is never null, so testing for null first (for TypeScript) skips the same events.
  const channelIds = new Set(channels.map((channel) => channel.id));
  const reviews: IssueReview[] = [];
  const messages: IssueMessage[] = [];
  for (const event of events) {
    if (event.kind === 1618) {
      if (!eventTags(event, "r").some((tag) => tag[1] === issue.url)) continue;
      const channelId = eventTag(event, "h");
      if (channelId === null || !channelIds.has(channelId)) continue;
      reviews.push({
        id: event.id,
        channelId,
        title: eventTag(event, "subject") || event.content.split("\n")[0] || "Buzz review",
        conversationId: eventTags(event, "e").find((tag) => tag[3] === "buzz-session")?.[1] ?? null,
      });
    } else if ([9, 40002].includes(event.kind)) {
      const channelId = eventTag(event, "h");
      if (channelId === null || !channelIds.has(channelId) ||
        !contentReferencesIssue(event.content, issue)) continue;
      messages.push({
        id: event.id,
        channelId,
        threadRootId: eventTags(event, "e").find((tag) => tag[3] === "root")?.[1] ?? null,
        directLink: event.content.includes(issue.url),
        content: event.content.slice(0, 500),
        createdAt: event.created_at,
      });
    }
  }
  const unique = <T extends { id: string }>(items: readonly T[]) => [...new Map(items.map((item) => [item.id, item])).values()];
  return {
    reviews: unique(reviews),
    messages: unique(messages).sort((a, b) => Number(b.directLink) - Number(a.directLink) || b.createdAt - a.createdAt),
    channelsSearched: searched.length,
    truncated: channels.length > searched.length || channelList.coverage === "partial",
  };
}
