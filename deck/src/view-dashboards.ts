// The Task dashboards view: every dashboard this machine and the hosted bridge can show, and one of them opened
// without a thread. Rows, groups and filters follow Buzz's Settings lists (PreferenceRow in a SettingsGroup).
import type { ReactElement } from "react";
import { createDashboardControls } from "./dashboard-controls";
import type { DashboardFilter, DashboardOverview, DashboardRow, DashboardSource, DashboardStatus, OpenDashboard } from "./dashboard-index";
import { dashboardFacts, matchesDashboard, openDashboard, OutdatedHelper, readOverview, sortDashboards, summarizeDashboard } from "./dashboard-index";
import type { DeckPanels } from "./panels";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { noSnapshot, noSubscribe } from "./runtime";
import { errorText } from "./standard/errors";
import type { DashboardAnswer } from "./types";
import type { WorkThreads } from "./work-threads";

type SourceRead = { overview?: DashboardOverview; error?: Error; loading: boolean };
const SOURCES: readonly DashboardSource[] = ["local", "hosted"];
const PAGE = 25;
/** Local files are cheap to read again; the hosted bridge is read when the view opens and on Refresh. */
const LOCAL_REFRESH_MS = 60_000;
const STATUS: Readonly<Record<DashboardStatus, readonly [string, "neutral" | "success" | "warning" | "danger"]>> = {
  "on-track": ["On track", "neutral"], "at-risk": ["At risk", "warning"], blocked: ["Blocked", "danger"], done: ["Done", "success"],
};
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const asError = (error: unknown) => error instanceof Error ? error : new Error(errorText(error));

