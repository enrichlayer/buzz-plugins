// The team's roster for one standups channel, read once and drawn twice: by the Standups page and by the Today panel.
// In Vertical Int's team-daily it is Control Panel's required team for the UTC day (the standup-roster command);
// elsewhere it is the channel's members, each on their own local day. Either way the last 27 hours of the channel's
// posts give each person's check-in, check-out and latest blocker, refreshed every minute and when a message arrives.
// A check-out counts only with the check-in it closes (pairing.ts), so one made after midnight is not the new day's.
import { plainMentions } from "./mentions";
import { isObject, parseJson } from "./standard/json";
import { closes, pairedDays, standupStamps } from "./pairing";
import { eventTag, eventTags, isBlockersTitle, saysNoBlockers } from "./sections";
import type { HostChannel, HostContext, HostProfile, PanelState, RelaySession, RosterHistory, RosterPanel, RosterPerson, VisibleEvent } from "./types";
import { listIncludes } from "./types";
import type { OwnPosts } from "./own-posts";
import { memberPeople } from "./team-daily";

/** A roster time (Unix seconds) as a Date, or the falsy time itself when there is none. */
const fromSeconds = (seconds: number | null | undefined): Date | 0 | null | undefined => seconds && new Date(seconds*1000);
/** A date's UTC day, as Control Panel's roster names it (YYYY-MM-DD). */
export const utcDay = (date: Date) => date.toISOString().slice(0,10);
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

/** Whether a standups channel is Vertical Int's team-daily, whose roster comes from Control Panel. */
const isManaged = (channel: HostChannel, scope: string) => channel.name === "team-daily" &&
  /^(?:https|wss):\/\/verticalint\.communities\.buzz\.xyz\/?(?::[a-f0-9]{64})?$/.test(scope);

