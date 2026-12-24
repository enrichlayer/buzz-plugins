// Work threads: an agent's work in a Buzz thread, listed per relay session, opened in its real conversation (with the
// Work panel beside it when there is room), and the Workbench page that forwards session links to their thread.
import type { RelaySnapshot } from "@buzz/author";
import type { FocusEvent, FormEvent, ReactElement, ReactNode } from "react";
import { runDeckProcess } from "./controller";
import type { FieldChangeEvent } from "./elements";
import type { DeckPageProps, RelaySession, RouteParams, WorkbenchBinding } from "./host";
import { createChoiceList } from "./standard/choice-list";
import type { HostEvent, PageVisit, ReadFilter } from "./standard/host";
import type { ConversationRequest } from "./navigation";
import { conversationNavigationTarget } from "./navigation";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { embeddedPanel, noSnapshot, noSubscribe } from "./runtime";
import { fieldOf, list } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";
import { joinedWorkbenchChannels, nativeWorkbenchRoot, unboundWorkbenchId, WORK_DETAILS_TARGET, workbenchMembership, workbenchRoute, workConversations } from "./work";

/** Opens a conversation (a channel, a thread, a message in it); resolves to whether Buzz opened it. */
type OpenConversation = (request: ConversationRequest) => Promise<boolean>;
/** The work threads of a relay session, all of them or one thread's, with Open buttons when `open` is given. */
type SessionConversationsProps = { session: RelaySession; open?: OpenConversation; channelId?: string; threadId?: string };
/** enrichlayer.coding's question shortcut: the session, the thread, the agent, and how to open a question in it. */
type QuestionShortcutProps = {
  session: RelaySession;
  context: { channelId: string; rootId: string };
  agent: string;
  openQuestion: (messageId: string) => Promise<void>;
};
// Buzz docks a side panel over the whole conversation when the window is 650px or less, or the
// conversation is 40.6875rem or less. The conversation width is not known before it opens, so
// allow for a 20rem channel sidebar; on a narrow screen the thread opens in chat alone.
function roomForWorkPanel() {
  const rem = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
  return window.innerWidth > 650 && window.innerWidth - 20 * rem > 40.6875 * rem;
}

