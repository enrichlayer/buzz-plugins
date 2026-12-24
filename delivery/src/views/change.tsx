// One change: where it is in the fixed stages, then everything the ledger recorded, grouped by revision and batch attempt.
import type { ComponentType, ReactNode } from "react";
import { readChange } from "../client";
import type { ChangeDetail, JourneyEvent, SourceState } from "../contract";
import { DEPLOY_LABEL, duration } from "../format";
import { DEPLOY_GLYPH, type GlyphName, type Go, type Runtime, type Tone } from "../parts";
import { ROOT } from "../styles";

/** `revision` changes when the summary does: read the change again then. */
export type ChangeViewProps = Readonly<{ id: string; now: number; go: Go; back: () => void; revision: string }>;

const C = `${ROOT}-change`;
const line = "1px solid var(--border-standard,#e8e8e8)";
export const CSS = `
.${C}{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-5,1.25rem)}
.${C}-head{display:grid;grid-template-columns:minmax(0,1fr);justify-items:start;gap:var(--space-2,.5rem)}
.${C}-head .${C}-title:focus-visible{outline:none}
.${C}-title{overflow-wrap:anywhere;text-wrap:pretty}
.${C}-facts{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-1,.25rem) var(--space-4,1rem);color:var(--text-subtle,#525252)}
.${C}-facts a{text-decoration:underline;text-underline-offset:.2em}
.${C}-stages{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:${line};border-radius:var(--radius-container,1rem);overflow:clip}
.${C}-stage{display:grid;grid-template-columns:1rem minmax(0,1fr);align-content:start;gap:var(--space-half,.125rem) var(--space-2,.5rem);min-width:0;padding:var(--space-3,.75rem) var(--space-4,1rem);overflow-wrap:anywhere}
.${C}-stage+.${C}-stage{border-inline-start:${line}}
.${C}-stage[aria-current]{background:var(--surface-inset,#f5f5f6)}
.${C}-stage>div{min-width:0}
.${C}-events{display:grid;gap:var(--space-2,.5rem)}
.${C}-event{display:grid;gap:var(--space-half,.125rem);min-width:0;color:var(--text-subtle,#525252);font-size:var(--text-caption,.75rem);line-height:var(--text-caption--line-height,1.3333);overflow-wrap:anywhere}
.${C}-event-line{display:flex;flex-wrap:wrap;gap:0 var(--space-3,.75rem);font-variant-numeric:tabular-nums}
.${C}-event-name{color:var(--text-standard,#0f0f0f)}
@container (max-width:44rem){
.${C}-stages{grid-template-columns:minmax(0,1fr)}
.${C}-stage{padding:var(--space-2,.5rem) var(--space-3,.75rem)}
.${C}-stage+.${C}-stage{border-inline-start:0;border-block-start:${line}}
}
`;

const words = (raw: string) => { const text = raw.replace(/[-_:]+/g, " ").trim(); return text.charAt(0).toUpperCase() + text.slice(1); };
/** "claude:opus" is "Claude Opus", "owner:yury" is "Yury (owner)", a routed model is its own name. Unknown forms stay as they are. */
export function reviewerName(raw: string): string {
  const at = raw.indexOf(":");
  if (at < 1 || at === raw.length - 1) return raw;
  const kind = raw.slice(0, at), name = raw.slice(at + 1);
  if (kind === "owner") return `${words(name)} (owner)`;
  if (kind === "superseded-by") return `Superseded by ${name}`;
  if (name.includes("/")) return name.slice(name.lastIndexOf("/") + 1) || raw;
  return `${words(kind)} ${words(name)}`;
}
const verdictName = (raw: string | null) => raw === null ? "Reviewed, verdict not recorded" : raw === "approve" ? "Approved" : raw === "request-changes" ? "Changes requested" : words(raw);
const EVENT: Readonly<Record<JourneyEvent["kind"], string>> = {
  created: "Written", amended: "Amended", restacked: "Restacked", "review-requested": "Review requested", reviewed: "Reviewed",
  batched: "Added to the batch", ejected: "Returned from the batch", merged: "Landed on main",
};
const times = (count: number) => `${count} ${count === 1 ? "time" : "times"}`;
const web = (url: string | null) => url !== null && URL.canParse(url) && new URL(url).protocol === "https:" ? url : null;

