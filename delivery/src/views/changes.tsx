// Every change, filtered by state or found by issue, change id or sha. An issue's own changes are set out to compare.
import { readChanges } from "../client";
import type { ChangeRow, ChangeState } from "../contract";
import { STATE_LABEL } from "../format";
import { type Go, type Runtime, STATE_GLYPH, type SummaryView } from "../parts";
import { ROOT } from "../styles";
import { reviewerName } from "./change";

const C = `${ROOT}-changes`;
export const CSS = `
.${C}{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-4,1rem)}
.${C}-search{max-width:28rem}
.${C}-input{width:100%;min-height:var(--space-8,2rem);padding:0 var(--space-4,1rem);border:1px solid var(--border-prominent,#c4c4c4);border-radius:var(--radius-pill,9999px);background:transparent;color:inherit;font:inherit}
.${C}-input:focus-visible{outline:2px solid var(--border-focus,#0f0f0f);outline-offset:2px}
.${C}-filters{display:flex;flex-wrap:wrap;gap:var(--space-1,.25rem)}
.${C}-list{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-2,.5rem)}
.${C}-status{padding-inline:calc(var(--space-4,1rem) + 1px)}
@container (max-width:34rem){.${C}-status{padding-inline:calc(var(--space-3,.75rem) + 1px)}}
.${C}-more{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:var(--space-2,.5rem)}
.${C}-none{display:grid;justify-items:center;gap:var(--space-3,.75rem)}
`;

type Filter = ChangeState | "all";
const STATES: readonly ChangeState[] = ["working", "review", "changes", "approved", "batched", "landed"];
const TYPING_MS = 300;
const ISSUE = /^[A-Z]+-\d+$/;
/** What is asked for: a bare number is a DEV issue (longer ones are a sha), ids and shas are lower case. */
export function searchOf(text: string): string {
  const value = text.trim().slice(0, 80);
  if (/^\d{1,6}$/.test(value)) return `DEV-${value}`;
  if (/^[a-z]+-\d+$/i.test(value)) return value.toUpperCase();
  return /^dev-?$/i.test(value) ? "" : value.toLowerCase();
}
type List = { key: string; changes: ChangeRow[]; nextBefore: string | null; pages: number };
const append = (first: readonly ChangeRow[], rest: readonly ChangeRow[]) => {
  const seen = new Set(first.map((row) => row.changeId));
  return [...first, ...rest.filter((row) => !seen.has(row.changeId))];
};
const messageOf = (failure: unknown) => failure instanceof Error ? failure.message : "The changes couldn't be read.";
const countOf = (count: number) => `${count} ${count === 1 ? "change" : "changes"}`;