/** The hook that reads a channel's roster, on the host ctx gives (its host service read only when a roster needs it). */
export function rosterHook(ctx: HostContext, ownPosts: OwnPosts) {
  const React = ctx.react;
  const { useEffect, useState } = React;

  /** The roster of one standups channel for the viewer of session, in the community scope names. */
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
    const [panel, setPanel] = useState<PanelState>(null);
    // Vertical Int's team-daily asks Control Panel for its required roster. Until the first answer the roster is
    // loading; while Control Panel's roster cannot be read (no helper, a failure, an answer that is not a roster) the
    // channel's members stand in for it (fallback), and its answer replaces them whenever one arrives.
    const managedChannel = isManaged(channel, scope);
    useEffect(() => {
      if (!managedChannel) return;
      let active = true, loading = false;
      // Buzz ends a command after 5 s (plugin-authoring-guide.md:351); a host that does not still leaves loading here.
      const slow = setTimeout(() => { if (active) setPanel((current) => current ?? {error:true}); }, 10000);
      async function load() {
        // One run at a time: a command still running when the next minute comes is not started again.
        if (loading) return;
        loading = true;
        try {
          // parseJson reads a null answer as "null", as JSON.parse(String(...)) always has; the check below then refuses it.
          const data = parseJson(await ctx.host.runCommand("standup-roster"));
          if (!isObject(data) || data.channel !== dailyId || !Array.isArray(data.rows) ||
              data.date !== utcDay(new Date())) throw Error();
          // Untyped boundary: enrichlayer-standups' answer past these checks is trusted as its roster, as it always was.
          if (active) setPanel(data as RosterPanel);
        } catch { if (active) setPanel({error:true}); }
        finally { loading = false; }
      }
      load();
      const timer = setInterval(load,60000);
      return () => { active=false; clearInterval(timer); clearTimeout(slow); };
    },[managedChannel,scope,dailyId]);
    /** Control Panel's roster is shown. */
    const managed = managedChannel && !!panel?.rows;
    /** The channel's members are shown because Control Panel's roster cannot be read. */
    const fallback = managedChannel && !!panel?.error;
    /** Control Panel has not answered yet. */
    const pending = managedChannel && !panel;
    // In team-daily the members stand in without Control Panel's exempt people and duplicate keys (team-daily.ts).
    const people: readonly RosterPerson[] = managed ? panel?.rows ?? [] : pending ? [] :
      memberPeople(members ?? [], profiles, managedChannel);
    const rows = people.map(person => {
      const tz = person.tz || person.keys.map(k=>profiles.get(k)?.tz).find(Boolean);
      // panel?.: managed rows come only from a loaded panel.
      const today = managed ? panel?.date : day(now,tz);
      let first = fromSeconds(person.first), last = fromSeconds(person.last);
      let blocker = person.blocker || "", blockerTs = person.blockerTs || 0;
      // The person's first standup in the channel today: the message their check-in opens. A managed check-in made
      // on Slack has none.
      let checkIn: Readonly<{ id: string; time: Date }> | undefined;
      const stamps = standupStamps(roots.values(), person.keys, dailyId);
      // A check-out counts on the day of the check-in it closes: one posted after midnight is yesterday's.
      const counted = pairedDays(stamps, (time) => managed ? utcDay(time) : day(time,tz));
      for (const post of stamps) {
        if (counted.get(post) !== today) continue;
        const { event, time } = post;
        if (post.checkOut) {
          if (!managed && (!last || time > last)) last = time;
        } else {
          if (!managed && (!first || time < first)) first = time;
          if (!checkIn || time < checkIn.time) checkIn = { id: event.id, time };
        }
        // A check-out's Blockers answer counts like a check-in's: the latest one is the person's blocker.
        // Read as text, so a mention shows as its "@Name" (mentions.ts).
        const written = post.parts?.find(p=>isBlockersTitle(p.title))?.lines.join(" ").trim();
        const answer = written && plainMentions(written);
        if (answer && event.created_at >= blockerTs) {
          blockerTs = event.created_at;
          blocker = saysNoBlockers(answer) ? "" : answer.slice(0,400);
        }
      }
      // The picture of the person's first key with a Buzz profile that has one (none for a managed row without one).
      // The viewer's own check-in and check-out count from the moment the relay accepted them, before a read has them.
      if (listIncludes(person.keys, session.viewer)) {
        const own = ownPosts.get(ownKey);
        const onToday = (at: Date) => (managed ? utcDay(at) : day(at,tz)) === today;
        if (own.checkIn && onToday(own.checkIn.at)) {
          if (!first || own.checkIn.at < first) first = own.checkIn.at;
          if (own.checkIn.id && (!checkIn || own.checkIn.at < checkIn.time)) checkIn = { id: own.checkIn.id, time: own.checkIn.at };
        }
        if (own.checkOut && onToday(own.checkOut.at) && (!last || own.checkOut.at > last)) last = own.checkOut.at;
      }
      // Whatever the source (Control Panel's times too), a check-out with no check-in before it today is not today's.
      if (last && !closes(last, first)) last = undefined;
      const picture = person.keys.map(k=>profiles.get(k)?.picture).find(Boolean);
      return {...person,tz,today,first,last,blocker,checkInId:checkIn?.id,picture};
    }).sort((a,b)=>Number(!!b.blocker)-Number(!!a.blocker) || a.name.localeCompare(b.name));
    const mine = rows.find(r=>listIncludes(r.keys, session.viewer));
    const available = managed ? panel?.rows : !pending && members && history && !history.unavailable;
    const partial = managed ? panel?.partial : history?.partial || history?.unavailable;
    // The roster's word on the viewer's check-in, for the composer and the reminders (own-posts.ts), once it has rows.
    // Those run on this device's day, whatever day the roster keeps (Control Panel's is the UTC day, a member's is
    // their profile's zone), so the word is what the roster knows of this device's today: the viewer's own posts
    // there, and the roster's times when they fall on it (a Slack check-in has no post).
    const ready = !!available, onDay = day(now);
    let inAt: Date | undefined, outAt: Date | undefined;
    const ownStamps = standupStamps(roots.values(), mine?.keys ?? (session.viewer ? [session.viewer] : []), dailyId);
    const ownCounted = pairedDays(ownStamps, (time) => day(time));
    for (const post of ownStamps) {
      if (ownCounted.get(post) !== onDay) continue;
      if (post.checkOut) { if (!outAt || post.time > outAt) outAt = post.time; }
      else if (!inAt || post.time < inAt) inAt = post.time;
    }
    if (mine?.first && day(mine.first) === onDay && (!inAt || mine.first < inAt)) inAt = mine.first;
    if (mine?.last && day(mine.last) === onDay && (!outAt || mine.last > outAt)) outAt = mine.last;
    if (outAt && !closes(outAt, inAt)) outAt = undefined;
    const checkedIn = !!inAt, checkedOut = !!outAt;
    useEffect(() => {
      if (ready) ownPosts.confirm(ownKey, onDay, checkedIn, checkedOut, inAt, outAt);
    }, [ownKey, ready, checkedIn, checkedOut, onDay, +(inAt ?? 0), +(outAt ?? 0)]);
    return { now, rows, mine, managed, fallback, pending, panel, history, members, available, partial };
  };
}

/** One channel's roster as the page and the panel read it. */
export type Roster = ReturnType<ReturnType<typeof rosterHook>>;
/** One person on the roster with today's check-in, check-out and blocker. */
export type RosterRow = Roster["rows"][number];

/** What the roster says while it has no rows to show (loading, or unavailable), or undefined once it has. */
export function rosterNotice({ available, pending, history, members }: Roster): string | undefined {
  if (available) return;
  return pending ? "Loading Control Panel…" : history?.unavailable || !members ? "Roster unavailable" : "Loading posts…";
}
/** The line that says the channel's members stand in for Control Panel's roster. */
export const FALLBACK_NOTE = "Channel members. The required roster from Control Panel is unavailable.";