/** A revision with its reviews, or one batch attempt. A batch can return a change twice: both stay with that attempt. */
type Step = { key: number; revision: number; batchId: string | null; events: JourneyEvent[] };
export function stepsOf(events: readonly JourneyEvent[]): Step[] {
  const steps: Step[] = [], batches = new Map<string, Step>();
  let revision = 0, review: Step | null = null;
  const open = (event: JourneyEvent, batchId: string | null): Step => {
    const step = { key: event.sequence, revision, batchId, events: [] };
    steps.push(step);
    return step;
  };
  for (const event of [...events].sort((a, b) => a.sequence - b.sequence)) {
    if (event.kind === "batched" || event.kind === "ejected" || event.kind === "merged") {
      review = null;
      const step = (event.batchId ? batches.get(event.batchId) : undefined) ?? open(event, event.batchId);
      if (event.batchId) batches.set(event.batchId, step);
      step.events.push(event);
      continue;
    }
    const written = event.kind === "created" || event.kind === "amended" || event.kind === "restacked";
    if (written) revision += 1;
    if (written || !review) review = open(event, null);
    review.events.push(event);
  }
  return steps.reverse();
}
const isAttempt = (step: Step) => step.events.some((event) => event.kind === "batched" || event.kind === "ejected" || event.kind === "merged");

type Stage = { name: string; status: "done" | "current" | "returned" | "waiting" | "unknown"; words: string; mark: readonly [GlyphName, Tone]; at?: string | null; note?: ReactNode };

