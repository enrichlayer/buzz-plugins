// The deck's panels: the task dashboard beside a work thread, and the Workbench panel the channel header toggles.
import type { ChannelLauncherProps, ChannelPanelContext, Panel } from "@buzz/author";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { runDeckProcess } from "./controller";
import type { FieldChangeEvent } from "./elements";
import { WORKBENCH_PANEL_TARGET } from "./navigation";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { noSubscribe } from "./runtime";
import { parseTime, relativeTime } from "./time";
import type { DashboardAnswer, DashboardChoice, DashboardModel } from "./types";
import { fieldOf, isOneOf, list } from "./standard/json";
import { WORK_DETAILS_TARGET, workbenchRoute } from "./work";
import type { WorkThreads } from "./work-threads";

/** Who and where a task dashboard is for: the viewer, the community and the work thread. */
type TaskDashboardScope = { viewer: string | undefined; origin: string; channelId: string; threadId: string | undefined };
/** The panel props Buzz gives a panel (PanelProps). */
type PanelProps = ComponentProps<Panel["component"]>;

/** The task dashboard and Workbench panels, with the Workbench panel's channel launcher. */
export function createPanels(rt: DeckRuntime, ui: DeckParts, threads: WorkThreads) {
  const { ctx, host, React, h } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const { IssueLink } = ui;
  const { WorkThreadTitle, SessionConversations, openWorkThread, CopyWorkbenchLink } = threads;
  function DashboardContents({ model, send, busy }: { model: DashboardModel; send: (answers: DashboardAnswer[]) => Promise<boolean>; busy: boolean }): ReactElement {
    const state = model.state ?? {};
    const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
    const questions = list(state.questions);
    const pending = new Map(list(model.pending).map(item => [item.questionId, item.answer]));
    const steps = list(state.steps);
    const now = Date.now();
    const elapsed = (time: string | undefined) => Number.isFinite(parseTime(time)) ? relativeTime(time, now) : "Time unknown";
    const stale = !state.finishedAt && now - parseTime(state.updatedAt) > 15 * 60_000;
    const waits = list(state.waits);
    const blockers = list(state.blockers);
    const slow = steps.some(step => step.status === "doing" && now - parseTime(step.startedAt) > 30 * 60_000);
    const blocked = blockers.some(item => !item.clearedAt) || waits.some(item => !item.clearedAt && parseTime(item.until) < now);
    const section = <Row extends { id?: string }>(title: string, rows: readonly Row[], render: (row: Row) => ReactNode) => rows.length ? h("section", { className: "el-deck-section" }, h("h3", null, title), h("ul", null, ...rows.map((row, index) => h("li", { key: row.id ?? index }, render(row))))) : null;
    const text = (value: unknown) => typeof value === "string" ? value : "";
    const href = (value: unknown) => { try { const u = new URL(String(value)); return u.protocol === "https:" && !u.username && !u.password ? u.href : null; } catch { return null; } };
    const link = (value: unknown, label: ReactNode) => href(value) ? h("a", { href: href(value), target: "_blank", rel: "noopener noreferrer" }, label) : label;
    const ago = (label: string, value: string | undefined) => value && h("span", null, label, " ", h("time", { dateTime: value, title: value }, elapsed(value)));
    const open = questions.filter(q => !q.answer && !pending.has(q.id));
    return h(React.Fragment, null,
      h("header", null, h("h2", null, state.title), state.context && h("p", null, state.context),
        h("p", null, state.finishedAt ? "Finished" : blocked ? "Blocked" : stale || slow ? "At risk" : state.overall === "auto" ? "On track" : state.overall,
          " · ", steps.filter(step => isOneOf(["done", "skipped"], step.status)).length, " of ", steps.length, " steps complete"),
        ago("Updated", state.updatedAt), state.note && h("p", null, state.note)),
      stale && h("p", { role: "status" }, "No dashboard update in more than 15 minutes."),
      slow && h("p", { role: "status" }, "A step has been running for more than 30 minutes."),
      section("Steps", steps, step => h(React.Fragment, null, h("strong", null, step.title), " · ", step.status, step.detail && h("p", null, step.detail),
        step.doneWhen && h("p", null, "Done when ", step.doneWhen), step.issue && h(IssueLink, { issue: step.issue }),
        list(step.history).length > 0 && h("details", null, h("summary", null, "Previous values"), ...list(step.history).map((entry, i) => h("p", { key: i }, [entry.at, entry.field, entry.value, entry.by].filter(Boolean).join(" · ")))))),
      section("Questions", questions, q => h(React.Fragment, null, h("strong", null, q.question), h("p", null, "Default: ", q.default),
        q.answer ? h("p", null, "Answered: ", q.answer) : pending.has(q.id) ? h("p", null, "Waiting for agent pickup: ", pending.get(q.id)) :
          h("label", null, "Your answer", h("input", { value: drafts[q.id] ?? "", disabled: busy, maxLength: 2000, onChange: (e: FieldChangeEvent<HTMLInputElement>) => setDrafts({ ...drafts, [q.id]: e.target.value }) })))),
      open.length > 0 && h("form", { onSubmit: async event => { event.preventDefault(); if (await send(open.map(q => ({ questionId: q.id, answer: drafts[q.id]?.trim() || "default", question: q.question, default: q.default })))) setDrafts({}); } },
        h("p", null, "Blank answers keep the displayed defaults."), h("button", { disabled: busy, type: "submit", className: "el-deck-strong" }, "Send answers to dashboard agent")),
      section("Stuck and waiting", [...blockers, ...waits], item => h(React.Fragment, null, item.what, " · ", item.clearedAt ? "Cleared" : item.until ? (Date.parse(item.until) < now ? "Overdue" : "Waiting") : "Blocked",
        item.until && h("p", null, item.until), item.note && h("p", null, item.note), item.issue && h(IssueLink, { issue: item.issue }))),
      section("Deliverables", list(state.deliverables), item => h(React.Fragment, null, link(item.url, item.title), item.note && h("p", null, item.note), item.url && !href(item.url) && h("code", null, item.url))),
      section("Linked issues", list(state.issues), item => h(React.Fragment, null, h(IssueLink, { issue: item.id }), " · ", text(item.role), " ", text(item.title))),
      section("Timeline", list(state.events).slice().reverse(), event => h(React.Fragment, null, ago("", event.at), " ", event.text)),
      state.agent && h("details", null, h("summary", null, "Agent session and resume"), h("p", null, [state.agent.harness, state.agent.branch, state.agent.runtime?.name, state.agent.sessionId].filter(Boolean).join(" · ")),
        model.resume && h("pre", { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, model.resume)),
      model.hosted && link(model.hosted, "Open original hosted dashboard"));
  }

  function TaskDashboardPanel({ context, channelContext }: PanelProps): ReactElement {
    const conn = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    const channelId = context?.channelId ?? channelContext?.channelId;
    const threadId = context?.rootId ?? channelContext?.threadId;
    if (conn.status !== "ready" || !channelId || !/^[0-9a-f]{64}$/.test(threadId ?? "")) return h("p", null, "Open a work thread to connect its task dashboard.");
    const scope = { viewer: conn.session.viewer, origin: (conn.scope ?? "").slice(0, -((conn.session.viewer ?? "").length + 1)), channelId, threadId };
    return h(TaskDashboardView, { key: JSON.stringify([scope,conn.generation]), scope, generation: conn.generation });
  }

  function TaskDashboardView({ scope, generation }: { scope: TaskDashboardScope; generation: number }): ReactElement {
    const [model, setModel] = useState<DashboardModel | null>(null);
    const [choices, setChoices] = useState<DashboardChoice[] | null | undefined>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const active = useRef<AbortController | null>(null);
    useEffect(() => {
      void perform("read", {optional: true});
      return () => { active.current?.abort(); active.current = null; };
    }, []);
    function current() {
      const conn = ctx.relay.snapshot();
      return conn.status === "ready" && conn.generation === generation && conn.session.viewer === scope.viewer && conn.scope === scope.origin + ":" + scope.viewer;
    }
    async function perform(op: string, body: Readonly<Record<string, unknown>> = {}): Promise<boolean> {
      if (active.current || !current()) return false;
      const abort = new AbortController();
      active.current = abort;
      setBusy(true); setError("");
      try {
        const output = await runDeckProcess(host, [], { processId: "task-dashboard", input: JSON.stringify({ op, scope, ...body }) + "\n", signal: abort.signal, timeoutMs: 40_000, maxOutputLength: 2_097_152 });
        if (!current() || abort.signal.aborted) return false;
        // The task-dashboard helper's reply: a model, its choices, or an error, read as it always was.
        const data = JSON.parse(output) as DashboardModel;
        if (data.error) throw new Error(data.error);
        if (op === "list") setChoices(data.items);
        else { setChoices(null); setModel(data); }
        return true;
      } catch (e) { if (!abort.signal.aborted && current()) setError(String(fieldOf(e, "message") ?? "")); return false; }
      finally { if (active.current === abort) { active.current = null; if (!abort.signal.aborted) setBusy(false); } }
    }
    const connectionControls = h(React.Fragment, null,
      h("div", { className: "el-deck-toolbar" }, h("button", { disabled: busy, onClick: () => perform("read") }, model?.state ? "Refresh dashboard" : "Open connected dashboard"),
        h("button", { disabled: busy, onClick: () => perform("list", { source: "local" }) }, "Choose local dashboard"),
        h("button", { disabled: busy, onClick: () => perform("list", { source: "hosted" }) }, "Choose hosted dashboard")),
      choices && h("section", null, h("h3", null, "Connect to this thread"),
        !choices.length && h("p", null, "No eligible dashboards found."),
        ...choices.map(item => h("button", { type: "button", key: item.id, disabled: busy, onClick: () => perform("bind", { id: item.id, source: item.source }) }, item.title, " · ", item.project, " · ", item.slug))));
    return h("section", { className: "el-deck-main", "data-el-deck": "", "data-el-work-dock": "", "aria-label": "Original task dashboard" },
      !model?.state && h(React.Fragment, null, h("h2", null, "Task dashboard"),
        h("p", null, "Open the connected dashboard or choose one for this thread."), connectionControls),
      busy && h("p", { role: "status" }, "Reading dashboard…"), error && h("p", { role: "alert" }, error),
      model?.state && h(DashboardContents, { key: model.id, model, busy, send: answers => perform("answer", { id: model.id, answers }) }),
      model?.state && h("details", { className: "el-dashboard-connection" }, h("summary", null, "Dashboard connection"), connectionControls),
      model?.state && h("button", { type: "button", disabled: busy, onClick: () => perform("export", { id: model.id }) }, "Save offline dashboard, state and resume brief"),
      model?.exportFile && h("p", { role: "status" }, "Offline copy saved on this machine ", h("code", { style: { overflowWrap: "anywhere" } }, model.exportFile)));
  }

  function WorkbenchPanel({ channelContext }: PanelProps): ReactElement {
    const connection = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    const { channelId, threadId }: Partial<ChannelPanelContext> = channelContext ?? {};
    const hasDetails = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe, () => Boolean(ctx.panels?.resolve?.(WORK_DETAILS_TARGET)));
    const [detailStatus, setDetailStatus] = useState<{ key: string | null; text: string }>({ key: null, text: "" });
    if (connection.status !== "ready") return h("p", { role: "status" }, "Connect to Buzz to open Workbench.");
    const key = JSON.stringify([channelId, threadId]);
    // The plan, checklist and evidence open as a tab beside this thread; the page does not change.
    function showDetails() {
      const opened = ctx.panels.requestOpen({ target: WORK_DETAILS_TARGET, channelId: channelId ?? "", rootId: threadId });
      setDetailStatus({ key, text: opened ? "" : "Buzz could not open work details beside this thread." });
    }
    const sessionKey = JSON.stringify([connection.scope, connection.generation, channelId, threadId]);
    // Without an open thread, the panel lists every work thread; each opens in its real conversation.
    if (!threadId) return h("section", { "data-el-deck": "", "data-el-deck-workbench-panel": "", "aria-label": "Work threads" },
      h(SessionConversations, { key: sessionKey, session: connection.session, open: openWorkThread }));
    const suffix = ":" + connection.session.viewer;
    const communityOrigin = connection.scope?.endsWith(suffix) ? connection.scope.slice(0, -suffix.length) : undefined;
    const sessionLink = workbenchRoute({ channelId, threadId, communityOrigin }) && { channelId, threadId, communityOrigin };
    return h("section", { "data-el-deck": "", "data-el-deck-workbench-panel": "", "aria-label": "Workbench for this thread" },
      h("h2", null, h(WorkThreadTitle, { key: sessionKey, session: connection.session, row: { channelId: channelId ?? "", threadId }, fallback: `Thread ${threadId.slice(0, 8)}` })),
      h(SessionConversations, { key: sessionKey, session: connection.session, channelId, threadId }),
      h("div", { className: "el-deck-workbench-actions" },
        h("button", { type: "button", onClick: () => ctx.panels.requestOpen({ target: "enrichlayer.deck:task-dashboard", channelId: channelId ?? "", rootId: threadId }) }, "Open task dashboard"),
        hasDetails ? h("button", { type: "button", "data-show-work-details": "", onClick: showDetails }, "Open checklist and evidence") : null,
        sessionLink ? h(CopyWorkbenchLink, { key: sessionKey, route: sessionLink }) : null),
      detailStatus.key === key && detailStatus.text ? h("p", { role: "alert" }, detailStatus.text) : null);
  }
  function WorkbenchLauncher({ pressed, toggle, available }: ChannelLauncherProps): ReactElement {
    return h("button", { type: "button", "aria-pressed": pressed === true, title: "Show the workbench for the open thread",
      onClick: () => { if (available?.() !== false) toggle(WORKBENCH_PANEL_TARGET); } }, "Workbench");
  }

  return { DashboardContents, TaskDashboardPanel, WorkbenchPanel, WorkbenchLauncher };
}
/** The panels, and the dashboard renderer the Task dashboards view shares (createPanels). */
export type DeckPanels = ReturnType<typeof createPanels>;
