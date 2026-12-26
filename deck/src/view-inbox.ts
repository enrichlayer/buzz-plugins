// The Decision inbox: the owner queue (el-bot owner-queue in Tools), where every question and loose end that waits on
// a person is one row. Answer or accept the recommendation with one key, hand a row over, drop it, or close several
// alike at once; the answer goes back to the tab that asked. Cards follow Buzz's inset surfaces and its own controls.
import type { ReactElement } from "react";
import { createDashboardControls } from "./dashboard-controls";
import { OutdatedHelper } from "./dashboard-index";
import type { QueueActRequest, QueueActResult, QueueRow, QueueSnapshot, QueueState } from "./owner-queue";
import { actOnQueue, eventText, isOpen, KIND_LABEL, matchesQueueRow, queueFacts, QueueUnreadable, readQueue, recommendedOption, similarRows, STATE_LABEL, waited } from "./owner-queue";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { errorText } from "./standard/errors";
import { list } from "./standard/json";
import { parseTime, relativeTime } from "./time";

type Filter = "open" | "needs-you" | "settled";
type Entry = "answer" | "delegate" | "drop";
type Outcome = { tone: "neutral" | "danger"; text: string };
/** The queue is read again while the view is open and Buzz is in front, as the Task dashboards list is. */
const REFRESH_MS = 60_000;
/** How many changes "Since you last looked" lists before it counts the rest. */
const SINCE_SHOWN = 6;
const STATE_TONE: Readonly<Record<QueueState, "neutral" | "success" | "warning" | "danger">> = {
  "needs-you": "warning", provisional: "neutral", answered: "success", withdrawn: "neutral", closed: "success",
};
const ENTRY: Readonly<Record<Entry, { label: string; field: string; submit: string }>> = {
  answer: { label: "Answer in your own words", field: "Your answer", submit: "Send answer" },
  delegate: { label: "Hand over", field: "Who takes this", submit: "Hand over" },
  drop: { label: "Drop", field: "Why it is not needed", submit: "Drop it" },
};
/** The queue wants a reason with every close; from this view a person closes a row because its condition is met. */
const CLOSE_REASON = "Close condition met (closed in Buzz)";
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const asError = (error: unknown) => error instanceof Error ? error : new Error(errorText(error));

/** What an action did, in one sentence, and whether its answer reached the tab that asked. */
function outcomeOf(results: readonly QueueActResult[], done: string): Outcome {
  const refused = results.filter(result => result.outcome === "refused");
  if (refused.length) return { tone: "danger", text: `${refused.length === results.length ? "That was refused" : `${refused.length} of ${results.length} were refused`}: ${refused[0]?.reason ?? "no reason given"}.` };
  const changed = results.filter(result => result.outcome === "changed");
  if (!changed.length) return { tone: "neutral", text: `Nothing changed: ${results[0]?.reason ?? "it was already done"}.` };
  const undelivered = changed.find(result => result.delivery === "refused");
  const delivery = undelivered ? ` It is saved, and has not reached its tab yet: ${undelivered.deliveryDetail ?? "no reason given"}.`
    : changed.some(result => result.delivery === "delivered") ? " It reached the tab that asked." : "";
  return { tone: "neutral", text: `${done}.${delivery}` };
}

