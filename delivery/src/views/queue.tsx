// The landing queue: whether landing works right now, what is landing, what waits, and what came back and why.
import type { ReactNode } from "react";
import type { Batch, ChangeRow, DeliverySummary, Lander, Queue } from "../contract";
import { ago, returnReason, STATE_LABEL } from "../format";
import type { GlyphName, Go, Runtime, SummaryView, Tone } from "../parts";
import { ROOT } from "../styles";
import { createChangeLines } from "./commits";

export const CSS = `
.${ROOT}-queue-page{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-5,1.25rem)}
.${ROOT}-queue-more{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2,.5rem) var(--space-3,.75rem)}
.${ROOT}-queue-text{overflow-wrap:anywhere}
.${ROOT} .${ROOT}-queue-changes{display:grid;gap:var(--space-2,.5rem);margin-block:var(--space-1,.25rem)}
.${ROOT}-queue-reasons{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-3,.75rem)}
.${ROOT}-queue-reasons>li{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-1,.25rem)}
`;

const FIRST_WAITING = 5, FIRST_GROUPS = 5, FIRST_RETURNED = 3;
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
/** "check-started" as "Check started". */
const words = (phase: string) => { const text = phase.replace(/[-_]+/g, " ").trim(); return text.charAt(0).toUpperCase() + text.slice(1); };

const LANDER: Readonly<Record<Lander["state"], readonly [string, GlyphName, Tone]>> = {
  running: ["Running", "half", "progress"], idle: ["Idle", "ring", "neutral"], failed: ["Failed", "cross", "danger"],
};
type Status = Readonly<{ text: string; glyph: GlyphName; tone: Tone }>;
/** One sentence from the pause switch and the landers. Either can be unknown on its own, and unknown is never "running". */
function statusOf({ queue, sources }: DeliverySummary, now: number): Status {
  const paused = sources.queueControl.status === "ok" ? queue.paused : null;
  const landers = sources.lander.status === "ok" ? queue.landers : [];
  const running = landers.some((lander) => lander.state === "running"), failed = landers.some((lander) => lander.state === "failed");
  // A turn can die without saying so: the sentence carries how long ago it was last heard from.
  const beats = landers.flatMap((lander) => lander.state === "running" && lander.heartbeatAt ? [lander.heartbeatAt] : []).sort((a, b) => Date.parse(b) - Date.parse(a));
  const heard = beats[0] ? `last heard from ${ago(beats[0], now)}` : "with no heartbeat recorded";
  if (paused) return { text: running ? `Landing is paused, and a turn that had started is still running, ${heard}` : "Landing is paused", glyph: "pause", tone: "neutral" };
  const unsure = paused === null;
  if (!landers.length) return { text: unsure ? "Whether landing is working is unknown" : "Landing isn't paused, but whether it is running is unknown", glyph: "ring", tone: "neutral" };
  const [text, glyph, tone]: readonly [string, GlyphName, Tone] = running && failed ? [`Landing is running, ${heard}, but one lander failed`, "cross", "danger"]
    : failed ? ["Landing failed", "cross", "danger"] : running ? [`Landing is running, ${heard}`, "half", "progress"] : ["Landing is idle", "ring", "neutral"];
  return { text: unsure ? `${text}. Whether it is paused is unknown` : text, glyph, tone };
}

type Returned = Readonly<{ change: ChangeRow; at: string; detail: string }>;
type ReturnGroup = Readonly<{ summary: string; returned: Returned[] }>;
/** Every change in the summary that was returned, newest first, together when the short reason is the same. */
function returnsOf({ queue, commits }: DeliverySummary): ReturnGroup[] {
  const changes = new Map([...commits.flatMap((commit) => commit.changes), ...queue.waiting, ...queue.batches.flatMap((batch) => batch.changes)].map((change) => [change.changeId, change]));
  const groups = new Map<string, Returned[]>();
  const returned = [...changes.values()].flatMap((change) => change.lastReturn ? [{ change, ...change.lastReturn }] : []);
  for (const { change, at, reason } of returned.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    const { summary, detail } = returnReason(reason), group = groups.get(summary);
    if (group) group.push({ change, at, detail });
    else groups.set(summary, [{ change, at, detail }]);
  }
  return [...groups].map(([summary, list]) => ({ summary, returned: list }));
}
/** The distinct full reasons in a group, each with the changes it returned. */
function reasonsOf(returned: readonly Returned[]): [string, ChangeRow[]][] {
  const reasons = new Map<string, ChangeRow[]>();
  for (const { change, detail } of returned) reasons.set(detail, [...(reasons.get(detail) ?? []), change]);
  return [...reasons];
}