/** The work-thread lists, the thread opener and the Workbench page. */
export function createWorkThreads(rt: DeckRuntime, ui: DeckParts) {
  const { ctx, host, React, h, Embedded } = rt;
  const ChoiceList = createChoiceList(ctx);
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const { Time } = ui;
  function WorkThreadTitle({ session, row, fallback }: { session: RelaySession; row: { channelId: string; threadId: string }; fallback: string }): ReactNode {
    const cached = session.channels?.window?.(row.channelId)?.rows?.find((m) => m.id === row.threadId);
    const [content, setContent] = useState(cached?.content);
    useEffect(() => {
      if (!session.thread) return;
      const view = session.thread(row.channelId, row.threadId, { exact: true });
      const update = () => {
        const snap = view.snapshot();
        if (snap.targetStatus === "ready") setContent(snap.target?.id === row.threadId ? snap.target.content : undefined);
        else if (snap.targetStatus === "unavailable" || snap.targetStatus === "error") setContent(undefined);
      };
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); view.dispose(); };
    }, [session, row.channelId, row.threadId]);
    return content?.split("\n").find((line) => line.trim())?.trim().slice(0, 100) || fallback;
  }
  function SessionConversations({ session, open, channelId, threadId }: SessionConversationsProps): ReactElement {
    // enrichlayer.coding's question shortcut: registered as a panel, its component takes the props below, not PanelProps.
    const QuestionShortcut = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => embeddedPanel<QuestionShortcutProps>(ctx, "enrichlayer.coding:question-shortcut"));
    const activity = session.agentActivity;
    const feed = useSyncExternalStore(activity?.subscribe ?? noSubscribe, activity?.snapshot ?? noSnapshot, noSnapshot);
    useEffect(() => activity?.activate?.(), [activity]);
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot, noSnapshot);
    const profiles = useSyncExternalStore(session.profiles?.subscribe ?? noSubscribe, session.profiles?.snapshot ?? noSnapshot, noSnapshot);
    const channels = list(directory?.channels);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    const writable = channels.filter((c) => c.name && !c.huddle && !c.metadataPending && !c.readOnly && !c.pending && !c.hidden && !c.archived && ["stream", "forum"].includes(c.channelType ?? "stream"));
    const [destination, setDestination] = useState("");
    const chosenChannel = writable.find((channel) => channel.id === destination);
    const [error, setError] = useState<string | null>(null);
    const allRows = workConversations(feed).filter((row) => !channelId || (row.channelId === channelId && row.threadId === threadId));
    const [page, setPage] = useState(0);
    const lastPage = Math.max(0, Math.ceil(allRows.length / 8) - 1);
    const visiblePage = Math.min(page, lastPage);
    const rows = channelId ? allRows : allRows.slice(visiblePage * 8, visiblePage * 8 + 8);
    const agentIds = [...new Set(rows.map((row) => row.agent))].sort().join(",");
    const profileGeneration = session.profiles?.generation?.();
    useEffect(() => {
      if (agentIds) session.profiles?.ensure?.(agentIds.split(",")).catch(() => {});
    }, [session, agentIds, profileGeneration]);
    const labels: Readonly<Record<string, string>> = { waiting: "Queued", working: "Working", done: "Completed", ended: "Ended", stopped: "Stopped", superseded: "Superseded", error: "Failed", unknown: "Status unknown" };
    async function visit(target: ConversationRequest) {
      setError((await open?.(target)) ? null : "Buzz could not open this conversation. Check that you still have access to the channel.");
    }
    return h("section", { className: "el-deck-section", "aria-label": "Session conversations" },
      h("h2", { "data-el-section-title": "" }, channelId ? "Session activity" : "Session conversations"),
      rows.length ? h("ul", { className: "el-deck-panel-sessions el-operator-threads" }, rows.map((row) => {
        const person = profiles?.get(row.agent)?.name || `Agent ${row.agent.slice(0, 8)}`;
        const channel = channels.find((item) => item.id === row.channelId);
        const readable = channel && !channel.cached && !channel.metadataPending && !channel.pending;
        return h("li", { key: row.key, "data-work-row": row.key },
          h("div", null, h("strong", null, channelId ? person : readable ? h(WorkThreadTitle, { session, row, fallback: `Work thread ${row.threadId.slice(0, 8)}` }) : `Work thread ${row.threadId.slice(0, 8)}`),
            channelId ? null : ` · ${channel?.name || row.channelId.slice(0, 8)} · ${person}`),
          h("div", { className: "el-deck-meta" }, labels[row.state] ?? "Status unknown", row.tool ? ` · ${row.tool}` : "", " · ", h(Time, { value: row.at })),
          open && h("div", { className: "el-deck-session-actions" },
            !channelId && readable && QuestionShortcut ? h(Embedded, null, h(QuestionShortcut, { session, context: { channelId: row.channelId, rootId: row.threadId },
              agent: row.agent, openQuestion: (messageId) => visit({ channelId: row.channelId, threadId: row.threadId, messageId }) })) : null,
            h("button", { type: "button", "data-open-thread": "", "aria-label": `Open thread ${row.threadId.slice(0, 8)} with ${person}`, onClick: () => visit({ channelId: row.channelId, threadId: row.threadId }) }, "Open thread")));
      })) : null,
      !channelId && lastPage ? h("nav", { className: "el-deck-toolbar", "aria-label": "Work thread pages" },
        h("button", { type: "button", disabled: visiblePage === 0, onClick: () => setPage(visiblePage - 1) }, "Previous"),
        h("span", null, `${visiblePage + 1} of ${lastPage + 1}`),
        h("button", { type: "button", disabled: visiblePage === lastPage, onClick: () => setPage(visiblePage + 1) }, "Next")) : null,
      !feed || ["unavailable", "disabled", "interrupted"].includes(feed.status)
        ? h("p", { role: "status" }, "Buzz session activity is unavailable.")
        : !rows.length ? h("p", { role: "status" }, feed.status === "connecting" ? "Connecting to session activity…" : channelId ? "No recent agent activity in this thread." : "No recent work threads. Open a channel and mention your coding agent to start one.") : null,
      open && writable.length ? h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
        event.preventDefault();
        if (chosenChannel) visit({ channelId: chosenChannel.id });
      } }, h("label", { className: "el-deck-field" }, h("span", null, "Channel"), h(ChoiceList, { label: "Channel", value: destination, onValueChange: setDestination,
        options: [{ value: "", label: "Choose a channel" }, ...writable.map((c) => ({ value: c.id, label: c.name }))] })),
        h("button", { type: "submit", disabled: !chosenChannel }, chosenChannel ? `Open #${chosenChannel.name}` : "Open channel"),
        chosenChannel ? h("span", { className: "el-deck-meta" }, "Mention your coding agent in the channel to start a work thread.") : null) : null,
      error ? h("p", { role: "alert" }, error) : null);
  }
  // A work thread opens in its real Buzz conversation, with the Work panel beside it when installed.
  async function openWorkThread({ channelId, threadId, messageId }: ConversationRequest, panelTarget = WORK_DETAILS_TARGET): Promise<boolean> {
    const detail = threadId && ctx.panels?.resolve?.(panelTarget) && roomForWorkPanel()
      ? { target: panelTarget, rootId: threadId } : undefined;
    const next = conversationNavigationTarget({ channelId, threadId, messageId, detail }, ctx.relay?.snapshot?.());
    if (!next || !ctx.navigation?.open) return false;
    try { return (await ctx.navigation.open(next))?.status === "opened"; }
    catch { return false; }
  }
  // Work threads, each opening in its real conversation; reads the relay only while shown.
  function WorkThreadIndex(): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, ctx.relay?.snapshot ?? noSnapshot);
    return connection?.status === "ready"
      ? h(SessionConversations, { key: JSON.stringify([connection.scope, connection.generation]), session: connection.session, open: openWorkThread })
      : h("p", { role: "status" }, "Connect to Buzz to list work threads.");
  }

  function BindWorkbench({ connection, sessionId, navigation }: { connection: RelaySnapshot; sessionId: string; navigation: PageVisit | undefined }): ReactElement {
    const { session } = connection;
    const origin = (connection.scope ?? "").slice(0, -((session.viewer ?? "").length + 1));
    const key = "enrichlayer.deck.workbench.v1." + session.viewer + "." + sessionId;
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot);
    const channels = joinedWorkbenchChannels(directory);
    const [saved, setSaved] = useState(() => {
      // This device's saved binding (undefined when there is none or it is unreadable): checked below as it always was.
      const value = readStoredJson(key) as WorkbenchBinding | undefined;
      return typeof value?.communityOrigin === "string" && value.threadId && workbenchRoute(value) ? value : null;
    });
    const [channelId, setChannel] = useState("");
    const [snapshot, setSnapshot] = useState<{ channelId: string; rows: HostEvent[]; error?: undefined } | { channelId: string; error: true; rows?: undefined } | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [link, setLink] = useState("");
    const [editing, setEditing] = useState(false);
    const initialBinding = useRef(saved);
    const valid = useRef(true);
    useEffect(() => { valid.current = true; return () => { valid.current = false; }; }, []);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    function current() {
      const active = ctx.relay.snapshot();
      return valid.current && active.status === "ready" && active.scope === connection.scope &&
        active.session === session && active.generation === connection.generation;
    }
    const read = (filters: ReadFilter[]) => (session.readRemote ?? session.read).call(session, filters, { fresh: true });
    const chosen = channels.find(row => row.id === channelId);
    useEffect(() => {
      if (!chosen || (saved && !editing)) return;
      let live = true;
      setSnapshot(null);
      Promise.resolve().then(() => read([{ kinds: [9, 40002, 40008], "#h": [channelId], limit: 100 }])).then(events => {
        if (live) setSnapshot({ channelId, rows: events.filter(event => nativeWorkbenchRoot(event, channelId))
          .sort((a, b) => b.created_at - a.created_at).slice(0, 20) });
      }, () => { if (live) setSnapshot({ channelId, error: true }); });
      return () => { live = false; };
    }, [chosen?.id, attempt, saved, editing]);
    async function visit(target: WorkbenchBinding, persist: boolean) {
      if (!current() || busy) return;
      setBusy(true);
      setError("");
      try {
        const membership = () => workbenchMembership(session.channels, target.channelId);
        if (membership() === null && session.channels?.resolve) {
          await session.channels.resolve([target.channelId], { priority: "foreground" });
          if (!current()) return;
        }
        const joined = membership();
        if (joined === null) throw new Error("Buzz could not verify membership in this channel. Try again.");
        if (!joined) throw new Error("Join this channel before opening its Workbench thread.");
        const rows = await read([{ kinds: [9, 40002, 40008], ids: [target.threadId], "#h": [target.channelId], limit: 1 }]);
        if (!current()) return;
        if (!membership()) throw new Error("Your channel membership changed. Choose a joined channel.");
        if (!rows.some(row => row.id === target.threadId && nativeWorkbenchRoot(row, target.channelId)))
          throw new Error("This thread could not be verified in its channel. Check your access or choose another thread.");
        if (persist) {
          if (!writeStored(key, JSON.stringify(target))) throw new Error("Buzz could not save this Workbench binding on this device.");
          setSaved(target);
          setEditing(false);
        }
        let panelTarget = WORK_DETAILS_TARGET;
        if (sessionId.includes("-") && host?.spawn && ctx.panels?.resolve?.("enrichlayer.deck:task-dashboard")) {
          const scope = {viewer: session.viewer, origin, channelId: target.channelId, threadId: target.threadId};
          try {
            const response = await runDeckProcess(host, [], {processId: "task-dashboard", timeoutMs: 3000,
              input: JSON.stringify({op: "open-session", scope, sessionId}) + "\n"});
            if (fieldOf(JSON.parse(response), "connected") === true) panelTarget = "enrichlayer.deck:task-dashboard";
          } catch { /* A generic Workbench link can still open when the machine helper is unavailable. */ }
          if (!current() || !membership()) return;
        }
        if (!await openWorkThread(target, panelTarget)) throw new Error("Buzz could not open this thread. Try opening it again.");
      } catch (cause) { if (current()) setError(String(fieldOf(cause, "message") || "Buzz could not check the thread.")); }
      finally { if (current()) setBusy(false); }
    }
    useEffect(() => {
      const target = initialBinding.current;
      if (!target || target.communityOrigin !== origin || navigation?.traversal || !directory ||
        (directory.status && directory.status !== "ready")) return;
      initialBinding.current = null;
      const stop = navigation?.passThrough?.(() => true);
      void visit(target, false);
      return stop;
    }, [directory?.status, Boolean(directory)]); // Forward the initial binding once membership is available.
    function openLink(event: FormEvent) {
      event.preventDefault();
      try {
        const url = new URL(link.trim());
        const params = Object.fromEntries([...url.searchParams].filter(([k]) => k.startsWith("route.")).map(([k,v]) => [k.slice(6), v]));
        const route = workbenchRoute(params);
        if (url.protocol !== "buzz:" || url.host !== "plugin" || url.searchParams.get("id") !== "enrichlayer.deck" ||
          url.searchParams.get("page") !== "workbench" || !route?.threadId || params.communityOrigin !== origin)
          throw new Error();
        void visit({ communityOrigin: origin, channelId: route.channelId, threadId: route.threadId }, true);
      } catch { setError("Use Copy session link from a Workbench thread in this community."); }
    }
    const foreign = saved && saved.communityOrigin !== origin;
    return h("section", { className: "el-workbench-binding", "aria-label": "Workbench destination" },
      foreign ? h("p", { role: "status" }, "This Workbench is bound to ", saved.communityOrigin, ". Switch to that community to open its thread.") :
      saved && !editing ? h(React.Fragment, null,
        h("p", { role: "status" }, busy ? "Opening the saved work thread…" : "This Workbench has a saved thread on this device."),
        h("button", { type: "button", disabled: busy, onClick: () => visit(saved, false) }, "Open saved thread"),
        h("button", { type: "button", disabled: busy, onClick: () => { setEditing(true); setError(""); } }, "Choose another thread")) :
      h(React.Fragment, null, h("h2", { "data-el-section-title": "" }, "Choose a work thread"),
        h("p", null, "Future opens of this Workbench return to your chosen thread on this device."),
        h("label", null, "Buzz channel ", h(ChoiceList, { label: "Buzz channel", captioned: true, value: channelId, disabled: busy, onValueChange: (next) => { setChannel(next); setError(""); },
          options: [{ value: "", label: "Choose a channel" }, ...channels.map(row => ({ value: row.id, label: row.name }))] })),
        !channels.length && h("p", { role: "status" }, directory?.status === "ready" ? "No joined work channels are available." :
          directory?.status === "error" ? "Buzz could not load your channels." : "Loading joined channels…"),
        chosen && (snapshot?.channelId !== channelId ? h("p", { role: "status" }, "Reading recent threads…") :
          snapshot.error ? h("button", { type: "button", onClick: () => setAttempt(n => n + 1) }, "Retry reading threads") :
          snapshot.rows.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, snapshot.rows.map(row =>
            h("li", { key: row.id }, h("button", { type: "button", disabled: busy, onClick: () =>
              visit({ communityOrigin: origin, channelId, threadId: row.id }, true) },
              (row.tags.find(t => t[0] === "subject")?.[1] || row.content?.trim().split(/\r?\n/, 1)[0] || "Thread " + row.id.slice(0, 8)).slice(0, 140))))) :
          h("p", { role: "status" }, "No recent threads found.")),
        chosen && !chosen.readOnly && h("button", { type: "button", disabled: busy, onClick: async () => {
          if (current() && !await openWorkThread({ channelId })) setError("Buzz could not open this channel.");
        } }, "Open channel to start a thread"),
        h("p", { className: "el-deck-meta" }, "For an older or newly created thread, open its Workbench and choose Copy session link."),
        h("form", { onSubmit: openLink }, h("label", null, "Workbench session link ", h("input", { type: "text", value: link,
          onChange: (e: FieldChangeEvent<HTMLInputElement>) => setLink(e.target.value), placeholder: "buzz://plugin?…" })),
          h("button", { type: "submit", disabled: busy || !link.trim() }, "Use linked thread")),
        editing && h("button", { type: "button", onClick: () => setEditing(false) }, "Keep saved thread")),
      error && h("p", { role: "alert" }, error));
  }
  // Session links (buzz://plugin?id=enrichlayer.deck&page=workbench&route.*) predate the in-thread
  // Workbench. This hidden page only forwards them to the real thread and leaves no history entry.
  function WorkThreadLinkPage({ navigation }: DeckPageProps = {}): ReactElement {
    const connection = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    // Buzz's route data (any JSON value): its fields are checked one by one, and a value that is not an object has none.
    const params = navigation?.target?.route?.params as RouteParams | null | undefined;
    const route = workbenchRoute(params);
    const origin = params?.communityOrigin;
    const ready = connection.status === "ready";
    const foreign = ready && Boolean(origin) && (!connection.session.viewer || connection.scope !== origin + ":" + connection.session.viewer);
    const forward = Boolean(ready && route && !foreign);
    const [failed, setFailed] = useState<string | null | undefined>(null);
    const entry = navigation?.entryId;
    async function go() {
      setFailed((await openWorkThread(route ?? {})) ? null : entry);
    }
    useEffect(() => {
      // Back to this entry offers the link again instead of bouncing forward.
      if (!forward || navigation?.traversal) return;
      const stop = navigation?.passThrough?.(() => true);
      void go();
      return stop;
    }, [entry, forward, connection.scope, connection.generation]);
    let body;
    if (!ready) body = h("p", { role: "status" }, "Connect to Buzz to open this work thread.");
    else if (foreign) body = h("p", { role: "status" }, "This work thread belongs to ", origin, ". Switch to that community in Buzz and reopen the link.");
    else if (unboundWorkbenchId(params) && connection.scope?.endsWith(":" + connection.session.viewer))
      body = h(BindWorkbench, { key: JSON.stringify([connection.scope, connection.generation, navigation?.entryId, params?.sessionId]),
        connection, sessionId: params?.sessionId ?? "", navigation });
    else if (!route) body = h(SessionConversations, { session: connection.session, open: openWorkThread });
    else body = h(React.Fragment, null,
      failed === entry ? h("p", { role: "alert" }, "Buzz could not open this work thread. Check that you still have access to the channel.")
        : navigation?.traversal ? null : h("p", { role: "status" }, "Opening the work thread…"),
      h("button", { type: "button", onClick: go }, "Open the thread"));
    return h("main", { "data-el-deck": "", "data-el-page-stack": "", className: "el-workbench-index" },
      h("header", { "data-el-page-header": "" }, h("h1", { "data-el-page-title": "" }, route || unboundWorkbenchId(params) ? "Work thread" : "Work threads")), body);
  }
  function CopyWorkbenchLink({ route }: { route: { channelId: string | undefined; threadId: string; communityOrigin: string | undefined } }): ReactElement {
    const [status, setStatus] = useState("");
    // URLSearchParams writes a missing value as "undefined", as String does; a link without its community has no
    // route.communityOrigin, and opens the thread in the community it is opened in.
    const params = new URLSearchParams({ id: "enrichlayer.deck", page: "workbench", "route.channelId": String(route.channelId),
      "route.threadId": route.threadId });
    if (route.communityOrigin !== undefined) params.set("route.communityOrigin", route.communityOrigin);
    const url = "buzz://plugin?" + params;
    async function copy() {
      try { await window.navigator.clipboard.writeText(url); setStatus("Copied"); }
      catch { setStatus("Select link"); }
    }
    return h(React.Fragment, null, h("button", { type: "button", className: "el-deck-quiet", onClick: copy }, "Copy session link"),
      status === "Copied" && h("span", { role: "status" }, status),
      status === "Select link" && h("input", { "aria-label": "Workbench session link", readOnly: true, value: url,
        onFocus: (event: FocusEvent<HTMLInputElement>) => event.currentTarget.select() }));
  }

  return { WorkThreadTitle, SessionConversations, openWorkThread, WorkThreadIndex, WorkThreadLinkPage, CopyWorkbenchLink };
}
/** The work-thread parts (createWorkThreads). */
export type WorkThreads = ReturnType<typeof createWorkThreads>;
