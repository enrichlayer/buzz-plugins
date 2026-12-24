// Fleet's links to running agent sessions (DEV-18840): which sessions belong to Enrich Layer, their open Rex tab, the
// work thread bound to one on this device, and starting another. Steering stays in the thread, where replies already
// reach the session; nothing here types into one.
import type { FormEvent, ReactElement } from "react";
import type { AgentWork } from "./agent-work";
import type { AgentControls } from "./agent-work-controls";
import type { WorkbenchBinding } from "./host";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { noSnapshot, noSubscribe } from "./runtime";
import { createChoiceList } from "./standard/choice-list";
import { list } from "./standard/json";
import { readStoredJson } from "./standard/storage";
import type { FleetSession, FleetSnapshot } from "./types";
import { formatNumber } from "./values";
import { workbenchRoute } from "./work";
import type { WorkThreads } from "./work-threads";

/** The helper's rule for a session's name (el-claude's too). */
const SESSION_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/;
const AUTOMATIC = "automatic";

/** Fleet's session parts, drawn with the runtime's React and the shared parts. */
export function createFleetSessions(rt: DeckRuntime, ui: DeckParts, work: AgentWork, threads: WorkThreads, { Button, TextEntry, LongEntry }: AgentControls) {
  const { ctx, React, h } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const { Notice, Time } = ui;
  const ChoiceList = createChoiceList(ctx);

  /** The observation's sessions in Enrich Layer repositories, and how many are held back: outside one, or not checked
   * yet. When the check cannot run, such as without its helper, the person can choose to see the unchecked ones too. Checks new folders, and reads the open tabs again, with every observation. */
  function useFleetSessions(data: FleetSnapshot): { shown: readonly FleetSession[]; held: number } {
    work.useAgentWork();
    const loaded = list(data.sessions);
    useEffect(() => { void work.readSessions(loaded.flatMap((session) => session.cwd?.startsWith("/") ? [session.cwd] : [])); }, [data.sessions, data.generatedAt]);
    const unchecked = work.showsUnchecked() && work.sessions().error !== null;
    const shown = loaded.filter((session) => session.cwd ? work.folder(session.cwd) ?? unchecked : unchecked);
    return { shown, held: loaded.length - shown.length };
  }

  /** The thread bound to a session on this device, in the community now open. */
  function useBoundThread(sessionId: string | null): WorkbenchBinding | null {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    const viewer = connection?.session?.viewer;
    if (!sessionId || connection?.status !== "ready" || !viewer) return null;
    // This device's saved binding (work-threads.ts writes it): its route is checked here.
    const binding = readStoredJson(`enrichlayer.deck.workbench.v1.${viewer}.${sessionId}`) as WorkbenchBinding | undefined;
    return binding?.threadId && workbenchRoute(binding) && connection.scope === `${binding.communityOrigin}:${viewer}` ? binding : null;
  }

  function FleetSessionLinks({ sessionId, name }: { sessionId: string | null; name: string }): ReactElement {
    const thread = useBoundThread(sessionId);
    const [threadFailed, setThreadFailed] = useState(false);
    const reading = work.sessions();
    const tab = reading.value?.tabs.find((row) => row.sessionId === sessionId)?.tab;
    const action = tab ? work.action(`focus:${tab}`) : null;
    const missing = !reading.value ? reading.loading ? "Looking for its tab…" : null : reading.value.unavailable ? null : "No open Rex tab";
    return h(React.Fragment, null,
      tab ? h(Button, { disabled: action?.busy, "aria-label": `Go to session ${sessionId ?? name}`, onClick: () => void work.focus(tab) }, action?.busy ? "Going…" : "Go to session")
        : missing && h("span", { className: "el-deck-meta el-agent-tab" }, missing),
      thread && h(Button, { "aria-label": `Open thread for ${sessionId ?? name}`, onClick: async () => setThreadFailed(!await threads.openWorkThread(thread)) }, "Open thread"),
      action?.error ? h("p", { className: "el-agent-problem", role: "alert" }, action.error) : null,
      threadFailed ? h("p", { className: "el-agent-problem", role: "alert" }, "Buzz did not open the thread. Try again.") : null);
  }

  function FleetSessionTools({ held }: { held: number }): ReactElement {
    const [open, setOpen] = useState(false);
    const reading = work.sessions();
    const started = work.action("open");
    const checking = reading.loading && held > 0;
    const notes = [
      checking ? "Checking which sessions belong to Enrich Layer repositories…"
        : held && !reading.error ? `${formatNumber(held)} not shown: outside Enrich Layer’s repositories, or in a folder whose repository could not be read.` : null,
      reading.value?.unavailable ? `Rex did not say which tabs are open: ${reading.value.unavailable}` : null,
    ].filter(Boolean);
    return h("div", { className: "el-agent-tools" },
      h("div", { className: "el-agent-tools-row" },
        h(Button, { onClick: () => setOpen(!open) }, "Start session"),
        notes.map((note) => h("p", { key: note, className: "el-deck-meta", role: "status" }, note)),
        reading.value && !reading.loading ? h("p", { className: "el-deck-meta" }, "Tabs read ", h(Time, { value: reading.value.observedAt })) : null),
      reading.error ? h(Notice, { title: held ? `${formatNumber(held)} sessions are not shown: their repositories could not be checked` : "The open tabs could not be read", tone: "danger" }, reading.error,
        held || work.showsUnchecked() ? h("div", { className: "el-agent-actions" }, h(Button, { onClick: () => work.setShowUnchecked(!work.showsUnchecked()) },
          work.showsUnchecked() ? "Hide unchecked sessions" : "Show them anyway")) : null) : null,
      open ? h(StartSession, { onDone: () => setOpen(false) }) : null,
      started && !started.busy && started.result ? h(Started, { message: started.result.message, tab: started.result.tab }) : null);
  }
  /** What a started session shows until it is dismissed: its name, and the way to it. */
  function Started({ message, tab }: { message: string; tab: string | undefined }): ReactElement {
    const going = tab ? work.action(`focus:${tab}`) : null;
    return h(Notice, { title: message },
      going?.error ? h("p", { role: "alert" }, going.error) : null,
      h("div", { className: "el-agent-actions" },
        tab ? h(Button, { disabled: going?.busy, onClick: () => void work.focus(tab) }, going?.busy ? "Going…" : "Go to session") : null,
        h(Button, { onClick: () => work.dismiss("open") }, "Dismiss")));
  }

  function StartSession({ onDone }: { onDone: () => void }): ReactElement {
    const reading = work.sessions().value;
    const repositories = reading?.repositories ?? [];
    const [chosen, setChosen] = useState("");
    const [profile, setProfile] = useState(AUTOMATIC);
    const [name, setName] = useState("");
    const [brief, setBrief] = useState("");
    const form = useRef<HTMLFormElement>(null);
    useEffect(() => { form.current?.querySelector("input")?.focus(); }, []);
    const repository = chosen || repositories[0] || "";
    const state = work.action("open");
    const badName = name !== "" && !SESSION_NAME.test(name);
    const ready = repository && SESSION_NAME.test(name) && brief.trim();
    async function submit(event: FormEvent): Promise<void> {
      event.preventDefault();
      if (!ready || state?.busy) return;
      if (await work.open(repository, name, profile === AUTOMATIC ? null : profile, brief.trim())) onDone();
    }
    return h("form", { className: "el-agent-form", ref: form, onSubmit: submit, "aria-label": "Start session" },
      h("div", { className: "el-agent-fields" },
        h(TextEntry, { label: "Session name", value: name, maxLength: 60, placeholder: "Such as dev-123-fix-login", onValueChange: setName,
          error: badName ? "Use letters, digits, dots, dashes or underscores, starting with a letter or digit." : undefined }),
        h("div", { className: "el-deck-field" }, h("span", null, "Folder"),
          h(ChoiceList, { label: "Folder", value: repository, disabled: !repositories.length, onValueChange: setChosen,
            options: repositories.length ? repositories.map((value) => ({ value, label: value })) : [{ value: "", label: "Reading the checkouts…" }] })),
        h("div", { className: "el-deck-field" }, h("span", null, "Claude profile"),
          h(ChoiceList, { label: "Claude profile", value: profile, onValueChange: setProfile,
            options: [{ value: AUTOMATIC, label: "Most usage left" }, ...(reading?.profiles ?? []).map((value) => ({ value, label: value }))] }))),
      h(LongEntry, { label: "Brief", value: brief, maxLength: 8000, placeholder: "What the session should do, with its issue.", onValueChange: setBrief }),
      h("div", { className: "el-agent-actions" },
        h(Button, { type: "submit", variant: "prominent", size: "md", disabled: !ready || state?.busy }, state?.busy ? "Opening…" : ready ? `Open ${name} in ${repository}` : "Open session"),
        h(Button, { size: "md", onClick: onDone }, state?.busy ? "Hide" : "Cancel"),
        h("p", { className: "el-deck-meta", role: "status" }, state?.busy ? `${state.progress}…` : "Opens a Claude session in a new Rex tab on this machine.")),
      state?.error ? h(Notice, { title: "The session was not opened", tone: "danger" }, state.error) : null);
  }
  return { useFleetSessions, FleetSessionLinks, FleetSessionTools };
}
export type FleetSessions = ReturnType<typeof createFleetSessions>;