export function createDecisionInbox(rt: DeckRuntime, ui: DeckParts) {
  const { ctx, host, React, h } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const { Notice } = ui;
  const { Badge, Button, EmptyState, SearchField, Tabs, TextField } = createDashboardControls(rt, ui);
  // The last queue read in this activation: the view shows it at once, and the Operator page's badge counts from it.
  let remembered: QueueSnapshot | undefined;
  const watchers = new Set<() => void>();
  const remember = (snapshot: QueueSnapshot) => { remembered = snapshot; for (const watcher of watchers) watcher(); };
  const waitingCount = () => remembered?.counts["needs-you"] ?? 0;
  const watch = (watcher: () => void) => { watchers.add(watcher); return () => { watchers.delete(watcher); }; };
  /** Who is looking: the signed-in person's key, which the queue keeps "last looked" under. */
  const viewer = () => { const relay = ctx.relay?.snapshot?.(); return (relay?.status === "ready" ? relay.session.viewer : undefined) ?? "buzz-operator"; };

  /** The Operator page's count of rows that need a person, once the inbox has been read. */
  function InboxBadge(): ReactElement | null {
    const waiting = useSyncExternalStore(watch, waitingCount, waitingCount);
    return waiting > 0 ? h("span", { "aria-label": `${count(waiting, "decision")} waiting on you` }, waiting.toLocaleString()) : null;
  }

  function Card({ row, now, current, selected, busy, similar, onCurrent, onAct, onSelect }: {
    row: QueueRow; now: number; current: boolean; selected: boolean; busy: boolean; similar: number;
    onCurrent: () => void; onAct: (request: QueueActRequest, done: string) => void; onSelect: (keys: "one" | "similar") => void;
  }): ReactElement {
    const [entry, setEntry] = useState<Entry | null>(null);
    const [text, setText] = useState("");
    const open = isOpen(row);
    const recommended = recommendedOption(row);
    const options = list(row.options);
    function submit() {
      const value = text.trim();
      if (!entry || !value) return;
      if (entry === "answer") onAct({ action: "answer", keys: [row.itemKey], text: value }, `Answered “${row.title}”`);
      else if (entry === "delegate") onAct({ action: "delegate", keys: [row.itemKey], to: value }, `Handed “${row.title}” to ${value}`);
      else onAct({ action: "drop", keys: [row.itemKey], reason: value }, `Dropped “${row.title}”`);
      setEntry(null); setText("");
    }
    return h("article", { className: "el-inbox-card", "data-inbox-row": row.itemKey, "data-state": row.state, "data-current": current || undefined, "data-selected": selected || undefined,
      tabIndex: current ? 0 : -1, "aria-label": row.title, onFocus: onCurrent },
      h("header", { className: "el-inbox-head" },
        h("div", { className: "el-inbox-title" }, h("h3", null, row.title), h("p", { className: "el-inbox-facts" }, queueFacts(row, now))),
        h("span", { className: "el-inbox-badges" }, h(Badge, null, KIND_LABEL[row.kind] ?? row.kind), h(Badge, { tone: STATE_TONE[row.state] ?? "neutral" }, STATE_LABEL[row.state] ?? row.state))),
      current && h("div", { className: "el-inbox-body" },
        row.context && h("p", { className: "el-inbox-context" }, row.context),
        (!open || row.state === "provisional") && row.answer && h("p", null, h("strong", null, row.state === "provisional" ? "Provisional answer: " : "Answer: "), row.answer,
          h("span", { className: "el-inbox-facts" }, row.deliveredAt ? ` · reached its tab ${relativeTime(row.deliveredAt, now)}` : row.deliveryDetail ? ` · not delivered: ${row.deliveryDetail}` : "")),
        open && options.length > 0 && h("div", { className: "el-inbox-options", role: "group", "aria-label": "Options" }, options.map(option =>
          h(Button, { key: option.letter, disabled: busy, variant: option === recommended ? "prominent" : "subtle",
            onClick: () => onAct(option === recommended && row.state !== "provisional" ? { action: "accept", keys: [row.itemKey] } : { action: "answer", keys: [row.itemKey], option: option.letter }, `Answered “${row.title}” with ${option.letter}`) },
            h("span", { className: "el-inbox-letter" }, option.letter), " ", option.label, option === recommended && h("span", { className: "el-inbox-recommended" }, " · recommended")))),
        open && options.some(option => option.detail) && h("dl", { className: "el-inbox-details" }, options.filter(option => option.detail).map(option =>
          h(React.Fragment, { key: option.letter }, h("dt", null, option.letter), h("dd", null, option.detail)))),
        h("p", { className: "el-inbox-facts" }, h("strong", null, "Closed when: "), row.closeCondition || "no condition recorded"),
        list(row.unblocks).length > 1 && h("p", { className: "el-inbox-facts" }, h("strong", null, "Unblocks: "), list(row.unblocks).join(", ")),
        entry && h("form", { className: "el-inbox-entry", onSubmit: event => { event.preventDefault(); submit(); } },
          h("div", { className: "el-inbox-field" }, h(TextField, { value: text, onValueChange: setText, label: ENTRY[entry].field, placeholder: ENTRY[entry].field })),
          h(Button, { variant: "prominent", disabled: busy || !text.trim(), onClick: submit }, ENTRY[entry].submit),
          h(Button, { variant: "ghost", onClick: () => { setEntry(null); setText(""); } }, "Cancel")),
        !entry && h("div", { className: "el-inbox-actions" },
          open && (["answer", "delegate", "drop"] as const).map(kind => h(Button, { key: kind, size: "sm", disabled: busy, onClick: () => setEntry(kind) }, ENTRY[kind].label)),
          row.state !== "closed" && row.state !== "withdrawn" && h(Button, { size: "sm", disabled: busy, onClick: () => onAct({ action: "close", keys: [row.itemKey], reason: CLOSE_REASON }, `Closed “${row.title}”`) }, "Close"),
          open && h(Button, { size: "sm", variant: "ghost", "aria-pressed": selected, onClick: () => onSelect("one") }, selected ? "Selected" : "Select"),
          open && similar > 1 && h(Button, { size: "sm", variant: "ghost", onClick: () => onSelect("similar") }, `Select ${similar} alike`))));
  }

  function DecisionInbox(): ReactElement {
    const [snapshot, setSnapshot] = useState(remembered);
    const [error, setError] = useState<Error | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [outcome, setOutcome] = useState<Outcome | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("open");
    const [currentKey, setCurrentKey] = useState<string | null>(null);
    const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
    const reading = useRef<AbortController | null>(null);
    const acting = useRef<AbortController | null>(null);
    const root = useRef<HTMLDivElement>(null);
    const refocus = useRef(false);

    async function load(): Promise<void> {
      if (reading.current) return;
      const abort = reading.current = new AbortController();
      setLoading(true);
      try {
        const next = await readQueue(host, viewer(), abort.signal);
        if (abort.signal.aborted) return;
        remember(next); setSnapshot(next); setError(null);
      } catch (e) { if (!abort.signal.aborted) setError(asError(e)); }
      finally { if (reading.current === abort) { reading.current = null; if (!abort.signal.aborted) { setLoading(false); setNow(Date.now()); } } }
    }
    async function act(request: QueueActRequest, done: string): Promise<void> {
      if (acting.current) return;
      const abort = acting.current = new AbortController();
      setBusy(true); setOutcome(null);
      try {
        const results = await actOnQueue(host, viewer(), request, abort.signal);
        if (abort.signal.aborted) return;
        if (request.action !== "seen") setOutcome(outcomeOf(results, done));
        setSelected(new Set());
        refocus.current = true;
        await load();
      } catch (e) { if (!abort.signal.aborted) setOutcome({ tone: "danger", text: asError(e).message }); }
      finally { if (acting.current === abort) { acting.current = null; if (!abort.signal.aborted) setBusy(false); } }
    }
    useEffect(() => {
      void load();
      const timer = setInterval(() => { if (!document.hidden && !acting.current) void load(); }, REFRESH_MS);
      return () => { clearInterval(timer); reading.current?.abort(); reading.current = null; acting.current?.abort(); acting.current = null; };
    }, []);

    const rows = snapshot?.rows ?? [];
    const shown = rows.filter(row => matchesQueueRow(row, query) && (filter === "open" ? isOpen(row) : filter === "needs-you" ? row.state === "needs-you" : !isOpen(row)));
    const current = shown.find(row => row.itemKey === currentKey) ?? shown[0];
    // After an action the answered row leaves the list: the keyboard goes on from the row now in its place.
    useEffect(() => {
      if (!refocus.current || busy || loading) return;
      refocus.current = false;
      root.current?.querySelector<HTMLElement>("[data-inbox-row][data-current]")?.focus();
    }, [busy, loading, current?.itemKey]);

    function move(step: number) {
      const index = current ? shown.indexOf(current) : -1;
      const next = shown[Math.min(shown.length - 1, Math.max(0, index + step))];
      if (!next) return;
      setCurrentKey(next.itemKey);
      root.current?.querySelector<HTMLElement>(`[data-inbox-row="${CSS.escape(next.itemKey)}"]`)?.focus();
    }
    function select(row: QueueRow, keys: "one" | "similar") {
      const next = new Set(selected);
      if (keys === "similar") for (const other of similarRows(row, rows)) next.add(other.itemKey);
      else if (!next.delete(row.itemKey)) next.add(row.itemKey);
      setSelected(next);
    }
    /** Keys act on the focused card only, never while typing in a field or pressing one of its buttons. */
    function onKeyDown(event: { key: string; target: EventTarget | null; altKey: boolean; ctrlKey: boolean; metaKey: boolean; preventDefault(): void }) {
      const card = event.target instanceof HTMLElement && event.target.matches("[data-inbox-row]") ? event.target : null;
      if (!card || event.altKey || event.ctrlKey || event.metaKey) return;
      const row = shown.find(candidate => candidate.itemKey === card.getAttribute("data-inbox-row"));
      if (!row) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); move(event.key === "ArrowDown" ? 1 : -1); return; }
      if (busy || !isOpen(row)) return;
      if (event.key === " ") { event.preventDefault(); select(row, "one"); return; }
      const recommended = recommendedOption(row);
      // A bare accept confirms a provisional row's own answer, which need not be the recommendation.
      if (event.key === "Enter" && row.state === "provisional") { event.preventDefault(); void act({ action: "accept", keys: [row.itemKey] }, `Confirmed “${row.title}”${row.answer ? `: ${row.answer}` : ""}`); return; }
      if (event.key === "Enter" && recommended) { event.preventDefault(); void act({ action: "accept", keys: [row.itemKey] }, `Answered “${row.title}” with ${recommended.letter}`); return; }
      const option = event.key.length === 1 ? list(row.options).find(candidate => candidate.letter.toLowerCase() === event.key.toLowerCase()) : undefined;
      if (option) { event.preventDefault(); void act(option === recommended && row.state !== "provisional" ? { action: "accept", keys: [row.itemKey] } : { action: "answer", keys: [row.itemKey], option: option.letter }, `Answered “${row.title}” with ${option.letter}`); }
    }

    if (error instanceof OutdatedHelper) return h("div", { className: "el-inbox" }, h(EmptyState, { title: "Managed Tools needs updating",
      description: "The helper on this machine is from before Buzz could read the decision queue. Update managed Tools, then check again.",
      action: h(Button, { onClick: () => void load() }, "Check again") }));

    const needsYou = snapshot?.counts["needs-you"] ?? 0;
    const provisional = snapshot?.counts.provisional ?? 0;
    const oldest = rows.filter(row => row.state === "needs-you").sort((a, b) => parseTime(a.askedAt) - parseTime(b.askedAt))[0];
    const events = snapshot?.since.events ?? [];
    const chosen = rows.filter(row => selected.has(row.itemKey));

    return h("div", { className: "el-inbox", ref: root, onKeyDown },
      snapshot && h("p", { role: "status" }, [`${count(needsYou, "decision")} waiting on you`, provisional > 0 && `${provisional.toLocaleString()} going ahead provisionally`,
        oldest && `oldest waiting ${waited(oldest, now)}`].filter(Boolean).join(" · ")),
      !snapshot && loading && h("p", { role: "status" }, "Reading the queue…"),
      error && h(Notice, { title: error instanceof QueueUnreadable ? "The decision queue could not be read from this machine" : "The decision queue could not be read", tone: "warning" },
        h("p", null, error.message), snapshot && h("p", null, "Showing the last queue read.")),
      outcome && h(Notice, { title: outcome.tone === "danger" ? "That did not go through" : "Done", tone: outcome.tone }, h("p", null, outcome.text)),
      snapshot && events.length > 0 && h("section", { className: "el-inbox-since", "aria-label": "Since you last looked" },
        h("h2", null, "Since you last looked ", h("span", { className: "el-inbox-facts" }, snapshot.since.seenAt ? relativeTime(snapshot.since.seenAt, now) : "first visit")),
        h("ul", null, events.slice(0, SINCE_SHOWN).map((event, index) => h("li", { key: `${event.itemKey}:${event.at}:${index}` },
          h("strong", null, event.title), " ", eventText(event), h("span", { className: "el-inbox-facts" }, ` · ${relativeTime(event.at, now)}`)))),
        h("div", { className: "el-inbox-actions" },
          events.length > SINCE_SHOWN && h("span", { className: "el-inbox-facts" }, `and ${count(events.length - SINCE_SHOWN, "more change")}`),
          h(Button, { size: "sm", disabled: busy, onClick: () => void act({ action: "seen", keys: [] }, "Marked as seen") }, "Mark all as seen"))),
      snapshot && h("div", { className: "el-inbox-tools" },
        h("div", { className: "el-inbox-search" }, h(SearchField, { value: query, onValueChange: setQuery, label: "Search the queue", placeholder: "Search the queue" })),
        h("div", { className: "el-inbox-filter" }, h(Tabs, { label: "Show", value: filter, onValueChange: value => setFilter(value === "needs-you" || value === "settled" ? value : "open"),
          // The helper lists open rows; settled ones are offered only when a reply carries some.
          items: [{ value: "open", label: "Open" }, { value: "needs-you", label: "Needs you" }, ...(rows.some(row => !isOpen(row)) ? [{ value: "settled", label: "Recently settled" }] : [])] })),
        h(Button, { loading, onClick: () => void load() }, "Refresh")),
      chosen.length > 0 && h("div", { className: "el-inbox-batch", role: "group", "aria-label": "Selected rows" },
        h("span", null, `${count(chosen.length, "row")} selected`),
        h(Button, { variant: "prominent", disabled: busy, onClick: () => void act({ action: "close", keys: chosen.map(row => row.itemKey), reason: CLOSE_REASON }, `Closed ${count(chosen.length, "row")}`) }, `Close ${chosen.length} selected`),
        h(Button, { variant: "ghost", onClick: () => setSelected(new Set()) }, "Clear selection")),
      snapshot && !rows.some(isOpen) && filter !== "settled" && h(EmptyState, { title: "Nothing is waiting on you",
        description: "Questions and loose ends from every agent tab appear here, each with a recommendation and what answering it unblocks." }),
      snapshot && rows.some(isOpen) && !shown.length && h("p", { role: "status" }, "No rows match."),
      shown.length > 0 && h("p", { className: "el-inbox-facts el-inbox-keys" }, "Enter accepts the recommendation, or confirms a provisional answer · a letter picks that option · Space selects · ↑ ↓ move"),
      shown.length > 0 && h("div", { className: "el-inbox-list", role: "list" }, shown.map(row => h("div", { role: "listitem", key: row.itemKey },
        h(Card, { row, now, busy, current: row === current, selected: selected.has(row.itemKey), similar: similarRows(row, rows).length,
          onCurrent: () => setCurrentKey(row.itemKey), onAct: (request, done) => void act(request, done), onSelect: keys => select(row, keys) })))));
  }

  return { DecisionInbox, InboxBadge };
}
