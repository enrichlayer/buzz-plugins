// Read-only personal Standups reference page under Buzz's Plugins sidebar section (primary: true, id: "review"):
// zero inputs or posting actions — purely a scannable lookup of the viewer's own standups and check-outs across
// "This week", "Last week", and "Week before". Keeps #team-daily and DailyPage (id: "daily") completely untouched.
import type { Page } from "@buzz/author";
import type { ComponentType } from "react";
import type { OwnPosts } from "./own-posts";
import { closes, pairedDays, standupStamps } from "./pairing";
import { clock, day, rootPosts } from "./roster";
import type { ClaimedMessage } from "./standard/shared-slots";
import { TEAM_DAILY_SAME_AS } from "./team-daily";
import type { HostChannel, HostContext, RelaySession, VisibleEvent } from "./types";
import { WEEK_READ_LIMIT, weekName } from "./week";

export const STANDUPS_PAGE_ICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="2"/><path d="m9 14 2 2 4-4"/></svg>',
  );

const WEEK_TITLES = ["This week", "Last week", "Week before"] as const;

export type ReviewDayEntry = Readonly<{
  date: string;
  checkIn?: Readonly<{ content: string; at: Date }> | undefined;
  checkOut?: Readonly<{ content: string; at: Date }> | undefined;
}>;

export type ReviewWeekGroup = Readonly<{
  title: (typeof WEEK_TITLES)[number];
  rangeLabel: string;
  days: readonly ReviewDayEntry[];
}>;

/** All Buzz pubkeys belonging to `viewer` (including any duplicate key mapped in TEAM_DAILY_SAME_AS). */
export function viewerAuthorKeys(viewer: string): string[] {
  const canonical = TEAM_DAILY_SAME_AS.get(viewer) ?? viewer;
  const keys = new Set<string>([viewer, canonical]);
  for (const [dup, owner] of TEAM_DAILY_SAME_AS) {
    if (owner === canonical) keys.add(dup);
  }
  return [...keys];
}

/** Monday..Sunday YYYY-MM-DD dates for the week `weeksBack` (0 = this week, 1 = last week, 2 = week before) at `now`. */
export function weekSpanDates(now: Date, weeksBack: number): { weekdays: string[]; allDays: string[]; mondayStartSec: number } {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - weeksBack * 7, 12);
  const allDays = [0, 1, 2, 3, 4, 5, 6].map((offset) =>
    day(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + offset, 12)),
  );
  const mondayMidnight = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate());
  return {
    weekdays: allDays.slice(0, 5),
    allDays,
    mondayStartSec: Math.floor(mondayMidnight.getTime() / 1000) - 26 * 3600,
  };
}

