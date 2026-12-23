// Cards for verified messages, and the Grafana Alerts page with the incident queue. Everything it
// draws carries data-el-alerts, the root its styles are scoped to (src/standard.json buzzComponentsRoot, src/styles.ts).
import type { Context, Conversation, RelaySnapshot } from "@buzz/author";
import type { ComponentType, ReactNode } from "react";
import { allowedIn, connected, isConnected, privateChannels, verified } from "./access";
import type { Change, PublishedMessage, SentryIssue } from "./incident";
import { alertMessage, limit, priority, queue, statuses } from "./incident";
import type { ConversationWorkspaceProps, PluginUi } from "./standard/host";
import { fieldOf } from "./standard/json";
import { STYLES } from "./styles";
import type { Binding, ChannelMessage, Connection, ConversationTarget, Incident, QueueView, RelaySession } from "./types";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

/**
 * Buzz's conversation ui with the Workspace the Channels plugin supplies, which the vendored SDK does not type; this
 * page has always drawn it without checking it is there (the standard's HostConversationUi has it optional).
 */
type HostConversationUi = Conversation["ui"] & Readonly<{ Workspace: ComponentType<ConversationWorkspaceProps> }>;

// Buzz added Badge after the vendored SDK (v1.0.21, features/plugin-ui/contract.ts:244).
type Tone = "neutral" | "success" | "warning" | "danger";
type AlertUi = Pick<PluginUi, "Button"> & {
  Badge?: ComponentType<{ tone: Tone; children?: ReactNode }>;
};

function alertUi(ctx: Context): AlertUi | undefined {
  try {
    const ui: unknown = ctx.reflect?.get?.("ui");
    if (typeof fieldOf(ui, "Button") === "function") return ui as AlertUi;
  } catch {
    // Older hosts can still use the plain claim button.
  }
}