export function createQueueView(rt: Runtime): SummaryView {
  const { React, parts } = rt;
  const { useState } = React;
  const { Glyph, Sha, Time, IssueLink, ChangeLink, Button, Section, Group, Empty, Row, SourceNote, ChangeItem } = parts;
  const ChangeLines = createChangeLines(rt);

  function LanderRow({ lander, now }: { lander: Lander; now: number }) {
    const [label, glyph, tone] = LANDER[lander.state], detail = lander.detail?.trim(), first = detail?.split("\n", 1)[0];
    return <Row glyph={<Glyph name={glyph} tone={tone} />} title={lander.id}
      meta={<><span>{label}</span>{lander.phase ? <span title={lander.phase}>{words(lander.phase)}</span> : null}
        {lander.startedAt ? <span>Started <Time iso={lander.startedAt} now={now} sentence /></span> : <span>Start time not recorded</span>}
        {lander.landedThisTurn === null ? null : <span>{lander.landedThisTurn} landed this turn</span>}</>}
      end={lander.heartbeatAt ? <span>Last heartbeat <Time iso={lander.heartbeatAt} now={now} sentence /></span> : <span>No heartbeat recorded</span>}>
      {detail || lander.state === "failed" ? <><p className={`${ROOT}-queue-text`}>{lander.state === "failed" ? "" : "Last finished turn: "}{first || "No reason recorded"}</p>
        {detail && detail !== first ? <details><summary>Full detail</summary><pre className={`${ROOT}-detail`} tabIndex={0}>{detail}</pre></details> : null}</> : null}
    </Row>;
  }
  function LockRow({ lock, listed, now }: { lock: NonNullable<Queue["lock"]>; listed: boolean; now: number }) {
    return <Row glyph={<Glyph name="commit" tone="progress" />} title={lock.batchId ? `Landing batch ${lock.batchId}` : "Landing a batch whose id wasn't recorded"}
      meta={<><span title={lock.phase}>{words(lock.phase)}</span><span>In this phase since <Time iso={lock.phaseAt} now={now} sentence /></span>{lock.issueIds.map((id) => <IssueLink key={id} id={id} />)}</>}
      end={<span>Started <Time iso={lock.acquiredAt} now={now} sentence /></span>}>
      {listed ? null : <p className={`${ROOT}-meta`}>The ledger doesn't list this batch as open.</p>}
    </Row>;
  }
  function BatchRow({ batch, landing, now, go }: { batch: Batch; landing: boolean; now: number; go: Go }) {
    return <Row glyph={<Glyph name={landing ? "commit" : "half"} tone="progress" />} title={`Batch ${batch.batchId}`}
      meta={<>{landing ? <span>Landing now</span> : null}<span>{plural(batch.changes.length, "change")}</span>
        <span>Base {batch.baseSha ? <Sha sha={batch.baseSha} /> : "not recorded"}</span><span>Head {batch.headSha ? <Sha sha={batch.headSha} /> : "not recorded"}</span></>}
      end={<span>Started <Time iso={batch.startedAt} now={now} sentence /></span>}>
      <ChangeLines changes={batch.changes} go={go} />
    </Row>;
  }
  /** Shows the rest of a list, or folds it again. The same button stays, so keyboard focus does too. */
  function More({ total, first, open, setOpen, children }: { total: number; first: number; open: boolean; setOpen: (open: boolean) => void; children?: ReactNode }) {
    if (total <= first && !children) return null;
    return <div className={`${ROOT}-queue-more`}>{total > first ? <Button onClick={() => setOpen(!open)}>{open ? "Show fewer" : `Show ${total - first} more`}</Button> : null}{children}</div>;
  }
  function Waiting({ queue, known, now, go }: { queue: Queue; known: boolean; now: number; go: Go }) {
    const [open, setOpen] = useState(false), { waiting, waitingTotal } = queue;
    if (!known && !waiting.length) return null;
    return <Section title="Approved, not in a batch" count={known ? waitingTotal : undefined} aside={waiting.length ? "Newest approval first, which isn't the landing order. Some belong to issues that already landed." : undefined}>
      {waiting.length ? <Group>{(open ? waiting : waiting.slice(0, FIRST_WAITING)).map((change) => <ChangeItem key={change.changeId} change={change} now={now} go={go} reason={false}
        end={<span>Approved <Time iso={change.approvedAt} now={now} sentence /></span>} />)}</Group>
        : <Empty>{waitingTotal ? "The waiting changes weren't sent" : "No approved changes are waiting"}</Empty>}
      <More total={waiting.length} first={FIRST_WAITING} open={open} setOpen={setOpen}>
        {waitingTotal > waiting.length ? <><Button onClick={() => go.view("changes", "approved")}>See all in Changes</Button>{open ? <span className={`${ROOT}-meta`}>Showing {waiting.length} of {waitingTotal}</span> : null}</> : null}
      </More>
    </Section>;
  }
  function ReturnRow({ group: { summary, returned }, now, go }: { group: ReturnGroup; now: number; go: Go }) {
    const [open, setOpen] = useState(false), reasons = reasonsOf(returned), many = reasons.length > 1;
    return <Row glyph={<Glyph name="return" />} title={summary}
      meta={<><span>{plural(returned.length, "change")}</span>{many ? <span>{reasons.length} different messages</span> : null}</>}
      end={<span>{returned.length > 1 ? "Latest " : ""}<Time iso={returned[0].at} now={now} sentence /></span>}>
      <ul className={`${ROOT}-queue-changes`}>{(open ? returned : returned.slice(0, FIRST_RETURNED)).map(({ change, at }) => <li key={change.changeId}>
        <ChangeLink id={change.changeId} go={go}>{change.title ?? change.issueId}</ChangeLink>
        <div className={`${ROOT}-row-meta`}><IssueLink id={change.issueId} /><span>Returned <Time iso={at} now={now} sentence /></span><span>Now: {STATE_LABEL[change.state].toLowerCase()}</span></div>
      </li>)}</ul>
      <More total={returned.length} first={FIRST_RETURNED} open={open} setOpen={setOpen} />
      {many || (reasons[0][0] && reasons[0][0] !== summary) ? <details><summary>{many ? "Full reasons" : "Full reason"}</summary>
        <ul className={`${ROOT}-queue-reasons`}>{reasons.map(([detail, changes]) => <li key={detail}>
          {many ? <div className={`${ROOT}-row-meta`}>{changes.map((change) => <IssueLink key={change.changeId} id={change.issueId} />)}</div> : null}
          <pre className={`${ROOT}-detail`} tabIndex={0}>{detail || "No reason recorded"}</pre></li>)}</ul></details> : null}
    </Row>;
  }
  function Returns({ data, known, now, go }: { data: DeliverySummary; known: boolean; now: number; go: Go }) {
    const [open, setOpen] = useState(false), groups = returnsOf(data);
    if (!known && !groups.length) return null;
    return <Section title="Recently returned" aside="From the changes in this queue and recent commits">
      {groups.length ? <Group>{(open ? groups : groups.slice(0, FIRST_GROUPS)).map((group) => <ReturnRow key={group.summary} group={group} now={now} go={go} />)}</Group>
        : <Empty>None of these changes has been returned</Empty>}
      <More total={groups.length} first={FIRST_GROUPS} open={open} setOpen={setOpen} />
    </Section>;
  }

  return function QueueView({ data, now, go }) {
    const { queue, sources } = data, status = statusOf(data, now), known = sources.ledger.status === "ok", controlKnown = sources.queueControl.status === "ok";
    const lock = controlKnown ? queue.lock : null, paused = controlKnown && queue.paused;
    const isLanding = (batch: Batch) => lock !== null && batch.batchId === lock.batchId;
    const batches = [...queue.batches].sort((a, b) => Number(isLanding(b)) - Number(isLanding(a)));
    return <div className={`${ROOT}-queue-page`}>
      <Section title="Current state">
        <Group>
          <Row glyph={<Glyph name={status.glyph} tone={status.tone} />} title={status.text}
            meta={paused ? <><span>{queue.pausedBy ? `Paused by ${queue.pausedBy}` : "Who paused it isn't recorded"}</span>{queue.controlUpdatedAt ? <Time iso={queue.controlUpdatedAt} now={now} sentence /> : null}</> : undefined}>
            {paused ? <p className={`${ROOT}-queue-text`}>{queue.pauseReason ?? "No reason recorded"}</p> : null}
          </Row>
          {sources.lander.status === "ok" ? queue.landers.map((lander) => <LanderRow key={lander.id} lander={lander} now={now} />) : null}
          {lock ? <LockRow lock={lock} listed={!known || batches.some(isLanding)} now={now} /> : null}
        </Group>
        <SourceNote source={sources.queueControl} what="The pause switch and the batch being landed" now={now} />
        <SourceNote source={sources.lander} what="The lander" now={now} />
      </Section>
      <SourceNote source={sources.ledger} what="The record of batches and changes" now={now} />
      {known || batches.length ? <Section title="Open batches" count={known ? batches.length : undefined}>
        {batches.length ? <Group>{batches.map((batch) => <BatchRow key={batch.batchId} batch={batch} landing={isLanding(batch)} now={now} go={go} />)}</Group> : <Empty>No open batches</Empty>}
      </Section> : null}
      <Waiting queue={queue} known={known} now={now} go={go} />
      <Returns data={data} known={known} now={now} go={go} />
    </div>;
  };
}