export function createChangeView(rt: Runtime): ComponentType<ChangeViewProps> {
  const { React, parts } = rt;
  const { useEffect, useRef, useState } = React;
  const Reviewer = ({ raw }: { raw: string }) => <span title={raw}>{reviewerName(raw)}</span>;

  function stagesOf({ change, events, deploy }: ChangeDetail, deploys: SourceState | undefined): Stage[] {
    const { state } = change;
    const merged = events.reduce<JourneyEvent | null>((last, event) => event.kind === "merged" && (!last || event.sequence > last.sequence) ? event : last, null);
    const landed = state === "landed" || change.mergedAt !== null || merged !== null;
    const returns = Math.max(change.returns, events.filter((event) => event.kind === "ejected").length);
    const mergeSha = change.mergeSha ?? merged?.mergeSha ?? null;
    const done = ["check", "success"] as const, idle = ["ring", "neutral"] as const, now = ["half", "progress"] as const, returned = ["return", "danger"] as const;
    const none = (name: string): Stage => ({ name, status: "waiting", words: "Not reached", mark: idle });
    // Landing proves neither an approval nor a batch: each is claimed only from its own record.
    // Later events undo earlier ones: a new diff or verdict replaces an approval (a restack keeps the diff), a return ends a batch.
    const latest = (...kinds: JourneyEvent["kind"][]) => events.reduce<JourneyEvent | null>((last, event) => kinds.includes(event.kind) && (!last || event.sequence > last.sequence) ? event : last, null);
    const approved = change.approvedAt !== null || latest("created", "amended", "reviewed")?.verdict === "approve";
    const inBatch = change.batchId !== null || Boolean(merged?.batchId) || latest("batched", "ejected")?.kind === "batched";
    const by = change.reviewer ? <Reviewer raw={change.reviewer} /> : undefined;
    const written: Stage = state === "working" && !landed ? { name: "Written", status: "current", words: "In progress", mark: now, at: change.createdAt } : { name: "Written", status: "done", words: "Done", mark: done, at: change.createdAt };
    const reviewed: Stage = landed && !approved ? { name: "Reviewed", status: "unknown", words: "No approval recorded", mark: idle, note: by }
      : landed || state === "approved" || state === "batched" ? { name: "Reviewed", status: "done", words: "Approved", mark: done, at: change.approvedAt, note: by }
      : state === "review" ? { name: "Reviewed", status: "current", words: "Waiting for a verdict", mark: now, note: by }
      : state === "changes" ? { name: "Reviewed", status: "returned", words: "Changes requested", mark: returned, note: by } : none("Reviewed");
    const batched: Stage = landed && !inBatch ? { name: "Batched", status: "unknown", words: "No batch recorded", mark: idle }
      : landed ? { name: "Batched", status: "done", words: "Done", mark: done, note: returns ? `Returned ${times(returns)} before landing` : undefined }
      : state === "batched" ? { name: "Batched", status: "current", words: "In a batch now", mark: now, note: returns ? `Returned ${times(returns)} before` : undefined }
      : returns ? { name: "Batched", status: "returned", words: `Returned ${times(returns)}`, mark: returned, at: change.lastReturn?.at, note: state === "approved" ? "Waiting for another batch" : undefined }
      : state === "approved" ? { name: "Batched", status: "current", words: "Waiting for a batch", mark: now } : none("Batched");
    const onMain: Stage = landed ? { name: "Landed", status: "done", words: "On main", mark: done, at: change.mergedAt ?? merged?.at, note: mergeSha ? <parts.Sha sha={mergeSha} /> : undefined } : none("Landed");
    const deployed: Stage = !landed ? none("Deployed")
      : deploy ? { name: "Deployed", status: deploy.state === "done" || deploy.state === "superseded" ? "done" : deploy.state === "failed" ? "returned" : "current", words: deploy.state === "done" ? "Done" : DEPLOY_LABEL[deploy.state], mark: DEPLOY_GLYPH[deploy.state], at: deploy.finishedAt ?? deploy.startedAt ?? deploy.observedAt }
      : { name: "Deployed", status: "unknown", words: deploys?.status === "ok" ? "No deploy recorded" : "Unknown", mark: idle };
    return [written, reviewed, batched, onMain, deployed];
  }

  function Stages({ stages, now }: { stages: Stage[]; now: number }) {
    // The furthest stage that needs something is where the change is.
    const at = stages.findIndex((stage) => stage.status === "current" || stage.status === "returned");
    return <ol className={`${C}-stages`} aria-label="Stages">{stages.map(({ name, words: text, mark, at: time, note }, index) =>
      <li key={name} className={`${C}-stage`} aria-current={index === at ? "step" : undefined}><parts.Glyph name={mark[0]} tone={mark[1]} />
        <div><h3>{name}</h3><p className={`${ROOT}-subtle`}>{text}</p>
          {time ? <p className={`${ROOT}-meta`}><parts.Time iso={time} now={now} sentence /></p> : null}
          {note ? <p className={`${ROOT}-meta`}>{note}</p> : null}</div></li>)}</ol>;
  }

  function EventLine({ event, now, reason }: { event: JourneyEvent; now: number; reason: boolean }) {
    const url = web(event.url);
    return <li className={`${C}-event`}>
      <div className={`${C}-event-line`}>
        <span className={`${C}-event-name`} title={event.verdict ?? undefined}>{event.kind === "reviewed" ? verdictName(event.verdict) : EVENT[event.kind]}</span>
        <parts.Time iso={event.at} now={now} sentence />
        {event.reviewer ? <Reviewer raw={event.reviewer} /> : null}
        {event.headSha ? <parts.Sha sha={event.headSha} /> : null}{event.mergeSha ? <parts.Sha sha={event.mergeSha} /> : null}
        <span title={event.actor}>By {words(event.actor).toLowerCase()}</span>
        {url ? <a href={url} target="_blank" rel="noreferrer">Open in Control Panel</a> : null}
      </div>
      {reason && event.reason ? <parts.Reason reason={event.reason} /> : null}
    </li>;
  }

  function StepRow({ step, latest, now }: { step: Step; latest: boolean; now: number }) {
    const events = [...step.events].reverse(), first = step.events[0], last = events[0];
    let title: ReactNode, mark: readonly [GlyphName, Tone], meta: ReactNode, shown: JourneyEvent | undefined;
    if (isAttempt(step)) {
      const start = step.events.find((event) => event.kind === "batched"), merge = events.find((event) => event.kind === "merged");
      const returned = events.filter((event) => event.kind === "ejected");
      shown = merge ? undefined : returned.find((event) => event.reason);
      const end = merge ?? returned[returned.length - 1];
      title = merge ? "Batch landed" : returned.length ? `Returned from a batch${returned.length > 1 ? ` ${times(returned.length)}` : ""}` : latest ? "In a batch" : "Batch ended without a recorded outcome";
      mark = merge ? ["commit", "success"] : returned.length ? ["return", "danger"] : ["half", "progress"];
      meta = <><span>{step.batchId ? `Batch ${step.batchId}` : "Batch not recorded"}</span>
        {merge?.mergeSha ? <parts.Sha sha={merge.mergeSha} /> : null}
        {start && end ? <span>{merge ? "Landed" : "Returned"} after {duration(start.at, end.at)}</span> : null}</>;
    } else {
      const verdict = events.find((event) => event.kind === "reviewed"), asked = events.find((event) => event.kind === "review-requested");
      const head = step.events.find((event) => event.headSha)?.headSha;
      const again = first.kind === "review-requested" || first.kind === "reviewed";
      const name = `${step.revision ? `Revision ${step.revision}` : "Change"}${again && step.revision ? ", reviewed again" : ""}`;
      title = <>{name}: {verdict ? <span title={verdict.verdict ?? undefined}>{verdictName(verdict.verdict).toLowerCase()}</span> : asked ? latest ? "waiting for a verdict" : "no verdict recorded" : "no review requested"}</>;
      mark = verdict?.verdict === "approve" ? ["check", "success"] : verdict?.verdict === "request-changes" ? ["cross", "danger"] : asked && latest ? ["dot", "progress"] : ["ring", "neutral"];
      meta = <>{verdict?.reviewer ? <Reviewer raw={verdict.reviewer} /> : null}{head ? <parts.Sha sha={head} /> : null}
        {asked && verdict && verdict.sequence > asked.sequence && duration(asked.at, verdict.at) !== "0s" ? <span>Reviewed in {duration(asked.at, verdict.at)}</span> : null}</>;
    }
    return <parts.Row glyph={<parts.Glyph name={mark[0]} tone={mark[1]} />} title={title} meta={meta} end={<parts.Time iso={last.at} now={now} sentence />}>
      {shown?.reason ? <parts.Reason reason={shown.reason} /> : null}
      <details><summary>{events.length} {events.length === 1 ? "event" : "events"}</summary><ol className={`${C}-events`}>{events.map((event) => <EventLine key={event.sequence} event={event} now={now} reason={event !== shown} />)}</ol></details>
    </parts.Row>;
  }

  return function ChangeView({ id, now, go, back, revision }) {
    const [detail, setDetail] = useState<ChangeDetail | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const title = useRef<HTMLHeadingElement>(null);
    const focused = useRef<Element | null>(null);
    const turn = useRef({ sent: 0, shown: 0 });
    useEffect(() => { focused.current = document.activeElement; }, []);
    useEffect(() => {
      // Answers can arrive out of order: only a later request's answer replaces what is shown.
      const mine = ++turn.current.sent;
      const take = (apply: () => void) => { if (mine > turn.current.shown) { turn.current.shown = mine; apply(); } };
      readChange(rt.host, id).then(
        (next) => take(() => { setDetail(next); setError(null); }),
        (failure: unknown) => take(() => setError(failure instanceof Error ? failure.message : "This change couldn't be read.")));
    }, [id, revision, attempt]);
    const loaded = detail !== null;
    // Not if the person moved on while it loaded. Hiding the list they came from can leave focus on the body.
    useEffect(() => { if (loaded && (document.activeElement === focused.current || document.activeElement === document.body)) title.current?.focus({ preventScroll: true }); }, [loaded]);

    // The page already shows the summary's own error: do not say the same thing twice.
    const failed = error ? <div className={`${ROOT}-notice`} role="alert"><p>{error === rt.store.snapshot().error ? "This change couldn't be read." : error}</p>{detail ? <p className={`${ROOT}-meta`}>What you see below is from the last successful read and may be out of date.</p> : null}<div><parts.Button onClick={() => setAttempt((n) => n + 1)}>Try again</parts.Button></div></div> : null;
    const goBack = <parts.Button onClick={back}>Back</parts.Button>;
    if (!detail) return <div className={C}><div className={`${C}-head`}>{goBack}</div>{failed ?? <parts.Skeleton />}</div>;

    const { change, siblings, deploy } = detail, sources = rt.store.snapshot().data?.sources, url = web(change.url);
    const steps = stepsOf(detail.events), attempts = steps.filter(isAttempt).length;
    const stages = stagesOf(detail, sources?.deploys), landed = stages[3].status === "done";
    return <div className={C}>
      <div className={`${C}-head`}>{goBack}
        <h2 ref={title} tabIndex={-1} className={`${C}-title`}>{change.title ?? change.issueId}</h2>
        <div className={`${C}-facts`}><parts.StateMark state={change.state} /><parts.IssueLink id={change.issueId} />
          <span>Change <span className={`${ROOT}-mono`} title={change.changeId}>{change.changeId.slice(0, 8)}</span></span>
          <span>Head <parts.Sha sha={change.headSha} /></span><span>Updated <parts.Time iso={change.updatedAt} now={now} sentence /></span>
          {url ? <a href={url} target="_blank" rel="noreferrer">Open in Control Panel</a> : null}</div>
      </div>
      {failed}
      {sources ? <parts.SourceNote source={sources.ledger} what="The change ledger" now={now} /> : null}
      <Stages stages={stages} now={now} />
      {landed && !deploy && sources ? <parts.SourceNote source={sources.deploys} what="Deploys" now={now} /> : null}
      {deploy?.state === "failed" && deploy.detail ? <parts.Section title="Why the deploy failed"><pre className={`${ROOT}-detail`} tabIndex={0}>{deploy.detail}</pre></parts.Section> : null}
      {siblings.length ? <parts.Section title="Also in this batch" count={siblings.length} aside={change.batchId ? `Batch ${change.batchId}` : undefined}>
        <parts.Group>{siblings.map((sibling) => <parts.ChangeItem key={sibling.changeId} change={sibling} now={now} go={go} reason={false} />)}</parts.Group></parts.Section> : null}
      <parts.Section title="History" aside={detail.events.length ? `Newest first, ${detail.events.length} ${detail.events.length === 1 ? "event" : "events"}${attempts ? `, ${attempts} batch ${attempts === 1 ? "attempt" : "attempts"}` : ""}` : undefined}>
        {steps.length ? <parts.Group>{steps.map((step, index) => <StepRow key={step.key} step={step} latest={index === 0} now={now} />)}</parts.Group> : <parts.Empty>No events are recorded for this change.</parts.Empty>}
      </parts.Section>
    </div>;
  };
}