export function apply(ctx: Context) {
  announceVersion();
  const R = ctx.react,
    h = R.createElement,
    ui = alertUi(ctx);
  const sheet = document.createElement("style");
  sheet.textContent = STYLES;
  document.head.append(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const useConnection = () => R.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
  // Keep each verified publisher in its own channel. A card can supply the
  // publisher for the queue when Buzz has not loaded the complete roster.
  const observed = new WeakMap<RelaySession, Map<string, Binding>>();

  const allowed = (binding: Binding) => allowedIn(ctx.relay.snapshot(), binding);
  const canClaim = (binding: Binding) => allowedIn(ctx.relay.snapshot(), binding, "claim");

  type BoundProps = { connection: Connection } & (
    | { message?: undefined; item?: undefined }
    | { message: ChannelMessage; item: PublishedMessage }
  );

  function Bound(props: BoundProps) {
    const { connection, message } = props;
    const { session, scope, generation } = connection;
    const channels = R.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const author = message?.authorId,
      target = message?.channelId,
      sentryHost = props.item?.kind === "sentry" ? props.item.state.host : undefined,
      provider = sentryHost ? "sentry" : "grafana";
    const [binding, setBinding] = R.useState<Binding | null | undefined>(
      () => target ? observed.get(session)?.get(target) : undefined,
    );
    R.useEffect(() => {
      session.channels.ensureList?.();
    }, [session]);
    R.useEffect(() => {
      let canceled = false;
      async function resolve() {
        for (const { ch, route } of privateChannels(session, provider)) {
          if (target && ch.id !== target) continue;
          const prior = observed.get(session)?.get(ch.id);
          if (prior && prior.route === route && prior.sentryHost === sentryHost &&
              (!author || prior.publisher === author) && allowed(prior)) {
            if (!canceled) setBinding(prior);
            return;
          }
          const candidates = author ? [author] : (ch.members ?? []);
          for (const publisher of candidates) {
            if (canceled) return;
            const candidate = await verified({
              route,
              sentryHost,
              session,
              scope,
              generation,
              origin: connected(connection),
              channel: ch.id,
              publisher,
            });
            if (candidate && !canceled && allowed(candidate)) {
              const byChannel = observed.get(session) ?? new Map<string, Binding>();
              byChannel.set(ch.id, candidate);
              observed.set(session, byChannel);
              setBinding(candidate);
              return;
            }
          }
        }
        if (!canceled) setBinding(null);
      }
      resolve().catch(() => {
        if (!canceled) setBinding(null);
      });
      return () => {
        canceled = true;
      };
    }, [session, scope, generation, channels, target, author, provider, sentryHost]);

    if (
      !binding ||
      binding.route.provider !== provider ||
      binding.sentryHost !== sentryHost ||
      !allowed(binding) ||
      (message && (target !== binding.channel || author !== binding.publisher))
    ) {
      if (message) return h("div", { "data-el-alerts": "", style: { whiteSpace: "pre-wrap" } }, message.content);
      return h(
        "p",
        { "data-el-alerts": "" },
        binding === undefined
          ? "Checking channel access…"
          : "No verified private incident channel. Check your membership or open a published alert first.",
      );
    }
    if (!props.message) return h(Queue, { key: binding.channel, binding });
    if (props.item.kind === "sentry") return h(Issue, { item: props.item.state });
    return props.item.kind === "reply"
      ? h(Update, { item: props.item.state, binding })
      : h(Claim, { key: props.message.id, item: props.item.state, root: props.message.id, binding });
  }

  function Card({ message }: { message: ChannelMessage }) {
    const connection = useConnection();
    if (!isConnected(connection)) return h("div", { "data-el-alerts": "" }, message.content);
    const item = alertMessage(message);
    if (!item) return h("div", { "data-el-alerts": "" }, message.content);
    return h(Bound, { key: connection.scope + ":" + connection.generation, connection, message, item });
  }

  function AlertCard({ label, title, meta, children }: {
    label: string;
    title: string;
    meta: ReactNode;
    children?: ReactNode;
  }) {
    return h("article", { className: "el-alert-card", "data-el-alerts": "", "aria-label": label },
      h("div", { className: "meta" }, meta),
      h("strong", null, title),
      children);
  }

  function Issue({ item }: { item: SentryIssue }) {
    return h(AlertCard, {
      label: "Sentry issue",
      title: item.title,
      meta: h(R.Fragment, null,
        h("span", null, "Sentry issue"),
        h("a", { href: item.url, target: "_blank", rel: "noopener noreferrer",
          "aria-label": "Open in Sentry, " + item.title }, "Open in Sentry")),
    }, h("div", { className: "detail" }, item.detail));
  }

  function useDetail(session: RelaySession, channel: string, detail: string) {
    const profiles = R.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    const match = / · Owner ([a-f0-9]{12})$/.exec(detail);
    const members = session.channels.list().channels?.find((c) => c.id === channel)?.members ?? [];
    const keys = match ? members.filter((k) => k.startsWith(match[1])) : [];
    const owner = keys.length === 1 ? keys[0] : null;
    R.useEffect(() => {
      if (owner) session.profiles.ensure([owner])?.catch?.(() => {});
    }, [session, owner]);
    const name = owner === session.viewer ? "You" : owner === null ? undefined : profiles.get(owner)?.name;
    return { change: match ? detail.slice(0, match.index) : detail, name: name?.trim() };
  }

  function Detail({ session, channel, detail }: { session: RelaySession; channel: string; detail: string }) {
    const { change, name } = useDetail(session, channel, detail);
    return name ? change + " · Owner " + name : detail;
  }

  function Update({ item, binding }: { item: Change; binding: Binding }) {
    const { change, name } = useDetail(binding.session, binding.channel, item.detail);
    const done = item.status === "Recovered";
    const claimed = !done && change === "Acknowledged" && item.status === "In progress";
    // The publisher may group several changes, including both firing and recovered instances.
    // Only use a recovery icon when all listed changes explicitly report recovery.
    const improving = change.split(", ").every((part) => part.endsWith(" recovered"));
    let tone = item.severity;
    let title = change || item.status;
    let path = "M2 12h5l3-7 4 14 3-7h5";
    if (done) {
      title = "Incident recovered";
      path = "M5 12l5 5 9-10";
    } else if (claimed) {
      title = name ? name + " took ownership" : "Ownership confirmed";
      path = "M14 8a4 4 0 1 1-8 0a4 4 0 0 1 8 0M3 20v-1a6 6 0 0 1 8-5m3 2 2 2 5-6";
    } else if (improving) {
      tone = "warning";
      path = "M4 6l6 7 4-3 6 7m-6 0h6v-6";
    }
    return h("div", { className: "el-grafana-update", "data-el-alerts": "", "data-tone": done ? "done" : claimed ? "claim" : tone },
      h("span", { className: "event-icon", "aria-hidden": true },
        h("svg", { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor",
          strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: path }))),
      h("div", { className: "event-copy" }, h("span", null, title),
        done && change && h("small", null, change)),
      h("span", { className: "event-count" }, item.count));
  }
  function Claim({ item, root, binding }: { item: Incident; root: string; binding: Binding }) {
    const { session, channel, publisher } = binding;
    const [pending, set] = R.useState(false),
      [error, fail] = R.useState("");
    const lock = R.useRef(false);
    const open = item.status === statuses[0] && canClaim(binding);
    R.useEffect(() => {
      if (!pending || !open) return;
      const timer = setTimeout(() => {
        lock.current = false;
        set(false);
        fail("No publisher confirmation yet. Check the thread before retrying.");
      }, 90000);
      return () => clearTimeout(timer);
    }, [pending, open]);
    function ack() {
      if (lock.current || !open) return;
      if (!canClaim(binding)) {
        fail("Reconnect to private #" + binding.route.name + " before claiming.");
        return;
      }
      lock.current = true;
      fail("");
      try {
        session.messages.reply(channel, root, "ack", [publisher]);
        set(true);
      } catch {
        lock.current = false;
        fail("Could not send. Try replying ack in the thread.");
      }
    }
    const tone: Tone = item.status === "Recovered" ? "success"
      : item.severity === "critical" ? "danger" : item.severity === "warning" ? "warning" : "neutral";
    const action = h("span", { className: "claim-label" },
      pending ? "Awaiting confirmation" : "Acknowledge & take ownership");
    return h(
      AlertCard,
      {
        label: "Grafana incident",
        title: item.title,
        meta: h(R.Fragment, null,
          h("span", null, "Grafana · " + priority(item.severity)),
          typeof ui?.Badge === "function"
            ? h(ui.Badge, { tone }, item.status)
            : h("strong", { "data-alert-tone": tone }, item.status)),
      },
      h("div", { className: "detail", role: "status" }, item.count, " · ", h(Detail, { session, channel, detail: item.detail })),
      open && (ui
        ? h(ui.Button, { type: "button", size: "sm", variant: "prominent", disabled: pending, onClick: ack }, action)
        : h("button", { type: "button", "aria-busy": pending, disabled: pending, onClick: ack }, action)),
      open && h("small", null, "On mobile, reply ack in this thread."),
      open && error && h("span", { role: "alert" }, error),
    );
  }
  function Queue({ binding }: { binding: Binding }) {
    const { session, scope, channel, publisher, origin } = binding;
    const [view, set] = R.useState<QueueView | null>(null),
      [error, fail] = R.useState("");
    R.useEffect(() => {
      let stopped = false,
        busy = false;
      async function refresh() {
        if (busy || stopped || !allowed(binding)) return;
        busy = true;
        try {
          const events = await session.read(
            [{ authors: [publisher], kinds: [9, 40003, 5], "#h": [channel], limit }],
            { fresh: true },
          );
          if (!stopped && allowed(binding))
            set({ items: queue(events, binding), partial: events.length >= limit });
        } catch {
          if (!stopped) set({ failed: true });
        } finally {
          busy = false;
        }
      }
      refresh();
      const timer = setInterval(refresh, 30000);
      // Buzz calls an incoming listener with a batch (an array) of new messages.
      const stop = session.subscribeIncoming?.((messages) => {
        if (messages.some((m) => m.channelId === channel)) refresh();
      });
      return () => {
        stopped = true;
        clearInterval(timer);
        stop?.();
      };
    }, [session, channel, publisher, scope]);
    async function thread(root: string) {
      if (!allowed(binding)) return;
      fail("");
      try {
        const target: ConversationTarget = {
          version: 1,
          kind: "conversation",
          scope: { communityOrigin: origin, viewer: session.viewer },
          channelId: channel,
          messageId: root,
          threadRootId: root,
          context: "channel",
        };
        const r = await ctx.navigation.open(target);
        if (r?.status === "failed") throw Error();
      } catch {
        fail("Open the incident from #" + binding.route.name + " below.");
      }
    }
    return h(
      "div",
      {
        className: "el-grafana",
        "data-el-alerts": "",
        "data-el-plugin": "",
        style: { height: "100%", display: "grid", gridTemplateRows: "auto minmax(0,1fr)" },
      },
      h(
        "section",
        { className: "queue", "aria-label": "Incident queue" },
        !view
          ? "Loading incidents…"
          : view.failed
            ? "Queue unavailable. Check #" + binding.route.name + "."
            : statuses.map((status, i) => {
                const rows = view.items.filter((x) => x.status === status);
                if (i !== 2) rows.sort((a, b) => priority(a.severity).localeCompare(priority(b.severity)));
                const title = (i === 2 ? "Recently recovered" : status) + " · " + rows.length;
                return h(
                  i === 2 ? "details" : "div",
                  { key: status },
                  h(i === 2 ? "summary" : "strong", null, title),
                  (i === 2 ? rows.reverse() : rows).map((x) =>
                    h(
                      "button",
                      {
                        key: x.root,
                        "data-el-button": "",
                        "data-el-action": "thread",
                        onClick: () => thread(x.root),
                      },
                      priority(x.severity) + " · " + x.title + " · " + x.count,
                    ),
                  ),
                );
              }),
        h(
          "small",
          null,
          view?.partial
            ? "Partial history. Older incidents may be missing."
            : "Recent Buzz history · #" + binding.route.name,
        ),
        error && h("div", { role: "alert" }, error),
      ),
      // Untyped boundary: the vendored @buzz/author predates conversation.ui.Workspace, which this page has always used.
      h((ctx.conversation.ui as HostConversationUi).Workspace, {
        id: "el-alerts",
        scope,
        session,
        label: binding.route.name,
        target: { channelId: channel },
      }),
    );
  }
  function Page() {
    const connection: RelaySnapshot = useConnection();
    return isConnected(connection)
      ? h(Bound, { key: connection.scope + ":" + connection.generation, connection })
      : h("p", { "data-el-alerts": "" }, "Connect to Buzz to view alerts.");
  }

  ctx.conversation.registerMessage({
    id: "grafana",
    title: "Grafana incidents and Sentry issues",
    component: Card,
    // Buzz calls matches synchronously. Bound keeps the ordinary text until
    // Web Crypto verifies the exact publisher, channel and community.
    matches(message) {
      const c = ctx.relay.snapshot();
      if (!isConnected(c)) return false;
      const item = alertMessage(message);
      if (!item) return false;
      return privateChannels(c.session, item.kind === "sentry" ? "sentry" : "grafana")
        .some(({ ch }) => ch.id === message.channelId && (!ch.members || ch.members.includes(message.authorId)));
    },
  });
  ctx.pages.register({ id: "alerts", title: "Grafana Alerts", layout: "workspace", component: Page });
}