export function createTaskDashboards(rt: DeckRuntime, ui: DeckParts, { openWorkThread }: WorkThreads, { DashboardContents }: Pick<DeckPanels, "DashboardContents">) {
  const { ctx, host, React, h } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const { Notice } = ui;
  const { Badge, Button, EmptyState, Row, Rows, SearchField, Tabs } = createDashboardControls(rt, ui);
  // The last lists read in this activation, so coming back to the view shows them at once.
  const remembered: Partial<Record<DashboardSource, DashboardOverview>> = {};

  function OutdatedNotice({ onRetry }: { onRetry: () => void }): ReactElement {
    return h(EmptyState, { title: "Managed Tools needs updating",
      description: "The dashboard helper on this machine is from before Buzz could list task dashboards. Update managed Tools, then check again. Dashboards connected to a thread still open beside that thread.",
      action: h(Button, { onClick: onRetry }, "Check again") });
  }

  /** Opens the dashboard's thread, in the community that has it. */
  function ThreadLink({ thread }: { thread: NonNullable<OpenDashboard["thread"]> }): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, ctx.relay?.snapshot ?? noSnapshot);
    const [failed, setFailed] = useState(false);
    const here = connection?.status === "ready" && connection.scope === `${thread.origin}:${connection.session.viewer}`;
    if (!here) return h("p", { className: "el-deck-meta" }, `Connected to a thread in ${new URL(thread.origin).host}. Open that community in Buzz to go to it.`);
    return h(React.Fragment, null,
      h(Button, { onClick: () => { setFailed(false); void openWorkThread(thread, "enrichlayer.deck:task-dashboard").then(opened => setFailed(!opened)); } }, "Open its thread"),
      failed && h("p", { role: "alert" }, "Buzz could not open this thread."));
  }

  function OpenedDashboard({ row, onBack, onChanged }: { row: DashboardRow; onBack: () => void; onChanged: () => void }): ReactElement {
    const [model, setModel] = useState<OpenDashboard | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const active = useRef<AbortController | null>(null);
    const bar = useRef<HTMLDivElement>(null);
    async function perform(body: Readonly<Record<string, unknown>>): Promise<boolean> {
      if (active.current) return false;
      const abort = active.current = new AbortController();
      setBusy(true); setError(null);
      try {
        const next = await openDashboard(host, row, body, abort.signal);
        if (abort.signal.aborted) return false;
        setModel(next);
        return true;
      } catch (e) { if (!abort.signal.aborted) setError(asError(e)); return false; }
      finally { if (active.current === abort) { active.current = null; if (!abort.signal.aborted) setBusy(false); } }
    }
    const read = () => perform({ op: "view" });
    async function send(answers: DashboardAnswer[]): Promise<boolean> {
      const sent = await perform({ op: "answer", answers });
      if (sent) onChanged();
      return sent;
    }
    useEffect(() => {
      bar.current?.querySelector("button")?.focus();
      void read();
      return () => { active.current?.abort(); active.current = null; };
    }, []);
    return h("div", { className: "el-dashboards" },
      h("div", { className: "el-dashboards-more", ref: bar },
        h(Button, { variant: "ghost", onClick: onBack }, "Back to all dashboards"),
        h(Button, { disabled: busy, onClick: () => void read() }, "Refresh"),
        model?.thread && h(ThreadLink, { thread: model.thread })),
      error && (error instanceof OutdatedHelper ? h(OutdatedNotice, { onRetry: () => void read() })
        : h(Notice, { title: model ? "That did not go through" : "This dashboard could not be read", tone: "danger" }, h("p", null, error.message))),
      busy && !model && h("p", { role: "status" }, "Reading dashboard…"),
      model && h("section", { className: "el-dashboards-open", "data-el-work-dock": "", "aria-label": row.title, "aria-busy": busy },
        h(DashboardContents, { model, busy, send })));
  }

  /** `linked` is the slug a link asked for, and `entry` the visit it came with: the same link opens it again. */
  return function TaskDashboards({ linked, entry }: { linked: string | null; entry: string | undefined }): ReactElement {
    const [reads, setReads] = useState<Readonly<Record<DashboardSource, SourceRead>>>(() => ({
      local: { overview: remembered.local, loading: true }, hosted: { overview: remembered.hosted, loading: true } }));
    const [now, setNow] = useState(() => Date.now());
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<DashboardFilter>("all");
    const [shown, setShown] = useState({ running: PAGE, finished: PAGE });
    const [opened, setOpened] = useState<DashboardRow | null>(null);
    const [wanted, setWanted] = useState(linked);
    useEffect(() => setWanted(linked), [linked, entry]);
    const linkedRow = wanted ? SOURCES.flatMap(source => reads[source].overview?.rows ?? []).find(row => row.slug === wanted) : undefined;
    useEffect(() => { if (linkedRow) { setOpened(linkedRow); setWanted(null); } }, [linkedRow]);
    const active = useRef<Partial<Record<DashboardSource, AbortController>>>({});
    const root = useRef<HTMLDivElement>(null);
    const returnTo = useRef<string | null>(null);

    async function load(source: DashboardSource): Promise<void> {
      if (active.current[source]) return;
      const abort = active.current[source] = new AbortController();
      const settle = (next: Partial<SourceRead>) => {
        if (abort.signal.aborted) return;
        setReads(all => ({ ...all, [source]: { ...all[source], ...next, loading: false } }));
        setNow(Date.now());
      };
      setReads(all => ({ ...all, [source]: { ...all[source], loading: true } }));
      try {
        const overview = await readOverview(host, source, abort.signal);
        remembered[source] = overview;
        settle({ overview, error: undefined });
      } catch (error) { settle({ error: asError(error) }); }
      finally { if (active.current[source] === abort) delete active.current[source]; }
    }
    const refresh = () => { for (const source of SOURCES) void load(source); };
    useEffect(() => {
      refresh();
      const timer = setInterval(() => { if (!document.hidden) void load("local"); }, LOCAL_REFRESH_MS);
      return () => { clearInterval(timer); for (const source of SOURCES) { active.current[source]?.abort(); delete active.current[source]; } };
    }, []);
    // Back in the list, focus returns to the dashboard that was open.
    useEffect(() => {
      if (opened || !returnTo.current) return;
      root.current?.querySelector(`[data-dashboard="${CSS.escape(returnTo.current)}"]`)?.closest("button")?.focus();
      returnTo.current = null;
    }, [opened]);

    if (opened) return h(OpenedDashboard, { key: opened.id, row: opened, onChanged: () => void load(opened.source),
      onBack: () => { returnTo.current = opened.id; setOpened(null); } });

    const failures = SOURCES.flatMap(source => { const { error } = reads[source]; return error ? [{ source, error }] : []; });
    if (failures.some(({ error }) => error instanceof OutdatedHelper)) return h("div", { className: "el-dashboards" }, h(OutdatedNotice, { onRetry: refresh }));

    const rows = sortDashboards(SOURCES.flatMap(source => reads[source].overview?.rows ?? []));
    const summaries = new Map(rows.map(row => [row, summarizeDashboard(row, now)]));
    const stuckOf = (row: DashboardRow) => summaries.get(row)?.stuck ?? 0;
    const matching = rows.filter(row => matchesDashboard(row, query) && (filter === "all" || (filter === "questions" ? row.openQuestions > 0 : stuckOf(row) > 0)));
    const waiting = rows.reduce((total, row) => total + row.openQuestions, 0);
    const stuck = rows.reduce((total, row) => total + stuckOf(row), 0);
    const unreadable = SOURCES.reduce((total, source) => total + (reads[source].overview?.unreadable ?? 0), 0);
    const loading = SOURCES.filter(source => reads[source].loading && !reads[source].overview);

    const dashboardRow = (row: DashboardRow) => {
      const [label, tone] = STATUS[summaries.get(row)?.overall ?? "on-track"];
      return h(Row, { key: row.id, title: h("span", { "data-dashboard": row.id }, row.title), subtitle: dashboardFacts(row, now), onClick: () => setOpened(row),
        trailing: h("span", { className: "el-dashboards-badges" },
          row.openQuestions > 0 && h(Badge, { tone: "warning" }, count(row.openQuestions, "question")),
          row.pendingAnswers > 0 && h(Badge, null, count(row.pendingAnswers, "answer"), " sent"),
          stuckOf(row) > 0 && h(Badge, { tone: "danger" }, `${stuckOf(row)} stuck`),
          h(Badge, { tone }, label)) });
    };
    const group = (key: "running" | "finished", title: string, members: DashboardRow[]) => members.length > 0 && h("section", { className: "el-dashboards-group", "aria-label": title },
      h("h2", null, title, " ", h("span", { className: "el-deck-meta" }, members.length.toLocaleString())),
      h(Rows, null, members.slice(0, shown[key]).map(dashboardRow)),
      members.length > shown[key] && h("div", { className: "el-dashboards-more" },
        h(Button, { onClick: () => setShown({ ...shown, [key]: shown[key] + PAGE }) }, `Show ${Math.min(PAGE, members.length - shown[key])} more`),
        h("span", { className: "el-deck-meta" }, `${shown[key]} of ${members.length.toLocaleString()} shown`)));

    return h("div", { className: "el-dashboards", ref: root },
      h("p", { role: "status" }, rows.length > 0 && [count(rows.filter(row => !row.finishedAt).length, "running", "running"), `${count(waiting, "question")} waiting on you`, `${stuck.toLocaleString()} stuck`].join(" · "),
        loading.length > 0 && h("span", { className: "el-deck-meta" }, rows.length > 0 && " · ", `Reading ${loading.join(" and ")} dashboards…`)),
      wanted && !linkedRow && !SOURCES.some(source => reads[source].loading) && h(Notice, { title: `The dashboard ${wanted} is not in this list` },
        h("p", null, failures.length ? "Not every list could be read. Choose Refresh to look again." : "It may have been removed, or it is on another computer and was never published."),
        h(Button, { onClick: () => setWanted(null) }, "Dismiss")),
      failures.map(({ source, error }) => h(Notice, { key: source, title: `${source === "local" ? "This machine’s" : "Hosted"} dashboards could not be read`, tone: "warning" },
        h("p", null, error.message), reads[source].overview && h("p", null, "Showing the last list read."))),
      unreadable > 0 && h("p", { className: "el-deck-meta" }, `${count(unreadable, "dashboard")} could not be read and ${unreadable === 1 ? "is" : "are"} not listed.`),
      (rows.length > 0 || failures.length > 0) && h("div", { className: "el-dashboards-tools" },
        rows.length > 0 && h("div", { className: "el-dashboards-search" }, h(SearchField, { value: query, onValueChange: setQuery, label: "Search dashboards", placeholder: "Search dashboards" })),
        rows.length > 0 && h("div", { className: "el-dashboards-filter" }, h(Tabs, { label: "Show", value: filter, onValueChange: value => setFilter(value === "questions" || value === "stuck" ? value : "all"),
          items: [{ value: "all", label: "All" }, { value: "questions", label: "Waiting on you" }, { value: "stuck", label: "Stuck" }] })),
        h(Button, { loading: SOURCES.some(source => reads[source].loading), onClick: refresh }, "Refresh")),
      !rows.length && !loading.length && !failures.length && h(EmptyState, { title: "No dashboards yet",
        description: "When an agent starts a long task, its dashboard appears here with its steps, questions and blockers.", action: h(Button, { onClick: refresh }, "Refresh") }),
      rows.length > 0 && !matching.length && h("p", { role: "status" }, "No dashboards match."),
      group("running", "Running", matching.filter(row => !row.finishedAt)),
      group("finished", "Finished", matching.filter(row => row.finishedAt)));
  };
}
