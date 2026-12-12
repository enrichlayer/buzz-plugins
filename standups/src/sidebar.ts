// Compact Standups sidebar card (sidebarSections.registerCard): two small buttons — Check in and Check out — so a
// teammate can check in, update today's standup, or check out from anywhere in Buzz without leaving their current
// conversation. Modelled on block/buzz-app v1.0.17 SidebarCard.tsx and Channels.module.css (.channelSection[data-sidebar-card]).
import type { ComponentType, ReactElement, ReactNode } from "react";
import { latestOwn, type OwnPosts } from "./own-posts";
import { day, rootPosts } from "./roster";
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

export function registerStandupSidebar({
  ctx,
  dailyChannel,
  subscribe,
  ownPosts,
  useCheckInDialog,
  plainButton,
}: {
  ctx: HostContext;
  dailyChannel: (session?: RelaySession) => HostChannel | null;
  subscribe: (listener: () => void) => () => void;
  ownPosts: OwnPosts;
  useCheckInDialog: UseCheckInDialog;
  plainButton: PlainButtonRenderer;
}) {
  if (!ctx.relay) return;
  let sections: unknown;
  try { sections = ctx.reflect?.get?.("sidebarSections"); } catch { return; }
  if (!hasRegisterCard(sections)) return;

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

  const rowStyle = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
    gap: "var(--space-1, 0.25rem)",
    padding: "var(--space-1, 0.25rem) var(--space-2, 0.5rem)",
  } as const;

  function renderBtn(
    ui: unknown,
    {
      label,
      title,
      ariaLabel,
      prominent,
      disabled,
      onClick,
    }: {
      label: string;
      title: string;
      ariaLabel: string;
      prominent: boolean;
      disabled: boolean;
      onClick: () => void;
    },
  ): ReactNode {
    if (hasButton(ui)) {
      return h(ui.Button, {
        size: "sm",
        variant: prominent ? "prominent" : "subtle",
        disabled,
        title,
        "aria-label": ariaLabel,
        onClick,
      }, label);
    }
    return plainButton(label, onClick, disabled, prominent);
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
    const { show, busy, dialogEl } = useCheckInDialog({ session, scope, dailyId });

    // Sync today's own check-in and check-out on startup and when our own post arrives from another window/agent.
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
            ownPosts.confirm(ownKey, day(current), !!cin, !!cout);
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
    const checkedIn = ownPosts.checkedToday(ownKey, now);
    const checkedOut = ownPosts.checkedOutToday(ownKey, now);

    return h("div", { "data-el-standups-sidebar": "" },
      h("div", { style: rowStyle },
        renderBtn(ui, {
          label: checkedIn ? "Check in ✓" : "Check in",
          title: checkedIn ? `Checked in to #${channel.name} — update standup` : `Check in to #${channel.name}`,
          ariaLabel: checkedIn ? "Update standup check-in" : "Check in",
          prominent: !checkedIn,
          disabled: busy,
          onClick: () => show(false),
        }),
        renderBtn(ui, {
          label: checkedOut ? "Check out ✓" : "Check out",
          title: checkedOut ? `Checked out in #${channel.name} — update check-out` : `Check out in #${channel.name}`,
          ariaLabel: checkedOut ? "Update standup check-out" : "Check out",
          prominent: checkedIn && !checkedOut,
          disabled: busy,
          onClick: () => show(true),
        })),
      dialogEl);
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
      return h("div", { "data-el-standups-sidebar": "", style: rowStyle },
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
        }));
    }
    return h(ConnectedActions, { key: `${scope}:${channel.id}`, session, scope, channel, ui });
  }

  function StandupSidebarCard(_props: SidebarCardBodyProps) {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    let ui: unknown;
    try { ui = ctx.reflect?.get?.("ui"); } catch { ui = undefined; }
    const openStandupsPage = () => { void ctx.navigation?.open?.(STANDUPS_PAGE); };
    if (connection.status !== "ready" || connection.scope === undefined) {
      return h("div", { "data-el-standups-sidebar": "", style: rowStyle },
        renderBtn(ui, { label: "Check in", title: "Connect to check in", ariaLabel: "Check in", prominent: false, disabled: true, onClick: () => {} }),
        renderBtn(ui, { label: "Check out", title: "Connect to check out", ariaLabel: "Check out", prominent: false, disabled: true, onClick: () => {} }));
    }
    return h(ChannelWatcher, { key: connection.scope, session: connection.session, scope: connection.scope, ui, openStandupsPage });
  }

  try {
    sections.registerCard({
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
      ],
      component: StandupSidebarCard,
    });
  } catch {}
}
