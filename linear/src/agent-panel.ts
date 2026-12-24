// Ask agent: a chat with the person's own local agent in a Linear thread of their DM, as a tab beside issue tabs.
// Every Buzz API here is feature-detected; without the embedded thread the button opens the DM instead.
import type { RelaySnapshot } from "@buzz/author";
import type { Dispatch, ReactElement, ReactNode, SetStateAction, TextareaHTMLAttributes } from "react";
import type { AgentPrefs, AgentThread, LocalAgent, PageView } from "./agent-prefs";
import { AGENT_TAB, directMessageWith, localAgents, readAgentBeta, readAgentConfirm, readAgentPrefs, viewLabel, writeAgentBeta, writeAgentConfirm, writeAgentPrefs } from "./agent-prefs";
import type { ChannelList } from "./issue-work";
import { readyChannelList } from "./issue-work";
import { agentBetaPerson, agentsSnapshot, navigationScope, readyScope, readySession } from "./relay";
import type { LinearRuntime } from "./runtime";
import { failureText } from "./runtime";
import { createChoiceList } from "./standard/choice-list";
import { fieldOf } from "./standard/json";

/** The Ask agent tab's props: the agents, the chosen one, the relay, what the page shows and whether it is shared, and the
 * agent's Linear thread. */
type AgentPanelProps = {
  agents: LocalAgent[];
  agent: LocalAgent | null;
  choose: (pubkey: string) => void;
  connection: RelaySnapshot | null;
  view: PageView | null;
  shared: boolean;
  setShared: (shared: boolean) => void;
  thread: AgentThread | null | undefined;
  saveThread: (pubkey: string, thread: AgentThread) => void;
};

