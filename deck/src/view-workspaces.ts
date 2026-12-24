// The Factory workspaces view (DEV-18839): the workspaces el-git lists for a checkout, who holds each and when it last
// changed; opening its preview, attaching to its agent, and starting one for an issue. A workspace someone else holds is
// shown with its holder and no controls, and the helper asks el-git again who holds one before it touches it.
import type { FormEvent, ReactElement } from "react";
import type { ActionState, AgentWork, AttachAgent, Workspace } from "./agent-work";
import { FACTORY_CHECKOUTS } from "./agent-work";
import type { AgentControls } from "./agent-work-controls";
import { ISSUE_ID } from "./operations";
import type { DeckParts } from "./parts";
import { matches, stateLabel } from "./parts";
import type { DeckRuntime } from "./runtime";
import { createChoiceList } from "./standard/choice-list";
import { formatNumber } from "./values";

/** Rows of workspaces that are not live shown before "Show more". */
const PAGE = 20;
/** A reading older than this is read again when the view opens. */
const FRESH_MS = 5 * 60_000;
/** States whose agent el-git can attach to (a suspended workspace resumes). */
const ATTACHABLE = ["active", "suspended"];

export function createWorkspacesView(rt: DeckRuntime, ui: DeckParts, work: AgentWork, { Button, TextEntry, Tabs }: AgentControls) {
  const { React, h } = rt;
  const { useEffect, useRef, useState } = React;
  const { IssueLink, Status, Notice, Table, Filter, Time, unavailableNotice } = ui;
  const ChoiceList = createChoiceList(rt.ctx);

  function FactoryWorkspaces(): ReactElement {
    work.useAgentWork();
    const [checkout, setCheckout] = useState<string>(FACTORY_CHECKOUTS[0]);
    const [everyone, setEveryone] = useState(false);
    const [query, setQuery] = useState("");
    const [limit, setLimit] = useState(PAGE);
    const [agent, setAgent] = useState<AttachAgent>("claude");
    const { value, loading, error } = work.workspaces(checkout, everyone);
    useEffect(() => {
      const last = work.workspaces(checkout, everyone).value;
      if (!last || Date.now() - Date.parse(last.observedAt) > FRESH_MS) void work.readWorkspaces(checkout, everyone);
    }, [checkout, everyone]);
    const you = work.workspaces(checkout, false).value?.you ?? null;
    const rows = (value?.rows ?? []).filter((row) => matches({ issue: row.issue, branch: row.branch, holder: row.owner, alias: row.alias, state: row.state, repository: row.repository }, query));
    const live = rows.filter((row) => row.live), rest = rows.filter((row) => !row.live);
    const draw = (row: Workspace) => h(WorkspaceRow, { key: row.id, checkout, row, agent, mine: row.owner !== null && row.owner === you });
    const partial = value && value.rows.length < value.total;
    return h(React.Fragment, null,
      h(StartWorkspace, { checkout }),
      h("div", { className: "el-deck-toolbar el-agent-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter workspaces", placeholder: "Issue, branch, or holder…" }),
        h("div", { className: "el-deck-field" }, h("span", null, "Checkout"),
          h(ChoiceList, { label: "Checkout", value: checkout, onValueChange: (next) => { setCheckout(next); setLimit(PAGE); }, options: FACTORY_CHECKOUTS.map((name) => ({ value: name, label: name })) })),
        h("div", { className: "el-deck-field" }, h("span", null, "Attach with"),
          h(ChoiceList, { label: "Attach with", value: agent, onValueChange: (next) => setAgent(next === "codex" ? "codex" : "claude"), options: [{ value: "claude", label: "Claude" }, { value: "codex", label: "Codex" }] })),
        h("div", { className: "el-agent-whose" }, h(Tabs, { label: "Whose workspaces", value: everyone ? "everyone" : "yours", onValueChange: (next) => { setEveryone(next === "everyone"); setLimit(PAGE); },
          items: [{ value: "yours", label: "Yours" }, { value: "everyone", label: "Everyone’s" }] })),
        h(Button, { disabled: loading, onClick: () => void work.readWorkspaces(checkout, everyone) }, loading ? "Reading…" : "Refresh")),
      h("p", { className: "el-deck-meta el-agent-reading", role: "status" },
        value ? h(React.Fragment, null, `${formatNumber(value.live)} live of ${formatNumber(value.total)} · Read `, h(Time, { value: value.observedAt }),
          loading ? " · Reading again, which takes a minute or two" : null,
          partial ? ` · ${formatNumber(value.rows.length)} listed, live and latest first; the filter covers these` : null)
          : loading ? "Reading the workspaces from el-git. This takes a minute or two; you can leave this view meanwhile." : null),
      error ? unavailableNotice(value ? "The last reading failed; this is the one before it" : "The workspaces could not be read", error) : null,
      !value && loading ? h("div", { className: "el-agent-skeleton", "aria-hidden": true }, [0, 1, 2, 3].map((index) => h("span", { key: index }))) : null,
      value && !rows.length ? h("p", { role: "status" }, value.rows.length ? "No workspaces match this filter." : everyone ? `No one has an open workspace in ${checkout}.` : `You have no open workspaces in ${checkout}.`) : null,
      rows.length ? h(Table, { label: "Factory workspaces", className: "el-agent-workspaces", responsiveRows: true, columns: ["Workspace", "Holder", "State", "Changed", "Actions"], groups: [
        { id: "live", label: `Live (${formatNumber(live.length)})`, rows: live.length ? live.map(draw) : h("tr", null, h("td", { colSpan: 5, className: "el-deck-meta" }, query.trim() ? "None match." : "None are live.")) },
        ...(rest.length ? [{ id: "rest", label: `Not live (${formatNumber(rest.length)})`, rows: rest.slice(0, limit).map(draw) }] : []),
      ] }) : null,
      rest.length > limit ? h("div", { className: "el-agent-actions" }, h(Button, { onClick: () => setLimit(limit + PAGE) }, `Show ${formatNumber(Math.min(PAGE, rest.length - limit))} more`)) : null);
  }

  function WorkspaceRow({ checkout, row, agent, mine }: { checkout: string; row: Workspace; agent: AttachAgent; mine: boolean }): ReactElement {
    const action = work.action(`workspace:${row.id}`);
    const name = row.issue ?? row.branch ?? row.alias;
    const attachable = ATTACHABLE.includes(row.state ?? "");
    const repository = row.repository?.split("/").pop();
    return h(React.Fragment, null,
      h("tr", { "data-with-result": action ? "" : undefined },
        h("th", { scope: "row" }, row.issue ? h(IssueLink, { issue: row.issue }) : h("span", null, "No issue"),
          h("div", { className: "el-deck-meta el-agent-branch" }, [row.branch, repository && repository !== checkout ? repository : null].filter(Boolean).join(" · ") || row.alias)),
        h("td", null, mine ? "You" : row.owner ?? "Not reported"),
        h("td", null, h(Status, { label: stateLabel(row.state ?? "unknown"), tone: row.live ? "success" : "neutral" })),
        h("td", null, row.updatedAt ? h(Time, { value: row.updatedAt }) : "Not reported"),
        h("td", null, mine ? h("div", { className: "el-deck-table-actions" },
          h(Button, { disabled: action?.busy || !attachable, "aria-label": `Attach to ${name}, ${row.alias}`, onClick: () => void work.attach(checkout, row, agent) }, "Attach"),
          h(Button, { disabled: action?.busy || !attachable, "aria-label": `Open preview of ${name}, ${row.alias}`, onClick: () => void work.checkPreview(checkout, row) }, "Open preview"))
          : h("span", { className: "el-deck-meta" }, "Held by someone else"))),
      action ? h("tr", { className: "el-agent-result" }, h("td", { colSpan: 5 }, h(WorkspaceResult, { checkout, row, action }))) : null);
  }

  /** What an action on a workspace did, under its row: progress, the preview's link, or the exact reason. */
  function WorkspaceResult({ checkout, row, action }: { checkout: string; row: Workspace; action: ActionState }): ReactElement {
    const link = useRef<HTMLAnchorElement>(null);
    const url = action.result?.url;
    // The person asked for the preview: open it once it is verified. The link stays for a window that did not open.
    const waiting = useRef(false);
    useEffect(() => {
      if (action.busy) waiting.current = true;
      else if (waiting.current) { waiting.current = false; if (url && !action.result?.notReady) link.current?.click(); }
    }, [action.busy, url]);
    const target = row.issue ?? row.branch ?? row.alias;
    const apps = action.result?.apps ?? [];
    const lead = !action.result?.notReady || apps.length ? null : url ? "The preview is running, but el-git found a problem: " : "No preview: ";
    return h("div", { className: "el-agent-outcome" },
      h("p", { role: action.error ? "alert" : "status" },
        action.busy ? `${action.progress}…` : action.error ?? h(React.Fragment, null, lead, action.result?.message)),
      h("div", { className: "el-agent-actions" },
        url ? h("a", { ref: link, href: url, target: "_blank", rel: "noreferrer" }, `Preview of ${target}`) : null,
        apps.map((app) => h(Button, { key: app, "aria-label": `Preview ${app} of ${target}`, onClick: () => void work.servePreview(checkout, row, app) }, app)),
        action.result?.notReady && !url && !apps.length ? h(Button, { onClick: () => void work.servePreview(checkout, row) }, `Start the preview of ${target}`) : null,
        action.busy ? null : h(Button, { "aria-label": `Dismiss the result for ${target}`, onClick: () => work.dismiss(`workspace:${row.id}`) }, "Dismiss")));
  }

  function StartWorkspace({ checkout }: { checkout: string }): ReactElement {
    const [typed, setTyped] = useState("");
    const issue = typed.trim().toUpperCase();
    const valid = ISSUE_ID.test(issue);
    const state = work.action(`start:${checkout}`);
    async function submit(event: FormEvent): Promise<void> {
      event.preventDefault();
      if (valid && !state?.busy && await work.start(checkout, issue)) setTyped("");
    }
    return h("form", { className: "el-agent-form el-agent-start", onSubmit: submit, "aria-label": "Start a workspace" },
      h("div", { className: "el-agent-start-row" },
        h(TextEntry, { label: "Start a workspace for an issue", value: typed, placeholder: "Such as DEV-123", maxLength: 20, onValueChange: setTyped }),
        h(Button, { type: "submit", variant: "prominent", size: "md", disabled: !valid || state?.busy }, state?.busy ? "Starting…" : valid ? `Start ${issue} in ${checkout}` : "Start workspace"),
        h("p", { className: "el-deck-meta", role: "status" }, state?.busy ? `${state.progress}…` : "Reuses, resumes or creates your workspace for the issue.")),
      state?.error ? h(Notice, { title: "The workspace was not started", tone: "danger" }, state.error) : null,
      state?.result ? h(Notice, { title: state.result.message }, h("div", { className: "el-agent-actions" }, h(Button, { onClick: () => work.dismiss(`start:${checkout}`) }, "Dismiss"))) : null);
  }
  return { FactoryWorkspaces };
}
