// Deploys of main, newest first, like GitHub's Actions runs.
import type { ChangeRow, Deploy } from "../contract";
import { DEPLOY_LABEL, deployReport, duration } from "../format";
import { DEPLOY_GLYPH, type Go, type Runtime, type SummaryView } from "../parts";
import { ROOT } from "../styles";
import { createChangeLines } from "./commits";

/** The change lines also need the Commits view's CSS. */
export const CSS = `
.${ROOT}-deploys-page{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-5,1.25rem)}
.${ROOT}-deploys-quiet{font-weight:400;color:var(--text-subtle,#525252)}
.${ROOT}-deploys-skipped{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-3,.75rem)}
`;

/** Newest first, with neighbouring superseded heads together; every other deploy is alone. */
function entriesOf(deploys: readonly Deploy[]): Deploy[][] {
  const entries: Deploy[][] = [];
  for (const deploy of [...deploys].sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))) {
    const last = entries.at(-1);
    if (deploy.state === "superseded" && last?.[0].state === "superseded") last.push(deploy);
    else entries.push([deploy]);
  }
  return entries;
}
/** The state with how long it took or has been going, where those times were recorded. */
function status({ state, observedAt, startedAt, finishedAt }: Deploy, now: number): string {
  const label = DEPLOY_LABEL[state], soFar = new Date(now).toISOString();
  if (state === "pending") return `${label} for ${duration(observedAt, soFar)}`;
  if (state === "claimed" && startedAt) return `${label} for ${duration(startedAt, soFar)}`;
  if ((state === "done" || state === "failed") && startedAt && finishedAt) return `${label} ${state === "done" ? "in" : "after"} ${duration(startedAt, finishedAt)}`;
  return label;
}

export function createDeploysView(rt: Runtime): SummaryView {
  const { React, parts } = rt;
  const { Glyph, Sha, Time, IssueLink, Group, Empty, Row, SourceNote } = parts;
  const ChangeLines = createChangeLines(rt);
  type Carried = readonly ChangeRow[] | undefined;

  function Title({ changes, go }: { changes: Carried; go: Go }) {
    const only = changes?.length === 1 ? changes[0] : null;
    if (only) return <parts.ChangeLink id={only.changeId} go={go}>{only.title ?? only.issueId}</parts.ChangeLink>;
    return <>{changes?.length ? `${changes.length} changes` : "Changes not known"}</>;
  }
  function Detail({ deploy }: { deploy: Deploy }) {
    const detail = deploy.detail?.trim(), failed = deploy.state === "failed";
    if (!detail) return failed ? <p className={`${ROOT}-subtle`}>No reason recorded</p> : null;
    const { reason, bundles } = deployReport(detail);
    return <>
      {failed ? <p>{reason}</p> : null}
      {bundles ? <p className={`${ROOT}-subtle`}>{bundles}</p> : null}
      {failed && reason === detail ? null : <details><summary>{failed ? "Full detail" : "Detail"}</summary><pre className={`${ROOT}-detail`} tabIndex={0}>{detail}</pre></details>}
    </>;
  }
  function DeployRow({ deploy, changes, now, go }: { deploy: Deploy; changes: Carried; now: number; go: Go }) {
    const [name, tone] = DEPLOY_GLYPH[deploy.state], quiet = deploy.state === "superseded", failed = deploy.state === "failed";
    const title = <Title changes={changes} go={go} />, detail = <Detail deploy={deploy} />;
    return <Row glyph={<Glyph name={name} tone={tone} />}
      title={quiet ? <span className={`${ROOT}-deploys-quiet`}>{title}</span> : title}
      meta={<><span>{status(deploy, now)}</span>{changes?.length === 1 ? <IssueLink id={changes[0].issueId} /> : null}<Sha sha={deploy.commit} /></>}
      end={<Time iso={deploy.finishedAt ?? deploy.startedAt ?? deploy.observedAt} now={now} sentence />}>
      {failed ? detail : null}
      {changes && changes.length > 1 ? <div className={quiet ? `${ROOT}-deploys-quiet` : undefined}><ChangeLines changes={changes} go={go} /></div> : null}
      {failed ? null : detail}
    </Row>;
  }
  function SkippedRow({ deploys, carried, now, go }: { deploys: Deploy[]; carried: ReadonlyMap<string, Carried>; now: number; go: Go }) {
    const [name, tone] = DEPLOY_GLYPH.superseded;
    return <Row glyph={<Glyph name={name} tone={tone} />} end={<Time iso={deploys[0].observedAt} now={now} sentence />}
      title={<details className={`${ROOT}-deploys-quiet`}><summary>{deploys.length} commits included in a newer deploy</summary>
        <ul className={`${ROOT}-deploys-skipped`}>{deploys.map((deploy) => {
          const changes = carried.get(deploy.commit);
          return <li key={deploy.commit}>
            <Title changes={changes} go={go} />
            <div className={`${ROOT}-row-meta`}>{changes?.length === 1 ? <IssueLink id={changes[0].issueId} /> : null}<Sha sha={deploy.commit} /></div>
            {changes && changes.length > 1 ? <ChangeLines changes={changes} go={go} /> : null}
          </li>;
        })}</ul></details>} />;
  }

  return function DeploysView({ data, now, go }) {
    const { ledger, deploys: source } = data.sources, entries = entriesOf(data.deploys);
    const carried = new Map<string, Carried>(data.commits.map((commit) => [commit.sha, commit.changes]));
    return <div className={`${ROOT}-deploys-page`}>
      <SourceNote source={source} what="The deploy record" now={now} />
      {data.deploys.length ? <SourceNote source={ledger} what="The record of landed changes" now={now} /> : null}
      {entries.length ? <Group>{entries.map(([first, ...rest]) => rest.length
        // Keyed by its oldest head: newer heads join the front of a run, and an open one should stay open.
        ? <SkippedRow key={rest[rest.length - 1].commit} deploys={[first, ...rest]} carried={carried} now={now} go={go} />
        : <DeployRow key={first.commit} deploy={first} changes={carried.get(first.commit)} now={now} go={go} />)}</Group>
        : source.status === "ok" ? <Empty>No deploys recorded yet</Empty> : null}
    </div>;
  };
}