/** Builds the three review week sections (This week, Last week, Week before), newest posted day first inside each week. */
export function buildReviewWeeks({
  events,
  viewerKeys,
  dailyId,
  now,
  ownToday,
}: {
  events: readonly VisibleEvent[];
  viewerKeys: readonly string[];
  dailyId: string;
  now: Date;
  ownToday?: Readonly<{
    checkIn?: Readonly<{ at: Date; content?: string | undefined }> | undefined;
    checkOut?: Readonly<{ at: Date; content?: string | undefined }> | undefined;
  }> | undefined;
}): ReviewWeekGroup[] {
  const roots = rootPosts(events, dailyId, now);
  const mine = standupStamps(roots.values(), viewerKeys, dailyId);
  // A check-out is listed under the day of the check-in it closes (pairing.ts), on this device's days.
  const counted = pairedDays(mine, (time) => day(time));

  const byDate = new Map<string, { checkIn?: { content: string; at: Date }; checkOut?: { content: string; at: Date } }>();
  for (const post of mine) {
    const d = counted.get(post);
    if (!d) continue;
    const at = post.time;
    const slot = byDate.get(d) ?? {};
    if (post.checkOut) {
      slot.checkOut = { content: post.event.content, at };
    } else {
      slot.checkIn = { content: post.event.content, at };
    }
    byDate.set(d, slot);
  }

  // Merge any just-delivered post from this session not yet returned by the relay read.
  const todayStr = day(now);
  if (ownToday?.checkIn?.content && day(ownToday.checkIn.at) === todayStr) {
    const slot = byDate.get(todayStr) ?? {};
    if (!slot.checkIn || +ownToday.checkIn.at > +slot.checkIn.at) {
      slot.checkIn = { content: ownToday.checkIn.content, at: ownToday.checkIn.at };
      byDate.set(todayStr, slot);
    }
  }
  if (ownToday?.checkOut?.content && day(ownToday.checkOut.at) === todayStr && closes(ownToday.checkOut.at, byDate.get(todayStr)?.checkIn?.at)) {
    const slot = byDate.get(todayStr) ?? {};
    if (!slot.checkOut || +ownToday.checkOut.at > +slot.checkOut.at) {
      slot.checkOut = { content: ownToday.checkOut.content, at: ownToday.checkOut.at };
      byDate.set(todayStr, slot);
    }
  }

  return WEEK_TITLES.map((title, weeksBack) => {
    const { weekdays, allDays } = weekSpanDates(now, weeksBack);
    const days: ReviewDayEntry[] = [];
    for (const d of [...allDays].reverse()) {
      const entry = byDate.get(d);
      if (entry && (entry.checkIn || entry.checkOut)) {
        days.push({ date: d, checkIn: entry.checkIn, checkOut: entry.checkOut });
      }
    }
    return {
      title,
      rangeLabel: weekName(weekdays),
      days,
    };
  });
}

const formatDayHeading = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
};