export function createChangesView(rt: Runtime): SummaryView {
  const { React, ui, parts } = rt;
  const { useEffect, useRef, useState } = React;
  // Opening a change unmounts this view: what was on screen is kept here for the way back.
  const kept: { filter: Filter; text: string; list: List | null; opened: string | null } = { filter: "all", text: "", list: null, opened: null };

  /** One of an issue's changes. They share a title, so what differs leads. */
  function IssueChange({ change, now, go }: { change: ChangeRow; now: number; go: Go }) {
    return <parts.Row glyph={<parts.Glyph name={STATE_GLYPH[change.state][0]} tone={STATE_GLYPH[change.state][1]} />}
      title={<parts.ChangeLink id={change.changeId} go={go} title={change.changeId}>{STATE_LABEL[change.state]}, change {change.changeId.slice(0, 8)}</parts.ChangeLink>}
      meta={<><parts.Sha sha={change.mergeSha ?? change.headSha} />
        {change.reviewer ? <span title={change.reviewer}>{reviewerName(change.reviewer)}</span> : <span>No reviewer recorded</span>}
        {change.createdAt ? <span>Written <parts.Time iso={change.createdAt} now={now} sentence /></span> : null}
        {change.mergedAt ? <span>Landed <parts.Time iso={change.mergedAt} now={now} sentence /></span> : change.approvedAt ? <span>Approved <parts.Time iso={change.approvedAt} now={now} sentence /></span> : null}
        {change.batchId ? <span>Batch {change.batchId}</span> : null}
        {change.returns ? <span>Returned {change.returns} {change.returns === 1 ? "time" : "times"}</span> : null}</>}
      end={<span>Updated <parts.Time iso={change.updatedAt} now={now} sentence /></span>}>
      {change.lastReturn && change.state !== "landed" ? <parts.Reason reason={change.lastReturn.reason} /> : null}
    </parts.Row>;
  }

  return function ChangesView({ data, now, go }) {
    const [filter, setFilter] = useState<Filter>(kept.filter);
    const [text, setText] = useState(kept.text);
    const [q, setQ] = useState(() => searchOf(kept.text));
    const [list, setList] = useState<List | null>(kept.list);
    const [error, setError] = useState<{ key: string; message: string } | null>(null);
    const [more, setMore] = useState<{ key: string; error: string | null } | null>(null);
    const [attempt, setAttempt] = useState(0);
    const root = useRef<HTMLDivElement>(null);
    const key = `${filter} ${q}`;
    const current = useRef(key);
    current.current = key;
    const turn = useRef({ sent: 0, shown: 0 });
    const query = { ...(filter === "all" ? {} : { state: filter }), ...(q ? { q } : {}) };
    useEffect(() => { kept.filter = filter; kept.text = text; kept.list = list; }, [filter, text, list]);
    useEffect(() => { const timer = setTimeout(() => setQ(searchOf(text)), TYPING_MS); return () => clearTimeout(timer); }, [text]);
    useEffect(() => {
      // Only an answer for what is asked now, and later than the one shown, is drawn.
      const mine = ++turn.current.sent;
      const take = (apply: () => void) => { if (current.current === key && mine > turn.current.shown) { turn.current.shown = mine; apply(); } };
      readChanges(rt.host, query).then((page) => take(() => {
        setError(null);
        setList((old) => old?.key === key && old.pages > 1 ? { ...old, changes: append(page.changes, old.changes) } : { key, changes: page.changes, nextBefore: page.nextBefore, pages: 1 });
      }), (failure: unknown) => take(() => setError({ key, message: messageOf(failure) })));
    }, [key, data.cursor, attempt]);
    const focusRow = (index: number) => root.current?.querySelectorAll<HTMLElement>(`.${ROOT}-open`)[index]?.focus();
    // Back from a change opened here: its row takes focus again, unless something else has it.
    useEffect(() => {
      const index = kept.list?.changes.findIndex((row) => row.changeId === kept.opened) ?? -1;
      kept.opened = null;
      if (index >= 0 && document.activeElement === document.body) focusRow(index);
    }, []);

    const shown = list?.key === key ? list : null, failure = error?.key === key ? error.message : null;
    const loadingMore = more?.key === key && more.error === null;
    const loadMore = () => {
      if (!shown?.nextBefore || loadingMore) return;
      const from = shown.changes.length, before = shown.nextBefore;
      setMore({ key, error: null });
      readChanges(rt.host, { ...query, before }).then((page) => {
        setMore((old) => old?.key === key ? null : old);
        setList((old) => old?.key === key ? { key, changes: append(old.changes, page.changes), nextBefore: page.nextBefore, pages: old.pages + 1 } : old);
        // The button goes with the last page, and would take focus with it.
        if (!page.nextBefore && current.current === key) requestAnimationFrame(() => { if (document.activeElement === document.body) focusRow(from); });
      }, (failed: unknown) => setMore((old) => old?.key === key ? { key, error: messageOf(failed) } : old));
    };
    const open: Go = { ...go, change(id) { kept.opened = id; go.change(id); } };
    const known = data.sources.ledger.status === "ok";
    const total = STATES.reduce((sum, state) => sum + data.counts[state], 0);
    const search = { "aria-label": "Find changes", placeholder: "Issue, change id or sha", maxLength: 80, value: text };
    const issue = shown && ISSUE.test(q) && shown.changes.length && shown.changes.every((row) => row.issueId === q) ? shown.changes : null;
    const wanted = `${q ? ` for ${q}` : ""}${filter === "all" ? "" : ` with the state “${STATE_LABEL[filter]}”`}`;
    const retry = <div><parts.Button onClick={() => setAttempt((n) => n + 1)}>Try again</parts.Button></div>;

    return <div ref={root} className={C}>
      <div className={`${C}-search`}>{ui ? <ui.Input {...search} onValueChange={setText} /> : <input type="text" className={`${C}-input`} {...search} onChange={(event) => setText(event.target.value)} />}</div>
      <div className={`${C}-filters`} role="group" aria-label="Filter by state">{(["all", ...STATES] as const).map((id) =>
        <parts.Button key={id} chosen={id === filter} onClick={() => setFilter(id)}>{id === "all" ? "All" : STATE_LABEL[id]}{known ? <span className={`${ROOT}-count`}>{id === "all" ? total : data.counts[id]}</span> : null}</parts.Button>)}</div>
      <parts.SourceNote source={data.sources.ledger} what="The change ledger" now={now} />
      {failure ? <div className={`${ROOT}-notice`} role="alert"><p>{failure === rt.store.snapshot().error ? "The changes couldn't be read." : failure}</p>{shown ? <p className={`${ROOT}-meta`}>The list below is from the last successful read and may be out of date.</p> : null}{retry}</div> : null}
      {shown ? <div className={`${C}-list`}>
        <div className={`${ROOT}-meta ${C}-status`} role="status">{shown.changes.length ? `${shown.nextBefore ? `First ${countOf(shown.changes.length)}` : countOf(shown.changes.length)}${wanted}, most recently updated first` : ""}</div>
        {issue ? <parts.Section title={issue[0].title ?? q} aside={<parts.IssueLink id={q} />}><parts.Group>{issue.map((row) => <IssueChange key={row.changeId} change={row} now={now} go={open} />)}</parts.Group></parts.Section>
          : shown.changes.length ? <parts.Group>{shown.changes.map((row) => <parts.ChangeItem key={row.changeId} change={row} now={now} go={open} reason={false} />)}</parts.Group>
          : known ? <div className={`${ROOT}-group ${ROOT}-empty ${C}-none`} role="status"><p>{wanted ? `No changes${wanted}.` : "No changes are recorded yet."}</p>
            {q && filter !== "all" ? <parts.Button onClick={() => setFilter("all")}>Search every state</parts.Button> : q ? <parts.Button onClick={() => { setText(""); setQ(""); }}>Clear search</parts.Button> : null}</div> : null}
        {shown.nextBefore ? <div className={`${C}-more`}><parts.Button onClick={loadMore}>{loadingMore ? "Loading…" : "Load more"}</parts.Button>{more?.key === key && more.error ? <p role="alert">{more.error}</p> : null}</div> : null}
      </div> : failure ? null : <parts.Skeleton rows={8} />}
    </div>;
  };
}
