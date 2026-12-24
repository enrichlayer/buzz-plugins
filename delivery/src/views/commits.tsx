// What landed on main, newest first, like GitHub's commit list. Each row is one landed head.
import type { Commit, ChangeRow } from "../contract";
import { dayLabel } from "../format";
import type { Go, Runtime, SummaryView } from "../parts";
import { ROOT } from "../styles";

export const CSS = `
.${ROOT}-commits-page{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-5,1.25rem)}
.${ROOT} .${ROOT}-commits-changes{display:grid;gap:var(--space-1,.25rem);margin-block-start:var(--space-1,.25rem)}
.${ROOT}-commits-changes>li{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 var(--space-3,.75rem);min-width:0}
`;

/** The changes inside one landed head, each opening its own page. The Deploys view draws them the same way. */
export function createChangeLines({ React, parts }: Runtime) {
  return function ChangeLines({ changes, go }: { changes: readonly ChangeRow[]; go: Go }) {
    return <ul className={`${ROOT}-commits-changes`}>{changes.map((change) => <li key={change.changeId}>
      <parts.ChangeLink id={change.changeId} go={go}>{change.title ?? change.issueId}</parts.ChangeLink>
      <span className={`${ROOT}-meta`}><parts.IssueLink id={change.issueId} /></span>
    </li>)}</ul>;
  };
}

function byDay(commits: readonly Commit[], now: number): { label: string; commits: Commit[] }[] {
  const days: { label: string; commits: Commit[] }[] = [];
  for (const commit of [...commits].sort((a, b) => Date.parse(b.landedAt) - Date.parse(a.landedAt))) {
    const label = dayLabel(commit.landedAt, now), last = days.at(-1);
    if (last?.label === label) last.commits.push(commit);
    else days.push({ label, commits: [commit] });
  }
  return days;
}

export function createCommitsView(rt: Runtime): SummaryView {
  const { React, parts } = rt;
  const { Glyph, DeployMark, Sha, Time, IssueLink, Section, Group, Empty, Row, SourceNote } = parts;
  const ChangeLines = createChangeLines(rt);

  function CommitRow({ commit, deploysKnown, now, go }: { commit: Commit; deploysKnown: boolean; now: number; go: Go }) {
    const { changes } = commit, only = changes.length === 1 ? changes[0] : null;
    return <Row glyph={<Glyph name="commit" />}
      title={only ? <parts.ChangeLink id={only.changeId} go={go}>{only.title ?? only.issueId}</parts.ChangeLink>
        : changes.length ? `${changes.length} changes landed together` : "No change recorded for this commit"}
      meta={<>{only ? <IssueLink id={only.issueId} /> : null}<Sha sha={commit.sha} />{commit.batchId ? <span>Batch {commit.batchId}</span> : null}</>}
      end={<>{commit.deploy || deploysKnown ? <DeployMark deploy={commit.deploy} /> : <span>Deploy unknown</span>}<Time iso={commit.landedAt} now={now} sentence /></>}>
      {changes.length > 1 ? <ChangeLines changes={changes} go={go} /> : null}
    </Row>;
  }

  return function CommitsView({ data, now, go }) {
    const { ledger, deploys } = data.sources, deploysKnown = deploys.status === "ok";
    return <div className={`${ROOT}-commits-page`}>
      <SourceNote source={ledger} what="The record of landed changes" now={now} />
      <SourceNote source={deploys} what="The deploy record" now={now} />
      {byDay(data.commits, now).map((day) => <Section key={day.label} title={day.label} count={day.commits.length}>
        <Group>{day.commits.map((commit) => <CommitRow key={commit.sha} commit={commit} deploysKnown={deploysKnown} now={now} go={go} />)}</Group>
      </Section>)}
      {!data.commits.length && ledger.status === "ok" ? <Empty>Nothing has landed yet</Empty> : null}
    </div>;
  };
}