export function registerStandupReviewPage({
  ctx,
  dailyChannel,
  subscribe,
  ownPosts,
  StandupCard,
}: {
  ctx: HostContext;
  dailyChannel: (session?: RelaySession) => HostChannel | null;
  subscribe: (listener: () => void) => () => void;
  ownPosts: OwnPosts;
  StandupCard: ComponentType<{ message: ClaimedMessage }>;
}) {
  if (!ctx.conversation?.ui || !ctx.relay || typeof ctx.pages?.register !== "function") return;
  const React = ctx.react;
  const { createElement: h, useEffect, useState } = React;

  function ReviewChannelHistory({
    session,
    scope,
    channel,
  }: {
    session: RelaySession;
    scope: string;
    channel: HostChannel;
  }) {
    const viewer = session.viewer;
    const ownKey = ownPosts.key(scope, channel.id);
    React.useSyncExternalStore(ownPosts.subscribe, ownPosts.version);
    const [events, setEvents] = useState<readonly VisibleEvent[] | "unavailable" | null>(null);

    useEffect(() => {
      if (!viewer) {
        setEvents([]);
        return;
      }
      let stopped = false;
      let reading = false;
      const keys = viewerAuthorKeys(viewer);
      const load = async () => {
        if (reading || stopped) return;
        reading = true;
        try {
          const { mondayStartSec } = weekSpanDates(new Date(), 2);
          const result = await session.read(
            [{ kinds: [9, 40002, 40003, 5], "#h": [channel.id], authors: keys, since: mondayStartSec, limit: WEEK_READ_LIMIT }],
            { fresh: true },
          );
          if (!stopped) setEvents(result);
        } catch {
          if (!stopped) setEvents("unavailable");
        } finally {
          reading = false;
        }
      };
      void load();
      const timer = setInterval(() => void load(), 60_000);
      let off: (() => void) | undefined;
      try {
        off = session.subscribeIncoming?.((messages) => {
          if (messages.some((m) => m.channelId === channel.id)) void load();
        });
      } catch {}
      return () => {
        stopped = true;
        clearInterval(timer);
        off?.();
      };
    }, [session, viewer, channel.id]);

    const now = new Date();
    const weeks = events !== null && events !== "unavailable"
      ? buildReviewWeeks({
          events,
          viewerKeys: viewer ? viewerAuthorKeys(viewer) : [],
          dailyId: channel.id,
          now,
          ownToday: ownPosts.get(ownKey),
        })
      : null;

    return h("div", { "data-el-standups-review": "", "data-el-standups": "", "data-el-plugin": "standups" },
      h("div", { "data-el-standups-review-inner": "" },
        h("header", { "data-el-standups-review-header": "" },
          h("h1", null, "My standups"),
          h("p", { "data-el-standups-review-meta": "" }, `#${channel.name} · Read-only lookup`)),
        events === null
          ? h("p", { role: "status", "data-el-standups-review-meta": "" }, "Loading your standups…")
          : events === "unavailable"
            ? h("p", { role: "alert", "data-el-standups-review-meta": "" }, "Couldn’t load standup history from the relay.")
            : (weeks ?? []).map((week) =>
                h("section", {
                  key: week.title,
                  "data-el-standups-review-week": "",
                  "aria-label": week.title,
                },
                  h("div", { "data-el-standups-review-week-bar": "" },
                    h("h2", { "data-el-section-title": "" }, week.title),
                    h("p", { "data-el-standups-review-meta": "" },
                      `${week.rangeLabel} · ${week.days.length} ${week.days.length === 1 ? "day" : "days"}`)),
                  week.days.length === 0
                    ? h("p", { "data-el-standups-review-meta": "" }, "No standups posted.")
                    : h("div", { "data-el-standups-review-days": "" },
                        week.days.map((d) => {
                          const stamps = [
                            d.checkIn ? `Checked in ${clock(d.checkIn.at)}` : null,
                            d.checkOut ? `Checked out ${clock(d.checkOut.at)}` : null,
                          ].filter(Boolean).join(" · ");
                          return h("article", { key: d.date, "data-el-standups-review-day": "" },
                            h("div", { "data-el-standups-review-day-head": "" },
                              h("h3", null, formatDayHeading(d.date)),
                              stamps ? h("p", { "data-el-standups-review-meta": "" }, stamps) : null),
                            h("div", { "data-el-standups-review-cards": "" },
                              d.checkIn
                                ? h(StandupCard, { message: { channelId: channel.id, content: d.checkIn.content } })
                                : null,
                              d.checkOut
                                ? h(StandupCard, { message: { channelId: channel.id, content: d.checkOut.content } })
                                : null));
                        }))))));
  }

  function ReviewSession({ session, scope }: { session: RelaySession; scope: string }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const [, tick] = useState(0);
    useEffect(() => { session.channels.ensureList?.(); }, [session]);
    useEffect(() => subscribe(() => tick((n) => n + 1)), []);
    const channel = dailyChannel(session);
    if (!channel) {
      return h("div", { "data-el-standups-review": "", "data-el-standups": "", "data-el-plugin": "standups" },
        h("div", { "data-el-standups-review-inner": "" },
          h("p", { role: "status", "data-el-standups-review-meta": "" }, "Join #team-daily to view your standup history.")));
    }
    return h(ReviewChannelHistory, { key: `${scope}:${channel.id}`, session, scope, channel });
  }

  function StandupsReviewPage() {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    if (connection.status !== "ready" || connection.scope === undefined) {
      return h("div", { "data-el-standups-review": "", "data-el-standups": "", "data-el-plugin": "standups" },
        h("div", { "data-el-standups-review-inner": "" },
          h("p", { role: "status", "data-el-standups-review-meta": "" }, "Connect to your Buzz community to view your standups.")));
    }
    return h(ReviewSession, { key: connection.scope, session: connection.session, scope: connection.scope });
  }

  const basePage: Page = {
    id: "review",
    title: "Standups",
    layout: "document",
    primary: true,
    component: StandupsReviewPage,
  };
  const attempts: Page[] = [{ ...basePage, icon: STANDUPS_PAGE_ICON }, basePage];
  for (let i = 0; i < attempts.length; i++) {
    try {
      ctx.pages.register(attempts[i]);
      break;
    } catch (error) {
      if (i === attempts.length - 1) throw error;
    }
  }
}
