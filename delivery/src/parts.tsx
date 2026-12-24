// The pieces every view draws with. Views take them from the runtime and add no styles of their own beyond their file.
import type { Context } from "@buzz/author";
import type { ComponentType, ReactNode } from "react";
import type { CommandHost, SummaryStore } from "./client";
import type { ChangeRow, ChangeState, DeliverySummary, Deploy, SourceState } from "./contract";
import { age, ago, DEPLOY_LABEL, fullTime, returnReason, shortSha, STATE_LABEL, issueAddress, pageAddress } from "./format";
import type { PluginUi } from "./standard/host";
import { ROOT } from "./styles";

type ReactApi = Context["react"];
export type Tone = "neutral" | "success" | "danger" | "progress";
export type GlyphName = "dot" | "check" | "cross" | "half" | "ring" | "commit" | "return" | "pause";

/** Where the page is: a tab, or one change opened from it. */
export type View = "commits" | "changes" | "queue" | "deploys";
export type Go = Readonly<{ change(id: string): void; view(view: View, state?: ChangeState): void }>;

export const STATE_GLYPH: Readonly<Record<ChangeState, readonly [GlyphName, Tone]>> = {
  working: ["ring", "neutral"], review: ["dot", "progress"], changes: ["cross", "danger"], approved: ["check", "success"],
  batched: ["half", "progress"], landed: ["commit", "success"],
};
export const DEPLOY_GLYPH: Readonly<Record<Deploy["state"], readonly [GlyphName, Tone]>> = {
  pending: ["ring", "neutral"], claimed: ["half", "progress"], done: ["check", "success"], failed: ["cross", "danger"], superseded: ["check", "neutral"],
};
const CIRCLE = "M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2Z";
const PATHS: Readonly<Record<GlyphName, string>> = {
  ring: CIRCLE, dot: `${CIRCLE}M8 6.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z`, check: `${CIRCLE}M5.5 8.2l1.8 1.8 3.2-3.8`,
  cross: `${CIRCLE}M6 6l4 4M10 6l-4 4`, half: `${CIRCLE}M8 4.8V8l2.2 1.4`, commit: "M8 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM1.5 8H5M11 8h3.5",
  return: "M6 3.5L2.8 6.7 6 9.9M3 6.7h6.5a3.2 3.2 0 0 1 0 6.4H7", pause: `${CIRCLE}M6.5 6v4M9.5 6v4`,
};

