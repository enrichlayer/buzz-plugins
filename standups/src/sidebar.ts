// Compact Standups sidebar card (sidebarSections.registerCard): two small buttons — Check in and Check out — turning
// Orange at the reminder time (default 10:00 AM / 5:00 PM, Mon–Fri) and Red past the late threshold (default 12:00 PM /
// 7:00 PM), with no extra status text ("let the colors do the talking"). Toggled live from Settings → Plugins → Standups.
// In the Sprint Focus hand-in window (Friday to Tuesday before a sprint) and at its kickoff (its Wednesday and
// Thursday), and only then, a third small Sprint focus button sits under them (✓ once posted); the card's header also
// opens the team's Sprint panel.
import type { ComponentType, ReactElement, ReactNode } from "react";
import { latestOwn, type OwnPosts } from "./own-posts";
import { REMINDER_TICK_MS, reminderStages, type ReminderStage, type RemindersStore } from "./reminders";
import { day, rootPosts } from "./roster";
import { sprintPhase } from "./sprint";
import type { SprintFocus } from "./sprint-ui";
import { SPRINT_ICON_PATH, viewerZone } from "./sprint-ui";
import type { CardSections, PluginButtonProps, SidebarCardBodyProps } from "./standard/host";
import { fieldOf } from "./standard/json";
import { openToday, peoplePath } from "./today-panel";
import type { HostChannel, HostContext, RelaySession } from "./types";

const hasRegisterCard = (value: unknown): value is CardSections =>
  typeof fieldOf(value, "registerCard") === "function";

const hasButton = (ui: unknown): ui is Readonly<{ Button: ComponentType<PluginButtonProps> }> =>
  typeof fieldOf(ui, "Button") === "function";

const STANDUPS_PAGE = { version: 1, kind: "page", pluginId: "enrichlayer.standups", pageId: "daily" } as const;
const STANDUP_ICON_PATH = "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z M9 14l2 2 4-4";

export type CheckInDialogControls = Readonly<{
  show: (checkOut: boolean) => void;
  busy: boolean;
  dialogEl: ReactElement;
}>;

export type UseCheckInDialog = (args: {
  session: RelaySession;
  scope: string;
  dailyId: string;
}) => CheckInDialogControls;

export type PlainButtonRenderer = (label: string, onClick: () => void, disabled?: boolean, primary?: boolean) => ReactElement;

const stageClass = (stage: ReminderStage) =>
  stage === "red" ? "el-standups-due-red" : stage === "orange" ? "el-standups-due-orange" : undefined;

