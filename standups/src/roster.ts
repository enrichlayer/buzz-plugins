// The team's roster for one standups channel, read once and drawn twice: by the Standups page and by the Today panel.
// It is the channel's members, each on their own local day; the last 27 hours of the channel's posts give each
// person's check-in, check-out and latest blocker, refreshed every minute and when a message arrives.
import { eventTag, eventTags, isBlockersTitle, saysNoBlockers, standupPost } from "./sections";
import type { HostChannel, HostContext, HostProfile, RelaySession, RosterHistory, VisibleEvent } from "./types";
import type { OwnPosts } from "./own-posts";

/** A date's day in a time zone (this device's when none), as YYYY-MM-DD. */
export const day = (date: Date, timeZone?: string) => date.toLocaleDateString("en-CA", { timeZone });
/** A date's time of day in a time zone (this device's when none), as this device writes it. */
export const clock = (date: Date, timeZone?: string) => date.toLocaleTimeString([], { timeZone, hour: "numeric", minute: "2-digit" });
/** A time as the roster shows it in a time zone: its clock time, after its day when that is not today there. */
export const rosterTime = (time: Date, now: Date, zone?: string) =>
  (day(time,zone) !== day(now,zone) ? day(time,zone)+" " : "") + clock(time,zone);

/**
 * The channel's root posts by id as their authors left them: replies, quotes, forwards and workflow posts left out,
 * each edited by its author's latest edit and gone if its author deleted it; none from after now.
 */
export function rootPosts(read: readonly VisibleEvent[], dailyId: string, now: Date): Map<string, VisibleEvent> {
  const roots = new Map<string, VisibleEvent>();
  const events = read.filter(e => eventTag(e, "h") === dailyId && e.created_at*1000 <= +now);
  for (const e of events) {
    if ([9,40002].includes(e.kind) && !e.tags.some(t => ["e","q","forward","auth","buzz:workflow","buzz:workflow-owner"].includes(t[0])))
      roots.set(e.id, e);
  }
  for (const e of events.sort((a,b) => a.created_at - b.created_at)) {
    if (![5,40003].includes(e.kind)) continue;
    for (const [,id] of eventTags(e, "e")) {
      const root = roots.get(id);
      if (!root || root.pubkey !== e.pubkey) continue;
      if (e.kind === 5) roots.delete(id);
      else roots.set(id, {...root, content:e.content});
    }
  }
  return roots;
}

/** The hook that reads a channel's roster. */
export function rosterHook(ctx: HostContext, ownPosts: OwnPosts) {
  const React = ctx.react;
  const { useEffect, useState } = React;

  /** The roster of one standups channel for the viewer of session, in the community scope names: the channel's
   * members (agents left out), each on their own local day. */
  return function useRoster(session: RelaySession, channel: HostChannel, scope: string) {
    const profiles: ReadonlyMap<string, HostProfile> = React.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    const ownKey = ownPosts.key(scope, channel.id);
    React.useSyncExternalStore(ownPosts.subscribe, ownPosts.version);
    const [history, setHistory] = useState<RosterHistory>(null);
    const dailyId = channel.id;
    const members = channel.members;
    useEffect(() => {
      if (members?.length) session.profiles.ensure(members)?.catch?.(() => {});
    }, [session, members]);
    useEffect(() => {
      let stopped = false, reading = false;
      async function refresh() {
        if (reading || stopped) return;
        reading = true;
        try {
          const events = await session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId],
            since: Math.floor(Date.now()/1000) - 27*3600, limit: 200 }], { fresh: true });
          if (!stopped) setHistory({ events, partial: events.length >= 200 });
        } catch {
          if (!stopped) setHistory({ unavailable: true });
        } finally { reading = false; }
      }
      refresh();
      const timer = setInterval(refresh, 60000);
      // Buzz calls an incoming listener with a batch (an array) of new messages.
      const unsubscribe = session.subscribeIncoming?.((messages) => {
        if (messages.some(message => message.channelId === dailyId)) refresh();
      });
      return () => { stopped = true; clearInterval(timer); unsubscribe?.(); };
    }, [session]);
    const now = new Date();
    const roots = rootPosts(history?.events ?? [], dailyId, now);
    const rows = (members ?? []).filter(id => !profiles.get(id)?.isAgent).map(id => {
      const keys: readonly string[] = [id];
      const name = profiles.get(id)?.name ?? id.slice(0,12);
      const tz = profiles.get(id)?.tz;
      const today = day(now,tz);
      let first: Date | undefined, last: Date | undefined, blocker = "", blockerTs = 0;
      // The person's first standup in the channel today: the message their check-in opens.
      let checkIn: Readonly<{ id: string; time: Date }> | undefined;
      for (const event of roots.values()) {
        if (event.pubkey !== id) continue;
        const time = new Date(event.created_at*1000);
        if (day(time,tz) !== today) continue;
        const post = standupPost(event.content,dailyId);
        if (!post) continue;
        if (post.checkOut) {
          if (!last || time > last) last = time;
        } else {
          if (!first || time < first) first = time;
          if (!checkIn || time < checkIn.time) checkIn = { id: event.id, time };
        }
        // A check-out's Blockers answer counts like a check-in's: the latest one is the person's blocker.
        const answer = post.parts?.find(p=>isBlockersTitle(p.title))?.lines.join(" ").trim();
        if (answer && event.created_at >= blockerTs) {
          blockerTs = event.created_at;
          blocker = saysNoBlockers(answer) ? "" : answer.slice(0,400);
        }
      }
      // The viewer's own check-in and check-out count from the moment the relay accepted them, before a read has them.
      if (id === session.viewer) {
        const own = ownPosts.get(ownKey);
        const onToday = (at: Date) => day(at,tz) === today;
        if (own.checkIn && onToday(own.checkIn.at)) {
          if (!first || own.checkIn.at < first) first = own.checkIn.at;
          if (own.checkIn.id && (!checkIn || own.checkIn.at < checkIn.time)) checkIn = { id: own.checkIn.id, time: own.checkIn.at };
        }
        if (own.checkOut && onToday(own.checkOut.at) && (!last || own.checkOut.at > last)) last = own.checkOut.at;
      }
      const picture = profiles.get(id)?.picture;
      return {id,keys,name,tz,today,first,last,blocker,checkInId:checkIn?.id,picture};
    }).sort((a,b)=>Number(!!b.blocker)-Number(!!a.blocker) || a.name.localeCompare(b.name));
    const mine = rows.find(r=>r.id === session.viewer);
    const available = !!members && !!history && !history.unavailable;
    const partial = history?.partial || history?.unavailable;
    // The roster's word on the viewer's check-in, for the composer (own-posts.ts), once it has rows.
    const checkedIn = !!mine?.first, onDay = day(now);
    useEffect(() => { if (available) ownPosts.confirm(ownKey, onDay, checkedIn); }, [ownKey, available, checkedIn, onDay]);
    return { now, rows, mine, history, members, available, partial };
  };
}

/** One channel's roster as the page and the panel read it. */
export type Roster = ReturnType<ReturnType<typeof rosterHook>>;
/** One person on the roster with today's check-in, check-out and blocker. */
export type RosterRow = Roster["rows"][number];

/** What the roster says while it has no rows to show (loading, or unavailable), or undefined once it has. */
export function rosterNotice({ available, history, members }: Roster): string | undefined {
  if (available) return;
  return history?.unavailable || !members ? "Roster unavailable" : "Loading posts…";
}