export function createParts(React: ReactApi, ui: PluginUi | null) {
  /** A status shape. Always beside its words, so it is hidden from screen readers and never the only signal. */
  function Glyph({ name, tone = "neutral" }: { name: GlyphName; tone?: Tone }) {
    return <svg className={`${ROOT}-glyph`} data-tone={tone} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
  }
  function StateMark({ state }: { state: ChangeState }) {
    const [name, tone] = STATE_GLYPH[state];
    return <span className={`${ROOT}-state`}><Glyph name={name} tone={tone} />{STATE_LABEL[state]}</span>;
  }
  function DeployMark({ deploy }: { deploy: Deploy | null }) {
    if (!deploy) return <span>No deploy recorded</span>;
    const [name, tone] = DEPLOY_GLYPH[deploy.state];
    return <span className={`${ROOT}-state`}><Glyph name={name} tone={tone} />{DEPLOY_LABEL[deploy.state]}</span>;
  }
  const Sha = ({ sha }: { sha: string }) => <span className={`${ROOT}-mono`} title={sha}>{shortSha(sha)}</span>;
  const Time = ({ iso, now, sentence = false }: { iso: string | null; now: number; sentence?: boolean }) =>
    iso ? <time dateTime={iso} title={fullTime(iso)}>{sentence ? ago(iso, now) : age(iso, now)}</time> : <span>{ago(null, now)}</span>;
  const IssueLink = ({ id }: { id: string }) =>
    <a href={issueAddress(id)} target="_blank" rel="noreferrer" title={`Open ${id} in Linear`}>{id}</a>;

  /** A link to a place on this page. A plain click moves there directly; the address works from anywhere in Buzz. */
  const PageLink = ({ to, open, children, ...rest }: { to: Partial<Record<"view" | "change", string>>; open: () => void; children: ReactNode; className?: string; title?: string; "aria-current"?: "page" | undefined }) =>
    <a {...rest} href={pageAddress(to)} onClick={(event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open();
    }}>{children}</a>;
  const ChangeLink = ({ id, go, title, children }: { id: string; go: Go; title?: string; children: ReactNode }) =>
    <PageLink className={`${ROOT}-open`} to={{ change: id }} open={() => go.change(id)} {...(title ? { title } : {})}>{children}</PageLink>;
  /** Buzz's button, or a plain one in its shape on a host without it. `chosen` makes it one of a set of choices. */
  const Button = ({ onClick, children, disabled, chosen }: { onClick: () => void; children: ReactNode; disabled?: boolean; chosen?: boolean }) =>
    ui ? <ui.Button variant={chosen === false ? "ghost" : "subtle"} size="sm" onClick={onClick} disabled={disabled}><span className={`${ROOT}-label`}>{children}{chosen ? <span className={`${ROOT}-sr`}>, selected</span> : null}</span></ui.Button>
      : <button type="button" className={`${ROOT}-tab`} onClick={onClick} disabled={disabled} aria-pressed={chosen}>{children}</button>;

  /** A titled group of rows. `count` sits beside the title; `aside` is a short line after it. */
  function Section({ title, count, aside, children }: { title: string; count?: number; aside?: ReactNode; children: ReactNode }) {
    return <section className={`${ROOT}-section`} aria-label={title}>
      <div className={`${ROOT}-section-head`}><h2>{title}</h2>{count === undefined ? null : <span className={`${ROOT}-count`}>{count}</span>}{aside ? <span className={`${ROOT}-meta`}>{aside}</span> : null}</div>
      {children}
    </section>;
  }
  const Group = ({ children }: { children: ReactNode }) => <ul className={`${ROOT}-group`}>{children}</ul>;
  const Empty = ({ children }: { children: ReactNode }) => <p className={`${ROOT}-group ${ROOT}-empty`}>{children}</p>;
  /** Rows of the final height while the first read runs. */
  const Skeleton = ({ rows = 6 }: { rows?: number }) =>
    <div role="status"><span className={`${ROOT}-sr`}>Loading</span><div className={`${ROOT}-group`} aria-hidden="true">{Array.from({ length: rows }, (_, i) => <div key={i} className={`${ROOT}-skeleton`} />)}</div></div>;
  /** A row: a glyph, a title with a meta line, and what sits at its end (under it when narrow). */
  function Row({ glyph, title, meta, end, children }: { glyph: ReactNode; title: ReactNode; meta?: ReactNode; end?: ReactNode; children?: ReactNode }) {
    return <li className={`${ROOT}-row`}>{glyph}
      <div className={`${ROOT}-row-main`}><div className={`${ROOT}-row-title`}>{title}</div>{meta ? <div className={`${ROOT}-row-meta`}>{meta}</div> : null}{children}</div>
      {end ? <div className={`${ROOT}-row-end`}>{end}</div> : null}</li>;
  }
  /** A source that could not be read: said where its data would be. Nothing when it was read. */
  function SourceNote({ source, what, now }: { source: SourceState; what: string; now: number }) {
    if (source.status === "ok") return null;
    return <div className={`${ROOT}-notice`} role="status"><p>{what} couldn't be read, so this is unknown.{source.observedAt ? ` Last known ${ago(source.observedAt, now)}.` : ""}</p>{source.note ? <p className={`${ROOT}-meta`}>{source.note}</p> : null}</div>;
  }
  /** A return's short reason, with the full text behind a disclosure when it says more. */
  function Reason({ reason }: { reason: string }) {
    const { summary, detail } = returnReason(reason);
    return <div><p className={`${ROOT}-subtle`}>{summary}</p>{detail && detail !== summary ? <details><summary>Full reason</summary><pre className={`${ROOT}-detail`} tabIndex={0}>{detail}</pre></details> : null}</div>;
  }
  /** One change in a list. */
  function ChangeItem({ change, now, go, end, reason = true }: { change: ChangeRow; now: number; go: Go; end?: ReactNode; reason?: boolean }) {
    const [name, tone] = STATE_GLYPH[change.state];
    return <Row glyph={<Glyph name={name} tone={tone} />}
      title={<ChangeLink id={change.changeId} go={go}>{change.title ?? change.issueId}</ChangeLink>}
      meta={<><IssueLink id={change.issueId} /><span>{STATE_LABEL[change.state]}</span><Sha sha={change.mergeSha ?? change.headSha} />{change.returns ? <span>Returned {change.returns} {change.returns === 1 ? "time" : "times"}</span> : null}</>}
      end={end ?? <Time iso={change.updatedAt} now={now} />}>
      {reason && change.lastReturn && change.state !== "landed" ? <Reason reason={change.lastReturn.reason} /> : null}
    </Row>;
  }
  return { Glyph, StateMark, DeployMark, Sha, Time, IssueLink, PageLink, ChangeLink, Button, Section, Group, Empty, Skeleton, Row, SourceNote, Reason, ChangeItem };
}
export type Parts = ReturnType<typeof createParts>;
export type Runtime = Readonly<{ React: ReactApi; ui: PluginUi | null; host: CommandHost; store: SummaryStore; parts: Parts }>;
/** What every summary view gets. */
/** `state`: the filter a link into Changes asks for. */
export type ViewProps = Readonly<{ data: DeliverySummary; now: number; go: Go; state?: ChangeState | undefined }>;
export type SummaryView = ComponentType<ViewProps>;