export function registerStandupSidebar({
  ctx,
  dailyChannel,
  subscribe,
  ownPosts,
  reminders,
  useCheckInDialog,
  plainButton,
  sprint,
  openSprint,
}: {
  ctx: HostContext;
  dailyChannel: (session?: RelaySession) => HostChannel | null;
  subscribe: (listener: () => void) => () => void;
  ownPosts: OwnPosts;
  reminders: RemindersStore;
  useCheckInDialog: UseCheckInDialog;
  plainButton: PlainButtonRenderer;
  sprint: SprintFocus;
  openSprint: (channelId: string) => boolean;
}) {
  if (!ctx.relay) return;
  let initialSections: unknown;
  try { initialSections = ctx.reflect?.get?.("sidebarSections"); } catch { return; }
  if (!hasRegisterCard(initialSections)) return;

  const React = ctx.react;
  const { createElement: h, useEffect, useState } = React;

  const svgIcon = (path: string) =>
    h("svg", {
      width: 16,
      height: 16,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.75,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
    }, h("path", { d: path }));

  function renderBtn(
    ui: unknown,
    {
      label,
      title,
      ariaLabel,
      prominent,
      disabled,
      stage = "none",
      onClick,
    }: {
      label: string;
      title: string;
      ariaLabel: string;
      prominent: boolean;
      disabled: boolean;
      stage?: ReminderStage;
      onClick: () => void;
    },
  ): ReactNode {
    const inner = hasButton(ui)
      ? h(ui.Button, {
          size: "sm",
          variant: stage === "red" ? "destructive" : prominent || stage === "orange" ? "prominent" : "subtle",
          disabled,
          title,
          "aria-label": ariaLabel,
          onClick,
        }, label)
      : plainButton(label, onClick, disabled, prominent || stage !== "none");
    return h("div", {
      className: stageClass(stage),
      "data-el-due": stage !== "none" ? stage : undefined,
      style: { display: "grid", minWidth: 0 },
    }, inner);
  }

  function ConnectedActions({
    session,
    scope,
    channel,
    ui,
  }: {
    session: RelaySession;
    scope: string;
    channel: HostChannel;
    ui: unknown;
  }) {
    const dailyId = channel.id;
    const ownKey = ownPosts.key(scope, dailyId);
    React.useSyncExternalStore(ownPosts.subscribe, ownPosts.version);
    React.useSyncExternalStore(reminders.subscribe, reminders.version);
    const [, tickClock] = useState(0);
    useEffect(() => {
      const timer = setInterval(() => tickClock((n) => n + 1), REMINDER_TICK_MS);
      return () => clearInterval(timer);
    }, []);
    const { show, busy, dialogEl } = useCheckInDialog({ session, scope, dailyId });
    const sprintDialog = sprint.useSprintDialog({ session, scope, dailyId });
    const phase = sprintPhase(new Date(), viewerZone(session), sprint.known());
    const sprintDue = phase.window !== "none";
    const sprintPosted = sprint.useOwnSprintPosted(session, scope, dailyId, phase, sprintDue);

    // Sync today's own check-in and check-out (with timestamps) on startup and when our own post arrives.
    useEffect(() => {
      const viewer = session.viewer;
      if (!viewer) return;
      let cancelled = false;
      const syncOwn = () => {
        const now = new Date();
        const since = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000);
        session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId], authors: [viewer], since, limit: 200 }])
          .then((events) => {
            if (cancelled) return;
            const current = new Date();
            const roots = rootPosts(events, dailyId, current);
            const cin = latestOwn(roots, viewer, dailyId, current, false);
            const cout = latestOwn(roots, viewer, dailyId, current, true);
            ownPosts.confirm(
              ownKey,
              day(current),
              !!cin,
              !!cout,
              cin ? new Date(cin.created_at * 1000) : undefined,
              cout ? new Date(cout.created_at * 1000) : undefined,
            );
          }, () => {});
      };
      syncOwn();
      let off: (() => void) | undefined;
      try {
        off = session.subscribeIncoming?.((messages) => {
          if (messages.some((m) => m.channelId === dailyId)) syncOwn();
        });
      } catch {}
      return () => {
        cancelled = true;
        off?.();
      };
    }, [session, ownKey, dailyId]);

    const now = new Date();
    const viewerStatus = ownPosts.statusToday(ownKey, now);
    const checkedIn = viewerStatus.state !== "none";
    const checkedOut = viewerStatus.state === "out";
    const stages = reminderStages(reminders.get(), { checkedIn, checkedOut }, now);

    return h("div", { "data-el-standups-sidebar": "" },
      h("div", { "data-el-standups-sidebar-row": "" },
        renderBtn(ui, {
          label: checkedIn ? "Check in ✓" : "Check in",
          title: checkedIn ? `Checked in to #${channel.name} — update standup` : `Check in to #${channel.name}`,
          ariaLabel: checkedIn ? "Update standup check-in" : "Check in",
          prominent: !checkedIn,
          disabled: busy,
          stage: stages.checkIn,
          onClick: () => show(false),
        }),
        renderBtn(ui, {
          label: checkedOut ? "Check out ✓" : "Check out",
          title: checkedOut ? `Checked out in #${channel.name} — update check-out` : `Check out in #${channel.name}`,
          ariaLabel: checkedOut ? "Update standup check-out" : "Check out",
          prominent: checkedIn && !checkedOut,
          disabled: busy,
          stage: stages.checkOut,
          onClick: () => show(true),
        })),
      sprintDue ? h("div", { "data-el-standups-sidebar-sprint": "" },
        renderBtn(ui, {
          label: sprintPosted ? "Sprint focus ✓" : "Sprint focus",
          title: (phase.mode === "proposal" ? "Sprint focus proposal" : "Active sprint focus") + ` in #${channel.name}`,
          ariaLabel: sprintPosted ? "Update sprint focus" : "Post sprint focus",
          prominent: !sprintPosted && phase.mode === "proposal",
          disabled: sprintDialog.busy,
          onClick: sprintDialog.show,
        })) : null,
      dialogEl,
      sprintDialog.dialogEl);
  }

  function ChannelWatcher({
    session,
    scope,
    ui,
    openStandupsPage,
  }: {
    session: RelaySession;
    scope: string;
    ui: unknown;
    openStandupsPage: () => void;
  }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const [, tick] = useState(0);
    useEffect(() => { session.channels.ensureList?.(); }, [session]);
    useEffect(() => subscribe(() => tick((n) => n + 1)), []);
    const channel = dailyChannel(session);
    if (!channel) {
      return h("div", { "data-el-standups-sidebar": "" },
        h("div", { "data-el-standups-sidebar-row": "" },
          renderBtn(ui, {
            label: "Check in",
            title: "Choose a standups channel",
            ariaLabel: "Choose a standups channel to check in",
            prominent: false,
            disabled: false,
            onClick: openStandupsPage,
          }),
          renderBtn(ui, {
            label: "Check out",
            title: "Choose a standups channel",
            ariaLabel: "Choose a standups channel to check out",
            prominent: false,
            disabled: false,
            onClick: openStandupsPage,
          })));
    }
    return h(ConnectedActions, { key: `${scope}:${channel.id}`, session, scope, channel, ui });
  }

  function StandupSidebarCard(_props: SidebarCardBodyProps) {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    let ui: unknown;
    try { ui = ctx.reflect?.get?.("ui"); } catch { ui = undefined; }
    const openStandupsPage = () => { void ctx.navigation?.open?.(STANDUPS_PAGE); };
    if (connection.status !== "ready" || connection.scope === undefined) {
      return h("div", { "data-el-standups-sidebar": "" },
        h("div", { "data-el-standups-sidebar-row": "" },
          renderBtn(ui, { label: "Check in", title: "Connect to check in", ariaLabel: "Check in", prominent: false, disabled: true, onClick: () => {} }),
          renderBtn(ui, { label: "Check out", title: "Connect to check out", ariaLabel: "Check out", prominent: false, disabled: true, onClick: () => {} })));
    }
    return h(ChannelWatcher, { key: connection.scope, session: connection.session, scope: connection.scope, ui, openStandupsPage });
  }

  const cardContribution = {
    id: "daily",
    title: "Standups",
    icon: svgIcon(STANDUP_ICON_PATH),
    actions: [
      {
        id: "today",
        label: "Today's standups",
        icon: svgIcon(peoplePath),
        onSelect: () => {
          const ch = dailyChannel();
          if (ch) void openToday(ctx, ch.id);
          else void ctx.navigation?.open?.(STANDUPS_PAGE);
        },
      },
      {
        id: "sprint",
        label: "Team sprint focus",
        icon: svgIcon(SPRINT_ICON_PATH),
        onSelect: () => {
          const ch = dailyChannel();
          if (!ch || !openSprint(ch.id)) void ctx.navigation?.open?.(STANDUPS_PAGE);
        },
      },
    ],
    component: StandupSidebarCard,
  };

  const registerOn = (target: unknown) => {
    if (!hasRegisterCard(target)) return;
    try { target.registerCard(cardContribution); } catch {}
  };

  if (typeof ctx.plugin !== "function") {
    let registered = false;
    const syncStatic = () => {
      if (!registered && reminders.get().showSidebar) {
        registered = true;
        registerOn(initialSections);
      }
    };
    syncStatic();
    const off = reminders.subscribe(syncStatic);
    ctx.effect?.(() => () => off());
    return;
  }

  let child: Readonly<{ dispose: () => unknown; await?: () => unknown }> | null = null;
  let chain = Promise.resolve();
  let stopped = false;

  const syncFiber = () => {
    chain = chain.then(async () => {
      const want = !stopped && reminders.get().showSidebar;
      if (!want && child) {
        const prev = child;
        child = null;
        try { await prev.dispose(); } catch {}
      } else if (want && !child) {
        try {
          child = ctx.plugin((subCtx) => {
            registerOn(subCtx.reflect?.get?.("sidebarSections"));
          });
          await child.await?.();
        } catch {
          child = null;
        }
      }
    });
  };

  syncFiber();
  const off = reminders.subscribe(syncFiber);
  ctx.effect?.(() => () => {
    stopped = true;
    off();
    syncFiber();
  });
}