/** Ask agent for a page whose panel workspace (`canPanel`) can hold its tab; reads Buzz's conversation ui now. */
export function createAgentPanel(rt: LinearRuntime, canPanel: boolean) {
  const { ctx, React, h } = rt;
  const ChoiceList = createChoiceList(ctx);
  const { useEffect, useRef, useState } = React;
  const conversationUi = (() => { try { return ctx.conversation?.ui; } catch { return undefined; } })();
  const agentThreadUi = (() => { try { return conversationUi?.Thread; } catch { return undefined; } })();
  const canAgentChat = typeof ctx.agents?.snapshot === "function";
  const canAgentPanel = canPanel && typeof agentThreadUi === "function" && typeof ctx.conversation?.publish === "function";
  const subscribeAgents = (listener: () => void) => {
    try { return ctx.agents?.subscribe?.(listener) ?? (() => {}); } catch { return () => {}; }
  };
  const currentAgents = () => agentsSnapshot(ctx);
  const subscribeNothing = () => () => {};
  const noAgents = () => null;

  function AgentAvatar({ agent }: { agent: LocalAgent | null }) {
    const [failed, setFailed] = useState(false);
    const picture = typeof agent?.picture === "string" && /^(?:https:|data:image\/)/.test(agent.picture) && !failed ? agent.picture : "";
    return h("span", { className: "el-agent-avatar", "aria-hidden": true },
      picture ? h("img", { src: picture, alt: "", onError: () => setFailed(true) }) : (agent?.name ?? "A").trim().charAt(0).toUpperCase() || "A");
  }

  /** Catches a failing embedded Buzz thread so the Linear page keeps working; offers the DM instead. */
  class AgentThreadBoundary extends React.Component<{ openDm: () => void; children?: ReactNode }, { failed: boolean }> {
    constructor(props: { openDm: () => void; children?: ReactNode }) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() {}
    render() {
      if (!this.state.failed) return this.props.children;
      return h("p", { className: "el-agent-empty", role: "status" }, "Buzz could not show this thread here. ",
        h("button", { type: "button", className: "el-agent-link", onClick: this.props.openDm }, "Open in DM"));
    }
  }

  function AgentPanel({ agents, agent, choose, connection, view, shared, setShared, thread, saveThread }: AgentPanelProps) {
    const session = readySession(connection);
    const scope = readyScope(connection);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [navigationError, setNavigationError] = useState("");
    const pending = useRef<AbortController | null>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    useEffect(() => () => pending.current?.abort(), []);
    useEffect(() => { setError(""); setDraft(""); }, [agent?.pubkey]);
    async function openDm() {
      if (!thread || !scope) return;
      setNavigationError("");
      const result = await ctx.navigation?.open?.({ version: 1, kind: "conversation", scope: navigationScope(scope), channelId: thread.channelId,
        messageId: thread.rootId, threadRootId: thread.rootId });
      if (!result || result.status !== "opened") setNavigationError(result?.reason ?? "Buzz could not open the DM.");
    }
    async function send(event: { preventDefault(): void }) {
      event.preventDefault();
      const text = draft.trim();
      if (!text || sending || !agent || !session) return;
      const controller = new AbortController();
      pending.current = controller;
      setSending(true);
      setError("");
      try {
        // Only a send creates a DM (Buzz's rule): the first message opens it, then starts the Linear thread.
        // Wait for Buzz's channel list, so an existing DM is found and never opened twice.
        const channelList = await readyChannelList(session.channels);
        if (controller.signal.aborted) return;
        const existing = directMessageWith(channelList.channels, agent.pubkey);
        if (!existing && typeof session.directMessages?.open !== "function") throw new Error(`this Buzz cannot start a DM from here; message ${agent.name} once in Buzz first`);
        const channelId = existing ? existing.id : await session.directMessages.open([agent.pubkey], controller.signal);
        if (controller.signal.aborted) return;
        const rootId = await ctx.conversation.publish(session, { channelId, text, recipients: [agent.pubkey], references: [], attachments: [], picks: {} });
        if (controller.signal.aborted) return;
        saveThread(agent.pubkey, { channelId, rootId });
        setDraft("");
      } catch (failure) {
        if (!controller.signal.aborted) setError(`Could not send: ${failureText(failure).replace(/\.?$/, ".")}`);
      } finally {
        if (pending.current === controller) { pending.current = null; setSending(false); }
      }
    }
    const header = h("div", { className: "el-agent-head" },
      h("span", { className: "el-agent-where" }, "Linear · thread in your DM"),
      thread ? h("button", { type: "button", className: "el-agent-link", onClick: openDm }, "Open in DM") : null,
      agents.length > 1 ? h("label", { className: "el-agent-picker" }, h("span", { className: "el-visually-hidden" }, "Agent"),
        h(ChoiceList, { label: "Agent", captioned: true, value: agent?.pubkey ?? "", onValueChange: choose,
          options: agents.map((item) => ({ value: item.pubkey, label: item.name || "Agent" })) })) : null);
    const label = viewLabel(view);
    const contextChip = label
      ? shared
        ? h("span", { className: "el-agent-chip", "data-context": "" }, h("span", null, label),
            h("button", { type: "button", "aria-label": "Stop sharing what you are viewing", title: "Stop sharing", onClick: () => setShared(false) }, "×"))
        : h("button", { type: "button", className: "el-agent-chip", "data-context-off": "", onClick: () => setShared(true) }, "Share what you are viewing")
      : null;
    let body: ReactElement;
    // agent is the chosen agent or the first, so it is there whenever agents are: the second test only tells TypeScript so.
    if (!agents.length || !agent) {
      body = h("div", { className: "el-agent-empty", role: "status" },
        h("strong", null, "No agent is running in this Buzz"),
        h("p", null, "Linear’s tools reach only agents that run here. Start one of your agents in Buzz, then ask it about Linear from this tab."));
    } else if (!session) {
      body = h("p", { className: "el-agent-empty", role: "status" }, "Connecting to Buzz…");
    } else if (thread && agentThreadUi) { // this tab exists only where Buzz has its Thread (canAgentPanel)
      body = h(React.Fragment, null,
        h("div", { className: "el-agent-context" }, contextChip),
        h("div", { className: "el-agent-thread" },
          h(AgentThreadBoundary, { key: `${thread.channelId} ${thread.rootId}`, openDm },
            h(agentThreadUi, { session, scope, channelId: thread.channelId, channelName: agent.name, messageId: thread.rootId }))));
    } else {
      const suggestions: [string, string][] = [["Create an issue", "Create an issue: "], ["Move an issue", "Move an issue to "], ["What’s blocked?", "What’s blocked?"]];
      body = h(React.Fragment, null,
        h("div", { className: "el-agent-empty el-agent-start" },
          h(AgentAvatar, { agent }),
          h("strong", null, `Ask ${agent.name || "your agent"} about Linear`),
          h("p", null, "Your first message starts a Linear thread in your DM. Your agent changes Linear directly, unless you turn on Ask before my agent changes Linear in View.")),
        h("form", { className: "el-agent-composer", onSubmit: send },
          h("div", { className: "el-agent-context" }, contextChip,
            suggestions.map(([name, text]) => h("button", { key: name, type: "button", className: "el-agent-chip", "data-suggestion": "",
              onClick: () => { setDraft(text); field.current?.focus(); } }, name))),
          h<TextareaHTMLAttributes<HTMLTextAreaElement>, HTMLTextAreaElement>("textarea", { ref: field, rows: 2, value: draft, "aria-label": `Message ${agent.name || "agent"}`,
            placeholder: `Ask ${agent.name || "your agent"} about Linear…`, disabled: sending,
            onChange: (event) => setDraft(event.target.value),
            // React's keyboard event has no isComposing (the native event has), so this reads undefined, as it always has.
            onKeyDown: (event) => { if (event.key === "Enter" && !event.shiftKey && !fieldOf(event, "isComposing")) send(event); } }),
          h("div", { className: "el-agent-actions" },
            error ? h("span", { role: "alert" }, error) : null,
            h("button", { type: "submit", disabled: sending || !draft.trim() }, sending ? "Sending…" : "Send"))));
    }
    return h("section", { className: "el-agent-panel", "aria-label": `Ask ${agent?.name ?? "agent"}` },
      header, navigationError ? h("p", { role: "alert", className: "el-agent-error" }, navigationError) : null, body);
  }

  /**
   * The Linear page's Ask agent: the chosen local agent, its Linear thread, and whether the page shares what it shows.
   * The Ask agent button shows wherever this Buzz has agents and one runs here; the person's first click turns
   * Ask agent on (and with it the agent's new Linear tools). Until then there is no panel and no channel subscription.
   * `tabs` and `setTab` are the page's issue tabs, which the agent's tab sits beside.
   */
  function useAskAgent(relayConnection: RelaySnapshot | null, tabs: string[], setTab: Dispatch<SetStateAction<string | null>>) {
    const betaPerson = agentBetaPerson(relayConnection);
    const [agentBetaRevision, setAgentBetaRevision] = useState(0);
    const agentBeta = React.useMemo(() => canAgentChat && readAgentBeta(globalThis.localStorage, betaPerson), [betaPerson, agentBetaRevision]);
    // "Ask before my agent changes Linear": off until the person turns it on from View.
    const [agentConfirmRevision, setAgentConfirmRevision] = useState(0);
    const agentConfirm = React.useMemo(() => readAgentConfirm(globalThis.localStorage, betaPerson), [betaPerson, agentConfirmRevision]);
    const agentsState = React.useSyncExternalStore(canAgentChat ? subscribeAgents : subscribeNothing, canAgentChat ? currentAgents : noAgents,
      canAgentChat ? currentAgents : noAgents);
    const viewer = relayConnection?.status === "ready" ? relayConnection.session?.viewer : undefined;
    const agentScope = readyScope(relayConnection);
    const agents = React.useMemo(() => localAgents(agentsState, viewer), [agentsState, viewer]);
    const [agentPrefs, setAgentPrefs] = useState(() => readAgentPrefs(globalThis.localStorage));
    const updateAgentPrefs = (change: (prefs: AgentPrefs) => AgentPrefs) => setAgentPrefs((current) => {
      const next = change(current);
      writeAgentPrefs(globalThis.localStorage, next);
      return next;
    });
    const agent = agents.find((item) => item.pubkey === agentPrefs.choice[agentScope]) ?? agents[0] ?? null;
    const storedThread = agent ? agentPrefs.threads[`${agentScope} ${agent.pubkey}`] ?? null : null;
    const [agentOpen, setAgentOpen] = useState(false);
    const agentOpenRef = useRef(agentOpen);
    agentOpenRef.current = agentOpen;
    const showAgent = canAgentPanel && agentBeta && agentOpen;
    // Only while the agent tab is open: watch whether the stored thread's DM still exists. The methods are called on
    // the channels object (never detached) and the snapshot is a plain string, so it is stable between renders.
    const watchedChannels = showAgent && relayConnection?.status === "ready" ? relayConnection.session?.channels ?? null : null;
    const storedChannelId = storedThread?.channelId ?? "";
    const subscribeThreadChannel = React.useCallback((listener: () => void) => {
      try { return watchedChannels?.subscribeList?.(listener) ?? (() => {}); } catch { return () => {}; }
    }, [watchedChannels]);
    const threadChannelSnapshot = React.useCallback(() => {
      if (!watchedChannels || !storedChannelId) return "unknown";
      let list: ChannelList | undefined;
      try { list = watchedChannels.list?.(); } catch { return "unknown"; }
      if (!Array.isArray(list?.channels) || (list.status && list.status !== "ready")) return "unknown";
      return list.channels.some((channel) => channel.id === storedChannelId && !channel.archived) ? "open" : "gone";
    }, [watchedChannels, storedChannelId]);
    const threadChannel = React.useSyncExternalStore(subscribeThreadChannel, threadChannelSnapshot, threadChannelSnapshot);
    // A thread whose DM is gone (archived or left) starts over; while the list is unknown the stored thread stands.
    const agentThread = storedThread && threadChannel !== "gone" ? storedThread : null;
    const [shareView, setShareView] = useState(true);
    const [agentNote, setAgentNote] = useState("");
    /** Leaves the agent's tab for the last issue tab, if it was the selected one. */
    const leaveAgentTab = () => setTab((selected) => (selected === AGENT_TAB ? tabs.at(-1) ?? null : selected));
    function closeAgent() {
      setAgentOpen(false);
      leaveAgentTab();
    }
    function setAgentConfirm(on: boolean) {
      writeAgentConfirm(globalThis.localStorage, betaPerson, on);
      setAgentConfirmRevision((revision) => revision + 1);
    }
    function setAgentBeta(on: boolean) {
      writeAgentBeta(globalThis.localStorage, betaPerson, on);
      setAgentBetaRevision((revision) => revision + 1);
      if (!on) {
        setAgentOpen(false);
        setAgentNote("");
        leaveAgentTab();
      }
    }
    async function toggleAgent() {
      setAgentNote("");
      if (!agentBeta) setAgentBeta(true);
      if (canAgentPanel) {
        if (agentOpen) {
          closeAgent();
        } else {
          setAgentOpen(true);
          setTab(AGENT_TAB);
        }
        return;
      }
      // Older Buzz without the embedded thread: open the DM itself, never a broken panel.
      if (!agent) return setAgentNote("No agent is running in this Buzz.");
      const session = readySession(relayConnection);
      let channels: ChannelList["channels"] | null;
      try {
        channels = session?.channels ? (await readyChannelList(session.channels)).channels : null;
      } catch (failure) {
        return setAgentNote(failureText(failure));
      }
      const storedOpen = storedThread && channels?.some((channel) => channel.id === storedThread.channelId && !channel.archived);
      const dm: { channelId: string; rootId?: string } | null = storedOpen ? storedThread : (() => {
        const found = directMessageWith(channels, agent.pubkey);
        return found ? { channelId: found.id } : null;
      })();
      if (!dm || !agentScope) return setAgentNote(`Message ${agent.name} once in Buzz, then Ask agent opens that DM.`);
      const result = await ctx.navigation?.open?.({ version: 1, kind: "conversation", scope: navigationScope(agentScope), channelId: dm.channelId,
        ...(dm.rootId ? { messageId: dm.rootId, threadRootId: dm.rootId } : {}) });
      if (!result || result.status !== "opened") setAgentNote(result?.reason ?? "Buzz could not open the DM.");
    }
    const agentButton = canAgentChat && (agents.length || showAgent)
      ? h("span", { className: "el-agent-toggle" },
          h("button", { type: "button", className: "el-agent-button", "aria-pressed": canAgentPanel ? agentOpen : undefined,
            "aria-label": agent ? `Ask ${agent.name}` : "Ask agent", title: agent ? `Ask ${agent.name} about Linear` : "Ask agent", onClick: toggleAgent },
          h(AgentAvatar, { agent }), h("span", { className: "el-agent-label" }, "Ask agent")),
          agentNote ? h("span", { role: "status", className: "el-agent-note" }, agentNote) : null)
      : null;
    /** The agent's tab for Buzz's panel workspace while it is open, showing `view` when shared. */
    const agentTabs = (view: PageView) => (showAgent ? [{
      id: AGENT_TAB,
      label: agent?.name || "Ask agent",
      icon: h(AgentAvatar, { agent }),
      content: h(AgentPanel, { key: agent?.pubkey ?? "none", agents, agent, connection: relayConnection, view, shared: shareView, setShared: setShareView,
        choose: (pubkey) => updateAgentPrefs((prefs) => ({ ...prefs, choice: { ...prefs.choice, [agentScope]: pubkey } })),
        thread: agentThread,
        saveThread: (pubkey, thread) => updateAgentPrefs((prefs) => ({ ...prefs, threads: { ...prefs.threads, [`${agentScope} ${pubkey}`]: thread } })) }),
      close: closeAgent,
    }] : []);
    return { agentBeta, agentConfirm, setAgentConfirm, agentOpenRef, showAgent, agentThread, shareView, setAgentBeta, agentButton, agentTabs };
  }

  return { useAskAgent };
}
