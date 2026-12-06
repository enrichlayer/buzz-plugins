// apply(ctx): everything the plugin adds to Buzz, in one closure over the activation's state (the Operator controller,
// the host's React and services): the Operator page with its views, the work-thread page, the task dashboard and
// Workbench panels with the channel launcher, and the Factory message renderer.
import type { ChannelLauncherProps, ChannelPanelContext, JsonValue, Panel, RelaySnapshot } from "@buzz/author";
import type { ComponentProps, ComponentType, FocusEvent, FormEvent, MouseEvent, ReactElement, ReactNode, RefObject, ToggleEvent } from "react";
import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";
import { breakerState, CHECK_KINDS, checkKind, checksSummary, commitHasFailure, downstreamFailed, downstreamOf } from "./checks";
import type { ActionPayload, SidecarFrame } from "./controller";
import { createDeckController, runDeckProcess } from "./controller";
import type { CellProps, CreateElement, Drawn, ElementProps, FieldChangeEvent, FieldInputEvent, FieldProps, ManualSection, MarkdownBlock, TableColumn, TableGroup, TableProps } from "./elements";
import type { FactoryNotice, FactoryTimelineEntry } from "./factory";
import { FACTORY_ISSUE_URL, FACTORY_WORKSPACE, factoryTimeline, inFactoryCommunity, parseFactoryNotice } from "./factory";
import type { ChannelMessage, DeckPageNavigation, DeckPageProps, HostContext, HostTarget, PluginTarget, ReadFilter, RelaySession, RouteParams, WorkbenchBinding, WorkbenchEvent } from "./host";
import type { ConversationRequest } from "./navigation";
import type { WorkConversation } from "./work";
import type { CapacityContract, CatalogEntry, CatalogManualDetail, CatalogSnapshot, DispatchSnapshot, DispatchTask, FleetSession, FactoryDurabilityDay, FactoryDurabilitySnapshot, FleetSnapshot, HygieneReport, HygieneSnapshot, MergeRequestsSnapshot, NotificationsSnapshot, VisualEvidenceSnapshot, WorkflowDefinition, WorkflowRun, WorkflowsSnapshot, PresenceSession, PresenceSnapshot, ConvergenceSnapshot, ChecksSnapshot, Commit, DownstreamPipeline, Pipeline, PipelineJob, PipelinesSnapshot, SyncSnapshot, AgentEdge, AgentGraphSnapshot, AgentNode, SetupFinding, SetupHealthSnapshot, TimingSample, Observation, DashboardAnswer, DashboardChoice, DashboardModel, UsageSnapshot, UsageWindowView, WizardFlow, OnboardingPlan, WorkbenchSession, WorkbenchSnapshot } from "./types";
import type { CapacityAccount, CapacityWindow, UsageAccount } from "./usage";
import type { ChooseTopic, DecisionFeedProps, ViewObservation, Feedback, FeedSnapshot, Operation, PermissionItem, ReviewItem, RunCli, TeamBlockerRow, ViewState, WorkRow, WorkSaved } from "./view-types";
import type { DistributionEntry } from "./operator-charts.js";
import { PAGE_ICON } from "./icon";
import { conversationNavigationTarget, issueNavigationTarget, WORKBENCH_PANEL_TARGET } from "./navigation";
import { changeDispatchBreaker, GITLAB_PROJECT_STORAGE_KEY, ISSUE_ID, OPERATION_ID, validatedGitLabProject, workbenchArgs, workflowArgs } from "./operations";
import { createOperatorCharts } from "./operator-charts.js";
import type { RuntimeStatus } from "./snapshots";
import { BLOCKED_UPDATES, LAST_DAEMON_READ_KEY, readRuntimeStatus, readTopicSnapshot, UPDATE_PHASES } from "./snapshots";
import { DECK_CSS } from "./styles";
import { calendarDays, dayKey, parseTime, relativeTime, resetCountdown, shiftDay } from "./time";
import type { TopicDefinition } from "./topics";
import { TOPIC_GROUPS, TOPICS, usesDaemonTopic } from "./topics";
import { capacityProjection, usageAccounts } from "./usage";
import { diagnosticSummary, fieldOf, isFiniteNumber, isOneOf, list, number, text, truthy } from "./values";
import { completeWorkbenchList, joinedWorkbenchChannels, nativeWorkbenchRoot, readinessRoute, rememberMachineReadiness, unboundWorkbenchId, WORK_DETAILS_TARGET, workbenchMembership, workbenchRoute, workConversations } from "./work";

/** The generated version block (VERSIONING.md) defines it; apply calls it first. */
declare function announceVersion(): void;

export function apply(ctx: HostContext): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const { Distribution, DailyBars, ProgressBar, StatRow } = createOperatorCharts(ctx.react);
  const React = ctx.react;
  const h: CreateElement = (type: string | Drawn<FieldProps>, props?: FieldProps | null, ...children: ReactNode[]): ReactElement => {
    const element = React.createElement(type, props, ...children);
    if (typeof type === "string" && ["input", "textarea", "select"].includes(type) && props?.["aria-label"] && props.type !== "checkbox") {
      return React.createElement("label", { className: "el-deck-field", key: props.key }, React.createElement("span", null, props["aria-label"], props.required ? " (required)" : ""), element);
    }
    return element;
  };
  const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React;
  const sheet = document.createElement("style");
  sheet.textContent = DECK_CSS + BUZZ_COMPONENT_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const host = ctx.host;
  const controller = createDeckController(host);
  ctx.effect?.(() => () => controller.close());
  const formatNumber = (value: unknown): string => !isFiniteNumber(value) ? "—" : new Intl.NumberFormat().format(value);
  const formatTime = (value: unknown): string => {
    const date = typeof value === "number" ? new Date(value) : new Date(String(value ?? ""));
    return Number.isNaN(date.getTime()) ? "unknown time" : date.toLocaleString();
  };
  let lastTopic = ctx.relay ? "work" : "usage";
  const formatDuration = (value: unknown): string => !isFiniteNumber(value) ? "unknown" : value < 60_000 ? `${Math.round(value / 1000)}s` : `${(value / 60_000).toFixed(1)}m`;

  function IssueLink({ issue }: { issue: string | null | undefined }): ReactNode {
    const [fallback, setFallback] = useState(false);
    if (typeof issue !== "string" || !ISSUE_ID.test(issue)) return issue ?? "—";
    const href = `https://linear.app/verticalint/issue/${issue}`;
    return h("a", { href, target: "_blank", rel: "noreferrer", "data-issue": "", title: fallback ? "Open in Linear website" : "Open issue in Linear", onClick: async (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || fallback) return;
      const target = issueNavigationTarget(issue, ctx.relay?.snapshot?.());
      if (!target || !ctx.navigation?.open) return;
      event.preventDefault();
      try { const result = await ctx.navigation.open(target); if (result?.status !== "opened") setFallback(true); }
      catch { setFallback(true); }
    } }, issue, fallback ? " · open website" : "");
  }
  // Render the supported Markdown as React text nodes. Links are opt-in HTTP(S); source HTML stays inert.
  function inlineMarkdown(value: string, plain: true): string;
  function inlineMarkdown(value: string, plain?: boolean): string | ReactNode[];
  function inlineMarkdown(value: string, plain = false): string | ReactNode[] {
    const parts = value.split(/(`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\)|\*\*(?=\S)[^*\n]+?\*\*|(?<!\w)__(?=\S)[^_\n]+?__(?!\w)|(?<![\w*])\*(?=\S)[^*\n]+?\*(?![\w*])|(?<![\w_])_(?=\S)[^_\n]+?_(?![\w_]))/g);
    const result = parts.map((part, key) => {
      if (key % 2 === 0) return part;
      if (part.startsWith("`")) return plain ? part.slice(1, -1) : h("code", { key }, part.slice(1, -1));
      if (part.startsWith("[")) {
        const [, label, url] = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(part) ?? ["", "", ""];
        if (plain) return inlineMarkdown(label, true);
        return /^https?:\/\//i.test(url) ? h("a", { key, href: url, target: "_blank", rel: "noopener noreferrer" }, inlineMarkdown(label)) : part;
      }
      const strong = part.startsWith("**") || part.startsWith("__");
      const inner = inlineMarkdown(part.slice(strong ? 2 : 1, strong ? -2 : -1), plain);
      return plain ? inner : h(strong ? "strong" : "em", { key }, inner);
    });
    return plain ? result.join("") : result;
  }

  function markdownBlocks(source: string): MarkdownBlock[] {
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    const fence = /^ {0,3}(`{3,}|~{3,})/;
    const heading = /^(#{1,6})\s+(.+)$/;
    const listItem = /^(?:[-*+] |\d+\. )/;
    const blocks: MarkdownBlock[] = [];
    for (let i = 0; i < lines.length;) {
      const line = lines[i++];
      if (!line.trim()) continue;
      const opener = fence.exec(line);
      if (opener) {
        const code: string[] = [];
        const closes = (candidate: string) => {
          const end = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(candidate);
          return end && end[1][0] === opener[1][0] && end[1].length >= opener[1].length;
        };
        while (i < lines.length && !closes(lines[i])) code.push(lines[i++]);
        if (i < lines.length) i++;
        blocks.push({ type: "code", value: code.join("\n") });
      } else if (heading.test(line)) {
        const [, marks, value] = heading.exec(line) ?? ["", "", ""];
        blocks.push({ type: "heading", depth: marks.length, value });
      } else if (listItem.test(line)) {
        const ordered = /^\d/.test(line);
        const pattern = ordered ? /^\d+\. (.*)$/ : /^[-*+] (.*)$/;
        const items = [line.replace(pattern, "$1")];
        while (i < lines.length && pattern.test(lines[i])) items.push(lines[i++].replace(pattern, "$1"));
        blocks.push({ type: "list", ordered, items });
      } else {
        const paragraph = [line];
        while (i < lines.length && lines[i].trim() && !heading.test(lines[i]) && !fence.test(lines[i]) && !listItem.test(lines[i])) paragraph.push(lines[i++]);
        blocks.push({ type: "paragraph", value: paragraph.join("\n") });
      }
    }
    return blocks;
  }

  function renderMarkdownBlock(block: MarkdownBlock, key: string | number, props: ElementProps = {}): ReactElement {
    if (block.type === "code") return h("pre", { key }, h("code", null, block.value));
    if (block.type === "heading") return h(`h${Math.min(block.depth + 1, 6)}`, { key, ...props }, inlineMarkdown(block.value));
    if (block.type === "list") return h(block.ordered ? "ol" : "ul", { key }, block.items.map((item, i) => h("li", { key: i }, inlineMarkdown(item))));
    return h("p", { key }, inlineMarkdown(block.value));
  }

  function RichText({ text }: { text: unknown }): ReactElement {
    return h("div", { className: "el-deck-rich-text" }, markdownBlocks(String(text ?? "").slice(0, 200_000)).map((block, i) => renderMarkdownBlock(block, i)));
  }

  function CatalogManual({ manual, description }: { manual: CatalogManualDetail; description?: string | null | undefined }): ReactElement {
    const id = React.useId();
    const [sourceOpen, setSourceOpen] = useState(false);
    const source = typeof manual.body === "string" ? manual.body : "";
    const { intro, sections } = useMemo(() => {
      const intro: MarkdownBlock[] = [], sections: ManualSection[] = [];
      const blocks = markdownBlocks(source.slice(0, 200_000));
      if (blocks[0]?.type === "heading" && blocks[0].depth === 1 && inlineMarkdown(blocks[0].value, true).trim().toLowerCase() === manual.name.toLowerCase()) blocks.shift();
      let current = intro;
      for (const block of blocks) {
        if (block.type === "heading" && block.depth <= 2) {
          const name = inlineMarkdown(block.value, true).trim();
          const section: ManualSection = { heading: block, name, anchor: `${id}-section-${sections.length}`, body: [] };
          sections.push(section);
          current = section.body;
        } else current.push(block);
      }
      return { intro, sections };
    }, [source, manual.name, id]);
    if (!source.trim()) return h("p", null, "No manual content was provided.");
    const find = (title: string) => sections.find((section) => section.heading.depth === 2 && section.name.toLowerCase() === title);
    const commands = manual.kind === "cli" && find("commands");
    const contributor: ManualSection[] = [], reference: ManualSection[] = [];
    for (const section of sections) {
      if (section === commands) continue;
      const name = section.name.toLowerCase();
      const first = section.body[0]?.value ?? "";
      const scaffold = manual.name === "el-ask" && ((name === "auth" && first.startsWith("The starter scaffold does not wire up auth.")) ||
        (name === "output" && first.startsWith("Output helpers come from the shared ")));
      if (commands && (["development", "publishing", "contributing", "contributor notes"].includes(name) || scaffold)) contributor.push(section);
      else reference.push(section);
    }
    // This contributor paragraph is embedded inside the stock el-ask Commands section.
    // Keep unrecognized paragraphs and all code blocks in their original section.
    const isScaffoldNote = (block: MarkdownBlock) => manual.name === "el-ask" && block.type === "paragraph" && block.value.startsWith("Add new subcommands under `src/commands/` using the `setup<Name>Command(program)` pattern.");
    const commandNotes = commands ? commands.body.filter(isScaffoldNote) : [];
    const renderSection = (section: ManualSection, blocks = section.body) => h("section", { key: section.anchor },
      renderMarkdownBlock(section.heading, "heading", { id: section.anchor, tabIndex: -1 }),
      blocks.map((block, i) => renderMarkdownBlock(block, i)));
    const jump = (section: ManualSection, label: string) => h("a", { href: `#${section.anchor}`, onClick: (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const target = event.currentTarget.ownerDocument.getElementById(section.anchor);
      target?.focus();
      target?.scrollIntoView?.({ block: "start" });
    } }, label);
    const scope = find("scope"), when = find("when to use"), outside = find("when not to use");
    const diff = find("mode: code diff"), plan = find("mode: implementation plan");
    const firstSentence = (value: string) => value?.trim().split(/(?<=[.!?])\s+/)[0];
    const reportedFields = (section: ManualSection) => {
      const index = section.body.findIndex((block) => block.type === "paragraph" && block.value.trim().toLowerCase() === "for each finding:");
      const fields = index >= 0 ? section.body[index + 1] : undefined;
      return fields?.type === "list" ? fields.items.map((item) => /^\*\*([^*]+)\*\*/.exec(item)?.[1]).filter(Boolean).join(", ") : "";
    };
    return h("div", { className: "el-deck-rich-text" },
      manual.kind === "skill" && when && outside ? h("section", { "aria-label": "Skill scope and routing" },
        description ? h("p", null, inlineMarkdown(firstSentence(description))) : null,
        outside.body[0]?.type === "list" ? h("p", null, inlineMarkdown(firstSentence(outside.body[0].items[0]))) : null,
        h("nav", { className: "el-deck-row-actions", "aria-label": "Skill guidance" }, scope ? jump(scope, "Scope") : null, jump(when, "When to use"), jump(outside, "When not to use"))) : null,
      manual.kind === "agent" && diff && plan ? h("section", { "aria-label": "Choose a review mode" },
        h("p", null, "Choose the input you have to see what the reviewer inspects and what each finding returns."),
        h("ul", null, ([[diff, "Code diff"], [plan, "Implementation plan"]] satisfies [ManualSection, string][]).map(([section, label]) => {
          const fields = reportedFields(section);
          return h("li", { key: section.anchor }, jump(section, label), fields ? h("span", { className: "el-deck-meta" }, ` · Returns ${fields}`) : null);
        }))) : null,
      intro.map((block, i) => renderMarkdownBlock(block, i)),
      commands ? renderSection(commands, commands.body.filter((block) => !isScaffoldNote(block))) : null,
      reference.map((section) => renderSection(section)),
      contributor.length || commandNotes.length ? h("details", null, h("summary", null, "Contributor notes"),
        commandNotes.map((block, i) => renderMarkdownBlock(block, i)), contributor.map((section) => renderSection(section))) : null,
      source.length > 200_000 ? h("p", { className: "el-deck-meta" }, "The formatted preview shows the first 200,000 characters. Open Original Markdown for the complete manual.") : null,
      h("details", { onToggle: (event: ToggleEvent<HTMLDetailsElement>) => setSourceOpen(event.currentTarget.open) }, h("summary", null, "Original Markdown"),
        sourceOpen ? h("pre", null, h("code", null, source)) : null));
  }

  function Status({ label, tone = "neutral" }: { label: ReactNode; tone?: string }): ReactElement {
    return h("span", { className: "el-deck-status", "data-tone": tone }, label);
  }

  function Notice({ title, children, tone = "neutral" }: { title: ReactNode; children?: ReactNode; tone?: string }): ReactElement {
    return h("div", { className: "el-deck-notice", "data-tone": tone, role: tone === "danger" ? "alert" : "status" },
      h("strong", null, title), children ? h("div", { className: "el-deck-notice-body" }, children) : null);
  }

  function Table({ label, columns, children, groups, className = "", responsiveRows = false }: TableProps): ReactElement {
    const alignRow = (row: ReactNode): ReactNode => {
      if (!React.isValidElement<CellProps>(row)) return row;
      if (row.type === React.Fragment) return React.cloneElement(row, {}, React.Children.map(row.props.children, alignRow));
      if (row.type !== "tr") return row;
      return React.cloneElement(row, {}, React.Children.toArray(row.props.children).map((cell, index) => {
        if (!React.isValidElement<CellProps>(cell)) return cell;
        const column = columns[index];
        const caption = typeof column === "string" ? column : column?.label;
        const labelled = responsiveRows && index > 0 && cell.props.children != null && !cell.props.colSpan && caption;
        return React.cloneElement(cell, { "data-numeric": typeof column !== "string" && column?.numeric ? "" : undefined },
          labelled && h("span", { className: "el-cell-caption", "aria-hidden": true, "data-label": caption }), cell.props.children);
      }));
    };
    return h("div", { className: `el-deck-table-wrap ${className}`.trimEnd(), "data-record-rows": responsiveRows ? "" : undefined, role: "region", "aria-label": label, tabIndex: 0 },
      h("table", { className: "el-deck-table", "data-el-data-table": "", "aria-label": label },
        h("thead", null, h("tr", null, columns.map((column) => {
          const name = typeof column === "string" ? column : column.label;
          return h("th", { key: name, scope: "col", "data-numeric": typeof column !== "string" && column.numeric ? "" : undefined }, name);
        }))),
        groups ? groups.map((group) => h("tbody", { key: group.id },
          h("tr", null, h("th", { className: "el-deck-group-label", scope: "rowgroup", colSpan: columns.length }, group.label)),
          React.Children.map(group.rows, alignRow)))
          : h("tbody", null, React.Children.map(children, alignRow))));
  }

  function Filter({ value, onChange, label, placeholder = "Search loaded results…" }: { value: string; onChange: (value: string) => void; label: string; placeholder?: string }): ReactElement {
    return h("input", { type: "search", "aria-label": label, placeholder, value, onInput: (event: FieldInputEvent<HTMLInputElement>) => onChange(event.target.value) });
  }
  const matches = (value: unknown, query: string): boolean => JSON.stringify(value).toLowerCase().includes(query.trim().toLowerCase());

  function stateLabel(value: unknown): string {
    const label = text(value, 100)?.trim().replace(/[-_]+/g, " ");
    return label ? label[0].toUpperCase() + label.slice(1) : "Unknown";
  }
  function distributionByState<Row>(rows: readonly Row[], pick: (row: Row) => unknown): DistributionEntry[] {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const label = stateLabel(pick(row));
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const tones: Readonly<Record<string, string>> = { Success: "success", Passed: "success", Completed: "success", Running: "info",
      Failed: "danger", Blocked: "warning", Waiting: "warning", "Safety hold": "warning", Pending: "warning" };
    return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value, tone: tones[label] ?? "neutral" }));
  }
  function Time({ value }: { value: string | number | null | undefined }): ReactElement { return h("time", { title: formatTime(value) }, relativeTime(value)); }
  function Unavailable({ data, label }: { data: { available?: unknown }; label: string }): ReactElement | null { return data.available === false ? h("p", { role: "status", className: "el-deck-meta" }, `${label} could not be measured. Refresh to retry; missing data is not zero.`) : null; }
  function Output({ value, label = "Result", expanded = true }: { value: unknown; label?: string; expanded?: boolean }): ReactElement {
    let formatted = String(value ?? "");
    try { formatted = JSON.stringify(JSON.parse(formatted), null, 2); } catch { /* Text output keeps original line structure. */ }
    return h("details", { open: expanded }, h("summary", null, label), h("pre", null, h("code", null, formatted)));
  }
  function Window({ window }: { window: UsageWindowView }): ReactElement {
    const percent = number(window.usedPercent);
    return h("div", { className: "el-deck-window" },
      h("span", null, window.label),
      percent === null ? h("span", { className: "el-deck-meta" }, "No measurement") : h("progress", { max: 100, value: Math.max(0, Math.min(100, percent)), "data-risk": percent >= 80 ? "high" : "normal", "aria-label": `${window.label} used` }),
      h("span", { className: "el-deck-meta" }, percent === null ? "—" : `${percent.toFixed(percent % 1 ? 1 : 0)}%${window.resetsAt ? ` · resets ${formatTime(window.resetsAt)}` : ""}`));
  }

  function Account({ account, operation, onConnect }: { account: UsageAccount; operation: Operation | null; onConnect: (account: UsageAccount) => void }): ReactElement {
    const connectable = account.state === "auth-required" || account.state === "auth-expired";
    return h("article", { className: "el-deck-account", "data-state": account.state },
      h("div", { className: "el-deck-account-head" },
        h("div", null, h("strong", null, account.label), h("div", { className: "el-deck-meta" }, `${account.provider}${account.plan ? ` · ${account.plan}` : ""}`)),
        h(Status, { label: account.state.replaceAll("-", " "), tone: account.state === "available" ? "positive" : "warning" })),
      account.detail ? h("p", { className: "el-deck-meta" }, account.detail) : null,
      account.windows.map((window) => h(Window, { key: window.id, window })),
      account.creditBalances.map((balance) => h("p", { key: balance.currency },
        h("strong", null, `${balance.total} ${balance.currency}`),
        h("span", { className: "el-deck-meta" }, ` credit balance${balance.granted ? ` · ${balance.granted} granted` : ""}${balance.purchased ? ` · ${balance.purchased} purchased` : ""}`))),
      account.resetCredits ? h("div", null, h("p", null, `${formatNumber(account.resetCredits.available)} reset credits`),
        account.resetCredits.history.map((event) => h("div", { key: event.id, className: "el-deck-meta" }, `${event.summary}${event.usedAt ? ` · ${formatTime(event.usedAt)}` : ""}`))) : null,
      account.ledger ? h("div", null,
        h("strong", null, "Pi ledger"),
        h("p", { className: "el-deck-meta" }, `Today: ${formatNumber(account.ledger.today.calls)} calls · ${formatNumber(account.ledger.today.ctx)} context · ${formatNumber(account.ledger.today.output)} output tokens`),
        h("p", { className: "el-deck-meta" }, `7 days: ${formatNumber(account.ledger.d7.calls)} calls · ${formatNumber(account.ledger.d7.ctx)} context · ${formatNumber(account.ledger.d7.output)} output tokens`),
        account.ledger.exhausted ? h("p", { role: "alert" }, `Quota exhausted ${formatTime(account.ledger.exhausted.at)} · ${account.ledger.exhausted.trigger ?? "provider refusal"}`) : null,
        account.ledger.lastAt ? h("p", { className: "el-deck-meta" }, `Last activity ${formatTime(account.ledger.lastAt)}`) : null) : null,
      !account.windows.length && !account.creditBalances.length && !account.ledger ? h("p", { className: "el-deck-meta" }, "No usage measurement is available for this account.") : null,
      connectable ? h("div", { className: "el-deck-row-actions" }, h("button", {
        type: "button", disabled: operation?.busy,
        onClick: () => onConnect(account),
      }, operation?.busy && operation.id === account.id ? "Connecting…" : "Connect account")) : null,
      null);
  }

  // Only fresh, account-wide measurements can establish usable account capacity.
  /** Which group a capacity account is counted in. */
  type CapacityBucket = "capacity" | "limit" | "other";
  /** A capacity account with its limiting window and where it is counted. */
  type CapacityReading = ReturnType<typeof capacityReading>;
  /** The Usage view's capacity section: the contract, who may see which accounts, and the sign-in operation. */
  type CapacityProps = {
    value: CapacityContract | null | undefined;
    access: { mode?: string; canSignIn?: boolean } | null | undefined;
    operation: Operation | null;
    onSignIn: () => void;
    feedback: Feedback;
  };
  function capacityReading(account: CapacityAccount, now: number) {
    const lastRead = parseTime(account.lastSuccessAt);
    const hasReading = Number.isFinite(lastRead);
    const stale = account.stale || account.status === "stale" || (hasReading && now - lastRead > 7200000);
    const accountWindows = account.windows.filter((window) => window.scope === "account" && !window.model);
    const ended = (window: CapacityWindow) => window.resetsAt && Date.parse(window.resetsAt) <= now;
    const current = accountWindows.filter((window): window is CapacityWindow & { usedPercent: number } => window.usedPercent !== null && !ended(window));
    const limiting = current.reduce<(CapacityWindow & { usedPercent: number }) | null>((highest, next) => !highest || next.usedPercent > highest.usedPercent ? next : highest, null);
    const reporting = ["reporting", "available", "ok", "ready"].includes(account.status);
    const providerLimit = ["quota-exhausted", "credits-exhausted", "rate-limited"].includes(account.status);
    const elapsed = accountWindows.some(ended);
    let bucket: CapacityBucket = "other";
    if (!stale) {
      if (providerLimit || (reporting && hasReading && limiting?.usedPercent === 100)) bucket = "limit";
      else if (reporting && hasReading && current.length && current.length === accountWindows.length) bucket = "capacity";
    }
    return { account, limiting, bucket, stale, elapsed, providerLimit, hasReading, reporting };
  }

  const capacityBuckets: readonly { key: CapacityBucket; label: string; action: string }[] = [
    { key: "capacity", label: "With capacity", action: "Filter to accounts with capacity" },
    { key: "limit", label: "At limit", action: "Filter to accounts at limit" },
    { key: "other", label: "Other readings", action: "Filter to other account readings" },
  ];
  const remainingLabel = (window: { usedPercent: number }) => `${Number((100 - window.usedPercent).toFixed(1))}% left`;

  function capacityArrow(disclosure = false) {
    return h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
      strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
      className: disclosure ? "el-cap-chevron" : "el-cap-link-arrow" },
      h("path", { d: disclosure ? "m9 5 7 7-7 7" : "M4 12h16m-7-7 7 7-7 7" }));
  }

  function CapacityAccount({ reading, now }: { reading: CapacityReading; now: number }): ReactElement {
    const { account, limiting, bucket, stale, elapsed, providerLimit, hasReading, reporting } = reading;
    const showMeasurement = limiting && bucket !== "other" && !providerLimit;
    const reason = stale ? "Stale reading" : !reporting ? stateLabel(account.status)
      : elapsed ? "Awaiting reading" : account.creditBalances.length ? "Credit balance"
      : !hasReading ? "No reading" : limiting ? "Partial reading" : "Quota unknown";
    const provider = stateLabel(account.provider);
    const identity = [!account.label.toLowerCase().includes(account.provider.toLowerCase()) ? provider : null, account.email || "Email unavailable"].filter(Boolean).join(" · ");
    return h("details", { className: "el-cap-account", "data-capacity": bucket },
      h("summary", null,
        h("span", { className: "el-cap-identity" }, h("strong", null, account.label), h("small", null, identity)),
        h("span", { className: "el-cap-reading" },
          h("strong", null, showMeasurement ? remainingLabel(limiting) : reason),
          showMeasurement ? h("span", { className: "el-cap-row-bar", "aria-hidden": true },
            h(ProgressBar, { value: 100 - limiting.usedPercent, label: null, className: "el-chart-progress" })) : null,
          h("small", null, showMeasurement ? limiting.label : bucket === "limit" ? "Provider limit" : "Account reading")),
        h("span", { className: "el-cap-reset", title: limiting?.resetsAt ? formatTime(limiting.resetsAt) : undefined },
          limiting?.resetsAt ? resetCountdown(limiting.resetsAt, now) : "Reset time unknown"),
        capacityArrow(true)),
      h("div", { className: "el-cap-detail" },
        h("p", { className: "el-deck-meta" }, [provider, account.plan, stateLabel(account.status),
          account.lastSuccessAt ? `${stale ? "Stale · last known reading" : "Last reading"} ${relativeTime(account.lastSuccessAt, now)}` : "No usage reading yet"].filter(Boolean).join(" · ")),
        account.windows.map((window) => h("div", { key: window.id, className: "el-cap-window" },
          h("span", null, window.label, h("small", null, window.model || (window.scope === "account" ? "Shared account quota" : "Scope unknown"))),
          window.usedPercent === null ? h("span", { className: "el-deck-meta" }, "Remaining unknown") : h("div", { className: "el-cap-measure" },
            h("progress", { max: 100, value: 100 - window.usedPercent, "aria-label": `${account.label} ${window.label} remaining` }), h("span", null, remainingLabel(window))),
          h("span", { className: "el-deck-meta", title: window.resetsAt ? formatTime(window.resetsAt) : undefined }, resetCountdown(window.resetsAt, now)))),
        account.creditBalances.map((balance) => h("p", { key: balance.currency },
          h("strong", null, balance.total === null ? `Unknown ${balance.currency} credit balance` : `${balance.total} ${balance.currency} credit balance`),
          h("span", { className: "el-deck-meta" }, `${balance.granted !== null ? ` · ${balance.granted} granted` : ""}${balance.purchased !== null ? ` · ${balance.purchased} purchased` : ""}`))),
        account.resetCredits ? h("div", null,
          h("p", null, account.resetCredits.available === null ? "Reset credits unknown" : `${account.resetCredits.available} reset credits`),
          account.resetCredits.history.map((event) => h("p", { key: event.id, className: "el-deck-meta" }, event.summary, event.usedAt ? ` · ${formatTime(event.usedAt)}` : ""))) : null));
  }

  function Capacity({ value, access, operation, onSignIn, feedback }: CapacityProps): ReactElement {
    const capacity = useMemo(() => access?.mode === "unavailable" ? null : capacityProjection(value), [value, access?.mode]);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(() => new Date());
    const [filterBucket, setFilterBucket] = useState<CapacityBucket | null>(null);
    const [now, setNow] = useState(Date.now);
    const calendarHeading = useRef<HTMLHeadingElement>(null);
    const accountsId = React.useId();
    useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
    const interactive = access?.mode === "interactive" && capacity !== null;
    const scopeLabel = interactive ? "Your private and shared accounts" : access?.mode === "shared" && capacity ? "Shared accounts" : capacity ? "Account scope not reported" : "Account access unavailable";
    const signIn = access?.canSignIn === true ? h("button", { type: "button", disabled: operation?.busy, onClick: onSignIn },
      operation?.busy && operation.id === "capacity-login" ? "Signing in…" : interactive ? "Sign in again" : "Sign in to view your accounts") : null;
    if (!capacity) return h(React.Fragment, null,
      h(Notice, { title: scopeLabel, tone: "warning" },
        h("p", null, access?.canSignIn === true
          ? "Model capacity is unavailable. Sign in to restore access, or refresh to retry the read."
          : "Model capacity is unavailable. Refresh to retry the Control Panel connection."),
        signIn),
      feedback?.("capacity-login"));

    const readings = capacity.accounts.map((account) => capacityReading(account, now));
    const counts = Object.fromEntries(capacityBuckets.map(({ key }) => [key, readings.filter((row) => row.bucket === key).length]));
    const queryText = query.trim().toLowerCase();
    const bucketOrder = { capacity: 0, limit: 1, other: 2 };
    const nextReset = (row: CapacityReading) => parseTime(row.limiting?.resetsAt) || Number.MAX_SAFE_INTEGER;
    const accounts = readings.filter(({ account, bucket }) => (!filterBucket || filterBucket === bucket) &&
      `${account.label} ${account.email || ""} ${account.provider} ${account.plan || ""} ${account.status}`.toLowerCase().includes(queryText))
      .sort((a, b) => {
        if (a.bucket !== b.bucket) return bucketOrder[a.bucket] - bucketOrder[b.bucket];
        if (a.bucket === "capacity") return (a.limiting?.usedPercent ?? 0) - (b.limiting?.usedPercent ?? 0);
        return a.bucket === "limit" ? nextReset(a) - nextReset(b) : 0;
      });
    const averages = queryText || filterBucket ? [] : capacity.averages.filter((row) => Date.parse(row.validUntil) > now);
    const accountById = new Map(accounts.map((row) => [row.account.id, row]));
    const events = capacity.resetEvents.filter((event) => accountById.has(event.accountId));
    const upcoming = events.filter((event) => Date.parse(event.resetsAt) > now && !event.stale && !accountById.get(event.accountId)?.stale)
      .sort((a, b) => Date.parse(a.resetsAt) - Date.parse(b.resetsAt)).slice(0, 3);
    const days = calendarDays(selected);
    const weekKeys = new Set(days.week.map(dayKey));
    const weekEvents = events.filter((event) => weekKeys.has(dayKey(new Date(event.resetsAt))));
    const choose = (date: Date) => setSelected(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12));
    const dateButton = (date: Date, prefix: string) => {
      const key = dayKey(date), count = events.filter((event) => dayKey(new Date(event.resetsAt)) === key).length;
      const resets = `${count} ${count === 1 ? "reset" : "resets"}`;
      return h("button", { key, type: "button", "data-date": `${prefix}-${key}`, "data-outside": date.getMonth() !== selected.getMonth(),
        "aria-label": `${date.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}, ${count ? resets : "no known resets"}`,
        "aria-pressed": key === dayKey(selected), tabIndex: key === dayKey(selected) ? 0 : -1, onClick: () => choose(date),
        onKeyDown: (event) => {
          const offsets: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
          if (!(event.key in offsets)) return;
          event.preventDefault(); const next = shiftDay(date, offsets[event.key]); choose(next);
          const section = event.currentTarget.closest("section");
          setTimeout(() => section?.querySelector<HTMLElement>(`[data-date="${prefix}-${dayKey(next)}"]`)?.focus(), 0);
        },
      }, date.getDate(), count ? h("small", { "aria-hidden": true }, resets) : null);
    };
    return h("div", { className: "el-capacity" },
      capacity.rolloutPending ? h(Notice, { title: "Account monitoring is being prepared" }, "Control Panel has not published readings yet.") : null,
      capacity.accounts.length ? h("div", { className: "el-cap-overview" },
        h("section", { "aria-label": "Account capacity" },
          h("h2", { "data-el-section-title": "" }, "Account capacity"),
          h("div", { className: "el-cap-counts" }, capacityBuckets.filter(({ key }) => key !== "other" || counts.other || filterBucket === key).map(({ key, label, action }) =>
            h("button", { key, type: "button", "data-capacity": key, "aria-label": action, "aria-controls": accountsId, "aria-description": `${counts[key]} ${counts[key] === 1 ? "account" : "accounts"}`, "aria-pressed": filterBucket === key,
              onClick: () => setFilterBucket((current) => current === key ? null : key) },
              h("strong", null, counts[key]), h("span", null, label)))),
          h(Distribution, { compact: true, title: "Account capacity", entries: capacityBuckets.map(({ key, label }) => ({
            label, value: counts[key], tone: { capacity: "primary", limit: "danger", other: "neutral" }[key],
          })) })),
        h("section", { className: "el-cap-upcoming", "aria-label": "Upcoming resets" }, h("h2", { "data-el-section-title": "" }, "Upcoming resets"),
          upcoming.length ? h("ol", null, upcoming.map((event) => {
            const name = accountById.get(event.accountId)?.account.label;
            return h("li", { key: event.id }, h("button", { type: "button", title: formatTime(event.resetsAt),
              "aria-label": `Show ${name} ${event.label} reset in calendar`,
              onClick: () => { choose(new Date(event.resetsAt)); calendarHeading.current?.focus(); } },
              h("span", { className: "el-cap-event-time" }, resetCountdown(event.resetsAt, now).replace(/^Resets in /, "")),
              h("span", { className: "el-cap-event-name" }, name, h("small", null, event.label)),
              capacityArrow()));
          })) : h("p", { className: "el-deck-meta" }, "No upcoming resets reported for these accounts."))) : null,
      h("section", { id: accountsId, className: "el-cap-inventory", "aria-label": "Accounts" },
        h("div", { className: "el-cap-list-head" },
          h("div", null, h("h2", { "data-el-section-title": "" }, "Accounts"), h("span", { className: "el-cap-total", role: "status" },
            filterBucket || queryText ? `${accounts.length} of ${capacity.accounts.length}` : capacity.accounts.length),
            filterBucket || queryText ? h("button", { className: "el-cap-clear", type: "button", onClick: () => { setFilterBucket(null); setQuery(""); } }, "Clear filters") : null),
          h(Filter, { value: query, onChange: setQuery, label: "Filter usage accounts", placeholder: "Name, email, provider or status" })),
        accounts.length ? h("div", { className: "el-cap-columns", "aria-hidden": true }, h("span", null, "Account"), h("span", null, "Remaining quota"), h("span", null, "Window reset")) : null,
        accounts.map((reading) => h(CapacityAccount, { key: reading.account.id, reading, now })),
        accounts.length ? null : h("p", { role: "status" }, capacity.accounts.length ? "No accounts match this filter." : "No accounts are available.")),
      h("details", { className: "el-cap-scope" }, h("summary", null, scopeLabel),
        !interactive ? h("p", { className: "el-deck-meta" }, access?.canSignIn === true
          ? "Private accounts require your browser sign-in." : "Private accounts require your browser sign-in in Control Panel.") : null,
        h("div", { className: "el-deck-row-actions" }, signIn, h("a", { href: "https://cp.enrichlayer.com/model-capacity", target: "_blank", rel: "noreferrer" }, "Manage registration in Control Panel"))),
      feedback?.("capacity-login"),
      averages.length ? h("section", { className: "el-deck-section", "aria-label": "Comparable account averages" },
        h("h2", { "data-el-section-title": "" }, "Comparable account averages"),
        h("p", { className: "el-deck-meta" }, "Average remaining quota across comparable accounts, as reported by Control Panel. Limits are per account."),
        averages.map((row) => h("div", { key: row.id, className: "el-deck-window" },
          h("span", null, `${row.provider} · ${row.plan} · ${row.label}`),
          h("progress", { max: 100, value: row.remainingPercent, "aria-label": `${row.provider} ${row.plan} ${row.label} average remaining` }),
          h("span", { className: "el-deck-meta" }, `${Number(row.remainingPercent.toFixed(1))}% left · ${row.sampleSize} accounts`)))) : null,
      !events.length ? h("section", { className: "el-deck-section", "aria-label": "Reset calendar" },
        h("h2", { "data-el-section-title": "" }, "Reset calendar"), h("p", { className: "el-deck-meta" }, "No reset times are available for these accounts."))
      : h("section", { className: "el-deck-section", "aria-label": "Reset calendar" }, h("h2", { ref: calendarHeading, tabIndex: -1, "data-el-section-title": "" }, "Reset calendar"),
        h("p", { className: "el-deck-meta", "aria-live": "polite" }, `${days.week[0].toLocaleDateString()} – ${days.week[6].toLocaleDateString()} · ${Intl.DateTimeFormat().resolvedOptions().timeZone} · Selected ${selected.toLocaleDateString()}`),
        h("div", { className: "el-deck-toolbar" }, h("button", { onClick: () => choose(shiftDay(selected, -7)) }, "Previous week"), h("button", { onClick: () => choose(new Date()) }, "Today"), h("button", { onClick: () => choose(shiftDay(selected, 7)) }, "Next week")),
        h("div", { className: "el-capacity-calendar" }, h("div", null,
          h("div", { className: "el-deck-toolbar" }, h("button", { "aria-label": "Previous month", onClick: () => choose(new Date(selected.getFullYear(), selected.getMonth() - 1, 1, 12)) }, "Previous"),
            h("strong", { "aria-live": "polite" }, selected.toLocaleDateString(undefined, { month: "long", year: "numeric" })),
            h("button", { "aria-label": "Next month", onClick: () => choose(new Date(selected.getFullYear(), selected.getMonth() + 1, 1, 12)) }, "Next")),
          h("div", { className: "el-capacity-weekdays", "aria-hidden": true }, ["M", "T", "W", "T", "F", "S", "S"].map((day, index) => h("span", { key: index }, day))),
          h("div", { className: "el-capacity-days", "aria-label": "Monthly minimap" }, days.month.map((date) => dateButton(date, "month"))),
          h("h3", null, "Selected week"), h("div", { className: "el-capacity-days", "aria-label": "Weekly minimap" }, days.week.map((date) => dateButton(date, "week")))),
          h("div", { "aria-live": "polite" }, h("h3", null, `${days.week[0].toLocaleDateString()} – ${days.week[6].toLocaleDateString()}`),
            weekEvents.length ? h("ol", { className: "el-capacity-events" }, weekEvents.map((event) => {
              const reading = accountById.get(event.accountId);
              if (!reading) return null;
              const { account, stale } = reading;
              return h("li", { key: event.id, "data-selected": dayKey(new Date(event.resetsAt)) === dayKey(selected) },
                h("strong", null, `${account.label} · ${event.label}`),
                h("div", null, h("time", { dateTime: event.resetsAt, title: event.resetsAt }, formatTime(event.resetsAt))),
                h("div", { className: "el-deck-meta" }, account.email || "Email unavailable"),
                h("div", { className: "el-deck-meta" }, `${account.provider} · ${event.model || (event.scope === "account" ? "Shared account quota" : "Scope unknown")}`),
                h("div", { className: "el-deck-meta" }, resetCountdown(event.resetsAt, now), event.stale || stale ? " · Stale observation" : ""));
            })) : h("p", { role: "status" }, "No known resets in this week. Unknown reset times are not predicted.")))));
  }

  /** The Usage view's props: the usage topic, the connect and sign-in operations. */
  type UsageProps = { data: UsageSnapshot; operation: Operation | null; onConnect: (account: UsageAccount) => void; onSignIn: () => void; feedback: Feedback };
  /** The Dispatch view's props: the dispatch topic with the breaker's state, claims and the breaker, and the task a work
   * item asked for. */
  type DispatchProps = {
    data: DispatchSnapshot;
    operation: Operation | null;
    onAccept: (issue: string) => void;
    onBreaker: (action: string) => void;
    feedback: Feedback;
    exactIssue: string | undefined;
  };
  function Usage(props: UsageProps): ReactElement {
    return Object.prototype.hasOwnProperty.call(props.data, "capacity") ? h(Capacity, { value: props.data.capacity, access: props.data.capacityAccess, operation: props.operation, onSignIn: props.onSignIn, feedback: props.feedback }) : h(LegacyUsage, props);
  }

  function LegacyUsage({ data, operation, onConnect, feedback }: UsageProps): ReactElement {
    const [filter, setFilter] = useState("");
    const accounts = useMemo(() => usageAccounts(data), [data]);
    const peakUse = (account: UsageAccount) => Math.max(-1, ...account.windows.map((window) => window.usedPercent ?? -1));
    const visible = accounts.filter((account) => `${account.label} ${account.id} ${account.provider} ${account.state}`.toLowerCase().includes(filter.trim().toLowerCase()))
      .sort((a, b) => Number(a.state === "available") - Number(b.state === "available") || peakUse(b) - peakUse(a));
    const registry = data.accountRegistry;
    const claude = data.claude;
    const codex = data.codex?.usage;
    const pi = data.pi?.usage;
    return h(React.Fragment, null,
      registry?.state && registry.state !== "available" ? h("p", { role: "alert", className: "el-deck-error" }, `Account registry: ${registry.state}${registry.detail ? ` · ${registry.detail}` : ""}`) : null,
      data.usageAuthority === "control-panel" ? h("p", { className: "el-deck-meta", role: "status" }, "Canonical Control Panel observations · no provider scan is triggered by this view.") : null,
      h("div", { className: "el-deck-summary" },
        h("div", { className: "el-deck-metric" }, h("span", null, "Accounts"), h("strong", null, accounts.length)),
        h("div", { className: "el-deck-metric" }, h("span", null, "Available"), h("strong", null, accounts.filter((account) => account.state === "available").length)),
        h("div", { className: "el-deck-metric" }, h("span", null, "Needs attention"), h("strong", null, accounts.filter((account) => account.state !== "available").length))),
      h("div", { className: "el-deck-toolbar" }, h("input", { type: "search", "aria-label": "Filter usage accounts", placeholder: "Filter accounts, providers or states…", value: filter, onInput: (event: FieldInputEvent<HTMLInputElement>) => setFilter(event.target.value) })),
      h("h2", null, "Accounts and limits"),
      visible.length ? h("div", { className: "el-deck-accounts" }, visible.map((account) => h(Account, { key: account.id, account, operation, onConnect }))) : h("p", { role: "status" }, accounts.length ? "No accounts match this filter." : "No account usage is available."),
      feedback?.("*"),
      h("details", null, h("summary", null, "Provider session totals"),
      claude ? h("section", { "aria-label": "Claude subscription limits" }, h("h2", null, `Claude subscription${claude.plan ? ` · ${claude.plan}` : ""}`),
        claude.available ? [claude.fiveHour, claude.weekly, claude.weeklyOpus, claude.weeklySonnet].filter(truthy).map((window, index) => h(Window, { key: index, window: { ...window, id: String(index), label: window.label ?? ["Five hours", "Weekly", "Weekly Opus", "Weekly Sonnet"][index] } })) : h("p", { className: "el-deck-meta" }, "Claude subscription usage is unavailable; this is not zero usage.")) : null,
      codex ? h("section", { "aria-label": "Codex session usage" }, h("h2", null, `Codex session${codex.planType ? ` · ${codex.planType}` : ""}`),
        h("p", null, `${formatNumber(codex.total?.totalTokens)} total tokens · ${formatNumber(codex.total?.outputTokens)} output`),
        codex.primary ? h(Window, { window: { ...codex.primary, label: "Primary rate limit" } }) : null,
        codex.secondary ? h(Window, { window: { ...codex.secondary, label: "Secondary rate limit" } }) : null) : null,
      pi ? h("section", { "aria-label": "Pi session usage" }, h("h2", null, "Pi sessions"),
        h("p", null, `${formatNumber(pi.totalTokens)} tokens · ${formatNumber(pi.input)} input · ${formatNumber(pi.output)} output`),
        h("p", { className: "el-deck-meta" }, `${!isFiniteNumber(pi.estimatedCost) ? "—" : new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(pi.estimatedCost)} estimated provider cost · not subscription quota · ${formatNumber(pi.sessionCount)} sessions`)) : null));
  }

  function Fleet({ data, operation, onOpen, feedback, viewState }: { data: FleetSnapshot; operation: Operation | null; onOpen: (kind: string, session: FleetSession) => void; feedback: Feedback; viewState: ViewState }): ReactElement {
    const [query, setQuery] = useState("");
    const loaded = list(data.sessions);
    const sessions = loaded.filter((session) => matches(session, query));
    const active = sessions.filter((session) => session.active);
    const idle = sessions.filter((session) => !session.active);
    const groupUnnamed = (rows: FleetSession[]) => [...rows.filter((row) => row.title || row.linearIssue || row.branch), ...rows.filter((row) => !row.title && !row.linearIssue && !row.branch)
      .sort((a, b) => String(a.cwd || "").localeCompare(String(b.cwd || "")) || String(a.kind || "").localeCompare(String(b.kind || "")))];
    const activeCount = number(data.active) ?? loaded.filter((session) => session.active).length;
    const total = number(data.sessionWindow?.total) ?? number(data.total) ?? loaded.length;
    const windowCount = number(data.sessionWindow?.count) ?? loaded.length;
    const unavailable = data.available === false;
    function sessionRows(rows: FleetSession[]): ReactElement[] {
      return rows.map((session, index) => {
          const title = text(session.title, 500)?.trim();
          const issue = text(session.linearIssue, 100)?.trim();
          const branch = text(session.branch, 300)?.trim();
          const id = typeof session.sessionId === "string" ? session.sessionId : null;
          const harness = text(session.kind, 50);
          const cwd = text(session.cwd, 1000);
          const identity = id ? `#${id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id}` : null;
          const folder = cwd?.split("/").filter(Boolean).pop();
          const name = title || issue || branch || harness || "Unnamed session";
          const metadata = [harness !== name ? harness : null, branch !== name ? branch : null, title && issue && issue !== name ? h(IssueLink, { issue }) : null].filter(Boolean);
          return h("tr", { key: session.sessionId ?? index },
            h("td", null,
              h("span", { className: "el-deck-strong" }, !title && issue ? h(IssueLink, { issue }) : name),
              metadata.length ? h("div", { className: "el-deck-meta" }, metadata.map((item, index) => h(React.Fragment, { key: index },
                index ? " · " : null, item))) : null,
              id ? h("details", null, h("summary", null, "ID ", h("code", null, identity)), h("code", null, id)) : null),
            h("td", { title: cwd ?? "" }, folder ?? "—"),
            h("td", null, h(Time, { value: session.lastActivity })),
            h("td", null, h("div", { className: "el-deck-table-actions" },
              h("button", { type: "button", disabled: operation?.busy, "aria-label": `Open folder for ${id ?? name}`, onClick: () => onOpen("open-cwd", session) }, "Open folder"),
              h("button", { type: "button", disabled: operation?.busy, "aria-label": `Reveal transcript for ${id ?? name}`, onClick: () => onOpen("reveal-transcript", session) }, "Transcript"))));
        });
    }
    const groups: TableGroup[] = [
      { id: "active", label: `Active sessions (${formatNumber(active.length)})`, rows: active.length ? sessionRows(groupUnnamed(active)) :
        h("tr", null, h("td", { colSpan: 4, className: "el-deck-meta" }, query.trim() ? "No active sessions match." : "No active sessions were reported.")) },
    ];
    if (idle.length) groups.push({ id: "idle", label: `Idle sessions (${formatNumber(idle.length)})`, rows: sessionRows(groupUnnamed(idle)) });
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Fleet snapshot unavailable", tone: "danger" }, text(data.error, 1000)) : null,
      loaded.length > 0 && h(Distribution, { title: "Activity in loaded sessions", entries: [
        { label: "Active", value: loaded.filter(s => s.active === true).length, tone: "primary" },
        { label: "Idle", value: loaded.filter(s => s.active === false).length, tone: "neutral" },
        ...loaded.some(s => typeof s.active !== "boolean") ? [{ label: "Unreported", value: loaded.filter(s => typeof s.active !== "boolean").length, tone: "warning" }] : [],
      ] }),
      !unavailable || loaded.length ? h("div", { className: "el-deck-toolbar" },
        loaded.length ? h(Filter, { value: query, onChange: setQuery, label: "Filter sessions", placeholder: "Session, issue, branch, or folder…" }) : null,
        h("p", { className: "el-deck-meta" },
          data.sessionWindow?.truncated
            ? `${formatNumber(activeCount)} active · ${formatNumber(windowCount)} of ${formatNumber(total)} sessions loaded. Search covers the loaded sessions.`
            : `${formatNumber(activeCount)} active · ${formatNumber(total)} sessions`,
          viewState !== "current" && data.generatedAt ? h(React.Fragment, null, " · Last observed ", h(Time, { value: data.generatedAt })) : null)) : null,
      feedback?.("fleet:*"),
      !sessions.length && (!unavailable || loaded.length) ? h("p", { role: "status" }, loaded.length ? "No sessions match this filter." : "No agent sessions are reported.") : null,
      sessions.length ? h(Table, { label: "Fleet sessions", className: "el-deck-fleet", columns: ["Session", "Working folder", "Last activity", "Actions"], groups }) : null);
  }

  function Dispatch({ data, operation, onAccept, onBreaker, feedback, exactIssue }: DispatchProps): ReactElement {
    const [query, setQuery] = useState("");
    const [outcome, setOutcome] = useState("");
    const [historyLimit, setHistoryLimit] = useState(10);
    const loaded = list(data.tasks);
    const tasks = loaded.filter((task) => (!exactIssue || task.issue === exactIssue) && matches(task, query));
    const ready: DispatchTask[] = [], blocked: DispatchTask[] = [], current: DispatchTask[] = [], history: DispatchTask[] = [];
    for (const task of tasks) {
      if (task.status === "queued" && ISSUE_ID.test(task.issue ?? "")) ready.push(task);
      else if (isOneOf(["blocked", "queued"], task.status)) blocked.push(task);
      else if (isOneOf(["done", "completed", "cancelled", "failed"], task.status)) history.push(task);
      else current.push(task);
    }
    const historyRows = history.filter((task) => !outcome || task.status === outcome);
    const running = data.breaker === "running";
    const paused = data.breaker === "paused";
    const unavailable = data.available === false;
    const displayEmpty = !unavailable || loaded.length > 0;
    const columns = ["Issue", "Status", "Harness", "Action"];
    function taskRows(rows: DispatchTask[], claim = false, showAction = true): ReactElement[] {
      return rows.map((task, index) => h("tr", { key: task.id ?? index },
        h("th", { scope: "row" }, h(IssueLink, { issue: task.issue }),
          task.title ? h("div", null, text(task.title, 500)) : null,
          task.repo ? h("div", { className: "el-deck-meta" }, text(task.repo, 300)) : null),
        h("td", null, h(Status, {
          label: task.status === "queued" && !claim ? "Issue ID required" : stateLabel(task.status),
          tone: task.status === "failed" ? "danger" : isOneOf(["blocked", "needs-feedback"], task.status) || !claim && task.status === "queued" ? "warning" : "neutral",
        }), task.status === "blocked" ? h("div", { className: "el-deck-meta" }, text(task.blockedReason ?? task.reason ?? task.detail, 600) || (ISSUE_ID.test(task.issue ?? "") ? null : "No reason reported.")) : null),
        h("td", null, text(task.harness, 50) ?? "—",
          task.who ? h("div", { className: "el-deck-meta" }, text(task.who, 200)) : null),
        showAction ? h("td", null, claim ? h("button", {
          type: "button", disabled: operation?.busy || !running, "aria-label": `Claim task ${task.issue}`, onClick: () => onAccept(task.issue),
        }, operation?.busy && operation.id === task.issue ? "Claiming…" : "Claim task") : null) : null));
    }
    function queueGroup(label: string, rows: DispatchTask[], emptyMessage?: string, claim = false, hint?: string | null): TableGroup {
      return { id: label, label: rows.length ? h(React.Fragment, null, label, " ",
        h("span", { className: "el-deck-count" }, formatNumber(rows.length)),
        hint ? h("span", { className: "el-deck-meta" }, hint) : null) : label,
        rows: rows.length ? taskRows(rows, claim) :
          h("tr", null, h("td", { colSpan: columns.length, className: "el-deck-meta" }, emptyMessage)) };
    }
    const groups = [
      queueGroup("Ready to claim", ready, query.trim() ? "No claimable tasks match this filter." : "No tasks are ready to claim.", true),
      queueGroup("Blocked", blocked, query.trim() ? "No blocked tasks match this filter." : "No tasks are blocked.", false,
        blocked.some((task) => task.status === "blocked" && ISSUE_ID.test(task.issue ?? "") && !text(task.blockedReason ?? task.reason ?? task.detail, 600)) ? "Open the issue when no blocker detail is shown." : null),
    ];
    if (current.length) groups.push(queueGroup("Other current tasks", current));
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Dispatch queue unavailable", tone: "danger" }, text(data.error, 1000)) : null,
      tasks.length > 0 && h(Distribution, { title: query.trim() ? "Matching tasks" : "Loaded dispatch tasks", entries: [
        { label: "Ready", value: ready.length, tone: "primary" }, { label: "Blocked", value: blocked.length, tone: "warning" },
        { label: "Other current", value: current.length, tone: "info" }, { label: "History", value: history.length, tone: "neutral" },
      ] }),
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter dispatch tasks", placeholder: "Issue, repository, or harness…" }),
        h(Status, { label: running ? "Queue running" : paused ? "Queue paused" : "Queue status unknown", tone: running ? "positive" : "warning" })) : null,
      ready.length && !running ? h("p", { className: "el-deck-meta" }, paused
        ? "Global dispatch is paused. Resume it in Global dispatch controls to claim tasks."
        : "Refresh to verify dispatch before claiming tasks.") : null,
      operation?.kind === "accept" ? feedback?.(operation.id) : null,
      displayEmpty ? h(Table, { responsiveRows: true, label: "Dispatch queue", columns, groups, className: "el-deck-dispatch" }) : null,
      h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Global dispatch controls"),
        h("p", { className: "el-deck-meta" }, "Pausing prevents new claims across the entire queue."),
        h("div", { className: "el-deck-row-actions" },
          !loaded.length ? h(Status, { label: running ? "Running" : paused ? "Paused" : "Queue status unknown", tone: running ? "positive" : "warning" }) : null,
          running || paused ? h("button", {
            type: "button", className: running ? "el-deck-danger" : "el-deck-positive", disabled: operation?.busy,
            onClick: () => onBreaker(running ? "abort" : "resume"),
          }, running ? "Pause all dispatch claims" : "Resume dispatch claims") : h("span", { className: "el-deck-meta" }, "Refresh to verify dispatch before changing it.")),
        feedback?.("dispatch-abort", "dispatch-resume")),
      history.length ? h("details", { open: query.trim() ? true : undefined },
        h("summary", null, `Task history (${formatNumber(history.length)})`),
        h("div", { className: "el-deck-toolbar" },
          h("label", null, "Outcome ", h("select", { value: outcome, onChange: (event: FieldChangeEvent<HTMLSelectElement>) => { setOutcome(event.target.value); setHistoryLimit(10); } },
            h("option", { value: "" }, "All outcomes"), [...new Set(history.map((row) => row.status))].sort().map((status) => h("option", { key: status, value: status }, stateLabel(status))))),
          h("span", { className: "el-deck-meta" }, `${Math.min(historyRows.length, historyLimit)} of ${historyRows.length} matching tasks`)),
        h(Table, { label: "Task history", columns: columns.slice(0, -1), className: "el-deck-dispatch el-deck-dispatch-history" }, taskRows(historyRows.slice(0, historyLimit), false, false)),
        historyRows.length > historyLimit ? h("button", { type: "button", onClick: () => setHistoryLimit((n) => n + 10) }, "Show more history") : null) : null);
  }

  function Mrs({ data, viewState }: { data: MergeRequestsSnapshot; viewState: ViewState }): ReactElement | null {
    const [query, setQuery] = useState("");
    const loaded = list(data.mrs);
    const mrs = loaded.filter((mr) => matches(mr, query));
    const showReview = mrs.some((mr) => mr.draft || text(mr.reviewState, 100));
    const repo = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const unavailable = data.available === false || Boolean(error);
    if (!repo && !unavailable && !loaded.length) return null;
    return h("section", { className: "el-deck-section", "aria-label": "Project merge requests" },
      repo ? h("p", { className: "el-deck-meta" }, "GitLab project ", h("strong", null, repo)) : null,
      unavailable ? h(Notice, { title: "Merge requests unavailable", tone: "danger" }, error) : null,
      showReview && mrs.length > 1 && h(Distribution, { title: query.trim() ? "Matching review states" : "Loaded review states",
        entries: distributionByState(mrs, mr => mr.draft ? "draft" : mr.reviewState) }),
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter open merge requests", placeholder: "Search this project’s loaded rows…" }),
        h("p", { className: "el-deck-meta" }, `${formatNumber(loaded.length)} open`)) : null,
      mrs.length && !showReview ? h("p", { className: "el-deck-meta" }, "No review state reported for these merge requests.") : null,
      mrs.length ? h(Table, { responsiveRows: true, label: "Open merge requests", className: "el-deck-project-list", columns: showReview ? ["Merge request", "Review", "Updated"] : ["Merge request", "Updated"] },
        mrs.map((mr, index) => {
          const id = mr.iid == null ? null : `!${mr.iid}`;
          const title = [text(mr.title, 500) ?? "Untitled merge request", id].filter(Boolean).join(" · ");
          return h("tr", { key: mr.iid ?? index },
            h("td", null,
              /^https:\/\//.test(mr.webUrl ?? "") ? h("a", { className: "el-deck-strong", href: mr.webUrl, target: "_blank", rel: "noreferrer" }, title) : h("span", { className: "el-deck-strong" }, title),
              mr.author || mr.sourceBranch ? h("details", null, h("summary", null, "Author and source branch"),
                mr.author ? h("div", null, text(mr.author, 200)) : null, mr.sourceBranch ? h("code", null, text(mr.sourceBranch, 300)) : null) : null),
            showReview ? h("td", null, mr.draft ? h(Status, { label: "Draft" }) : text(mr.reviewState, 100) ?? "Not reported") : null,
            h("td", null, h(Time, { value: mr.updatedAt })));
        })) : loaded.length ? h("p", { role: "status" }, "No merge requests match this filter.")
        : viewState === "stale" ? h("p", { role: "status" }, "The last observation contained no open merge requests.")
        : ["current", "unknown"].includes(viewState) ? h("p", { role: "status" }, "This project has no open merge requests.") : null);
  }

  function SetupHealth({ data, operation, onHeal, feedback, initialFilter }: { data: SetupHealthSnapshot; operation: Operation | null; onHeal: () => void; feedback: Feedback; initialFilter: string }): ReactElement {
    const [query, setQuery] = useState(initialFilter ?? "");
    const findings = list(data.findings);
    const classify = (finding: SetupFinding) => {
      if (finding.severity === "ok") return "Passed";
      if (finding.transient === true) return "Retry on refresh";
      if (finding.category === "gated-infra") return "Shared infrastructure";
      if (finding.category === "gated-provisioning") return "Access required";
      if (finding.category === "gated-credential" || finding.fixKind === "interactive") return "Interactive credential setup";
      if (finding.category === "operator" || finding.fix) return "Local setup";
      return "Needs diagnosis";
    };
    const severityLabel: Readonly<Record<string, string>> = { broken: "Broken", degraded: "Degraded", ok: "Passed" };
    const severityTone: Readonly<Record<string, string>> = { broken: "danger", degraded: "warning", ok: "positive" };
    const severityOrder: Readonly<Record<string, number>> = { broken: 0, degraded: 1, ok: 3 };
    const ordered = [...findings].sort((a, b) =>
      (severityOrder[a.severity] ?? 2) - (severityOrder[b.severity] ?? 2));
    const matching = ordered.filter((finding) => matches(finding, query));
    const issues = matching.filter((finding) => finding.severity !== "ok");
    const passed = matching.filter((finding) => finding.severity === "ok");
    const results = (label: string, rows: SetupFinding[]) => h(Table, { label, className: "el-deck-checks", columns: ["Check", "Result", "Next step"] },
      rows.map((finding, index) => {
        const check = text(finding.id, 200) ?? "Unknown check";
        return h("tr", { key: finding.id ?? index },
          h("td", null, h("strong", { className: "el-deck-strong" }, text(finding.title, 200) ?? check.replaceAll("-", " ")),
            finding.severity !== "ok" ? h("div", null, diagnosticSummary(text(finding.impact, 500) ?? text(finding.detail, 2000) ?? "")) : null,
            finding.classification ? h("div", { className: "el-deck-meta" }, text(finding.classification, 100)) : null),
          h("td", null, h(Status, { label: severityLabel[finding.severity] ?? "Unknown", tone: severityTone[finding.severity] ?? "neutral" })),
          h("td", null, h("details", null, h("summary", null, "Check details"),
              h("code", null, check), finding.impact && finding.impact !== finding.detail ? h("p", null, text(finding.impact)) : null,
              h("p", null, typeof finding.detail === "string" ? finding.detail : "No details reported.")),
            finding.fix ? h("details", null, h("summary", null, "Show repair steps"), h("code", null, text(finding.fix, 2000))) : null));
      }));
    const hasUnresolved = findings.some((finding) => finding.severity !== "ok");
    const repairable = findings.filter((item) => item.severity !== "ok" && item.fix && item.fixKind !== "interactive" && (!item.category || item.category === "operator"));
    const categories = [...new Set(issues.map(classify))];
    return h(React.Fragment, null,
      data.available === false ? h(Notice, { title: "Setup checks are incomplete", tone: "warning" },
        findings.length ? "The results below cover only the checks that returned an observation." : "No check results are available. Refresh to try the checks again.") : null,
      findings.length ? h(Distribution, { title: "Observed check outcomes", entries: [
        ...(["broken", "degraded", "ok"] satisfies ("broken" | "degraded" | "ok")[]).map(severity => ({ label: severityLabel[severity], value: findings.filter(finding => finding.severity === severity).length,
          tone: { broken: "danger", degraded: "warning", ok: "success" }[severity] })),
        ...findings.some(finding => !severityLabel[finding.severity]) ? [{ label: "Unreported", value: findings.filter(finding => !severityLabel[finding.severity]).length, tone: "neutral" }] : [],
      ] }) : null,
      findings.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter health findings" })) : null,
      issues.length ? h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Needs attention"), categories.map((category) => h("section", { key: category }, h("h3", null, category), results(category, issues.filter((row) => classify(row) === category))))) : null,
      query && !matching.length ? h("p", { role: "status" }, "No loaded checks match this search.") : null,
      !hasUnresolved && data.available !== false ? h("p", { role: "status" }, "No setup checks need attention.") : null,
      repairable.length || operation?.id === "heal-setup" ? h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Local repair"),
        h("p", { className: "el-deck-meta" }, `Repair setup applies the eligible fixes on this machine and checks setup again. Eligible checks: ${repairable.map((item) => item.id).join(", ") || "none in this observation"}.`),
        h("button", { type: "button", disabled: operation?.busy, onClick: onHeal }, "Repair setup"),
        feedback?.("heal-setup")) : null,
      passed.length ? h("details", { open: !issues.length || Boolean(query) },
        h("summary", null, `Passing checks (${passed.length})`), results("Passing checks", passed)) : null);
  }

  /** A stat row reading as [label, value]. */
  type StatPair = [string, ReactNode];
  /** A hygiene run: a scan, a cleanup preview, or the cleanup itself. */
  type HygieneMode = "scan" | "preview" | "apply";
  /** The Hygiene view's props: the hygiene topic, the automatic cleanup setting's reads, and el-deck hygiene runs. */
  type HygieneProps = {
    data: HygieneSnapshot;
    operation: Operation | null;
    onReadAutoClean: () => Promise<SidecarFrame | null>;
    onToggle: () => Promise<SidecarFrame | null>;
    onCli: RunCli;
    feedback: Feedback;
  };
  function Hygiene({ data, operation, onReadAutoClean, onToggle, onCli, feedback }: HygieneProps): ReactElement {
    const [enabled, setEnabled] = useState<boolean | null>(null);
    const [checkedAt, setCheckedAt] = useState<number | null>(null);
    const [settingAttempted, setSettingAttempted] = useState(false);
    const [consent, setConsent] = useState(false);
    const [report, setReport] = useState<{ mode: HygieneMode; result: HygieneReport } | null>(null);
    const [applied, setApplied] = useState<HygieneReport | null>(null);
    const free = data.available === false ? null : number(data.freeDiskGb);
    const threshold = number(data.pressureThresholdGb);
    const gib = (value: number | null) => value === null ? "Unknown" : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)} GiB`;
    const diskShortfall = data.pressured === true && threshold !== null && free !== null && free < threshold;
    const reportLabel = { scan: "Worktree scan", preview: "Cleanup preview", apply: "Cleanup result" };
    async function readPreference(read: () => Promise<SidecarFrame | null>) {
      setSettingAttempted(true);
      const result = await read();
      setEnabled(typeof result?.data?.enabled === "boolean" ? result.data.enabled : null);
      setCheckedAt(typeof result?.data?.enabled === "boolean" ? Date.now() : null);
    }
    async function run(mode: HygieneMode) {
      if (operation?.busy) return;
      if (mode === "apply" && (report?.mode !== "preview" || report.result.coverage?.partial === true || !consent)) return;
      setConsent(false);
      if (mode === "apply") setApplied(null);
      else { setReport(null); setApplied(null); }
      const [id, args]: [string, string[]] = mode === "scan" ? ["hygiene-scan", ["hygiene", "scan", "--json"]]
        : mode === "preview" ? ["hygiene-dry-run", ["hygiene", "clean", "--dry-run", "--json"]]
        : ["hygiene-apply", ["hygiene", "clean", "--apply", "--protect-live", "--json"]];
      const output = await onCli(id, reportLabel[mode], args);
      if (typeof output !== "string") return;
      let result;
      // el-deck hygiene --json: its summary is checked below, as it always was.
      try { result = JSON.parse(output) as HygieneReport | null; } catch { return; }
      if (!result || number(result?.summary?.safe) === null) return;
      if (mode === "apply") { setApplied(result); setReport(null); }
      else setReport({ mode, result });
    }
    const preview = report?.mode === "preview" ? report.result : null;
    const previewRows = list(preview?.worktrees).filter((row) => row.klass === "SAFE");
    const previewReady = preview && preview.coverage?.partial !== true;
    return h(React.Fragment, null,
      data.available === false ? h(Notice, { title: "Disk and worktree readings unavailable", tone: "warning" },
        "Refresh to retry the readings, or run a worktree scan below.") : null,
      data.pressured === true && data.available !== false ? h(Notice, { title: "Disk pressure", tone: "warning" },
        diskShortfall ? `${gib(threshold - free)} below the free-space threshold · ${gib(free)} free.` : "The disk or worktree count has crossed a configured threshold.") : null,
      h("div", { className: "el-operator-stats", "aria-label": "Disk and worktree health" }, h(StatRow, { items: [...(diskShortfall ? [] : [["Free space", gib(free)] satisfies StatPair, [free !== null && threshold !== null && free < threshold ? "Below free-space threshold" : "Headroom above threshold", gib(free === null || threshold === null ? null : Math.abs(free - threshold))] satisfies StatPair]),
          ["Worktrees", data.available === false ? "Unknown" : formatNumber(number(data.totalWorktrees))] satisfies StatPair,
          ["Reaper cycles without reclaim", data.available === false ? "Unknown" : number(data.reaperDryCycles) ?? "Unknown"] satisfies StatPair]
          .map(([label, value]) => ({ label, value })) })),
      h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Worktree and cache cleanup"),
        h("p", { className: "el-deck-meta" }, "Scan checked-out repositories, then preview what the cleanup would consider. Apply checks eligibility and active processes again."),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("scan") }, "Scan worktrees"),
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("preview") }, "Preview cleanup")),
        report ? h("div", null,
          h("h3", null, reportLabel[report.mode]),
          h("p", null, `${report.result.summary.safe} eligible worktrees${number(report.result.summary.review) === null ? "" : `, ${report.result.summary.review} need review`}`),
          report.result.coverage?.partial === true ? h(Notice, { title: "Partial scan", tone: "warning" },
            `Scanned ${formatNumber(number(report.result.coverage.reposScanned))} of ${formatNumber(number(report.result.coverage.reposTotal))} repositories. Run a complete preview before applying cleanup.`) : null,
          previewRows.length ? h("details", null,
            h("summary", null, `Eligible worktrees (${previewRows.length})`),
            h("ul", null, previewRows.map((row, index) => h("li", { key: row.path ?? index },
              h("strong", null, text(row.repoName, 200) ?? "Worktree"), " · ", text(row.branch, 200) ?? "Detached checkout",
              h("div", { className: "el-deck-meta" }, text(row.path, 1000), row.reason ? ` · ${text(row.reason, 1000)}` : ""))))) : null) : null,
        feedback?.("hygiene-scan", "hygiene-dry-run"),
        h("div", { className: "el-deck-action-scope" },
          h("p", { className: "el-deck-meta" }, previewReady
            ? "Applies protected cleanup across the scanned repositories and eligible local caches and resources. The preview enumerates worktrees. Resource eligibility is checked when cleanup runs."
            : "Run a cleanup preview to review the scope before applying it."),
          h("label", null, h("input", { type: "checkbox", checked: consent, disabled: !previewReady || operation?.busy, onChange: (event: FieldChangeEvent<HTMLInputElement>) => setConsent(event.target.checked) }), " Allow protected cleanup of eligible worktrees and caches"),
          h("div", { className: "el-deck-row-actions" },
            h("button", { type: "button", className: "el-deck-danger", disabled: !previewReady || !consent || operation?.busy, onClick: () => run("apply") }, "Apply cleanup")),
          applied ? h("p", { role: "status" }, `Removed ${list(applied.removed).length} worktrees. ${list(applied.skippedPreRemove).length + list(applied.skippedRemove).length} eligible worktrees were kept after safety checks or removal refusals.`) : null,
          feedback?.("hygiene-apply"))),
      h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Automatic worktree cleanup"),
        h("div", { className: "el-deck-toolbar" },
          h(Status, { label: enabled === null ? (settingAttempted ? "Current setting unavailable" : "Automatic cleanup hasn’t been checked") : enabled ? "Enabled" : "Disabled", tone: enabled === true ? "positive" : "neutral" }),
          onReadAutoClean ? h("button", { type: "button", disabled: operation?.busy, onClick: () => readPreference(onReadAutoClean) }, "Read current setting") : null,
          checkedAt ? h("span", { className: "el-deck-meta" }, "Checked ", h(Time, { value: checkedAt })) : null,
          enabled !== null ? h("button", { type: "button", disabled: operation?.busy, onClick: () => readPreference(onToggle) },
            enabled ? "Disable automatic cleanup" : "Enable automatic cleanup") : null),
        h("p", { className: "el-deck-meta" }, "This preference controls the local el-deck reaper."),
        feedback?.("read-auto-clean", "toggle-auto-clean")));
  }

  /** A day's setup or first-command timings, checked: medians and 95th percentiles in ms, and the failure rate. */
  type Timings = { p50Ms: number | null; p95Ms: number | null; failureRate: number | null };
  /** A day of the Factory durability report with its timings checked. */
  type DurabilityDay = Omit<FactoryDurabilityDay, "setup" | "createToFirstExec"> & { setup: Timings | null; createToFirstExec: Timings | null };
  function FactoryDurability({ data }: { data: FactoryDurabilitySnapshot }): ReactElement {
    const [selectedDate, setSelectedDate] = useState("");
    function timings(sample: TimingSample | null | undefined): Timings | null {
      if (!sample || sample.count === 0) return null;
      const duration = (value: unknown) => isFiniteNumber(value) && value >= 0 ? value : null;
      const rate = sample.failureRate;
      return { p50Ms: duration(sample.p50Ms), p95Ms: duration(sample.p95Ms),
        failureRate: isFiniteNumber(rate) && rate >= 0 && rate <= 1 ? rate : null };
    }
    const days = list(data.report?.days).map(day => ({ ...day, setup: timings(day.setup), createToFirstExec: timings(day.createToFirstExec) }))
      .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
    const formatMinutes = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
    const minutes = (value: unknown) => {
      const ms = number(value);
      return ms === null ? "—" : ms > 0 && ms < 600 ? "<0.01" : formatMinutes.format(ms / 60_000);
    };
    const failureRate = (setup: Timings | null | undefined) => !isFiniteNumber(setup?.failureRate) ? "—" : `${Math.round(setup.failureRate * 100)}%`;
    const selected = days.find(day => day.date === selectedDate) ?? days[0];
    const metrics: [string, (day: DurabilityDay) => string][] = [
      ["Fences opened", day => formatNumber(number(day.fencesOpened))],
      ["Admission held (min)", day => formatNumber(number(day.fenceMinutes))],
      ["Setup failure rate", day => failureRate(day.setup)],
      ["Lease budget lapses", day => formatNumber(number(day.leaseBudgetLapses))],
      ["Setup median (min)", day => minutes(day.setup?.p50Ms)],
      ["Setup p95 (min)", day => minutes(day.setup?.p95Ms)],
      ["First command median (min)", day => minutes(day.createToFirstExec?.p50Ms)],
      ["First command p95 (min)", day => minutes(day.createToFirstExec?.p95Ms)],
    ];
    const latest = days.find((day) => [day.fenceMinutes, day.leaseBudgetLapses, day.setup?.failureRate, day.setup?.p95Ms, day.createToFirstExec?.p95Ms].some((value) => number(value) !== null));
    const previous = latest && days[days.indexOf(latest) + 1];
    const signals = latest ? [
      (number(latest.setup?.failureRate) ?? 0) > 0 ? ["Setup failures", `${failureRate(latest.setup)} of setup attempts failed`] : null,
      (number(latest.leaseBudgetLapses) ?? 0) > 0 ? ["Lease budget lapses", `${formatNumber(latest.leaseBudgetLapses)} lease budget lapses`] : null,
      (number(latest.fenceMinutes) ?? 0) > 0 ? ["Blocked admission", `${formatNumber(latest.fenceMinutes)} minutes of blocked author admission`] : null,
      isFiniteNumber(previous?.setup?.p95Ms) && (number(latest.setup?.p95Ms) ?? 0) > previous.setup.p95Ms
        ? ["Setup p95", `95th percentile setup time rose to ${minutes(latest.setup?.p95Ms)} min from ${minutes(previous.setup.p95Ms)} min`] : null,
      isFiniteNumber(previous?.createToFirstExec?.p95Ms) && (number(latest.createToFirstExec?.p95Ms) ?? 0) > previous.createToFirstExec.p95Ms
        ? ["First command p95", `95th percentile time to first successful command rose to ${minutes(latest.createToFirstExec?.p95Ms)} min from ${minutes(previous.createToFirstExec.p95Ms)} min`] : null,
    ].filter(truthy) : [];
    const dayDelta = latest && previous && parseTime(latest.date) - parseTime(previous.date) === 86_400_000
      ? ([
          ["Blocked admission", number(latest.fenceMinutes), number(previous.fenceMinutes), "min"],
          ["Lease budget lapses", number(latest.leaseBudgetLapses), number(previous.leaseBudgetLapses), "lapses"],
          ["Setup failures", number(latest.setup?.failureRate), number(previous.setup?.failureRate), "rate"],
          ["Setup p95", number(latest.setup?.p95Ms), number(previous.setup?.p95Ms), "ms"],
          ["First command p95", number(latest.createToFirstExec?.p95Ms), number(previous.createToFirstExec?.p95Ms), "ms"],
        ] satisfies [string, number | null, number | null, string][]).filter((delta): delta is [string, number, number, string] => {
          const [, value, before] = delta;
          return value !== null && before !== null && before > 0 && value !== before;
        })
          .sort((a, b) => Math.abs(b[1] - b[2]) / Math.abs(b[2]) - Math.abs(a[1] - a[2]) / Math.abs(a[2]))[0] : null;
    const quantity = (n: number, unit: string) => unit === "ms" ? `${minutes(n)} min` : unit === "rate" ? `${Math.round(n * 100)}%` : `${formatNumber(n)} ${unit}`;
    const numericColumns = (labels: string[]): TableColumn[] => ["Day (UTC)", ...labels.map((label) => ({ label, numeric: true }))];
    return h(React.Fragment, null,
      data.available === false ? h(Notice, { title: "Factory durability report unavailable", tone: "warning" }, text(data.error, 1000) ?? "Refresh to retry the Factory report.") : null,
      selected ? h("section", { className: "el-deck-section", "aria-label": "Daily measurements" },
        h("h2", { "data-el-section-title": "" }, "Daily measurements"),
        h("label", { className: "el-deck-filter" }, "Day (UTC)",
          h("select", { value: selected.date ?? "", onChange: (event: FieldChangeEvent<HTMLSelectElement>) => setSelectedDate(event.target.value) },
            days.map((day, index) => h("option", { key: day.date ?? index, value: day.date ?? "" }, text(day.date, 30) ?? "Unreported date")))),
        h("dl", { className: "el-deck-facts" }, metrics.map(([label, value]) =>
          h(React.Fragment, { key: label }, h("dt", null, label), h("dd", null, value(selected))))),
        h("details", null, h("summary", null, "Compare days"),
          h("p", { className: "el-deck-meta" }, "Fences pause workspace admission. First command measures the time from workspace creation to its first successful command. A dash means no measurement."),
          ([["Daily Factory reliability", metrics.slice(0, 4)], ["Daily Factory latency", metrics.slice(4)]] satisfies [string, typeof metrics][]).map(([label, columns]) =>
            h(Table, { key: label, label, className: "el-deck-daily", columns: numericColumns(columns.map(([name]) => name)) },
              days.map((day, index) => h("tr", { key: day.date ?? index, "data-selected": day === selected },
                h("th", { scope: "row" }, text(day.date, 30) ?? "—"),
                columns.map(([name, value]) => h("td", { key: name }, value(day)))))))))
        : data.available === false ? null : h("p", { role: "status" }, "The Factory report contains no daily measurements."),
      days.length > 1 && h("div", { className: "el-chart-pair" },
        h(DailyBars, { title: "Setup failure rate by day", unit: "%", maximum: 100,
          samples: [...days].reverse().filter((day): day is DurabilityDay & { date: string } => Boolean(day.date)).map(day => ({ day: day.date, value: !isFiniteNumber(day.setup?.failureRate) ? null : day.setup.failureRate * 100 })) }),
        h(DailyBars, { title: "First command p95 by day", unit: " min",
          samples: [...days].reverse().filter((day): day is DurabilityDay & { date: string } => Boolean(day.date)).map(day => ({ day: day.date, value: !isFiniteNumber(day.createToFirstExec?.p95Ms) ? null : day.createToFirstExec.p95Ms / 60_000 })) })),
      latest ? h(Notice, { title: `Latest measurements · ${latest.date}`, tone: signals.length ? "warning" : "neutral" },
        dayDelta ? h("p", null, h("strong", null, `${dayDelta[0]} · ${quantity(dayDelta[1], dayDelta[3])}`),
          ` on ${latest.date} UTC, compared with ${quantity(dayDelta[2], dayDelta[3])} on ${previous?.date}. Largest relative daily change.`) : null,
        signals.length ? h("ul", { className: "el-deck-compact-list" }, signals.filter(([name]) => name !== dayDelta?.[0]).map(([name, signal]) => h("li", { key: name }, signal)))
          : dayDelta ? null : "The tables below show the latest daily measurements and where the report has gaps.") : null);
  }

  function AgentGraph({ data, viewState }: { data: AgentGraphSnapshot; viewState: ViewState }): ReactElement {
    const [query, setQuery] = useState("");
    const [chosenParent, setChosenParent] = useState("");
    const [showAllChildren, setShowAllChildren] = useState(false);
    const nodes = list(data.nodes).filter(truthy);
    const edges = list(data.edges).filter((edge): edge is AgentEdge => typeof edge?.from === "string" && typeof edge?.to === "string");
    const nodeById = new Map(nodes.map((node) => [node.id, node]));
    const connections = new Map<string, AgentEdge[]>();
    for (const edge of edges) {
      for (const id of [edge.from, edge.to]) {
        const related = connections.get(id) ?? [];
        related.push(edge);
        connections.set(id, related);
      }
    }
    const shortId = (id: unknown) => text(id, 200)?.slice(0, 12) ?? "Unknown entity";
    const entityLabel = (node: AgentNode | null | undefined, id = node?.id) => text(node?.title, 320) ?? text(node?.who, 200) ?? text(node?.subagentType, 100) ??
      text(node?.branch, 300) ?? text(node?.repo, 250) ??
      [text(node?.harness, 50), shortId(id)].filter(Boolean).join(" · ");
    const parents = [...new Set(edges.map(edge => edge.from))];
    const parent = parents.includes(chosenParent) ? chosenParent : parents[0];
    const children = parent ? edges.filter(edge => edge.from === parent) : [];
    function pickParent(id: string) { setChosenParent(id); setShowAllChildren(false); }
    const labelCounts = new Map<string, number>();
    for (const node of nodes) {
      const name = entityLabel(node);
      labelCounts.set(name, (labelCounts.get(name) ?? 0) + 1);
    }
    const visible = nodes.filter((node) => [entityLabel(node), node.id, node.kind, node.harness, node.repo, node.branch, node.linearIssue, node.collision ? "identity collision" : ""]
      .filter((value) => typeof value === "string").join(" ").toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => Number(Boolean(b.collision)) - Number(Boolean(a.collision)) || Number(Boolean(b.active)) - Number(Boolean(a.active)));
    const unavailable = data.available === false || !Array.isArray(data.nodes) || viewState === "unavailable";
    const unconfirmed = ["stale", "unconfirmed", "partial", "unknown"].includes(viewState);
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Agent graph unavailable", tone: "warning" },
        text(data.error, 1000) ?? "Refresh to retry the Fleet and Team agents sources.") : null,
      nodes.length > 1 && h(Distribution, { title: "Loaded agent entities", entries: [
        { label: "With relationships", value: nodes.filter(node => node.id !== undefined && connections.has(node.id)).length, tone: "info" },
        { label: "Without a loaded relationship", value: nodes.filter(node => node.id === undefined || !connections.has(node.id)).length, tone: "neutral" },
      ] }),
      children.length > 0 && h("figure", { "aria-label": "Agent relationships", className: "el-operator-chart el-agent-family" },
        h("figcaption", { "data-el-section-title": "" }, "Agent relationships"),
        h("div", { className: "el-agent-family-body" },
          h("select", { "aria-label": "Parent agent", value: parent, onChange: (event: FieldChangeEvent<HTMLSelectElement>) => pickParent(event.target.value) },
            parents.map(id => h("option", { key: id, value: id }, entityLabel(nodeById.get(id), id)))),
          h("div", null, h("p", { className: "el-deck-meta" }, "Spawned agents"),
            h("ul", null, (showAllChildren ? children : children.slice(0, 5)).map((edge, index) => h("li", { key: index },
              h("span", { "aria-hidden": true }, "→"),
              nodeById.has(edge.to)
                ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => setQuery(edge.to),
                    title: "Filter the entity table to this agent" }, entityLabel(nodeById.get(edge.to), edge.to))
                : h("span", { title: edge.to }, entityLabel(null, edge.to)),
              (edge.state || edge.stale) && h("small", { className: "el-deck-meta" },
                [edge.state === "live" ? "Running" : edge.state === "done" ? "Finished" : text(edge.state, 80), edge.stale ? "Stale" : null].filter(Boolean).join(" · "))))),
            children.length > 5 && h("button", { type: "button", "aria-expanded": showAllChildren, onClick: () => setShowAllChildren(!showAllChildren) },
              showAllChildren ? "Show fewer agents" : `Show all ${children.length} connections`)))),
      nodes.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter agent nodes" }),
        h("span", { className: "el-deck-meta" }, `${visible.length} of ${nodes.length} loaded entities · ${edges.length} loaded relationships`)) : null,
      data.truncated ? h("p", { className: "el-deck-meta" }, "The source limits this view. Counts and relationships cover the loaded graph.") : null,
      visible.length ? h(Table, { label: "Agent graph entities", className: "el-deck-graph", columns: edges.length ? ["Entity", "Work", "State", "Relationships"] : ["Entity", "Work", "State"] },
        visible.map((node, index) => {
          const related = (node.id === undefined ? undefined : connections.get(node.id)) ?? [];
          const name = entityLabel(node);
          const branch = name === node.branch ? null : text(node.branch, 300);
          return h("tr", { key: node.id ?? index },
            h("th", { scope: "row", title: text(node.id, 200) ?? undefined },
              h("strong", null, name), h("div", { className: "el-deck-meta" }, text(node.kind, 50) ?? "Agent",
                node.id && (labelCounts.get(name) ?? 0) > 1 ? h(React.Fragment, null, " · ", h("code", null, shortId(node.id))) : null)),
            h("td", null,
              node.linearIssue ? h(IssueLink, { issue: node.linearIssue }) : text(node.repo, 200) ?? "—",
              branch || (node.linearIssue && node.repo) ? h("div", { className: "el-deck-meta" }, [text(node.linearIssue ? node.repo : null, 200), branch].filter(Boolean).join(" · ")) : null),
            h("td", null,
              h(Status, { label: node.collision ? "identity collision" : node.active ? "Active" : "Idle", tone: node.collision ? "danger" : node.active ? "positive" : "neutral" }),
              node.lastActivity !== null && node.lastActivity !== undefined ? h("div", { className: "el-deck-meta" }, h(Time, { value: node.lastActivity })) : null),
            edges.length ? h("td", null, related.length ? h("details", null,
              h("summary", null, `${related.length} ${related.length === 1 ? "relationship" : "relationships"}`),
              h("ul", { className: "el-deck-compact-list" }, related.map((edge, edgeIndex) => {
                const outgoing = edge.from === node.id;
                const otherId = outgoing ? edge.to : edge.from;
                const otherName = entityLabel(nodeById.get(otherId), otherId);
                return h("li", { key: edgeIndex, title: text(otherId, 200) },
                  h("span", null, `${outgoing ? "Spawned" : "Parent"} · ${otherName}`),
                  h("span", { className: "el-deck-meta" }, [edge.label !== otherName ? text(edge.label, 100) : null, edge.state === "live" ? "Running" : edge.state === "done" ? "Finished" : null, edge.stale ? "Stale" : null].filter(Boolean).join(" · ")));
              }))) : h("span", { className: "el-deck-meta", title: "No loaded relationships", role: "img", "aria-label": "No loaded relationships" }, "—")) : null);
        })) : nodes.length ? h("p", { role: "status" }, "No loaded entities match this search.")
        : unavailable ? null : h("p", { role: "status" }, unconfirmed ? "No entities appeared in the last observation. Refresh to check the current graph." : "No entities were reported in the agent graph."),
      edges.length ? h("details", null, h("summary", null, "Relationship data · JSON"),
        h("pre", null, h("code", null, JSON.stringify(edges.slice(0, 100).map((edge) => ({
          from: text(edge.from, 200), to: text(edge.to, 200), label: text(edge.label, 100), state: text(edge.state, 40),
          source: text(edge.source, 30), durationMs: number(edge.durationMs), stale: edge.stale === true,
        })), null, 2)))) : null);
  }

  const healthyConvergenceInput = (state: unknown) => isOneOf(["available", "ready", "ok"], state);
  /** What convergenceCoverage reads: the convergence topic, or any view's data on the page. */
  type ConvergenceCoverage = { sources?: Readonly<Record<string, unknown>> | null; available?: unknown; lanes?: unknown; observations?: unknown };
  function convergenceCoverage(data: ConvergenceCoverage | null | undefined) {
    const inputs = data?.sources ?? {};
    const states = Object.values(inputs);
    if (data?.available !== false && healthyConvergenceInput(inputs.temporal) &&
        healthyConvergenceInput(inputs.observations) && states.every(healthyConvergenceInput)) return "complete";
    return states.some(healthyConvergenceInput) || list(data?.lanes).length || list(data?.observations).length
      ? "partial" : "unavailable";
  }
  function ConvergenceGraph({ data, operation, onCli, feedback }: { data: ConvergenceSnapshot; operation: Operation | null; onCli: RunCli; feedback: Feedback }): ReactElement {
    const [eventsPath, setEventsPath] = useState("");
    const [eventFile, setEventFile] = useState("");
    const [runId, setRunId] = useState("");
    const sources = data.sources && typeof data.sources === "object" ? Object.entries(data.sources) : [];
    const measured = convergenceCoverage(data) === "complete";
    const attention = new Set(["safety_hold", "failed", "blocked", "waiting"]);
    const observedLanes = list(data.lanes).slice().sort((a, b) => Number(typeof b.state === "string" && attention.has(b.state)) - Number(typeof a.state === "string" && attention.has(a.state)));
    const retainedRuns = observedLanes.length > 0 && data.sources?.temporal === "unavailable";
    const observedAt = number(data.temporalObservedAt);
    const errors = list(data.errors).map((error) => text(error, 1000)).filter(Boolean);
    const sourceNames: Readonly<Record<string, string>> = { temporal: "Temporal workflows", observations: "Observation store" };
    const sourceName = (name: string) => sourceNames[name] ?? name;
    const blocked = operation?.busy || !eventsPath.trim();
    return h(React.Fragment, null,
      !measured ? h(Notice, { title: "Convergence inventory is incomplete", tone: "warning" },
        retainedRuns ? h("p", null, "Temporal could not refresh. Showing the last observed runs",
          (observedAt ?? 0) > 0 ? h(React.Fragment, null, " from ", h(Time, { value: observedAt })) : null, ".")
          : h("p", null, observedLanes.length ? "The table contains the runs that were returned. Other runs or observations may be missing." : "Operator could not verify whether there are active convergence runs."),
        errors.length ? h("details", null, h("summary", null, "Coverage limits"), h("ul", null, errors.map((error, index) => h("li", { key: index }, error)))) : null)
        : errors.length ? h(Notice, { title: "Convergence diagnostics", tone: "warning" },
          h("ul", null, errors.map((error, index) => h("li", { key: index }, error)))) : null,
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Inputs"),
        sources.length ? h("ul", { className: "el-deck-compact-list el-deck-input-states" }, sources.map(([name, state]) => h("li", { key: name },
          h("strong", null, sourceName(name)), h(Status, { label: healthyConvergenceInput(state) ? "Available" : state === "not_configured" ? "Not configured" : state === "unavailable" ? "Unavailable" : "Unknown", tone: healthyConvergenceInput(state) ? "positive" : "warning" }))))
          : h("p", { className: "el-deck-meta" }, "The runtime did not report its input sources."),
        h("details", null, h("summary", null, "Source diagnostics"),
          h("p", { className: "el-deck-meta" }, sources.length ? sources.map(([name, state]) => `${name}: ${text(state, 200) ?? "unknown"}`).join(" · ") : "No source status was reported."))),
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Runs and observations"),
        observedLanes.length > 0 && h(Distribution, { title: retainedRuns ? "Last observed run states" : "States of loaded runs", entries: distributionByState(observedLanes,
          lane => lane.status ?? lane.state ?? lane.temporalStatus) }),
        h("div", { className: "el-deck-summary" },
          h("div", { className: "el-deck-metric" }, h("span", null, "Loaded lanes"), h("strong", null, measured || observedLanes.length ? `${observedLanes.length} runs shown${measured ? "" : " · total unknown"}` : "Unknown")),
          h("div", { className: "el-deck-metric" }, h("span", null, "Loaded observations"), h("strong", null, measured || list(data.observations).length ? list(data.observations).length : "Unknown")),
          h("div", { className: "el-deck-metric" }, h("span", null, "Malformed records in sample"), h("strong", null, (measured || observedLanes.length > 0 || list(data.observations).length > 0) && isFiniteNumber(data.malformedLanes) && isFiniteNumber(data.malformedObservations) ? data.malformedLanes + data.malformedObservations : "Unknown"))),
        data.generatedAt ? h("p", { className: "el-deck-meta" }, "Source checked ", h(Time, { value: data.generatedAt })) : null,
        observedLanes.length ? h(Table, { label: "Observed convergence runs", className: "el-deck-holds", columns: ["Run", "Repository", "Phase", "State"] },
          observedLanes.map((lane, index) => {
            const id = text(lane.runId ?? lane.workflowId ?? lane.id, 200);
            const state = text(lane.status ?? lane.state ?? lane.temporalStatus, 100) ?? "Unknown";
            const reason = state === "safety_hold" && typeof lane.reason === "string" ? lane.reason : "";
            const summary = diagnosticSummary(reason
              .replace(/^Factory MR repair parked after non-retryable author refusal in \S+:\s+/i, "")
              .replace(/^activity failure ceiling reached \(\d+ consecutive\):\s*/i, "")
              .replace(/^Factory workspace [a-f0-9]{20,} branch differs/i, "Workspace branch differs"));
            return h("tr", { key: lane.runId ?? lane.workflowId ?? lane.id ?? index },
              h("th", { scope: "row" }, lane.issue ? h(IssueLink, { issue: lane.issue }) : number(lane.iid) !== null ? `MR !${lane.iid}` : id ? h("span", { title: id }, id.length > 24 ? `${id.slice(0, 24)}…` : id) : "Unidentified run"),
              h("td", null, text(lane.repo, 300) ?? "—"),
              h("td", null, text(lane.phase, 100) ?? "—"),
              h("td", null, h(Status, { label: state.replaceAll("_", " "), tone: attention.has(state) ? "warning" : "neutral" }),
                summary && summary !== reason.trim() ? h("details", null, h("summary", null, summary), h("pre", null, reason))
                  : summary ? h("div", { className: "el-deck-meta" }, summary) : null));
          })) : measured ? h("p", { role: "status" }, "No convergence runs were reported.") : null),
      h("details", null, h("summary", null, "Advanced event-log operations"),
        h("p", { className: "el-deck-meta" }, "Choose the event log that these actions will read or modify."),
        h("input", { "aria-label": "Convergence event log", placeholder: "Absolute events.jsonl path", value: eventsPath, onInput: (event: FieldInputEvent<HTMLInputElement>) => setEventsPath(event.target.value) }),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: blocked, onClick: () => onCli("graph-snapshot", "Project convergence graph", ["graph", "snapshot", eventsPath.trim()], "", "workbench-cli") }, "Project snapshot")),
        h("h3", null, "Update the selected event log"),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: blocked, onClick: () => onCli("graph-reconcile", "Reconcile convergence dispatch", ["graph", "reconcile", eventsPath.trim()], "", "workbench-cli") }, "Reconcile dispatch")),
        h("div", { className: "el-deck-toolbar" },
          h("input", { "aria-label": "Convergence event JSON file", placeholder: "Path to the event JSON", value: eventFile, onInput: (event: FieldInputEvent<HTMLInputElement>) => setEventFile(event.target.value) }),
          h("button", { type: "button", disabled: blocked || !eventFile.trim(), onClick: () => onCli("graph-append", "Append convergence event", ["graph", "append", eventsPath.trim(), "--event-file", eventFile.trim()], "", "workbench-cli") }, "Append event")),
        h("div", { className: "el-deck-toolbar" },
          h("input", { "aria-label": "Convergence run ID", placeholder: "Telemetry run ID", value: runId, onInput: (event: FieldInputEvent<HTMLInputElement>) => setRunId(event.target.value) }),
          h("button", { type: "button", disabled: blocked || !runId.trim(), onClick: () => onCli("graph-pull", "Pull convergence run", ["graph", "pull", eventsPath.trim(), "--run-id", runId.trim()], "", "workbench-cli") }, "Pull and reconcile"))),
      feedback?.("graph-*"));
  }

  function Sync({ data, bookmark, viewState }: { data: SyncSnapshot; bookmark: Observation | null | undefined; viewState: ViewState }): ReactElement {
    const commit = data.commitSha;
    const seen = bookmark?.lastSeenSha;
    return h("section", { className: "el-deck-section el-operator-revision", "aria-label": "Tools source mirror" },
      h("h2", { "data-el-section-title": "" }, "vertical-int/tools · main"),
      h("div", { className: "el-deck-metric" },
        h("span", null, viewState === "current" ? "Latest mirrored commit" : "Last verified mirror head"),
        h("code", { title: commit }, commit.slice(0, 12))),
      h("details", null, h("summary", null, "Commit details"),
        h("p", null, h("code", null, commit)),
        typeof seen === "string" && /^[a-f0-9]{40}$/i.test(seen) ? h("p", { className: "el-deck-meta" },
          "Last changelog entry seen · ", h("code", { title: seen }, seen.slice(0, 12))) : null));
  }

  function Pipelines({ data, viewState }: { data: PipelinesSnapshot; viewState: ViewState }): ReactElement {
    const [query, setQuery] = useState("");
    const loaded = list(data.pipelines);
    const rows = loaded.filter((pipeline) => matches(pipeline, query));
    const showDuration = rows.some((row) => row.stuck || number(row.durationMs) !== null);
    const project = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const unavailable = data.available === false || Boolean(error);
    return h(React.Fragment, null,
      h("div", { className: "el-deck-section" },
        project ? h("div", { className: "el-deck-meta" }, "GitLab project ", h("strong", null, project)) : null,
        unavailable ? h(Notice, { title: "Pipelines unavailable", tone: "danger" }, error)
          : h("p", { className: "el-deck-meta" }, "Recent pipelines across branches and tags.")),
      rows.length > 0 && h(Distribution, { title: query.trim() ? "Matching pipeline results" : "Loaded pipeline results",
        entries: distributionByState(rows, pipeline => pipeline.status) }),
      loaded.length ? h("div", { className: "el-deck-toolbar" }, h(Filter, { value: query, onChange: setQuery, label: "Filter loaded pipelines" })) : null,
      rows.length ? h(Table, { responsiveRows: true, label: "Pipelines", className: "el-deck-project-list", columns: showDuration ? ["Pipeline", "Status", "Source", "Duration"] : ["Pipeline", "Status", "Source"] },
        rows.map((pipeline, index) => {
          const id = number(pipeline.id) ?? text(pipeline.id, 100);
          const label = id == null ? "Open pipeline" : `#${id}`;
          const ref = text(pipeline.ref, 500);
          const mr = /^refs\/merge-requests\/(\d+)\/(?:head|merge)$/.exec(ref ?? "");
          const tone = isOneOf(["failed", "canceled"], pipeline.status) ? "danger" : pipeline.status === "success" ? "positive" : "neutral";
          return h("tr", { key: pipeline.id ?? index },
            h("td", { className: "el-deck-id" }, /^https:\/\//.test(pipeline.webUrl ?? "") ? h("a", { href: pipeline.webUrl, target: "_blank", rel: "noreferrer" }, label) : id == null ? "—" : label),
            h("td", null, h(Status, { label: text(pipeline.status, 100) ?? "Unknown", tone }), text(pipeline.failedJob ?? pipeline.runningJob, 300) ? h("div", null, text(pipeline.failedJob ?? pipeline.runningJob, 300)) : null),
            h("td", null, mr ? h(React.Fragment, null, `Merge request !${mr[1]}`, h("details", { className: "el-deck-ref" }, h("summary", null, "Raw ref"), h("code", null, ref))) : ref ?? "—"),
            showDuration ? h("td", null, pipeline.stuck ? `Stuck · ${formatDuration(pipeline.stuckMs)}` : number(pipeline.durationMs) !== null ? formatDuration(pipeline.durationMs) : "—") : null);
        })) : loaded.length ? h("p", { role: "status" }, "No pipelines match this filter.")
        : viewState === "stale" ? h("p", { role: "status" }, "The last observation contained no pipelines.")
        : ["current", "unknown"].includes(viewState) ? h("p", { role: "status" }, "No pipelines were reported for this project.") : null);
  }

  const formatSeconds = (value: unknown) => {
    const seconds = !isFiniteNumber(value) || value < 0 ? null : Math.round(value);
    return seconds === null ? null : seconds < 60 ? `${seconds}s` : seconds < 3600 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s`
      : `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m`;
  };
  const httpsUrl = (value: string | null | undefined) => /^https:\/\//.test(value ?? "") ? value : null;
  // Each status has its own outline as well as its own colour.
  const checkShapes: Readonly<Record<string, () => ReactElement[]>> = {
    success: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M5 8.3l2.1 2.1L11 6" })],
    failed: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" })],
    running: () => [h("path", { key: "arc", d: "M8 1.5a6.5 6.5 0 1 1-6.5 6.5" }), h("circle", { key: "dot", cx: 8, cy: 8, r: 2.2, fill: "currentColor", stroke: "none" })],
    pending: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5, strokeDasharray: "2 2.4" })],
    canceled: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M3.5 12.5l9-9" })],
    manual: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M6.6 5.3v5.4L11 8z", fill: "currentColor" })],
    skipped: () => [h("path", { key: "mark", d: "M3 4l4 4-4 4M9 4l4 4-4 4" })],
    unknown: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("circle", { key: "dot", cx: 8, cy: 8, r: 1, fill: "currentColor" })],
  };
  function CheckIcon({ status, label }: { status: unknown; label?: string | undefined }): ReactElement {
    const kind = checkKind(status);
    const name = label ?? CHECK_KINDS[kind][0];
    return h("svg", { className: "el-checks-icon", "data-check": kind, role: "img", "aria-label": name, width: 16, height: 16, viewBox: "0 0 16 16",
      fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, h("title", null, name), checkShapes[kind]());
  }
  function CheckJob({ job }: { job: PipelineJob }): ReactElement {
    const name = text(job.name, 300) ?? "Unnamed job";
    const failed = job.status === "failed";
    const reason = failed ? text(job.failureReason, 200) : null;
    const duration = formatSeconds(job.duration);
    const url = httpsUrl(job.webUrl);
    return h("li", { className: "el-checks-job" },
      h(CheckIcon, { status: job.status }),
      h("span", { className: "el-checks-name" }, name),
      reason ? h("code", { className: "el-checks-reason" }, reason) : null,
      failed && job.allowFailure ? h("span", { className: "el-deck-meta" }, "allowed to fail") : null,
      duration ? h("span", { className: "el-deck-meta" }, duration) : null,
      url ? h("a", { href: url, target: "_blank", rel: "noreferrer", "aria-label": `Log for ${name}` }, "Log") : null);
  }
  function CheckStages({ stages, downstream = [], failedOnly, heading = "h3" }: { stages: Pipeline["stages"]; downstream?: DownstreamPipeline[]; failedOnly: boolean; heading?: string }): ReactNode[] {
    const placed = new Set(list(stages).map((stage) => stage?.name));
    // A downstream pipeline whose stage was not reported still has to appear.
    const groups = [...list(stages), ...[...new Set(downstream.map((entry) => entry.stage))].filter((name) => !placed.has(name)).map((name) => ({ name, jobs: [] }))];
    return groups.map((stage, index) => {
      const jobs = list(stage?.jobs).filter((job) => job && (!failedOnly || job.status === "failed"));
      const triggered = downstream.filter((entry) => entry.stage === stage?.name && (!failedOnly || downstreamFailed(entry)));
      if (!jobs.length && !triggered.length) return null;
      return h("section", { key: `${stage.name}:${index}`, className: "el-checks-stage" },
        h(heading, null, text(stage.name, 200) ?? "Stage"),
        jobs.length ? h("ul", { className: "el-checks-jobs" }, jobs.map((job, jobIndex) => h(CheckJob, { key: job.id ?? jobIndex, job }))) : null,
        triggered.map((entry, entryIndex) => h(CheckDownstream, { key: `${entry.name}:${entryIndex}`, entry, failedOnly })));
    });
  }
  function CheckDownstream({ entry, failedOnly }: { entry: DownstreamPipeline; failedOnly: boolean }): ReactElement {
    const name = text(entry.name, 300) ?? "Downstream pipeline";
    const target = entry.pipeline;
    const url = httpsUrl(target?.webUrl);
    const reason = entry.status === "failed" ? text(entry.failureReason, 200) : null;
    const error = text(entry.error, 500);
    return h("div", { className: "el-checks-downstream", role: "group", "aria-label": `Downstream pipeline ${name}` },
      h("div", { className: "el-checks-job" },
        h(CheckIcon, { status: target?.status ?? entry.status }),
        h("strong", { className: "el-checks-name" }, name),
        target ? url ? h("a", { href: url, target: "_blank", rel: "noreferrer" }, `Pipeline #${target.id}`) : h("span", { className: "el-deck-meta" }, `Pipeline #${target.id}`)
          : h("span", { className: "el-deck-meta" }, "No downstream pipeline was started"),
        reason ? h("code", { className: "el-checks-reason" }, reason) : null),
      error ? h("p", { className: "el-checks-error", role: "status" }, `This pipeline’s jobs could not be read: ${error}`) : null,
      target?.truncated ? h("p", { className: "el-deck-meta" }, "Only the first jobs of this pipeline are shown.") : null,
      target ? h(CheckStages, { stages: target.stages, failedOnly, heading: "h4" }) : null);
  }
  /** A commit's row of the Checks view: open or closed, filtered to failures or not. */
  type CheckCommitProps = { commit: Commit; open: boolean; onToggle: () => void; failedOnly: boolean; regionId: string; missingPipelineLabel: string };
  function CheckCommit({ commit, open, onToggle, failedOnly, regionId, missingPipelineLabel }: CheckCommitProps): ReactElement {
    const pipeline = commit.pipeline;
    const title = text(commit.title, 300) ?? "Untitled commit";
    const author = text(pipeline?.user, 200) ?? text(commit.authorName, 200);
    const when = commit.committedAt ?? pipeline?.createdAt;
    const duration = formatSeconds(pipeline?.duration);
    const summary = pipeline ? checksSummary(pipeline) : "";
    const error = text(pipeline?.error, 1000);
    const partial = Boolean(error) || downstreamOf(pipeline).some((entry) => entry?.error);
    const url = httpsUrl(pipeline?.webUrl);
    const downstream = downstreamOf(pipeline).filter(truthy);
    return h("li", { className: "el-checks-commit" },
      h("button", { type: "button", className: "el-checks-toggle", "aria-expanded": open, "aria-controls": regionId, onClick: onToggle },
        h("svg", { className: "el-checks-chevron", viewBox: "0 0 12 12", fill: "none", stroke: "currentColor", strokeWidth: 1.6, "aria-hidden": true }, h("path", { d: "M4.5 2.5L8 6l-3.5 3.5" })),
        h(CheckIcon, { status: pipeline?.status ?? "unknown", label: pipeline ? undefined : missingPipelineLabel }),
        h("span", null,
          h("span", { className: "el-checks-title" }, title),
          h("span", { className: "el-checks-facts el-deck-meta" },
            h("code", null, text(commit.shortSha, 40) ?? commit.sha.slice(0, 8)),
            author ? h("span", null, author) : null,
            when ? h(Time, { value: when }) : null,
            duration ? h("span", null, `Ran ${duration}`) : null,
            partial ? h(Status, { label: "Partial", tone: "warning" }) : null),
          h("span", { className: "el-checks-facts el-deck-meta" }, pipeline ? summary || "No jobs reported" : missingPipelineLabel))),
      open ? h("div", { id: regionId, className: "el-checks-body", role: "region", "aria-label": `Checks for ${title}` },
        pipeline ? h("p", { className: "el-deck-meta" },
          url ? h("a", { href: url, target: "_blank", rel: "noreferrer" }, `Pipeline #${pipeline.id}`) : `Pipeline #${pipeline.id}`,
          ` · ${CHECK_KINDS[checkKind(pipeline.status)][0]}`) : null,
        error ? h("p", { className: "el-checks-error", role: "status" }, `Some of this pipeline could not be read: ${error}`) : null,
        pipeline?.truncated ? h("p", { className: "el-deck-meta" }, "Only the first jobs of this pipeline are shown.") : null,
        pipeline ? h(CheckStages, { stages: pipeline.stages, downstream, failedOnly }) : null,
        pipeline && failedOnly && !commitHasFailure(commit) ? h("p", { className: "el-deck-meta" }, "No failed jobs.") : null) : null);
  }
  function Checks({ data }: { data: ChecksSnapshot }): ReactElement {
    const [failedOnly, setFailedOnly] = useState(false);
    const [open, setOpen] = useState(() => new Set<string>());
    const baseId = React.useId();
    const commits = list(data.commits).filter((commit) => text(commit?.sha));
    const shown = failedOnly ? commits.filter(commitHasFailure) : commits;
    const project = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const missingPipelineLabel = error || data.available === false ? "Pipeline status unavailable" : "No pipeline reported";
    const updated = number(data.generatedAt);
    const toggle = (sha: string) => setOpen((previous) => {
      const next = new Set(previous);
      if (!next.delete(sha)) next.add(sha);
      return next;
    });
    return h(React.Fragment, null,
      h("div", { className: "el-checks-head" },
        h("p", { className: "el-deck-meta" }, "Commits on ", h("strong", null, text(data.ref, 100) ?? "main"), project ? " of " : null, project ? h("strong", null, project) : null,
          updated !== null ? h(React.Fragment, null, " · Last updated ", h("time", { dateTime: new Date(updated).toISOString(), title: formatTime(updated) }, new Date(updated).toLocaleTimeString())) : null),
        commits.length ? h("label", { className: "el-checks-filter" },
          h("input", { type: "checkbox", checked: failedOnly, onChange: (event: FieldChangeEvent<HTMLInputElement>) => setFailedOnly(event.target.checked) }), "Failed only") : null),
      !commits.length && (data.available === false || error) ? h(Notice, { title: "Checks unavailable", tone: "danger" }, error ?? "GitLab did not return the commits on main.")
        : error ? h(Notice, { title: "Some CI data could not be read", tone: "warning" }, error) : null,
      shown.length ? h("ul", { className: "el-checks-list", "aria-label": "Commits and their checks" }, shown.map((commit) =>
        h(CheckCommit, { key: commit.sha, commit, failedOnly, missingPipelineLabel, open: open.has(commit.sha), regionId: `${baseId}-${commit.sha}`, onToggle: () => toggle(commit.sha) })))
        : commits.length ? h("p", { role: "status" }, "No failures among the reported checks.")
        : data.available !== false && !error ? h("p", { role: "status" }, "No commits were reported for main.") : null);
  }

  function Notifications({ data, viewState, onNavigate }: { data: NotificationsSnapshot; viewState: ViewState; onNavigate: ChooseTopic }): ReactElement {
    const [query, setQuery] = useState("");
    const alerts = list(data.alerts).filter(truthy);
    const kinds: Readonly<Record<string, { title: string; next: string }>> = {
      "pipeline-failed": { title: "Pipeline failed", next: "Open the pipeline and check the first failed job." },
      "mr-stalled": { title: "Merge request needs a follow-up", next: "Open the merge request and check what is waiting." },
      "credential-unhealthy": { title: "Credential needs attention", next: "Check credential health in Setup health." },
      "disk-low": { title: "Disk space is low", next: "Open Hygiene to scan worktrees and preview what can be reclaimed." },
      "release-backlog": { title: "Managed releases need cleanup", next: "Inspect the release retention status before reclaiming disk space." },
      "agentgraph-replay-backlog": { title: "Agent graph replay is behind", next: "Check Agent graph before relying on its newest relationships." },
    };
    const routes = new Map([
      ["credential-unhealthy", ["setup-health", "Open Setup health"]], ["release-backlog", ["setup-health", "Inspect release retention", "cli-release-retention"]],
      ["disk-low", ["hygiene", "Open Hygiene"]], ["agentgraph-replay-backlog", ["agent-graph", "Open Agent graph"]],
    ]);
    const notices = alerts.map((alert, index) => {
      const kind = text(alert.kind, 100);
      const raw = text(alert.text, 4000)?.trim() ?? "";
      const commandMarker = /(?:\s+[—–]\s+|\n\s*)(?:run|inspect|repair|command)\s*:\s*/i.exec(raw);
      const command = commandMarker ? raw.slice(commandMarker.index + commandMarker[0].length).trim() : "";
      const impact = commandMarker ? raw.slice(0, commandMarker.index).trim() : raw;
      const releases = kind === "release-backlog" && /^managed-release estate backlogged: (\d+) release\(s\) on disk$/i.exec(impact);
      const copy = kind !== null && Object.hasOwn(kinds, kind) ? kinds[kind] : null;
      return {
        key: `${alert.webUrl ?? kind}:${index}`,
        title: copy?.title ?? (kind?.split(/[-_]/).filter(Boolean).map((part, i) => i === 0 ? part[0].toUpperCase() + part.slice(1) : part).join(" ") || "Notification"),
        kind, releaseSummary: Boolean(releases), impact: releases ? `${releases[1]} managed ${releases[1] === "1" ? "release" : "releases"} on disk` : impact, command, next: copy?.next ?? null,
        route: kind === null ? undefined : routes.get(kind),
        link: typeof alert.webUrl === "string" && /^https:\/\//.test(alert.webUrl) ? alert.webUrl : null,
      };
    });
    const visible = notices.filter((notice) => matches({ title: notice.title, impact: notice.impact }, query.trim()));
    const byAction = new Map<string, typeof visible>();
    for (const notice of visible) {
      if (!byAction.has(notice.title)) byAction.set(notice.title, []);
      byAction.get(notice.title)?.push(notice);
    }
    const unavailable = data.available === false || viewState === "unavailable";
    const retained = ["stale", "unconfirmed", "partial", "refreshing", "unknown"].includes(viewState);
    const total = number(data.count) ?? alerts.length;
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Notification source unavailable", tone: "warning" }, "Refresh to check for current alerts.") : null,
      alerts.length > 1 || query.trim() ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter notifications" }),
        h("span", { className: "el-deck-meta" }, `${visible.length} of ${total} alerts`)) : null,
      visible.length ? [...byAction].map(([title, items]) => h("section", { key: title, className: "el-deck-section el-operator-notification" },
        h("div", { className: "el-deck-head-title" }, h("h2", null, title),
          items.length === 1 && items[0].releaseSummary ? h("span", { className: "el-deck-meta" }, items[0].impact) : null),
        items.map((notice) => h("article", { key: notice.key, className: "el-deck-account" },
        notice.impact && (items.length > 1 || !notice.releaseSummary) ? h(RichText, { text: notice.impact }) : null,
        notice.next ? h("p", { className: "el-deck-meta" }, notice.next) : null,
        notice.link ? h("a", { href: notice.link, target: "_blank", rel: "noreferrer" }, notice.kind === "pipeline-failed" ? "Open affected pipeline" : notice.kind === "mr-stalled" ? "Open affected merge request" : "Open source") : null,
        Array.isArray(notice.route) ? h("button", { type: "button", onClick: () => onNavigate(notice.route?.[0] ?? "", null, false, notice.route?.[2]) }, notice.route[1]) : null,
        notice.command ? h("details", null, h("summary", null, "Show inspection command"),
          h("pre", null, h("code", null, notice.command))) : null))))
        : alerts.length ? h("p", { role: "status" }, "No loaded alerts match this search.")
        : unavailable ? null : total > 0 ? h(Notice, { title: "Alert details unavailable", tone: "warning" },
          `The last snapshot reported ${formatNumber(total)} alerts without details. Refresh to check the alert list.`)
          : h("p", { role: "status" }, retained ? "The last snapshot contained no alerts. Current alerts have not been verified." : "No notifications were reported."));
  }

  /** Team sessions grouped by issue (or teammate) and activity, with their conflicts. */
  type PresenceGroup = {
    key: string;
    issue: string | undefined;
    who: string | undefined;
    rows: { session: PresenceSession; flags: string[] }[];
    hasConflict: boolean;
    sharedConflict?: string;
  };
  function Presence({ data }: { data: PresenceSnapshot }): ReactElement {
    const [query, setQuery] = useState("");
    const loaded = list(data.sessions);
    const sessions = loaded.filter((session) => matches(session, query));
    const identityCollisions = list(data.collisions).length;
    const issueOverlaps = list(data.issueOverlaps).length;
    const worktreeCollisions = loaded.filter((session) => session.worktreeCollision).length;
    const hasConflicts = identityCollisions || issueOverlaps || worktreeCollisions || loaded.some((session) => session.collision || session.issueOverlap);
    const unavailable = data.available === false;
    const groups = new Map<string, PresenceGroup>();
    const idle = (session: PresenceSession) => session.status?.toLowerCase() === "idle";
    const activeTeammates = new Set(loaded.filter((row) => !idle(row) && row.who).map((row) => row.who)).size;
    const checked = Array.isArray(data.collisions) && Array.isArray(data.issueOverlaps) || loaded.some((row) => typeof row.collision === "boolean");
    function flags(session: PresenceSession) {
      return [
        session.collision ? "Identity collision" : null,
        session.issueOverlap ? "Issue overlap" : null,
        session.worktreeCollision ? "Worktree collision" : null,
      ].filter(truthy);
    }
    for (const session of sessions) {
      const issue = text(session.linearIssue, 100)?.trim();
      const who = text(session.who, 200)?.trim();
      const key = `${issue ? `issue:${issue}` : `teammate:${who ?? ""}`}:${idle(session) ? "idle" : "active"}`;
      if (!groups.has(key)) groups.set(key, { key, issue, who, rows: [], hasConflict: false });
      const group = groups.get(key);
      if (!group) continue;
      const sessionFlags = flags(session);
      group.rows.push({ session, flags: sessionFlags });
      group.hasConflict ||= sessionFlags.length > 0;
    }
    const grouped = [...groups.values()];
    for (const group of grouped) {
      const flags = group.rows[0].flags.join(" · ");
      if (flags && group.rows.length > 1 && group.rows.every((row) => row.flags.join(" · ") === flags)) group.sharedConflict = flags;
    }
    function sessionTable(label: string, tableGroups: PresenceGroup[]): ReactElement {
      const showConflicts = tableGroups.some((group) => group.hasConflict && !group.sharedConflict);
      return h(Table, { label, responsiveRows: true, columns: showConflicts ? ["Session", "Branch", "State", "Conflicts"] : ["Session", "Branch", "State"],
        groups: tableGroups.map((group) => ({
          id: group.key,
          label: h(React.Fragment, null, group.issue ? h(IssueLink, { issue: group.issue }) : group.who || "Unknown teammate", " ",
            h("span", { className: "el-deck-count" }, formatNumber(group.rows.length)),
            group.sharedConflict ? h("div", null, h(Status, { label: group.sharedConflict, tone: "warning" })) : null),
          rows: group.rows.sort((a, b) => b.flags.length - a.flags.length).map(({ session, flags: sessionFlags }, index) => {
            const harness = text(session.harness, 50) ?? "Unknown harness";
            const id = text(session.sessionId, 200);
            return h("tr", { key: id ?? index },
              h("th", { scope: "row", title: id ?? undefined },
                group.issue ? text(session.who, 200) ?? "Unknown teammate" : harness,
                group.issue ? h("div", { className: "el-deck-meta" }, harness) :
                  id ? h("div", { className: "el-deck-meta" }, id.length > 14 ? id.slice(0, 8) + "…" + id.slice(-4) : id) : null),
              h("td", null, text(session.branch, 300) ?? "—"),
              h("td", null, stateLabel(session.status)),
              showConflicts ? h("td", null, group.sharedConflict ? null : sessionFlags.length ? h(Status, { label: sessionFlags.join(" · "), tone: "warning" }) : "—") : null);
          }),
        })),
      });
    }
    const conflicts = grouped.filter((group) => group.hasConflict);
    const other = grouped.filter((group) => !group.hasConflict && !idle(group.rows[0].session));
    const idleGroups = grouped.filter((group) => !group.hasConflict && idle(group.rows[0].session));
    const conflictSummary = [
      identityCollisions ? `${formatNumber(identityCollisions)} identity ${identityCollisions === 1 ? "collision" : "collisions"}` : null,
      issueOverlaps ? `${formatNumber(issueOverlaps)} issue ${issueOverlaps === 1 ? "overlap" : "overlaps"}` : null,
      worktreeCollisions ? `${formatNumber(worktreeCollisions)} ${worktreeCollisions === 1 ? "session" : "sessions"} with worktree collisions` : null,
    ].filter(Boolean).join(" · ");
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Team presence unavailable", tone: "danger" }, text(data.error, 1000)) : null,
      grouped.length > 0 && h(Distribution, { title: query.trim() ? "Matching team sessions" : "Loaded team sessions", entries: [
        { label: "Need coordination", value: conflicts.reduce((sum, group) => sum + group.rows.length, 0), tone: "warning" },
        { label: "Active", value: other.reduce((sum, group) => sum + group.rows.length, 0), tone: "primary" },
        { label: "Idle", value: idleGroups.reduce((sum, group) => sum + group.rows.length, 0), tone: "neutral" },
      ] }),
      hasConflicts ? h(Status, { label: conflictSummary || "Conflicts reported", tone: "warning" })
        : !unavailable && loaded.length ? h("p", { className: "el-deck-meta" }, checked ? "No conflicts reported." : "Conflict coverage unknown.") : null,
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter team agents", placeholder: "Teammate, issue, or branch…" }),
        h("p", { className: "el-deck-meta" }, `${activeTeammates} active ${activeTeammates === 1 ? "teammate" : "teammates"} · ${formatNumber(loaded.length)} loaded ${loaded.length === 1 ? "session" : "sessions"}`)) : null,
      conflicts.length ? h("section", { className: "el-deck-section" }, h("h2", null, "Needs coordination"), sessionTable("Team sessions needing coordination", conflicts)) : null,
      other.length ? h("section", { className: "el-deck-section" }, h("h2", null, conflicts.length ? "Other active sessions" : "Active sessions"),
        sessionTable("Active team sessions", other)) : null,
      idleGroups.length ? h("details", { open: query.trim() ? true : undefined }, h("summary", null, `Idle sessions (${idleGroups.reduce((total, group) => total + group.rows.length, 0)})`),
        sessionTable("Idle team sessions", idleGroups)) : null,
      !sessions.length && (!unavailable || loaded.length) ? h("p", { role: "status" }, loaded.length ? "No sessions match this filter." : "No active team sessions.") : null);
  }

  /** The Visual evidence view's props: the visualEvidence topic and its review actions (legacy sidecar actions). */
  type VisualEvidenceProps = {
    data: VisualEvidenceSnapshot;
    operation: Operation | null;
    onAction: (action: string, label: string, payload: ActionPayload) => Promise<SidecarFrame | null>;
    viewState: ViewState;
    feedback: Feedback;
  };
  /** The Workflows view's props: the workflows topic, el-deck workflow commands, and the run a work item asked for. */
  type WorkflowsProps = { data: WorkflowsSnapshot; operation: Operation | null; onCli: RunCli; feedback: Feedback; exactRun: string | undefined };
  function VisualEvidence({ data, operation, onAction, viewState, feedback }: VisualEvidenceProps): ReactElement {
    const review = data.review;
    const upload = data.uploadProgress;
    const unavailable = data.available === false || viewState === "unavailable";
    const retained = ["stale", "unconfirmed", "partial", "refreshing", "unknown"].includes(viewState);
    const uploading = upload && !upload.done;
    const total = number(upload?.total);
    const uploaded = number(upload?.uploaded);
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Visual evidence source unavailable", tone: "warning" },
        text(data.error, 1000) ?? "Refresh to check the capture and review queue.") : null,
      review ? h("section", { className: "el-deck-section", "aria-label": "Visual review" },
        h("div", { className: "el-deck-account-head el-operator-review-head" },
          h("div", null,
            h("h2", null, text(review.title, 500) ?? "Visual evidence review"),
            h("p", { className: "el-deck-meta" }, [
              text(review.repo ?? review.project, 250),
              review.mrIid ? `Merge request !${review.mrIid}` : null,
              number(review.shotCount) === null ? "Capture count unknown" : `${formatNumber(review.shotCount)} captures`,
              number(review.replyCount) === null ? null : `${formatNumber(review.replyCount)} replies`,
            ].filter(Boolean).join(" · "))),
          h(Status, { label: text(review.status, 100)?.replaceAll("_", " ") ?? "Review state unknown", tone: "neutral" })),
        retained ? h("p", { className: "el-deck-meta" }, "This review comes from the last observation. Refresh for the latest reply count.") : null,
        h("div", { className: "el-deck-toolbar" },
          h("button", { type: "button", className: "el-deck-strong", disabled: operation?.busy, onClick: () => onAction("openVisualEvidence", "Open visual review", { review }) }, "Open review"),
          (number(review.replyCount) ?? 0) > 0 ? h("button", { type: "button", disabled: operation?.busy, onClick: () => onAction("ingestVisualEvidence", "Ingest visual replies", { review }) }, "Import review replies") : null)) : null,
      feedback?.("visual:*"),
      uploading ? h("section", { className: "el-deck-section", "aria-label": "Capture upload" },
        h("h2", null, retained ? "Last reported capture upload" : "Capture upload"),
        h("div", { role: "status", className: "el-deck-toolbar el-operator-upload" },
          (total ?? 0) > 0 ? h("progress", { max: total, value: uploaded ?? undefined, "aria-label": "Capture upload progress" }) : null,
          h("div", null, (total ?? 0) > 0 && uploaded !== null ? `${formatNumber(uploaded)} of ${formatNumber(total)} captures uploaded` : "Upload progress is not yet known.",
            upload.component ? h("div", { className: "el-deck-meta" }, text(upload.component, 200)) : null))) : null,
      !review && !uploading && !unavailable ? h(Notice, { title: retained ? "No reviews in the last observation" : "No captures waiting for review", tone: retained ? "warning" : "neutral" },
        retained ? "Refresh to check for new captures." : "This machine’s el-visual-evidence capture queue is empty. Start a capture from the working tree. Buzz thread attachments stay with their conversations.") : null);
  }

  function Workflows({ data, operation, onCli, feedback, exactRun }: WorkflowsProps): ReactElement {
    const [view, setView] = useState("runs");
    const [query, setQuery] = useState("");
    const loaded = list(data.runs);
    const lastUpdate = (run: WorkflowRun) => new Date(run.updatedAt ?? "").getTime() || 0;
    const runs = loaded.filter((run) => (!exactRun || run.workflowId === exactRun) && matches(run, query)).sort((a, b) => lastUpdate(b) - lastUpdate(a));
    const gates = runs.filter((run) => run.status === "paused");
    const failures = runs.filter((run) => run.status === "failed");
    const other = runs.filter((run) => !isOneOf(["paused", "failed"], run.status));
    const unavailable = data.available === false;
    const [definitions, setDefinitions] = useState<WorkflowDefinition[] | null>(null);
    const [selected, setSelected] = useState("");
    const [decision, setDecision] = useState<string | null>(null);
    const decisionListId = React.useId();
    const failedHeading = useRef<HTMLHeadingElement>(null);
    const otherHeading = useRef<HTMLHeadingElement>(null);
    const chosen = definitions?.find((workflow) => workflow.id === selected);
    const [definitionsError, setDefinitionsError] = useState("");
    async function loadDefinitions() {
      setDefinitionsError("");
      const output = await onCli("workflow-definitions", "Load workflow definitions", ["workflow", "list", "--json"]);
      if (typeof output !== "string") return;
      try {
        // el-deck workflow list --json: a list of definitions, checked below as it always was.
        const parsed = JSON.parse(output) as (WorkflowDefinition | null)[] | null;
        if (!Array.isArray(parsed)) throw new Error("Missing definitions list");
        const values = parsed.filter((workflow): workflow is WorkflowDefinition => typeof workflow?.id === "string" && OPERATION_ID.test(workflow.id));
        setDefinitions(values);
        setSelected((current) => values.some((workflow) => workflow.id === current) ? current : "");
      } catch { setDefinitionsError("The runtime returned an unreadable definitions list. Reload definitions to retry."); }
    }
    function runTable(label: string, rows: WorkflowRun[], approve = false): ReactElement {
      const columns = approve ? ["Workflow", "Step and progress", "Updated", "Decision"] : ["Workflow", "Status", "Step and progress", "Updated"];
      return h(Table, { label, columns, responsiveRows: !approve, className: approve ? "el-deck-gates" : undefined }, rows.map((run, index) => {
        const id = text(run.workflowId, 200);
        const stepName = text(run.stepName, 500)?.trim();
        const detail = text(run.detail, 2000)?.trim();
        const step = number(run.stepIndex);
        const completed = number(run.okSteps);
        const progress = [
          completed == null ? null : `${formatNumber(completed)} complete`,
          step == null ? null : `Step ${formatNumber(step)}`,
        ].filter(Boolean).join(" · ");
        const tone = approve ? "warning" : run.status === "failed" ? "danger" : "neutral";
        const title = text(run.title, 500) ?? id ?? "Unnamed workflow";
        const showId = id && title !== id;
        const showDetail = detail && detail !== stepName;
        const actionable = approve && OPERATION_ID.test(run.workflowId ?? "");
        const expanded = actionable && decision === id;
        const detailId = `${decisionListId}-decision-${index}`;
        const receipt = actionable ? feedback?.(`approve:${id}`, `reject:${id}`) : null;
        return h(React.Fragment, { key: `${id ?? ""}:${run.updatedAt ?? ""}:${index}` }, h("tr", { "data-selected": expanded || undefined },
          h("td", null, h("strong", null, title)),
          approve ? null : h("td", null, h(Status, { label: stateLabel(run.status), tone })),
          h("td", null,
            stepName ? h("div", { className: "el-deck-strong" }, stepName) : null,
            progress ? h("div", { className: "el-deck-meta" }, progress) : null,
            showDetail || showId ? h("details", null, h("summary", null, "Run details"),
              showDetail ? h("p", null, detail) : null, showId ? h("code", null, id) : null) : null,
            !stepName && !detail && !progress && !showId ? "—" : null),
          h("td", null, h("span", { className: "el-deck-update-label", "aria-hidden": true }, "Updated "), h(Time, { value: run.updatedAt })),
          approve ? h("td", null, actionable ? h("button", { type: "button", "aria-expanded": expanded,
            "aria-controls": expanded ? detailId : undefined, disabled: operation?.busy,
            onClick: () => setDecision(expanded ? null : id) }, "Review decision") : "Workflow ID unavailable") : null),
          expanded || receipt ? h("tr", null, h("td", { id: detailId, colSpan: columns.length, className: "el-deck-decision-detail" },
            expanded ? h(React.Fragment, null,
              h("p", null, "Approving continues ", h("strong", null, title), " beyond this gate. Rejecting marks this step failed."),
              h("p", { className: "el-deck-meta" }, h("code", null, id)),
              h("div", { className: "el-deck-table-actions" },
                h("button", { type: "button", className: "el-deck-positive", disabled: operation?.busy, onClick: () => onCli(`approve:${id}`, `Approve ${id}`, workflowArgs("resume", id ?? "", "approve")) }, "Approve and resume"),
                h("button", { type: "button", className: "el-deck-danger", disabled: operation?.busy, onClick: () => onCli(`reject:${id}`, `Reject ${id}`, workflowArgs("resume", id ?? "", "reject")) }, "Reject this step"))) : null,
            receipt)) : null);
      }));
    }
    return h(React.Fragment, null,
      h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Workflow views" },
        [["runs", "Runs"], ["definitions", "Definitions"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": view === id, onClick: () => {
          setView(id);
          if (id === "definitions" && definitions === null && !operation?.busy) void loadDefinitions();
        } }, label))),
      view === "definitions" ? h("section", { className: "el-deck-section", "aria-label": "Workflow definitions" },
        h("div", { className: "el-deck-toolbar el-deck-definitions" },
          definitions?.length ? h("select", { "aria-label": "Workflow to run", value: selected, onChange: (event: FieldChangeEvent<HTMLSelectElement>) => setSelected(event.target.value) }, h("option", { value: "" }, "Choose a definition"), definitions.map((workflow) => h("option", { key: workflow.id, value: workflow.id }, text(workflow.name, 500) ?? workflow.id))) : null,
          definitions?.length ? h("button", { type: "button", disabled: operation?.busy || !selected, onClick: () => onCli(`run:${selected}`, `Run ${selected}`, workflowArgs("run", selected)) }, chosen ? `Run ${text(chosen.name, 500) ?? chosen.id}` : "Run workflow") : null,
          h("button", { type: "button", className: definitions?.length ? "el-deck-quiet" : undefined, disabled: operation?.busy, onClick: loadDefinitions }, definitions ? "Reload definitions" : "Load definitions")),
        chosen ? h("p", { className: "el-deck-meta" }, text(chosen.description, 800) ?? "Starts a new workflow run.", number(chosen.steps) !== null ? ` · ${chosen.steps} steps` : null, " · ", h("code", null, chosen.id)) : null,
        definitions === null || operation?.busy || operation?.error ? feedback?.("workflow-definitions") : null,
        chosen ? feedback?.(`run:${chosen.id}`) : null,
        definitionsError ? h("p", { role: "alert" }, definitionsError) : definitions?.length === 0 ? h("p", { role: "status" }, "No workflow definitions are available.") : null)
        : h(React.Fragment, null,
          unavailable ? h(Notice, { title: "Workflow runs unavailable", tone: "danger" }, text(data.error, 1000)) : null,
          runs.length > 0 && h(Distribution, { title: query.trim() ? "Matching runs" : "Loaded workflow runs", entries: [
            { label: "Need a decision", value: gates.length, tone: "warning" }, { label: "Failed", value: failures.length, tone: "danger" },
            { label: "Other runs", value: other.length, tone: "primary" },
          ] }),
          loaded.length ? h("div", { className: "el-deck-toolbar" }, h(Filter, { value: query, onChange: setQuery, label: "Filter workflow runs", placeholder: "Workflow, step, or status…" })) : null,
          gates.length && (failures.length || other.length) ? h("div", { className: "el-deck-toolbar" },
            failures.length ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => failedHeading.current?.focus() }, `Failed runs (${failures.length})`) : null,
            other.length ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => otherHeading.current?.focus() }, `Other runs (${other.length})`) : null) : null,
          operation && /^(approve|reject):/.test(operation.id) && !gates.some((run) => operation.id.endsWith(`:${run.workflowId}`)) ? feedback?.(operation.id) : null,
          gates.length ? h("section", { className: "el-deck-section" }, h("h2", { "aria-label": `Needs a decision, ${formatNumber(gates.length)} ${gates.length === 1 ? "run" : "runs"}` },
          "Needs a decision", h("span", { className: "el-deck-count" }, formatNumber(gates.length))), runTable("Workflow runs awaiting a decision", gates, true)) : null,
          failures.length ? h("section", { className: "el-deck-section" }, h("h3", { ref: failedHeading, tabIndex: -1 }, "Failed runs"), runTable("Failed workflow runs", failures)) : null,
          other.length ? h("section", { className: "el-deck-section" }, h("h3", { ref: otherHeading, tabIndex: -1 }, "Other runs"), runTable("Other workflow runs", other)) : null,
          !runs.length && (!unavailable || loaded.length) ? h("p", { role: "status" }, loaded.length ? "No workflow runs match this filter." : "No workflow runs are reported.") : null));
  }

  const noSubscribe = () => () => {};
  const noSnapshot = () => null;
  function NoticeTime({ at }: { at: string }): ReactElement {
    return h("time", { dateTime: at }, new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }));
  }

  function WorkspaceTimeline({ notice, connection }: { notice: Extract<FactoryNotice, { kind: "audit" }>; connection: RelaySnapshot }): ReactElement {
    const [result, setResult] = useState<{ status: string; rows?: FactoryTimelineEntry[] }>({ status: "idle" });
    const reading = useRef<AbortController | null>(null);
    const mounted = useRef(false);
    useEffect(() => {
      mounted.current = true;
      return () => { mounted.current = false; reading.current?.abort(); };
    }, []);
    const current = () => {
      const now = ctx.relay?.snapshot?.();
      return mounted.current && inFactoryCommunity(now) && now.session === connection.session && now.generation === connection.generation;
    };
    async function load() {
      if (reading.current || !current()) return;
      const abort = new AbortController();
      reading.current = abort;
      setResult({ status: "loading" });
      try {
        // The authenticated read can outlast Buzz's five-second fixed-command deadline.
        const output = await runDeckProcess(host, [], {
          processId: "factory-workspace-timeline", input: notice.decision, maxOutputLength: 32768, signal: abort.signal,
        });
        const rows = factoryTimeline(output);
        if (current()) setResult({ status: "ready", rows });
      } catch {
        if (current()) setResult({ status: "error" });
      } finally {
        reading.current = null;
      }
    }
    const rows = result.rows ?? [];
    const decision = rows.find(row => row.kind === "decision" && row.id === notice.decision);
    const event = rows.find(row => row.kind === "event" && decision?.mailboxIds?.includes(row.id) &&
      row.thresholdMinutes !== undefined && Object.hasOwn(row, "lastReceiptAt"));
    const elapsedMinutes = event?.lastReceiptAt ? Math.floor((parseTime(decision?.at) - Date.parse(event.lastReceiptAt)) / 60_000) : null;
    const elapsed = elapsedMinutes === 0 ? "less than a minute" : elapsedMinutes === 1 ? "1 minute" : `${elapsedMinutes} minutes`;
    function history(items: FactoryTimelineEntry[]): ReactElement {
      return h("ol", { className: "factory-history" }, items.map(row => h("li", { key: row.kind + row.id },
        h(NoticeTime, { at: row.at }), row.summary)));
    }
    return h("article", { "data-factory-notice": "audit" },
      h("p", { className: "factory-label" }, "Needs investigation"),
      h("h3", null, "Factory workspace sync is overdue"),
      h("p", null, event
        ? h(React.Fragment, null, event.lastReceiptAt === null ? "No sync receipt had arrived." :
          (elapsedMinutes ?? 0) >= 0 ? `The last receipt arrived ${elapsed} before this alert.` : "The recorded receipt is later than this alert.",
          ` Alert threshold: ${event.thresholdMinutes} minute${event.thresholdMinutes === 1 ? "" : "s"}.`)
        : "The audit raised this alert after the expected sync receipt failed to arrive."),
      h("details", { onToggle: (e: ToggleEvent<HTMLDetailsElement>) => { if (e.currentTarget.open && result.status === "idle") void load(); } },
        h("summary", null, "Inspect timeline"),
        h("div", { className: "factory-detail" },
          h("p", null, "Alert raised ", h(NoticeTime, { at: notice.at })),
          event?.lastReceiptAt && h("p", null, "Last receipt ", h(NoticeTime, { at: event.lastReceiptAt })),
          result.status === "loading" && h("p", { role: "status" }, "Loading workspace sync history…"),
          result.status === "error" && h(React.Fragment, null,
            h("p", { role: "status" }, "Timeline unavailable. Check your Control Panel access and the installed Factory timeline helper."),
            h("button", { type: "button", onClick: load }, "Retry timeline")),
          result.status === "ready" && h(React.Fragment, null,
            !decision && h("p", null, rows.length ? "This decision is outside the returned history." : "No history was returned for this workspace sync."),
            decision && !event && h("p", null, "Receipt timing is unavailable for this decision."),
            rows.length > 0 && history(rows.slice(0, 4)),
            rows.length > 4 && h("details", null, h("summary", null, `Earlier entries (${rows.length - 4})`), history(rows.slice(4)))),
          h("details", null, h("summary", null, "Show recorded identifiers"),
            h("dl", { className: "factory-identifiers" },
              h("dt", null, "Decision"), h("dd", null, "#" + notice.decision),
              h("dt", null, "Entity"), h("dd", null, FACTORY_WORKSPACE),
              h("dt", null, "Audit event"), h("dd", null, "source.silent"))))));
  }

  function FactoryNotice({ message }: { message: ChannelMessage }): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    const notice = parseFactoryNotice(message);
    if (!notice || !inFactoryCommunity(connection)) return h("span", null, message.content);
    const issueLink = (label: string) => h("a", { href: FACTORY_ISSUE_URL + notice.issue, target: "_blank", rel: "noopener noreferrer" }, label);
    if (notice.kind === "audit") return h(WorkspaceTimeline, {
      key: JSON.stringify([connection.scope, connection.generation, message.id]), notice, connection });
    if (notice.kind === "complete") return h("article", { "data-factory-notice": "complete" },
      h("p", null, issueLink(notice.issue), " · Repair complete"),
      notice.reason && h("details", null, h("summary", null, "Details"), h("p", { className: "factory-detail" }, notice.reason)));
    const insufficient = notice.groups.get("insufficient references") ?? [];
    const label: Readonly<Record<string, string>> = { "insufficient references": "Insufficient references", "no floor earned": "No floor earned",
      "floor earned": "Floor earned", "accruing nothing": "Accruing nothing" };
    return h("article", { "data-factory-notice": "weekly" },
      h("h3", null, "Weekly calibration", notice.replay !== null && ` · ${notice.replay.toLocaleString()} decisions replayed`),
      insufficient.length > 0 && h("p", null, insufficient.length === 1 ? "Insufficient references for " + insufficient[0] + "." :
        `${insufficient.length} categories have insufficient references.`),
      !notice.groups.size && h("p", null, "No calibration category has a recorded decision."),
      notice.replayStatus === "orchestrator replay skipped (ledger unreadable)" && h("p", null, "Replay skipped because the decision ledger was unreadable."),
      notice.replayStatus === "no orchestrator decisions in window" && h("p", null, "No Orchestrator decisions in this period."),
      h("details", null, h("summary", null, "Show findings"),
        h("dl", null, Object.keys(label).filter(key => notice.groups.has(key)).map(key => h("div", { key, className: "factory-group" },
          h("dt", null, label[key]), h("dd", null, notice.groups.get(key)?.join(", "))))),
        issueLink("Open report issue " + notice.issue)));
  }

  ctx.conversation?.registerMessage?.({ id: "factory-activity", title: "Factory activity",
    matches: message => inFactoryCommunity(ctx.relay?.snapshot?.()) && Boolean(parseFactoryNotice(message)), component: FactoryNotice });
  function WorkThreadTitle({ session, row, fallback }: { session: RelaySession; row: { channelId: string; threadId: string }; fallback: string }): ReactNode {
    const cached = session.channels?.window?.(row.channelId)?.rows?.find((m) => m.id === row.threadId);
    const [content, setContent] = useState(cached?.content);
    useEffect(() => {
      if (!session.thread) return;
      const view = session.thread(row.channelId, row.threadId, { exact: true });
      const update = () => {
        const snap = view.snapshot();
        if (snap.targetStatus === "ready") setContent(snap.target?.id === row.threadId ? snap.target.content : undefined);
        else if (snap.targetStatus === "unavailable" || snap.targetStatus === "error") setContent(undefined);
      };
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); view.dispose(); };
    }, [session, row.channelId, row.threadId]);
    return content?.split("\n").find((line) => line.trim())?.trim().slice(0, 100) || fallback;
  }
  /** Opens a conversation (a channel, a thread, a message in it); resolves to whether Buzz opened it. */
  type OpenConversation = (request: ConversationRequest) => Promise<boolean>;
  /** The work threads of a relay session, all of them or one thread's, with Open buttons when `open` is given. */
  type SessionConversationsProps = { session: RelaySession; open?: OpenConversation; channelId?: string; threadId?: string };
  /** enrichlayer.coding's question shortcut: the session, the thread, the agent, and how to open a question in it. */
  type QuestionShortcutProps = {
    session: RelaySession;
    context: { channelId: string; rootId: string };
    agent: string;
    openQuestion: (messageId: string) => Promise<void>;
  };
  function SessionConversations({ session, open, channelId, threadId }: SessionConversationsProps): ReactElement {
    // enrichlayer.coding's question shortcut: registered as a panel, its component takes the props below, not PanelProps.
    const QuestionShortcut = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => ctx.panels?.resolve?.("enrichlayer.coding:question-shortcut")?.component as ComponentType<QuestionShortcutProps> | undefined);
    const activity = session.agentActivity;
    const feed = useSyncExternalStore(activity?.subscribe ?? noSubscribe, activity?.snapshot ?? noSnapshot, noSnapshot);
    useEffect(() => activity?.activate?.(), [activity]);
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot, noSnapshot);
    const profiles = useSyncExternalStore(session.profiles?.subscribe ?? noSubscribe, session.profiles?.snapshot ?? noSnapshot, noSnapshot);
    const channels = list(directory?.channels);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    const writable = channels.filter((c) => c.name && !c.huddle && !c.metadataPending && !c.readOnly && !c.pending && !c.hidden && !c.archived && ["stream", "forum"].includes(c.channelType ?? "stream"));
    const [destination, setDestination] = useState("");
    const chosenChannel = writable.find((channel) => channel.id === destination);
    const [error, setError] = useState<string | null>(null);
    const allRows = workConversations(feed).filter((row) => !channelId || (row.channelId === channelId && row.threadId === threadId));
    const [page, setPage] = useState(0);
    const lastPage = Math.max(0, Math.ceil(allRows.length / 8) - 1);
    const visiblePage = Math.min(page, lastPage);
    const rows = channelId ? allRows : allRows.slice(visiblePage * 8, visiblePage * 8 + 8);
    const agentIds = [...new Set(rows.map((row) => row.agent))].sort().join(",");
    const profileGeneration = session.profiles?.generation?.();
    useEffect(() => {
      if (agentIds) session.profiles?.ensure?.(agentIds.split(",")).catch(() => {});
    }, [session, agentIds, profileGeneration]);
    const labels: Readonly<Record<string, string>> = { waiting: "Queued", working: "Working", done: "Completed", ended: "Ended", stopped: "Stopped", superseded: "Superseded", error: "Failed", unknown: "Status unknown" };
    async function visit(target: ConversationRequest) {
      setError((await open?.(target)) ? null : "Buzz could not open this conversation. Check that you still have access to the channel.");
    }
    return h("section", { className: "el-deck-section", "aria-label": "Session conversations" },
      h("h2", { "data-el-section-title": "" }, channelId ? "Session activity" : "Session conversations"),
      rows.length ? h("ul", { className: "el-deck-panel-sessions el-operator-threads" }, rows.map((row) => {
        const person = profiles?.get(row.agent)?.name || `Agent ${row.agent.slice(0, 8)}`;
        const channel = channels.find((item) => item.id === row.channelId);
        const readable = channel && !channel.cached && !channel.metadataPending && !channel.pending;
        return h("li", { key: row.key, "data-work-row": row.key },
          h("div", null, h("strong", null, channelId ? person : readable ? h(WorkThreadTitle, { session, row, fallback: `Work thread ${row.threadId.slice(0, 8)}` }) : `Work thread ${row.threadId.slice(0, 8)}`),
            channelId ? null : ` · ${channel?.name || row.channelId.slice(0, 8)} · ${person}`),
          h("div", { className: "el-deck-meta" }, labels[row.state] ?? "Status unknown", row.tool ? ` · ${row.tool}` : "", " · ", h(Time, { value: row.at })),
          open && h("div", { className: "el-deck-session-actions" },
            !channelId && readable && QuestionShortcut ? h(QuestionShortcut, { session, context: { channelId: row.channelId, rootId: row.threadId },
              agent: row.agent, openQuestion: (messageId) => visit({ channelId: row.channelId, threadId: row.threadId, messageId }) }) : null,
            h("button", { type: "button", "data-open-thread": "", "aria-label": `Open thread ${row.threadId.slice(0, 8)} with ${person}`, onClick: () => visit({ channelId: row.channelId, threadId: row.threadId }) }, "Open thread")));
      })) : null,
      !channelId && lastPage ? h("nav", { className: "el-deck-toolbar", "aria-label": "Work thread pages" },
        h("button", { type: "button", disabled: visiblePage === 0, onClick: () => setPage(visiblePage - 1) }, "Previous"),
        h("span", null, `${visiblePage + 1} of ${lastPage + 1}`),
        h("button", { type: "button", disabled: visiblePage === lastPage, onClick: () => setPage(visiblePage + 1) }, "Next")) : null,
      !feed || ["unavailable", "disabled", "interrupted"].includes(feed.status)
        ? h("p", { role: "status" }, "Buzz session activity is unavailable.")
        : !rows.length ? h("p", { role: "status" }, feed.status === "connecting" ? "Connecting to session activity…" : channelId ? "No recent agent activity in this thread." : "No recent work threads. Open a channel and mention your coding agent to start one.") : null,
      open && writable.length ? h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
        event.preventDefault();
        if (chosenChannel) visit({ channelId: chosenChannel.id });
      } }, h("select", { "aria-label": "Channel", value: destination, onChange: (event: FieldChangeEvent<HTMLSelectElement>) => setDestination(event.target.value) },
        h("option", { value: "" }, "Choose a channel"), writable.map((c) => h("option", { key: c.id, value: c.id }, c.name))),
        h("button", { type: "submit", disabled: !chosenChannel }, chosenChannel ? `Open #${chosenChannel.name}` : "Open channel"),
        chosenChannel ? h("span", { className: "el-deck-meta" }, "Mention your coding agent in the channel to start a work thread.") : null) : null,
      error ? h("p", { role: "alert" }, error) : null);
  }
  // Buzz docks a side panel over the whole conversation when the window is 650px or less, or the
  // conversation is 40.6875rem or less. The conversation width is not known before it opens, so
  // allow for a 20rem channel sidebar; on a narrow screen the thread opens in chat alone.
  function roomForWorkPanel() {
    const rem = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
    return window.innerWidth > 650 && window.innerWidth - 20 * rem > 40.6875 * rem;
  }
  // A work thread opens in its real Buzz conversation, with the Work panel beside it when installed.
  async function openWorkThread({ channelId, threadId, messageId }: ConversationRequest, panelTarget = WORK_DETAILS_TARGET): Promise<boolean> {
    const detail = threadId && ctx.panels?.resolve?.(panelTarget) && roomForWorkPanel()
      ? { target: panelTarget, rootId: threadId } : undefined;
    const next = conversationNavigationTarget({ channelId, threadId, messageId, detail }, ctx.relay?.snapshot?.());
    if (!next || !ctx.navigation?.open) return false;
    try { return (await ctx.navigation.open(next))?.status === "opened"; }
    catch { return false; }
  }
  // Work threads, each opening in its real conversation; reads the relay only while shown.
  function WorkThreadIndex(): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, ctx.relay?.snapshot ?? noSnapshot);
    return connection?.status === "ready"
      ? h(SessionConversations, { key: JSON.stringify([connection.scope, connection.generation]), session: connection.session, open: openWorkThread })
      : h("p", { role: "status" }, "Connect to Buzz to list work threads.");
  }
  // Keep navigation per signed-in relay session. A new session cannot inherit another
  // viewer's review titles, history or selection. Review eligibility always comes from Reviews.
  const workLocations = new WeakMap<RelaySession, WorkSaved>();
  function RecentWorkThreads({ session, onVisit, restore }: { session: RelaySession; onVisit: (row: WorkConversation) => void; restore: RestoreFocus }): ReactElement {
    const activity = session.agentActivity;
    const feed = useSyncExternalStore(activity?.subscribe ?? noSubscribe, activity?.snapshot ?? noSnapshot, noSnapshot);
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot, noSnapshot);
    useEffect(() => activity?.activate?.(), [activity]);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    const channels = new Map(list(directory?.channels).filter(channel => !channel.cached && !channel.metadataPending && !channel.hidden)
      .map(channel => [channel.id, channel]));
    const rows = workConversations(feed).filter(row => channels.has(row.channelId));
    const seen = new Set<string>(), latest: WorkConversation[] = [];
    for (const row of rows) {
      const thread = JSON.stringify([row.channelId, row.threadId]);
      if (seen.has(thread)) continue;
      seen.add(thread);
      latest.push(row);
      if (latest.length === 5) break;
    }
    return h("section", { "aria-label": "Recent thread activity" }, h("h3", null, "Recent thread activity"),
      latest.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, latest.map(row =>
        h("li", { key: row.key }, h("button", { type: "button", className: "el-deck-quiet", ref: (el: HTMLButtonElement | null) => restore(el, "thread:" + row.key), onClick: () => onVisit(row) },
          h(WorkThreadTitle, { session, row, fallback: "Thread " + row.threadId.slice(0, 8) })),
          h("div", { className: "el-deck-meta" }, channels.get(row.channelId)?.name, " · ", row.state, " · ", relativeTime(row.at)))))
        : h("p", { role: "status" }, feed?.status === "listening" && directory?.channels ? "No recent activity in loaded work threads." :
          feed?.status === "connecting" || directory?.status === "loading" ? "Loading recent threads…" : "Recent thread activity is unavailable."));
  }

  /** Focuses an element the Work view returns to (key names it), restoring the scroll. */
  type RestoreFocus = (el: HTMLElement | null, key: string) => void;
  /** The Work view's team blockers from the workflows or dispatch topic, refreshed with the decisions. */
  type TeamBlockersProps = { topic: string; refresh: number; onSource: (topic: string, id: string | undefined) => void; saved: WorkSaved };
  /** The permission requests for the viewer, from enrichlayer.coding's decision feed. */
  type PermissionDecisionsProps = { connection: RelaySnapshot; refresh: number; visit: (target: HostTarget | null, originKey?: string) => void; restore: RestoreFocus };
  /** The Work view in one relay session: its saved place, and the views it opens. */
  type WorkQueueProps = { connection: RelaySnapshot; saved: WorkSaved; onThreads: () => void; onSource: (topic: string, id: string | undefined) => void };
  function TeamBlockers({ topic, refresh, onSource, saved }: TeamBlockersProps): ReactElement {
    const [state, setState] = useState<{ status: string; rows?: TeamBlockerRow[]; generatedAt?: string | number | null }>({ status: "loading" });
    const group = useRef<HTMLElement>(null);
    const workflow = topic === "workflows";
    const title = workflow ? "Paused workflows" : "Dispatch blockers";
    useEffect(() => {
      let active = true;
      setState(previous => ({ ...previous, status: "loading" }));
      readTopicSnapshot(controller, topic, () => active).then(result => {
        if (!active || !result) return;
        // The workflows or dispatch topic's observation, read as that topic's rows as it always was.
        const rows = workflow ? (result.data as WorkflowsSnapshot).runs : (result.data as DispatchSnapshot).tasks;
        const valid = result.data.available !== false && Array.isArray(rows);
        setState({ status: valid && !result.warning ? "ready" : "unconfirmed", rows: Array.isArray(rows) ? rows : [],
          generatedAt: result.data.generatedAt });
      }).catch(() => { if (active) setState(previous => ({ ...previous, status: "error" })); });
      return () => { active = false; };
    }, [topic, refresh, workflow]);
    const rows = list(state.rows).filter(row => workflow ? row.status === "paused" && OPERATION_ID.test(row.workflowId ?? "") :
      row.status === "blocked" && ISSUE_ID.test(row.issue ?? ""));
    useEffect(() => {
      if (!saved.teamFocus || state.status === "loading") return;
      const match = Array.from(group.current?.querySelectorAll("button") ?? []).find(b => b.dataset.workKey === saved.teamFocus);
      if (match) { match.focus(); saved.teamFocus = null; }
    }, [saved, state]);
    return h("section", { ref: group, "aria-label": title, className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, title),
      state.generatedAt && h("p", { className: "el-deck-meta" }, "Local Operator · observed ", relativeTime(state.generatedAt)),
      state.status !== "ready" && h("p", { role: "status" }, state.status === "loading" ? "Checking the local source…" :
        state.status === "unconfirmed" ? "The source could not confirm this observation." : "Could not refresh this source."),
      rows.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, rows.map((row, index) => {
        const id = workflow ? row.workflowId : row.issue, key = JSON.stringify([topic, id]);
        return h("li", { key: key + index }, h("button", { type: "button", className: "el-deck-quiet", "data-work-key": key,
          onClick: () => onSource(topic, id) }, row.title || id),
          h("div", { className: "el-deck-meta" }, id, " · ", workflow ? row.stepName || "Workflow paused for a decision" : row.blockedReason || "Dispatch blocked",
            typeof row.who === "string" && row.who ? " · " + row.who : ""));
      })) : state.status === "ready" ? h("p", null, "None in this observation.") : null);
  }

  function PermissionDecisions({ connection, refresh, visit, restore }: PermissionDecisionsProps): ReactElement {
    // enrichlayer.coding's decision feed: registered as a panel, its component takes DecisionFeedProps, not PanelProps.
    const Feed = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => (ctx.panels?.resolve?.("enrichlayer.coding:decision-feed")?.component ?? null) as ComponentType<DecisionFeedProps<PermissionItem>> | null);
    const [response, setResponse] = useState<{ feed: ComponentType<DecisionFeedProps<PermissionItem>> | null; data: FeedSnapshot<PermissionItem> } | null>(null);
    const receive = useCallback((data: FeedSnapshot<PermissionItem>) => setResponse({ feed: Feed, data }), [Feed]);
    const snapshot = Feed && response?.feed === Feed ? response.data : null;
    const permissions = list(snapshot?.items);
    return h(React.Fragment, null,
      Feed && h(Feed, { scope: connection.scope, refresh, onSnapshot: receive }),
      permissions.length > 0 && h("ul", { "aria-label": "Permission requests for you", className: "el-deck-panel-sessions el-work-queue" },
        permissions.map(row => h("li", { key: JSON.stringify([row.channelId, row.messageId]) },
          h("button", { type: "button", className: "el-deck-quiet", ref: (el: HTMLButtonElement | null) => restore(el, "permission:" + row.messageId), onClick: () => visit(conversationNavigationTarget(
            { channelId: row.channelId, threadId: row.threadId, messageId: row.messageId }, connection), "permission:" + row.messageId) }, row.title),
          h("div", { className: "el-deck-meta" }, "Permission requested from you · Observed ", relativeTime(row.observedAt))))),
      h("p", { className: "el-deck-meta", role: "status" }, !Feed ? "Enable Coding controls to check permission requests." :
        !snapshot || snapshot.status === "loading" ? "Checking permission requests…" :
        snapshot.status === "error" ? "Could not verify permission requests." :
        snapshot.limited ? "Permission requests cover the loaded history." :
        !permissions.length ? "No open permission requests for you in the loaded history." : null));
  }

  function WorkHome({ onThreads, onSource }: { onThreads: () => void; onSource: (topic: string, id: string | undefined) => void }): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    if (connection?.status !== "ready" || !connection.session?.viewer ||
      !connection.scope?.endsWith(":" + connection.session.viewer)) return h("p", { role: "status" }, "Connect to Buzz to open your work.");
    let saved = workLocations.get(connection.session);
    if (saved?.scope !== connection.scope || saved.generation !== connection.generation) {
      saved = { scope: connection.scope, generation: connection.generation, filter: "mine", selected: null, recent: [], focus: null, scroll: 0 };
      workLocations.set(connection.session, saved);
    }
    return h(WorkQueue, { key: JSON.stringify([connection.scope, connection.generation]), connection, saved, onThreads, onSource });
  }

  function WorkQueue({ connection, saved, onThreads, onSource }: WorkQueueProps): ReactElement {
    // enrichlayer.review's decision feed: registered as a panel, its component takes DecisionFeedProps, not PanelProps.
    const Feed = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => (ctx.panels?.resolve?.("enrichlayer.review:decision-feed")?.component ?? null) as ComponentType<DecisionFeedProps<ReviewItem>> | null);
    const [snapshot, setSnapshot] = useState<{ feed: ComponentType<DecisionFeedProps<ReviewItem>> | null; audience: string; value: FeedSnapshot<ReviewItem> } | null>(null);
    const [version, refresh] = useState(0);
    const [filter, setFilter] = useState(saved.filter);
    const [selected, setSelected] = useState(saved.selected);
    const [error, setError] = useState("");
    const surface = useRef<HTMLElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const rows = useRef(new Map<string, HTMLElement>());
    const returnTo = useRef<string | null>(saved.focus);
    const receive = useCallback((value: FeedSnapshot<ReviewItem>) => setSnapshot({ feed: Feed, audience: filter, value }), [Feed, filter]);
    const source = Feed && snapshot?.feed === Feed && snapshot.audience === filter ? snapshot.value : null;
    const items = Array.isArray(source?.items) ? source.items : [];
    const keyOf = (item: { channelId: string; reviewId: string }) => JSON.stringify([item.channelId, item.reviewId]);
    const rowsForView = filter === "team" ? items : items.filter(item => item.canDecide && item.requested);
    const item = items.find(row => keyOf(row) === selected);
    const lastOpened = saved.recent.find(row => keyOf(row) === selected);
    function scrollContainer() {
      for (let el = surface.current?.parentElement; el; el = el.parentElement) {
        if (/auto|scroll/.test(window.getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) return el;
      }
      return document.scrollingElement;
    }
    function restoreOrigin(el: HTMLElement | null, key: string) {
      if (!el || returnTo.current !== key) return;
      const container = scrollContainer();
      if (container) container.scrollTop = saved.scroll;
      el.focus({ preventScroll: true });
      returnTo.current = null;
    }
    function remember(row: WorkRow) {
      saved.teamFocus = null;
      const key = keyOf(row);
      saved.scroll = scrollContainer()?.scrollTop ?? 0;
      saved.recent = [{ channelId: row.channelId, reviewId: row.reviewId, title: row.title, openedAt: Date.now() },
        ...saved.recent.filter(previous => keyOf(previous) !== key)].slice(0, 8);
      saved.selected = key;
      returnTo.current = "detail";
      setSelected(key);
      setError("");
    }
    function back() {
      returnTo.current = selected;
      saved.selected = null;
      saved.focus = selected;
      setSelected(null);
      setError("");
    }
    useEffect(() => {
      if (!returnTo.current) return;
      if (selected && heading.current) {
        heading.current.focus();
        returnTo.current = null;
      } else if (!selected && source?.status === "ready" && !/^(permission|thread):/.test(returnTo.current)) {
        const row = rows.current.get(returnTo.current);
        if (row) {
          const container = scrollContainer();
          if (container) container.scrollTop = saved.scroll;
          row.focus({ preventScroll: true });
        } else heading.current?.focus();
        returnTo.current = null;
      }
    }, [selected, source?.status, saved]);
    async function visit(target: HostTarget | null, originKey = "detail") {
      const current = ctx.relay?.snapshot?.();
      if (!target || !ctx.navigation?.open || current?.session !== connection.session ||
        current?.generation !== connection.generation || current?.scope !== connection.scope) return;
      saved.focus = originKey;
      if (originKey !== "detail") saved.scroll = scrollContainer()?.scrollTop ?? 0;
      try {
        if ((await ctx.navigation.open(target))?.status === "opened") return;
      } catch { /* Keep the user on the selected item and provide a retry. */ }
      setError("Buzz could not open this destination. Check your access and try again.");
    }
    const recent = saved.recent;
    function itemList(list: readonly WorkRow[], section: string): ReactElement {
      return h("ul", { className: "el-deck-panel-sessions el-work-queue" }, list.map(row => {
        const key = keyOf(row);
        return h("li", { key }, h("button", { type: "button", className: "el-deck-quiet", onClick: () => remember(row),
          ref: (el: HTMLButtonElement | null) => { if (section === "queue" || !rowsForView.some(entry => keyOf(entry) === key)) {
            if (el) rows.current.set(key, el); else rows.current.delete(key);
          } } }, row.title),
          section === "recent" ? h("div", { className: "el-deck-meta" }, "Opened ", relativeTime(row.openedAt)) :
          h("div", { className: "el-deck-meta" }, row.requested ? "Requested from you" : row.canDecide ? "You can review as repository owner" : "Team review",
            row.issue ? " · " + row.issue : "", row.repo ? " · " + row.repo : "", " · ", row.head?.slice(0, 8),
            " · Observed ", relativeTime(row.observedAt)));
      }));
    }
    const retry = h("button", { type: "button", onClick: () => refresh(v => v + 1), disabled: source?.status === "loading" }, "Refresh decisions");
    const notices = !Feed ? h("p", { role: "status" }, "Enable Reviews to load review decisions.") :
      !source || source.status === "loading" ? h("p", { role: "status" }, "Checking review decisions…") :
      source.status === "error" ? h("p", { role: "alert" }, "Could not verify review decisions. Refresh to retry.") :
      source.limited ? h("p", { role: "status" }, "Showing decisions from the loaded review history.") : null;
    const destinationScope = { communityOrigin: (connection.scope ?? "").slice(0, -((connection.session.viewer ?? "").length + 1)), viewer: connection.session.viewer ?? "" };
    const reviewTarget = (view?: string): PluginTarget => ({ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews",
      params: { channel: (item ?? lastOpened)?.channelId ?? "", review: (item ?? lastOpened)?.reviewId ?? "", ...(view === "visual" ? { view } : {}) }, scope: destinationScope });
    return h("section", { ref: surface, className: "el-work-home", "aria-label": "Work queue" },
      Feed && h(Feed, { scope: connection.scope, audience: filter, onSnapshot: receive, refresh: version }),
      selected ? h(React.Fragment, null,
        h("button", { type: "button", className: "el-deck-quiet", onClick: back }, "Back to work"),
        h("h2", { ref: heading, tabIndex: -1 }, item?.title ?? lastOpened?.title ?? "Review decision"),
        notices,
        item ? h(React.Fragment, null,
          h("p", null, item.requested ? "Your review was requested for this revision." : item.canDecide ? "You can review this revision as repository owner." : "This revision is awaiting a team reviewer."),
          h("p", { className: "el-deck-meta" }, item.repo && item.repo + " · ", "Head ", h("code", null, item.head.slice(0, 12)), " · Observed ", relativeTime(item.observedAt)),
          h("div", { className: "el-deck-row-actions" },
            h("button", { type: "button", className: "el-deck-strong", onClick: () => visit(reviewTarget()) }, item.canDecide ? "Review this revision" : "View review"),
            item.hasVisual && h("button", { type: "button", onClick: () => visit(reviewTarget("visual")) }, "Open visual evidence"),
            item.issue && ISSUE_ID.test(item.issue) && h("button", { type: "button", onClick: () => visit(issueNavigationTarget(item.issue, connection)) }, "Open " + item.issue),
            item.threadId && item.threadChannelId && h("button", { type: "button", onClick: () => visit(conversationNavigationTarget(
              { channelId: item.threadChannelId, threadId: item.threadId }, connection)) }, "Open originating thread")),
          h("details", null, h("summary", null, "Review identifiers"), h("p", { className: "el-deck-meta" }, "Channel ", item.channelId, " · Review ", item.reviewId, " · Head ", item.head)))
          : source?.status === "ready" && h("p", { role: "status" }, "This review is no longer in the loaded decision queue."),
        !item && lastOpened && h("button", { type: "button", onClick: () => visit(reviewTarget()) }, "Open current review"),
        error && h("p", { role: "alert" }, error), retry)
        : h(React.Fragment, null,
          h("div", { className: "el-deck-toolbar" }, h("div", { className: "el-deck-tabs", role: "group", "aria-label": "Decision scope", "data-el-segmented-control": "" },
            [["mine", "My work"], ["team", "Team work"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": id === filter,
              onClick: () => { saved.filter = id; setFilter(id); } }, label))), retry),
          h("section", { className: "el-deck-section" }, h("h2", { ref: heading, tabIndex: -1, "data-el-section-title": "" }, filter === "mine" ? "Needs your decision" : "Team decisions"),
            notices,
            rowsForView.length ? itemList(rowsForView, "queue") : source?.status === "ready" && h("p", null, source.limited ? "No pending review decisions could be verified in this partial result." : filter === "mine" ?
              "No review decisions assigned to you in the loaded history." : "No pending review decisions in the loaded history."),
            filter === "mine" && h(PermissionDecisions, { connection, refresh: version, visit, restore: restoreOrigin })),
          filter === "team" && ["workflows", "dispatch"].map(topic => h(TeamBlockers, { key: topic, topic, refresh: version,
            saved, onSource: (sourceTopic, id) => {
              saved.teamFocus = JSON.stringify([sourceTopic, id]); saved.focus = null;
              onSource(sourceTopic, id);
            } })),
          h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Continue work"),
            recent.length ? itemList(recent, "recent") : h("p", null, "Reviews you open here will appear in this list."),
            h(RecentWorkThreads, { session: connection.session, restore: restoreOrigin, onVisit: row => visit(conversationNavigationTarget(
              { channelId: row.channelId, threadId: row.threadId }, connection), "thread:" + row.key) }),
            error && h("p", { role: "alert" }, error),
            h("button", { type: "button", onClick: onThreads }, "Browse work threads"))));
  }

  function BindWorkbench({ connection, sessionId, navigation }: { connection: RelaySnapshot; sessionId: string; navigation: DeckPageNavigation | undefined }): ReactElement {
    const { session } = connection;
    const origin = (connection.scope ?? "").slice(0, -((session.viewer ?? "").length + 1));
    const key = "enrichlayer.deck.workbench.v1." + session.viewer + "." + sessionId;
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot);
    const channels = joinedWorkbenchChannels(directory);
    const [saved, setSaved] = useState(() => {
      try {
        // This device's saved binding: checked below as it always was.
        const stored = window.localStorage.getItem(key);
        const value = stored === null ? null : JSON.parse(stored) as WorkbenchBinding | null;
        return typeof value?.communityOrigin === "string" && value.threadId && workbenchRoute(value) ? value : null;
      } catch { return null; }
    });
    const [channelId, setChannel] = useState("");
    const [snapshot, setSnapshot] = useState<{ channelId: string; rows: WorkbenchEvent[]; error?: undefined } | { channelId: string; error: true; rows?: undefined } | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [link, setLink] = useState("");
    const [editing, setEditing] = useState(false);
    const initialBinding = useRef(saved);
    const valid = useRef(true);
    useEffect(() => { valid.current = true; return () => { valid.current = false; }; }, []);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    function current() {
      const active = ctx.relay.snapshot();
      return valid.current && active.status === "ready" && active.scope === connection.scope &&
        active.session === session && active.generation === connection.generation;
    }
    const read = (filters: ReadFilter[]) => (session.readRemote ?? session.read).call(session, filters, { fresh: true });
    const chosen = channels.find(row => row.id === channelId);
    useEffect(() => {
      if (!chosen || (saved && !editing)) return;
      let live = true;
      setSnapshot(null);
      Promise.resolve().then(() => read([{ kinds: [9, 40002, 40008], "#h": [channelId], limit: 100 }])).then(events => {
        if (live) setSnapshot({ channelId, rows: events.filter(event => nativeWorkbenchRoot(event, channelId))
          .sort((a, b) => b.created_at - a.created_at).slice(0, 20) });
      }, () => { if (live) setSnapshot({ channelId, error: true }); });
      return () => { live = false; };
    }, [chosen?.id, attempt, saved, editing]);
    async function visit(target: WorkbenchBinding, persist: boolean) {
      if (!current() || busy) return;
      setBusy(true);
      setError("");
      try {
        const membership = () => workbenchMembership(session.channels, target.channelId);
        if (membership() === null && session.channels?.resolve) {
          await session.channels.resolve([target.channelId], { priority: "foreground" });
          if (!current()) return;
        }
        const joined = membership();
        if (joined === null) throw new Error("Buzz could not verify membership in this channel. Try again.");
        if (!joined) throw new Error("Join this channel before opening its Workbench thread.");
        const rows = await read([{ kinds: [9, 40002, 40008], ids: [target.threadId], "#h": [target.channelId], limit: 1 }]);
        if (!current()) return;
        if (!membership()) throw new Error("Your channel membership changed. Choose a joined channel.");
        if (!rows.some(row => row.id === target.threadId && nativeWorkbenchRoot(row, target.channelId)))
          throw new Error("This thread could not be verified in its channel. Check your access or choose another thread.");
        if (persist) {
          try { window.localStorage.setItem(key, JSON.stringify(target)); }
          catch { throw new Error("Buzz could not save this Workbench binding on this device."); }
          setSaved(target);
          setEditing(false);
        }
        let panelTarget = WORK_DETAILS_TARGET;
        if (sessionId.includes("-") && host?.spawn && ctx.panels?.resolve?.("enrichlayer.deck:task-dashboard")) {
          const scope = {viewer: session.viewer, origin, channelId: target.channelId, threadId: target.threadId};
          try {
            const response = await runDeckProcess(host, [], {processId: "task-dashboard", timeoutMs: 3000,
              input: JSON.stringify({op: "open-session", scope, sessionId}) + "\n"});
            // The task-dashboard helper's reply, as it always was read.
            if ((JSON.parse(response) as { connected?: unknown }).connected === true) panelTarget = "enrichlayer.deck:task-dashboard";
          } catch { /* A generic Workbench link can still open when the machine helper is unavailable. */ }
          if (!current() || !membership()) return;
        }
        if (!await openWorkThread(target, panelTarget)) throw new Error("Buzz could not open this thread. Try opening it again.");
      } catch (cause) { if (current()) setError(String(fieldOf(cause, "message") || "Buzz could not check the thread.")); }
      finally { if (current()) setBusy(false); }
    }
    useEffect(() => {
      const target = initialBinding.current;
      if (!target || target.communityOrigin !== origin || navigation?.traversal || !directory ||
        (directory.status && directory.status !== "ready")) return;
      initialBinding.current = null;
      const stop = navigation?.passThrough?.(() => true);
      void visit(target, false);
      return stop;
    }, [directory?.status, Boolean(directory)]); // Forward the initial binding once membership is available.
    function openLink(event: FormEvent) {
      event.preventDefault();
      try {
        const url = new URL(link.trim());
        const params = Object.fromEntries([...url.searchParams].filter(([k]) => k.startsWith("route.")).map(([k,v]) => [k.slice(6), v]));
        const route = workbenchRoute(params);
        if (url.protocol !== "buzz:" || url.host !== "plugin" || url.searchParams.get("id") !== "enrichlayer.deck" ||
          url.searchParams.get("page") !== "workbench" || !route?.threadId || params.communityOrigin !== origin)
          throw new Error();
        void visit({ communityOrigin: origin, channelId: route.channelId, threadId: route.threadId }, true);
      } catch { setError("Use Copy session link from a Workbench thread in this community."); }
    }
    const foreign = saved && saved.communityOrigin !== origin;
    return h("section", { className: "el-workbench-binding", "aria-label": "Workbench destination" },
      foreign ? h("p", { role: "status" }, "This Workbench is bound to ", saved.communityOrigin, ". Switch to that community to open its thread.") :
      saved && !editing ? h(React.Fragment, null,
        h("p", { role: "status" }, busy ? "Opening the saved work thread…" : "This Workbench has a saved thread on this device."),
        h("button", { type: "button", disabled: busy, onClick: () => visit(saved, false) }, "Open saved thread"),
        h("button", { type: "button", disabled: busy, onClick: () => { setEditing(true); setError(""); } }, "Choose another thread")) :
      h(React.Fragment, null, h("h2", { "data-el-section-title": "" }, "Choose a work thread"),
        h("p", null, "Future opens of this Workbench return to your chosen thread on this device."),
        h("label", null, "Buzz channel ", h("select", { value: channelId, disabled: busy, onChange: (e: FieldChangeEvent<HTMLSelectElement>) => { setChannel(e.target.value); setError(""); } },
          h("option", { value: "" }, "Choose a channel"), channels.map(row => h("option", { key: row.id, value: row.id }, row.name)))),
        !channels.length && h("p", { role: "status" }, directory?.status === "ready" ? "No joined work channels are available." :
          directory?.status === "error" ? "Buzz could not load your channels." : "Loading joined channels…"),
        chosen && (snapshot?.channelId !== channelId ? h("p", { role: "status" }, "Reading recent threads…") :
          snapshot.error ? h("button", { type: "button", onClick: () => setAttempt(n => n + 1) }, "Retry reading threads") :
          snapshot.rows.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, snapshot.rows.map(row =>
            h("li", { key: row.id }, h("button", { type: "button", disabled: busy, onClick: () =>
              visit({ communityOrigin: origin, channelId, threadId: row.id }, true) },
              (row.tags.find(t => t[0] === "subject")?.[1] || row.content?.trim().split(/\r?\n/, 1)[0] || "Thread " + row.id.slice(0, 8)).slice(0, 140))))) :
          h("p", { role: "status" }, "No recent threads found.")),
        chosen && !chosen.readOnly && h("button", { type: "button", disabled: busy, onClick: async () => {
          if (current() && !await openWorkThread({ channelId })) setError("Buzz could not open this channel.");
        } }, "Open channel to start a thread"),
        h("p", { className: "el-deck-meta" }, "For an older or newly created thread, open its Workbench and choose Copy session link."),
        h("form", { onSubmit: openLink }, h("label", null, "Workbench session link ", h("input", { type: "text", value: link,
          onChange: (e: FieldChangeEvent<HTMLInputElement>) => setLink(e.target.value), placeholder: "buzz://plugin?…" })),
          h("button", { type: "submit", disabled: busy || !link.trim() }, "Use linked thread")),
        editing && h("button", { type: "button", onClick: () => setEditing(false) }, "Keep saved thread")),
      error && h("p", { role: "alert" }, error));
  }
  // Session links (buzz://plugin?id=enrichlayer.deck&page=workbench&route.*) predate the in-thread
  // Workbench. This hidden page only forwards them to the real thread and leaves no history entry.
  function WorkThreadLinkPage({ navigation }: DeckPageProps = {}): ReactElement {
    const connection = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    // Buzz's route data (any JSON value): its fields are checked one by one, and a value that is not an object has none.
    const params = navigation?.target?.route?.params as RouteParams | null | undefined;
    const route = workbenchRoute(params);
    const origin = params?.communityOrigin;
    const ready = connection.status === "ready";
    const foreign = ready && Boolean(origin) && (!connection.session.viewer || connection.scope !== origin + ":" + connection.session.viewer);
    const forward = Boolean(ready && route && !foreign);
    const [failed, setFailed] = useState<string | null | undefined>(null);
    const entry = navigation?.entryId;
    async function go() {
      setFailed((await openWorkThread(route ?? {})) ? null : entry);
    }
    useEffect(() => {
      // Back to this entry offers the link again instead of bouncing forward.
      if (!forward || navigation?.traversal) return;
      const stop = navigation?.passThrough?.(() => true);
      void go();
      return stop;
    }, [entry, forward, connection.scope, connection.generation]);
    let body;
    if (!ready) body = h("p", { role: "status" }, "Connect to Buzz to open this work thread.");
    else if (foreign) body = h("p", { role: "status" }, "This work thread belongs to ", origin, ". Switch to that community in Buzz and reopen the link.");
    else if (unboundWorkbenchId(params) && connection.scope?.endsWith(":" + connection.session.viewer))
      body = h(BindWorkbench, { key: JSON.stringify([connection.scope, connection.generation, navigation?.entryId, params?.sessionId]),
        connection, sessionId: params?.sessionId ?? "", navigation });
    else if (!route) body = h(SessionConversations, { session: connection.session, open: openWorkThread });
    else body = h(React.Fragment, null,
      failed === entry ? h("p", { role: "alert" }, "Buzz could not open this work thread. Check that you still have access to the channel.")
        : navigation?.traversal ? null : h("p", { role: "status" }, "Opening the work thread…"),
      h("button", { type: "button", onClick: go }, "Open the thread"));
    return h("main", { "data-el-deck": "", "data-el-page-stack": "", className: "el-workbench-index" },
      h("header", { "data-el-page-header": "" }, h("h1", { "data-el-page-title": "" }, route || unboundWorkbenchId(params) ? "Work thread" : "Work threads")), body);
  }
  function CopyWorkbenchLink({ route }: { route: { channelId: string | undefined; threadId: string; communityOrigin: string | undefined } }): ReactElement {
    const [status, setStatus] = useState("");
    // URLSearchParams writes a missing value as "undefined", as String does.
    const params = new URLSearchParams({ id: "enrichlayer.deck", page: "workbench", "route.channelId": String(route.channelId),
      "route.threadId": route.threadId, "route.communityOrigin": String(route.communityOrigin) });
    const url = "buzz://plugin?" + params;
    async function copy() {
      try { await window.navigator.clipboard.writeText(url); setStatus("Copied"); }
      catch { setStatus("Select link"); }
    }
    return h(React.Fragment, null, h("button", { type: "button", className: "el-deck-quiet", onClick: copy }, "Copy session link"),
      status === "Copied" && h("span", { role: "status" }, status),
      status === "Select link" && h("input", { "aria-label": "Workbench session link", readOnly: true, value: url,
        onFocus: (event: FocusEvent<HTMLInputElement>) => event.currentTarget.select() }));
  }
  /** The local evidence sessions view: the workbench topic (absent while it loads) and el-deck workbench commands. */
  type WorkbenchProps = {
    data: WorkbenchSnapshot | null | undefined;
    viewState: ViewState;
    inventoryNoticeShown: boolean;
    operation: Operation | null;
    onCli: RunCli;
    feedback: Feedback;
  };
  function Workbench({ data, viewState, inventoryNoticeShown, operation, onCli, feedback }: WorkbenchProps): ReactElement {
    const available = data?.available !== false && Array.isArray(data?.sessions);
    const sessions = available ? data.sessions.filter((row): row is WorkbenchSession => typeof row?.id === "string" && OPERATION_ID.test(row.id)) : [];
    const isActive = (row: WorkbenchSession) => row.state === "live";
    const active = sessions.filter(isActive);
    const [filter, setFilter] = useState("active");
    const [issue, setIssue] = useState("");
    const [sessionId, setSessionId] = useState("");
    const [lastState, setLastState] = useState<string | null>(null);
    const [command, setCommand] = useState("");
    const [submissionIssue, setSubmissionIssue] = useState("");
    const [summary, setSummary] = useState("");
    const [conclusion, setConclusion] = useState("");
    const [artifacts, setArtifacts] = useState("");
    const [postLinear, setPostLinear] = useState(false);
    const [exactId, setExactId] = useState("");
    const [showFinalize, setShowFinalize] = useState(false);
    const actionsTitle = useRef<HTMLHeadingElement>(null);
    useEffect(() => { if (sessionId) actionsTitle.current?.focus(); }, [sessionId]);
    const selected = sessions.find((row) => row.id === sessionId);
    useEffect(() => { if (selected?.state) setLastState(selected.state); }, [selected?.state]);
    const sessionState = selected?.state ?? lastState;
    const expired = sessionState === "expired";
    const complete = available && completeWorkbenchList(data, sessions.length);
    const current = viewState === "current";
    const empty = complete && sessions.length === 0;
    const metrics = available && sessions.length && sessions.every((row) => row.inventoryAvailable !== false) ? [
      number(data.bytes) !== null && number(data.maxBytes) !== null ? `${storage(data.bytes)} of ${storage(data.maxBytes)} used` : null,
      (number(data.quotaPressured) ?? 0) > 0 ? `${formatNumber(data.quotaPressured)} near quota` : null,
      number(data.artifacts) !== null ? `${formatNumber(data.artifacts)} artifacts` : null,
      number(data.promotedArtifacts) !== null ? `${formatNumber(data.promotedArtifacts)} promoted` : null,
    ].filter(Boolean).join(" · ") : "";
    const rows = filter === "active" ? active : [...active, ...sessions.filter((row) => !isActive(row))];
    const shortId = (id: string) => id.length > 16 ? id.slice(0, 11) + "…" + id.slice(-4) : id;
    function storage(value: unknown) {
      if (!isFiniteNumber(value)) return "—";
      const unit: [string, number] = value >= 1_048_576 ? ["MiB", 1_048_576] : value >= 1024 ? ["KiB", 1024] : ["B", 1];
      return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value / unit[1]) + " " + unit[0];
    }
    function select(id: string, relatedIssue?: string) {
      if (id === sessionId) return;
      setSessionId(id);
      setLastState(sessions.find((row) => row.id === id)?.state ?? null);
      setCommand("");
      setSubmissionIssue(ISSUE_ID.test(relatedIssue ?? "") ? relatedIssue ?? "" : "");
      setSummary("");
      setConclusion("");
      setArtifacts("");
      setPostLinear(false);
      setShowFinalize(false);
    }
    function finalize(event: FormEvent) {
      event.preventDefault();
      if (!sessionId || expired || sessionState === "locked" || !ISSUE_ID.test(submissionIssue) || !summary.trim() || !conclusion.trim()) return;
      const submission = { summary: summary.trim(), conclusion: conclusion.trim(), issue: submissionIssue,
        artifactIds: artifacts.split(/[\s,]+/).filter(Boolean) };
      void onCli(`finalize:${sessionId}`, `Finalize ${sessionId}`, workbenchArgs("finalize", { session: sessionId, submission, postLinear }), JSON.stringify(submission));
    }
    return h(React.Fragment, null,
      !available && !inventoryNoticeShown && viewState !== "refreshing" ? h(Notice, { title: "Workbench inventory is unavailable", tone: "danger" },
        h("p", null, "Refresh to retry the session list. You can still create a session or enter its exact ID.")) : null,
      available && !empty ? h("div", { className: "el-deck-toolbar" },
        h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Workbench sessions" },
          ([["active", "Active sessions", data.live], ["all", "All sessions", data.total]] satisfies [string, string, unknown][]).map(([id, label, count]) =>
            h("button", { type: "button", key: id, "aria-pressed": filter === id, onClick: () => setFilter(id) },
              number(count) !== null ? `${label} (${formatNumber(count)})` : label))),
        metrics ? h("details", null, h("summary", null, "Storage and promotion totals"), h("span", { className: "el-deck-meta" }, metrics)) : null) : null,
      rows.length ? h("div", { className: "el-deck-session-list" }, h(Table, { label: "Workbench session inventory", columns: ["Issue / session", "State", { label: "Storage", numeric: true }, { label: "Artifacts promoted", numeric: true }, "Action"] },
        rows.map((row) => h("tr", { key: row.id, "data-selected": sessionId === row.id },
          h("td", null, row.issue ? h(IssueLink, { issue: row.issue }) : row.inventoryAvailable === false ? "Issue unknown" : "Unlinked session",
            h("div", { className: "el-deck-meta el-deck-id", title: row.id }, shortId(row.id))),
          h("td", null, h(Status, { label: text(row.state, 50) ?? "Unknown", tone: isActive(row) && current ? "positive" : "neutral" })),
          h("td", null, h("span", { className: "el-deck-session-cell-label", "aria-hidden": true }, "Storage "), row.inventoryAvailable === false ? "Unknown" : `${storage(row.bytes)} / ${storage(row.maxBytes)}`),
          h("td", null, h("span", { className: "el-deck-session-cell-label", "aria-hidden": true }, "Artifacts promoted "), row.inventoryAvailable === false ? "Unknown" : `${formatNumber(row.promotedArtifactCount)} of ${formatNumber(row.artifactCount)}`),
          h("td", null, h("button", { type: "button", disabled: operation?.busy, "aria-pressed": sessionId === row.id,
            "aria-label": `View session ${row.id}`, onClick: () => select(row.id, row.issue) }, sessionId === row.id ? "Selected" : "View session"))))))
        : available && !complete ? h("p", { role: "status" }, "The session list is incomplete. Refresh to check the inventory.")
        : available && !empty ? h("p", { role: "status" },
          current ? "No active sessions. " : "No active sessions in the last observation. ",
          h("button", { type: "button", className: "el-deck-quiet", onClick: () => setFilter("all") }, `View ${sessions.length} earlier ${sessions.length === 1 ? "session" : "sessions"}`)) : null,
      sessionId ? h("section", { className: "el-deck-section" },
        h("h2", { ref: actionsTitle, tabIndex: -1, "data-el-section-title": "" }, "Session actions"),
        h("p", null, selected?.issue ? h(IssueLink, { issue: selected.issue }) : "Selected session"),
        h("p", { className: "el-deck-meta" }, h("code", null, sessionId)),
        !selected ? h("p", { className: "el-deck-meta" }, "This ID is outside the visible inventory. Inspect the session to check its details.") :
          !current ? h("p", { className: "el-deck-meta" }, "The session state comes from the last observation. Inspect it for current details.") : null,
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy,
            onClick: () => onCli(`inspect:${sessionId}`, `Inspect ${sessionId}`, workbenchArgs("inspect", { session: sessionId })) }, "Inspect session"),
          h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy, onClick: () => select("") }, "Clear selection")),
        expired ? h("p", { className: "el-deck-meta" }, "This session has expired. Inspect its saved evidence.") :
        sessionState === "locked" ? h("p", { className: "el-deck-meta" }, "This session was locked at the last check. Refresh after the current operation finishes.") : h(React.Fragment, null,
          h("textarea", { "aria-label": "Workbench command", rows: 3, value: command, onInput: (event: FieldInputEvent<HTMLTextAreaElement>) => setCommand(event.target.value), placeholder: "Enter a command for this session" }),
          h("p", { className: "el-deck-meta" }, "Workbench commands use a constrained shell. Direct network, Python, and JavaScript evaluation are disabled."),
          h("button", { type: "button", disabled: operation?.busy || !command.trim(),
            onClick: () => onCli(`exec:${sessionId}`, `Execute in ${sessionId}`, workbenchArgs("exec", { session: sessionId, command })) }, "Run command"),
          h("details", { open: showFinalize, onToggle: (event: ToggleEvent<HTMLDetailsElement>) => setShowFinalize(event.currentTarget.open) },
            h("summary", null, "Finalize evidence"),
            h("form", { onSubmit: finalize },
              h("input", { "aria-label": "Finalization issue", required: true, "aria-invalid": Boolean(submissionIssue && !ISSUE_ID.test(submissionIssue)), placeholder: "DEV-123", value: submissionIssue, onInput: (event: FieldInputEvent<HTMLInputElement>) => setSubmissionIssue(event.target.value) }),
              submissionIssue && !ISSUE_ID.test(submissionIssue) ? h("p", { role: "status" }, "Enter an issue ID such as DEV-123.") : null,
              h("input", { "aria-label": "Workbench summary", required: true, value: summary, onInput: (event: FieldInputEvent<HTMLInputElement>) => setSummary(event.target.value) }),
              h("textarea", { "aria-label": "Workbench conclusion", required: true, rows: 4, value: conclusion, onInput: (event: FieldInputEvent<HTMLTextAreaElement>) => setConclusion(event.target.value) }),
              h("input", { "aria-label": "Workbench artifact IDs", placeholder: "Comma-separated IDs", value: artifacts, onInput: (event: FieldInputEvent<HTMLInputElement>) => setArtifacts(event.target.value) }),
              h("label", null, h("input", { type: "checkbox", checked: postLinear, onChange: (event: FieldChangeEvent<HTMLInputElement>) => setPostLinear(event.target.checked) }), " Post the validated conclusion to Linear"),
              h("div", { className: "el-deck-row-actions" }, h("button", { type: "submit",
                disabled: operation?.busy || !summary.trim() || !conclusion.trim() || !ISSUE_ID.test(submissionIssue) }, "Finalize evidence")))))) : null,
      feedback?.("inspect:*", "exec:*", "finalize:*"),
      h("section", { className: "el-deck-section" },
        h("h2", null, empty ? (current ? "No workbench sessions yet" : "No sessions in the last observation") : "Create a workbench session"),
        h("p", { className: "el-deck-meta" }, "Run commands and save evidence in a local session. Add a Linear issue to link it to the work."),
        h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
          event.preventDefault();
          const value = issue.trim();
          if (!value || ISSUE_ID.test(value)) void onCli("workbench-create", "Create workbench", workbenchArgs("create", { issue: value || undefined }));
        } },
          h("input", { "aria-label": "Linear issue (optional)", placeholder: "DEV-123", value: issue, onInput: (event: FieldInputEvent<HTMLInputElement>) => setIssue(event.target.value) }),
          h("button", { type: "submit", className: "el-deck-strong", disabled: operation?.busy || Boolean(issue.trim() && !ISSUE_ID.test(issue.trim())) }, "Create local session")),
        feedback?.("workbench-create")),
      h("details", null, h("summary", null, "Find by exact session ID"),
        h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
          event.preventDefault();
          const id = exactId.trim();
          if (OPERATION_ID.test(id)) select(id, sessions.find((row) => row.id === id)?.issue);
        } },
          h("input", { "aria-label": "Workbench session ID", value: exactId, onInput: (event: FieldInputEvent<HTMLInputElement>) => setExactId(event.target.value) }),
          h("button", { type: "submit", disabled: operation?.busy || !OPERATION_ID.test(exactId.trim()) }, "Select exact session"))),
      h("details", null, h("summary", null, "Session maintenance"),
        h("p", { className: "el-deck-meta" }, "Collect sessions that have expired according to Workbench retention."),
        h("button", { type: "button", disabled: operation?.busy, onClick: () => onCli("workbench-gc", "Collect expired workbenches", workbenchArgs("gc")) }, "Collect expired sessions")),
      feedback?.("workbench-gc"));
  }

  /** The Catalog view's props: the catalog topic, the manual reads, and the kind the setup tour asked for. */
  type CatalogProps = {
    data: CatalogSnapshot;
    operation: Operation | null;
    onDetail: (id: string, label: string, action: string, payload: ActionPayload) => Promise<SidecarFrame | null>;
    feedback: Feedback;
    initialKind?: string;
  };
  function Catalog({ data, operation, onDetail, feedback, initialKind = "cli" }: CatalogProps): ReactElement {
    const [kind, setKind] = useState(initialKind);
    const [query, setQuery] = useState("");
    const [selection, setSelection] = useState<{ name: string; manual: CatalogManualDetail | null; loading: boolean } | null>(null);
    const request = useRef(0);
    const manualTitle = useRef<HTMLHeadingElement>(null);
    const selectedEntry = useRef<HTMLButtonElement>(null);
    useEffect(() => {
      const heading = manualTitle.current;
      const width = heading?.closest("[data-el-deck]")?.clientWidth;
      if (selection?.name && width !== undefined && width > 0 && width <= 720) heading?.focus();
    }, [selection?.name]);
    const kinds: [string, string][] = [["cli", "Tools"], ["skill", "Skills"], ["agent", "Agents"]];
    const all = list(data.entries);
    const entries = all.filter((entry) => entry.kind === kind && matches(entry, query));
    const kindLabel = kinds.find(([id]) => kind === id)?.[1];
    // An unknown kind (a primer the setup tour names) fails here, as reading [1] of undefined always has.
    if (kindLabel === undefined) throw new TypeError(`Cannot read the catalog kind ${kind}`);
    const summary = (desc: unknown) => {
      const plain = inlineMarkdown(text(desc, 2000) ?? "", true).replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/)[0];
      if (plain.length <= 140) return plain;
      const prefix = plain.slice(0, 139);
      const end = prefix.lastIndexOf(" ");
      return `${prefix.slice(0, end > 80 ? end : prefix.length)}…`;
    };
    async function open(entry: CatalogEntry) {
      if (operation?.busy) return;
      const version = ++request.current;
      const id = `catalog:${entry.kind}:${entry.name}`;
      setSelection({ name: entry.name, manual: null, loading: true });
      const result = await onDetail(id, `Open ${entry.name}`, "catalogDetail", { kind: entry.kind, name: entry.name });
      if (request.current !== version) return;
      // The catalogDetail reply's manual, checked against the entry asked for as it always was.
      const manual = result?.data?.kind === entry.kind && result.data.name === entry.name ? result.data as CatalogManualDetail : null;
      setSelection({ name: entry.name, manual, loading: false });
    }
    const panel = selection && (selection.loading || !selection.manual) ? feedback?.(`catalog:${kind}:${selection.name}`) : null;
    return h(React.Fragment, null,
      h("div", { className: "el-deck-toolbar" },
        h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Catalog types" },
          kinds.map(([id, label]) => {
            const count = number(data.counts?.[id]);
            return h("button", { type: "button", key: id, "aria-pressed": kind === id, onClick: () => {
              if (kind === id || operation?.busy) return;
              request.current += 1;
              setKind(id);
              setQuery("");
              setSelection(null);
            } }, count === null ? label : `${label} (${count})`);
          })),
        h(Filter, { value: query, onChange: setQuery, label: `Filter ${kindLabel.toLowerCase()}`, placeholder: `Search ${kindLabel.toLowerCase()}…` })),
      h("div", { className: "el-deck-catalog" },
        h("section", { className: "el-deck-catalog-results", "aria-label": kindLabel },
          entries.length ? h("ul", { className: "el-deck-catalog-list" }, entries.map((entry) => {
            const selected = selection?.name === entry.name;
            return h("li", { key: `${entry.kind}:${entry.name}`, "data-selected": selected },
              h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy,
                "aria-label": `Open manual for ${entry.name}`, "aria-pressed": selected, "aria-controls": "el-deck-catalog-manual", ref: selected ? selectedEntry : undefined,
                onClick: () => open(entry) }, text(entry.name, 200) ?? "Unnamed entry"),
              h("p", { className: "el-deck-meta" }, summary(entry.description)));
          })) : h("p", { role: "status" }, query ? "No catalog entries match this search." : "No entries are reported for this category.")),
        h("article", { id: "el-deck-catalog-manual", className: "el-deck-catalog-detail", "aria-label": "Catalog manual" },
          selection ? h(React.Fragment, null,
            h("h2", { ref: manualTitle, tabIndex: -1 }, selection.name),
            selection.manual ? h(CatalogManual, { key: `${kind}:${selection.name}`, manual: selection.manual, description: text(all.find((entry) => entry.kind === kind && entry.name === selection.name)?.description, 2000) }) :
              selection.loading ? h("p", { role: "status" }, "Loading manual…") :
                h("p", { role: panel ? undefined : "status" }, "This manual could not be loaded. Select its name to try again."),
            panel,
            entries.some((entry) => entry.name === selection.name) ? h("button", { type: "button", className: "el-deck-quiet el-deck-catalog-return",
              onClick: () => selectedEntry.current?.focus() }, "Back to selected entry") : null)
            : h(React.Fragment, null, h("h2", null, "Manual"), h("p", { className: "el-deck-meta" }, "Select an entry to read its manual."), panel))));
  }

  /** The Setup wizard's props: the wizard flow, its actions, the step to return to, and the streamed catalog and setup
   * health observations it shows beside the steps. */
  type SetupWizardProps = {
    data: WizardFlow;
    operation: Operation | null;
    onAction: (action: string, label: string, payload: ActionPayload) => Promise<SidecarFrame | null>;
    feedback: Feedback;
    initialStep: string | null;
    onNavigate: (id: string, step: string, kind?: string) => void;
    catalog: CatalogSnapshot | null | undefined;
    health: SetupHealthSnapshot | null | undefined;
  };
  function SetupWizard({ data, operation, onAction, feedback, initialStep, onNavigate, catalog, health }: SetupWizardProps): ReactElement {
    const steps = list(data.steps).filter((step) => (step.kind ?? step.id) !== "setup-heal");
    const blocked = [...new Set(list(data.steps).flatMap((step) => list(step.blockers))
      .filter((message) => typeof message === "string" && message.trim()).map((message) => message.trim()))];
    const setupCheck = steps.find((step) => (step.kind ?? step.id) === "setup-check");
    const firstCredentialStep = steps.find((step) => list(step.credentials).some((credential) => credential.severity !== "ok"));
    const [stepId, setStepId] = useState(initialStep);
    const current = steps.find((step) => step.id === stepId) ?? (data.needsSetup ? setupCheck : firstCredentialStep) ?? steps[0];
    const currentKind = current?.kind ?? current?.id;
    const position = current ? steps.indexOf(current) : -1;
    const credentials = list(current?.credentials);
    const [catalogRead, setCatalogRead] = useState<CatalogSnapshot | null>(null);
    const catalogData = catalog ?? catalogRead;
    const wantsCatalog = currentKind === "primer" && !catalogData;
    useEffect(() => {
      if (!wantsCatalog) return;
      let active = true;
      void readTopicSnapshot(controller, "catalog", () => active).then((result) => {
        // The catalog topic's observation, read as the catalog as it always was.
        if (active && result?.data) setCatalogRead(result.data as CatalogSnapshot);
      }).catch(() => {});
      return () => { active = false; };
    }, [wantsCatalog]);
    const [project, setProject] = useState("");
    const [roots, setRoots] = useState([""]);
    const rootFieldId = React.useId();
    const lastRootField = useRef<HTMLTextAreaElement>(null);
    useEffect(() => { if (roots.length > 1) lastRootField.current?.focus(); }, [roots.length]);
    const [consent, setConsent] = useState(false);
    const [plan, setPlan] = useState<{ scopeKey: string; data: OnboardingPlan } | null>(null);
    const [previewed, setPreviewed] = useState<string | null>(null);
    const scope = { project: project.trim() || undefined, reposRoots: roots.flatMap((value) => value.split(/[\n,]+/)).map((value) => value.trim()).filter(Boolean) };
    const scopeKey = JSON.stringify(scope);
    const visiblePlan = plan?.scopeKey === scopeKey ? plan.data : null;
    const readyToApply = visiblePlan?.ready === true && previewed === scopeKey;
    function changeScope<Value>(set: (value: Value) => void, value: Value) {
      set(value);
      setPlan(null);
      setPreviewed(null);
      setConsent(false);
    }
    async function onboarding(mode: string) {
      if (operation?.busy || (mode === "apply" && (!readyToApply || !consent))) return;
      setConsent(false);
      if (mode === "plan") {
        setPlan(null);
        setPreviewed(null);
        const result = await onAction("onboardingPlan", "Build onboarding plan", scope);
        // The onboardingPlan reply's plan, read as it always was.
        if (result?.data) setPlan({ scopeKey, data: result.data as OnboardingPlan });
        return;
      }
      setPreviewed(null);
      const result = await onAction("onboardingRun", mode === "apply" ? "Apply onboarding bootstrap" : "Preview onboarding bootstrap",
        { ...scope, apply: mode === "apply" });
      if (mode === "preview" && result?.data?.ok === true) setPreviewed(scopeKey);
      if (mode === "apply" && result?.data?.ok === true) setPlan(null);
    }
    const showSetupBlockers = currentKind === "setup-check" && blocked.length > 0;
    const primers: Readonly<Record<string, [string, string]>> = { cli: ["Tools", "Command-line tools perform tasks on this machine."], skill: ["Skills", "Skills describe repeatable procedures for an agent."], agent: ["Agents", "Agent manuals describe specialist roles. Provision manages team identities and access."] };
    const primer = primers[String(current?.primerKind)];
    const examples = list(catalogData?.entries).filter((entry) => entry.kind === current?.primerKind);
    const primerCount = number(catalogData?.counts?.[String(current?.primerKind)]);
    const openPrimer = current?.primerKind === "cli" ? (primerCount === null ? "Browse CLI tools" : `Browse ${primerCount} CLI tools`) : current?.primerKind === "skill" ? "Browse skill catalog" : "Browse agent catalog";
    const onboardingStep = ["welcome", "finish"].includes(currentKind) || !current;
    const healthFindings = list(health?.findings);
    const findingByDetail = new Map(healthFindings.map((finding) => [finding.detail, finding]));
    const stepByDetail = new Map(list(current?.plan?.steps).map((step) => [step.detail, step]));
    return h(React.Fragment, null,
      h("section", { className: "el-deck-section el-deck-tour", "aria-label": "Setup tour" },
        current ? h(React.Fragment, null,
          h("div", { className: "el-deck-step" }, h(ProgressBar, { label: `Step ${position + 1} of ${steps.length}`,
            value: 100 * (position + 1) / steps.length, className: "el-chart-progress el-chart-step" })),
          h("h2", null, currentKind === "finish" ? "Tour complete" : text(current.title, 500) ?? "Setup step"),
          h("p", null, currentKind === "finish"
            ? data.needsSetup ? (blocked.length ? `${blocked.length} setup ${blocked.length === 1 ? "finding remains" : "findings remain"} open.` : "The setup check has open findings.") : "The catalog has manuals for tools, skills, and agents."
            : currentKind === "credentials" ? (credentials.some((credential) => credential.severity !== "ok") ? "Set up any credential that needs attention, then check its latest result." : "The credentials listed below are configured.")
            : currentKind === "welcome" ? "Check this machine’s setup and credentials, then explore the tools, skills, and agents available to you."
            : currentKind === "setup-check" ? (data.needsSetup ? "Some checks need attention. You can continue the tour while these are open." : "Review this machine’s latest setup checks.")
            : currentKind === "primer" ? primer?.[1] ?? "Find manuals in Catalog."
            : text(current.body, 4000)),
          showSetupBlockers ? h("details", { open: true },
            h("summary", null, `Setup blockers (${blocked.length})`),
            h("ul", { className: "el-deck-tour-findings" }, blocked.map((message, index) => {
              const finding = findingByDetail.get(message) ?? stepByDetail.get(message);
              const title = text(finding?.title, 200) ?? text(finding?.id, 160)?.replaceAll("-", " ") ?? message.split(/[:.\n]\s+/, 1)[0].slice(0, 110);
              return h("li", { key: index }, h("details", null, h("summary", null, title), h("p", { className: "el-deck-meta" }, text(message, 2000))));
            }))) : null,
          currentKind === "setup-check" ? h(React.Fragment, null,
            h("button", { type: "button", onClick: () => onNavigate("setup-health", current.id) }, "Review setup findings")) : null,
          primer ? h(React.Fragment, null,
            examples.length ? h("p", { className: "el-deck-meta" }, "From the catalog · ", h("strong", null, text(examples[0].name, 200))) : null,
            h("button", { type: "button", className: "el-deck-quiet", onClick: () => onNavigate("catalog", current.id, current.primerKind) }, openPrimer)) : null,
          credentials.length ? h("ul", { className: "el-deck-credential-list" }, credentials.map((credential) => {
            const label = text(credential.label, 200) ?? credential.key;
            const configured = credential.severity === "ok";
            return h("li", { key: credential.key },
              h("div", { className: "el-deck-row-actions" },
                h("strong", null, label),
                h(Status, { label: configured ? "Configured" : credential.severity ? "Needs attention" : "Unknown", tone: configured ? "positive" : "warning" }),
                h("button", { type: "button", className: configured ? "el-deck-quiet" : undefined, disabled: operation?.busy,
                  "aria-label": configured ? `Set up ${label} again` : `Set up credential: ${label}`,
                  onClick: () => {
                    setStepId(current.id);
                    return onAction("runCredentialCeremony", `Set up ${label}`, { key: credential.key });
                  } },
                  configured ? "Set up again" : "Set up credential")),
              credential.text ? h("details", null, h("summary", null, "What was checked"), h("p", { className: "el-deck-meta" }, text(credential.text, 1000))) : null);
          })) : null,
          currentKind === "credentials" ? feedback?.("wizard:runCredentialCeremony") : null,
          steps.length > 1 ? h("div", { className: "el-deck-tour-footer" },
            position > 0 ? h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy, onClick: () => setStepId(steps[position - 1].id) }, "Previous step") : null,
            position === steps.length - 1 ? h("button", { type: "button", className: "el-deck-strong", onClick: () => onNavigate(data.needsSetup ? "setup-health" : "fleet", current.id) }, data.needsSetup ? "Review setup findings" : "Open Operator")
              : h("button", { type: "button", className: "el-deck-strong", disabled: operation?.busy, onClick: () => setStepId(steps[position + 1].id) }, currentKind === "welcome" ? "Check my setup" : currentKind === "setup-check" ? "Continue tour" : "Next step")) : null)
          : data.needsSetup === false ? h("p", { role: "status" }, "Setup is complete.") : h("p", { role: "status" }, "Setup steps are unavailable. Refresh to try again.")),
      onboardingStep ? h("details", { className: "el-deck-section el-deck-onboarding" },
        h("summary", null, "Repository onboarding"),
        h("p", { className: "el-deck-meta" }, "Build a plan for the project and repository roots you want to onboard, then preview the bootstrap for that scope."),
        h("input", { "aria-label": "Onboarding project", placeholder: "Project path (optional)", value: project, disabled: operation?.busy,
          onInput: (event: FieldInputEvent<HTMLInputElement>) => changeScope(setProject, event.target.value) }),
        roots.map((value, index) => h("div", { key: index },
          h("div", { className: "el-deck-root-label" }, h("label", { htmlFor: `${rootFieldId}-${index}` }, `Repository root ${index + 1}`),
            index === 0 && h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy,
              onClick: () => setRoots((fields) => [...fields, ""]) }, "Add another repository")),
          h("textarea", { id: `${rootFieldId}-${index}`, ref: index === roots.length - 1 ? lastRootField : undefined,
            rows: 1, placeholder: "Path or multiple paths separated by lines or commas", value, disabled: operation?.busy,
            onInput: (event: FieldInputEvent<HTMLTextAreaElement>) => changeScope(setRoots, roots.map((old, i) => i === index ? event.target.value : old)) }))),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => onboarding("plan") }, "Build onboarding plan"),
          h("button", { type: "button", disabled: operation?.busy || !visiblePlan, onClick: () => onboarding("preview") }, "Run bootstrap dry run")),
        visiblePlan ? h("div", null,
          h("h3", null, "Planned changes"),
          h("p", { className: "el-deck-meta" }, scope.project ? `Project: ${scope.project}` : "Project uses the bootstrap default."),
          scope.reposRoots.length ? h("p", { className: "el-deck-meta" }, `Repository roots: ${scope.reposRoots.join(", ")}`) : null,
          list(visiblePlan.steps).length ? h("ol", null, list(visiblePlan.steps).map((step, index) => h("li", { key: step.id ?? index },
            h("strong", null, text(step.title, 500) ?? "Setup step"),
            step.status ? ` · ${text(step.status, 100)}` : "",
            step.detail ? h("div", { className: "el-deck-meta" }, text(step.detail, 2000)) : null))) : null,
          list(visiblePlan.blockers).length ? h(Notice, { title: "Plan is blocked", tone: "warning" },
            h("ul", null, list(visiblePlan.blockers).map((message, index) => h("li", { key: index }, text(message, 2000))))) : null) : null,
        h("div", { className: "el-deck-action-scope" },
          h("p", { className: "el-deck-meta" }, readyToApply ? "The dry run completed for the scope above." : "Build a ready plan and complete its dry run before applying the bootstrap."),
          h("label", null, h("input", { type: "checkbox", checked: consent, disabled: !readyToApply || operation?.busy,
            onChange: (event: FieldChangeEvent<HTMLInputElement>) => setConsent(event.target.checked) }), " Allow the onboarding bootstrap to make the planned changes"),
          h("div", { className: "el-deck-row-actions" },
            h("button", { type: "button", disabled: !readyToApply || !consent || operation?.busy, onClick: () => onboarding("apply") }, "Apply onboarding"))),
        feedback?.("wizard:onboardingPlan", "wizard:onboardingRun")) : null);
  }

  function Utilities({ operation, onCli, feedback }: { operation: Operation | null; onCli: RunCli; feedback: Feedback }): ReactElement {
    const [reports, setReports] = useState<Readonly<Record<string, string | null>>>({});
    const [allowBotHeal, setAllowBotHeal] = useState(false);
    const [allowStatuslineInstall, setAllowStatuslineInstall] = useState(false);
    async function run(id: string, label: string, args: string[]) {
      if (operation?.busy) return;
      setReports((current) => ({ ...current, [id]: null }));
      const result = await onCli(id, label, args);
      if (typeof result === "string") setReports((current) => ({ ...current, [id]: result.trim().slice(0, 12_000) || `${label} completed successfully.` }));
    }
    const result = (id: string, label: string) => operation?.id === id && (operation.busy || operation.error || !reports[id])
      ? feedback?.(id) : reports[id] ? h(Output, { value: reports[id], label }) : null;
    return h("div", { className: "el-operator-utilities" },
      h("section", { className: "el-deck-section el-deck-utility" }, h("h2", { "data-el-section-title": "" }, "Activity and research"),
        h("p", { className: "el-deck-meta" }, "Harness usage measures recorded local agent activity. Research health checks the research tools separately."),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("analytics", "Compute harness usage", ["analytics", "--no-autostart"]) }, "Compute harness usage"),
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("research-health", "Check research health", ["research-health", "--json"]) }, "Check research health")),
        result("analytics", "Harness analytics"), result("research-health", "Research health result")),
      h("section", { className: "el-deck-section el-deck-utility" }, h("h2", { "data-el-section-title": "" }, "Automation setup"),
        h("p", { className: "el-deck-meta" }, "The production bot check uses this runtime’s configured Tools root, bot role and expected contract digest. An authorized deployment supplies these settings."),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("bot-check", "Check bot runtime", ["bot-setup", "check", "--json"]) }, "Check bot runtime"),
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("bot-digest", "Read bot contract digest", ["bot-setup", "contract-digest"]) }, "View bot contract digest")),
        result("bot-check", "Bot runtime result"), result("bot-digest", "Bot contract digest"),
        h("details", null, h("summary", null, "Bot repair options"),
          h("label", null, h("input", { type: "checkbox", checked: allowBotHeal, disabled: operation?.busy,
            onChange: (event: FieldChangeEvent<HTMLInputElement>) => setAllowBotHeal(event.target.checked) }), " Allow repair of the local bot Tools projection"),
          h("div", { className: "el-deck-row-actions" }, h("button", { type: "button", disabled: operation?.busy || !allowBotHeal,
            onClick: () => { setAllowBotHeal(false); return run("bot-heal", "Repair bot projection", ["bot-setup", "heal", "--json"]); } }, "Repair bot projection"))),
        result("bot-heal", "Bot repair result")),
      h("section", { className: "el-deck-section el-deck-utility" }, h("h2", { "data-el-section-title": "" }, "Claude statusline"),
        h("button", { type: "button", disabled: operation?.busy, onClick: () => run("statusline-check", "Check local statusline", ["statusline", "check"]) }, "Check local statusline"),
        !reports["statusline-check"] && operation?.id !== "statusline-check" ? h("p", { className: "el-deck-meta" }, "The local statusline has not been checked in this view.") : null,
        result("statusline-check", "Statusline result"),
        h("details", null, h("summary", null, "Statusline installation options"),
          h("label", null, h("input", { type: "checkbox", checked: allowStatuslineInstall, disabled: operation?.busy,
            onChange: (event: FieldChangeEvent<HTMLInputElement>) => setAllowStatuslineInstall(event.target.checked) }), " Allow the reviewed statusline installer to update ~/.claude"),
          h("div", { className: "el-deck-row-actions" }, h("button", { type: "button", disabled: operation?.busy || !allowStatuslineInstall,
            onClick: () => { setAllowStatuslineInstall(false); return run("statusline-install", "Install team statusline", ["statusline", "install"]); } }, "Install statusline"))),
        result("statusline-install", "Statusline installation result")));
  }

  function OperationPanel({ operation, onCancel, onDismiss }: { operation: Operation | null; onCancel: () => void; onDismiss: () => void }): ReactElement | null {
    if (!operation) return null;
    return h("section", { className: "el-deck-operation", "aria-label": "Operator action" },
      h("strong", null, operation.label),
      operation.lines.length ? h("pre", { "aria-label": "Operator action progress" }, operation.lines.join("\n")) : null,
      operation.message ? h("p", { role: operation.error ? "alert" : "status" }, operation.message) : h("p", { role: "status" }, "Action running…"),
      operation.command ? h(Output, { value: operation.command, label: operation.kind === "accept" ? "Launch command" : "Command result",
        expanded: operation.kind === "accept" }) : null,
      h("div", { className: "el-deck-row-actions" }, operation.busy
        ? h("button", { type: "button", onClick: onCancel }, "Cancel action")
        : h("button", { type: "button", onClick: onDismiss }, "Dismiss")));
  }

  function viewFreshness(definition: TopicDefinition, current: ViewObservation, now: number, project: string) {
    const { id } = definition;
    const { data } = current;
    const canonical = id === "usage" && data && Object.prototype.hasOwnProperty.call(data, "capacity");
    const capacity = canonical && data.capacityAccess?.mode !== "unavailable" ? capacityProjection(data.capacity) : null;
    const source = canonical ? "Control Panel" : definition.projectAction || definition.readAction ? "GitLab" : id === "sync" ? "Artifacts source mirror" : "Operator runtime";
    const observation = canonical ? capacity?.generatedAt : data?.generatedAt;
    const sourceTime = observation == null ? NaN : new Date(observation).getTime();
    const timestamp = Number.isFinite(sourceTime) && sourceTime <= now + 5 * 60_000 ? observation : null;
    const stale = timestamp !== null && now - sourceTime > 5 * 60_000;
    const coverage = id === "convergence-graph" ? convergenceCoverage(data) : null;
    const partial = (id === "usage" && !canonical && data?.available === false && list(data.accounts).length > 0) ||
      (id === "setup-health" && data?.available === false && list(data.findings).length > 0) ||
      (id === "checks" && list(data?.commits).length > 0 && (data?.available === false || Boolean(data?.error) ||
        data?.commits?.some((commit) => commit?.pipeline?.error || downstreamOf(commit?.pipeline).some((entry) => entry?.error)))) ||
      coverage === "partial";
    const unavailable = !data || coverage === "unavailable" || (id === "workbench" && !Array.isArray(data.sessions)) ||
      (canonical ? !capacity || capacity.rolloutPending : data.available === false && !partial) ||
      (definition.projectAction && Boolean(data?.error));
    const state = definition.projectAction && !project ? "choose" :
      current.status === "loading" ? "refreshing" :
      unavailable ? "unavailable" :
      current.status === "error" || current.warning ? "unconfirmed" :
      partial ? "partial" :
      stale ? "stale" :
      timestamp === null ? (id === "catalog" || id === "setup-wizard" ? "loaded" : "unknown") : "current";
    return { state, source, timestamp, stale, usable: !unavailable };
  }

  const sourceStatuses: Readonly<Record<string, [label: string, tone: string]>> = {
    choose: ["Choose a project", "neutral"],
    refreshing: ["Refreshing", "neutral"],
    unavailable: ["Unavailable", "danger"],
    unconfirmed: ["Refresh unconfirmed", "warning"],
    partial: ["Partial data", "warning"],
    stale: ["Stale", "warning"],
    unknown: ["Source time unknown", "neutral"],
    loaded: ["Loaded", "neutral"],
    current: ["Current", "positive"],
  };

  /** How fresh a view is, from viewFreshness. */
  type Freshness = ReturnType<typeof viewFreshness>;
  /** A view's title, source, freshness and Refresh button. */
  type ViewHeaderProps = {
    definition: TopicDefinition;
    freshness: Freshness;
    current: ViewObservation;
    now: number;
    onRefresh: () => void;
    titleId: string;
    titleRef: RefObject<HTMLHeadingElement | null>;
  };
  function ViewHeader({ definition, freshness, current, now, onRefresh, titleId, titleRef }: ViewHeaderProps): ReactElement {
    const { state, source, timestamp, stale, usable } = freshness;
    const canRefresh = !definition.static && state !== "choose";
    const observation = canRefresh && h("details", { className: "el-deck-source" },
      h("summary", { "data-stale": stale || undefined }, source,
        usable && timestamp !== null ? ` · ${stale || state !== "current" ? "Last observed" : "Observed"} ${relativeTime(timestamp, now)}` : ""),
      h("dl", { className: "el-deck-meta el-deck-facts" },
        h("dt", null, usable ? "Source observation" : "Source response"),
        h("dd", null, timestamp !== null ? formatTime(timestamp) : "Time unavailable"),
        h("dt", null, "Last check"),
        h("dd", null, current.checkedAt != null ? formatTime(current.checkedAt) : "Pending")));
    return h("header", { className: "el-deck-view-head", "data-el-page-header": "" },
      h("div", null,
        h("h1", { "data-el-page-title": "", id: titleId, ref: titleRef, tabIndex: -1 }, definition.title),
        !definition.static && h("div", { className: "el-deck-page-meta", "data-el-page-description": "" },
          h("span", { role: "status", "aria-live": "polite" },
            h(Status, { label: sourceStatuses[state][0], tone: sourceStatuses[state][1] })),
          observation)),
      canRefresh && h("div", { "data-el-page-actions": "" },
        h("button", { type: "button", onClick: onRefresh, disabled: current.status === "loading", "aria-label": "Refresh current view" },
          h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2,
            strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
            h("path", { d: "M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.4 6.4L3 16M3 21v-5h5" })),
          "Refresh")));
  }

  const contextualOperations: Readonly<Record<string, readonly string[]>> = {
    usage: ["*"],
    fleet: ["fleet:*"],
    dispatch: ["*"],
    "setup-health": ["heal-setup"],
    hygiene: ["read-auto-clean", "toggle-auto-clean", "hygiene-*"],
    "convergence-graph": ["graph-*"],
    workflows: ["workflow-definitions", "run:*", "approve:*", "reject:*"],
    "visual-evidence": ["visual:*"],
    workbench: ["workbench-*", "inspect:*", "exec:*", "finalize:*"],
    catalog: ["catalog:*"],
    "setup-wizard": ["heal-setup", "wizard:*"],
    utilities: ["analytics", "research-health", "bot-*", "statusline-*"],
  };
  const matchesAction = (id: string, pattern: string) => pattern.endsWith("*") ? id.startsWith(pattern.slice(0, -1)) : id === pattern;

  let mirrorRead: Promise<SyncSnapshot & { generatedAt: number }> | null = null;
  function readMirrorHead(): Promise<SyncSnapshot & { generatedAt: number }> {
    if (!mirrorRead) {
      mirrorRead = runDeckProcess(host, [], { processId: "tools-mirror-head", timeoutMs: 90_000, maxOutputLength: 8192 })
        .then((output) => {
          // tools-mirror-head's { data: { ref, commitSha } }, checked below as it always was.
          const record = (JSON.parse(output) as { data?: { ref?: string; commitSha?: string } | null } | null)?.data;
          if (record?.ref !== "refs/remotes/mirror/main" || !/^[a-f0-9]{40}$/.test(record.commitSha ?? "")) {
            throw new Error("Invalid Tools mirror response");
          }
          return { commitSha: record.commitSha ?? "", generatedAt: Date.now() };
        }).catch(() => {
          throw new Error("Couldn’t read the Tools mirror. Check the Operator mirror helper and your Artifacts connection, then refresh.");
        }).finally(() => { mirrorRead = null; });
    }
    return mirrorRead;
  }

  /** The runtime health notice: which read attempt, whether Setup health is open, the read's runtime problem, and when the
   * daemon last answered. */
  type RuntimeHealthProps = { attempt: number; setup: boolean; problem: string | null | undefined; lastReadAt: number | null };
  function RuntimeHealth({ attempt, setup, problem, lastReadAt }: RuntimeHealthProps): ReactElement | null {
    const [report, setReport] = useState<RuntimeStatus | null | undefined>(undefined);
    useEffect(() => {
      let active = true;
      setReport(undefined);
      void readRuntimeStatus(host).then(result => { if (active) setReport(result); });
      return () => { active = false; };
    }, [attempt, setup, problem]);
    const phase = report?.phase;
    const service = report?.service;
    const updateBlocked = typeof phase === "string" && BLOCKED_UPDATES.has(phase);
    if (!setup && !problem && !updateBlocked && (!service || service === "ready")) return null;
    const serviceLabels: Readonly<Record<string, string>> = { ready: "Responding", stopped: "Stopped", unready: "Running, readiness unconfirmed", "handshake-timeout": "Handshake timed out" };
    const bridgeIssues: Readonly<Record<string, string>> = {
      "handshake-timeout": "Daemon handshake timed out",
      "bridge-missing": "Runtime missing from the Buzz executable path",
      disconnected: "Could not connect to the daemon",
    };
    const facts: [string, ReactNode][] = [
      ["Daemon status", serviceLabels[String(service)] ?? (report === undefined ? "Checking…" : "Status check unavailable")],
      ["Operator bridge", service === "handshake-timeout" && problem === "handshake-timeout" ? null : bridgeIssues[String(problem)]],
      ["Last successful daemon read", lastReadAt ? formatTime(lastReadAt) : "None recorded on this device"],
      ["Managed Tools update", phase && h(Status, { label: UPDATE_PHASES[phase], tone: updateBlocked ? "warning" : "neutral" })],
      ["Installed revision", report?.installed && h("code", null, report.installed)],
      ["Reported target", report?.target && h("code", null, report.target)],
    ];
    let recovery: string | undefined;
    if (problem === "bridge-missing") recovery = "Run the team Tools setup to install buzz-operator-agent, then reopen Buzz.";
    else if (service === "stopped") recovery = "Check el-deckd supervisor status --json. Run el-deckd supervisor install to restore the managed service, then refresh.";
    else if (service === "handshake-timeout" || problem === "handshake-timeout") recovery = "Refresh to retry. If the timeout recurs, run el-deckd status --json to inspect the live error.";
    else if (report === null || service === "unready") recovery = "Run el-deckd status --json in a terminal to inspect daemon readiness. If the command is missing, run the team Tools setup.";
    else if (problem === "disconnected") recovery = "Refresh to reconnect the Operator bridge.";
    return h("section", { className: "el-deck-section", "aria-label": "Operator runtime health" },
      h("h2", { "data-el-section-title": "" }, "Operator runtime"),
      h("dl", { className: "el-deck-meta el-deck-facts" }, facts.map(([label, value]) => value &&
        h(React.Fragment, { key: label }, h("dt", null, label), h("dd", null, value)))),
      recovery && h("p", null, recovery),
      updateBlocked && h("p", null, phase === "remote-unverified"
        ? "Check Tools distribution access and the managed update log, then run el-sync up to verify the target."
        : "Inspect the latest el-sync update log, resolve the reported failure, then run el-sync up."));
  }

  function ReadinessLink(): ReactElement {
    const [unavailable, setUnavailable] = useState(false);
    async function open() {
      try {
        const result = await ctx.navigation.open?.({ version: 1, kind: "page", pluginId: "enrichlayer.hub", pageId: "main" });
        setUnavailable(result?.status !== "opened");
      } catch { setUnavailable(true); }
    }
    return h("div", { className: "el-deck-toolbar" }, h("button", { type: "button", onClick: open }, "Open readiness"),
      unavailable && h("span", { role: "status" }, "Open EL Hub from the dock to check readiness."));
  }

  function DeckPage({ navigation }: DeckPageProps = {}): ReactElement {
    // Buzz's route data (any JSON value): readinessRoute checks its fields one by one.
    const params = navigation?.target?.route?.params as RouteParams | null | undefined;
    const routeTopic = readinessRoute(params) ? params.topic : null;
    const routeFinding = routeTopic ? params?.finding ?? "" : "";
    const [topic, setTopic] = useState(routeTopic ?? lastTopic);
    const [catalogKind, setCatalogKind] = useState("cli");
    const [workSource, setWorkSource] = useState<{ topic: string; id: string } | null>(null);
    const [tourReturn, setTourReturn] = useState<string | null>(null);
    const [healthFilter, setHealthFilter] = useState(routeFinding);
    useEffect(() => {
      if (routeTopic) {
        setTopic(routeTopic);
        setHealthFilter(routeFinding);
      }
    }, [routeTopic, routeFinding, navigation?.entryId]);
    const page = useRef<HTMLElement>(null);
    const navSummary = useRef<HTMLElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const focusSelectedTitle = useRef(false);
    useEffect(() => {
      if (focusSelectedTitle.current) {
        focusSelectedTitle.current = false;
        titleRef.current?.focus();
      }
    }, [topic]);
    const titleId = React.useId();
    const activeTopic = useRef(topic);
    activeTopic.current = topic;
    const [lastReadAt, setLastReadAt] = useState<number | null>(() => {
      try {
        const at = Number(window.localStorage.getItem(LAST_DAEMON_READ_KEY));
        return at > 0 && at <= Date.now() ? at : null;
      } catch { return null; }
    });
    const [clock, setClock] = useState(Date.now);
    useEffect(() => {
      const timer = setInterval(() => setClock(Date.now()), 30_000);
      return () => clearInterval(timer);
    }, []);
    const now = Math.max(clock, Date.now());
    const [gitLabProject, setGitLabProject] = useState(() => {
      try { return validatedGitLabProject(window.localStorage.getItem(GITLAB_PROJECT_STORAGE_KEY) ?? ""); } catch { return ""; }
    });
    const [gitLabProjectInput, setGitLabProjectInput] = useState(gitLabProject);
    const [gitLabProjectError, setGitLabProjectError] = useState("");
    const [wide, setWide] = useState(() => window.innerWidth > 720);
    const [navOpen, setNavOpen] = useState(false);
    useEffect(() => {
      const resize = () => setWide((page.current?.getBoundingClientRect().width || window.innerWidth) > 720);
      resize();
      if (typeof window.ResizeObserver === "function" && page.current) {
        const observer = new window.ResizeObserver(resize);
        observer.observe(page.current);
        return () => observer.disconnect();
      }
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }, []);
    const [operation, setOperation] = useState<Operation | null>(null);
    const cliAbort = useRef<AbortController | null>(null);
    useEffect(() => () => cliAbort.current?.abort(), []);
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState<ViewObservation>({ status: "loading", topic });
    const generation = useRef(0);
    const retainedViews = useRef(new Map<string, ViewObservation>());
    const liveSnapshot = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
    const definition = TOPICS.find((item) => item.id === topic);
    // Every topic the page opens is one of TOPICS; another fails here, as reading its definition always has.
    if (!definition) throw new TypeError(`Cannot read the Operator view ${topic}`);
    const load = useCallback(async (selected: string, { quiet = false }: { quiet?: boolean } = {}): Promise<Observation | null> => {
      if (activeTopic.current !== selected) return null;
      const selectedDefinition = TOPICS.find((item) => item.id === selected);
      if (!selectedDefinition) throw new TypeError(`Cannot read the Operator view ${selected}`);
      const { projectAction } = selectedDefinition;
      if (selectedDefinition.static || (projectAction && !gitLabProject)) return null;
      const scope = { topic: selected, project: projectAction ? gitLabProject : null };
      const connection = ctx.relay?.snapshot?.();
      const cacheKey = JSON.stringify([scope.topic, scope.project]);
      const retain = (previous: ViewObservation) => previous.topic === scope.topic && previous.project === scope.project
        ? previous : retainedViews.current.get(cacheKey) ?? scope;
      const current = ++generation.current;
      const isCurrent = () => generation.current === current && activeTopic.current === selected;
      // A background poll keeps the current view on screen instead of marking it as refreshing.
      if (!quiet) setState((previous) => ({ ...retain(previous), status: "loading", message: null }));
      try {
        let data: Observation | null | undefined;
        let warning: string | null = null;
        if (projectAction) {
          const result = await controller.read(projectAction, { project: scope.project }, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!Array.isArray(data?.[selected]) || (data.available === true && data.repo !== scope.project)) {
            const label = selected === "mrs" ? "merge-request" : "pipeline";
            throw new Error(`The Operator runtime returned an invalid ${label} snapshot for this project.`);
          }
          if (data.available !== true || data.error) data = { ...data, available: false, repo: scope.project, [selected]: [] };
        } else if (selectedDefinition.readAction) {
          const result = await controller.read(selectedDefinition.readAction, {}, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!Array.isArray(data?.commits)) throw new Error("The Operator runtime returned an invalid CI snapshot.");
        } else if (selected === "sync") {
          data = await readMirrorHead();
        } else if (selected === "setup-wizard") {
          const result = await controller.read("wizardFlow", {}, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!data) throw new Error("The Operator runtime returned no setup wizard.");
        } else {
          const result = await readTopicSnapshot(controller, selectedDefinition.topic ?? "", isCurrent);
          if (!result) return null;
          ({ data, warning } = result);
        }
        if (selected === "dispatch" && !warning && isCurrent()) {
          let status = null;
          try {
            const result = await controller.read("dispatch.status", {}, isCurrent);
            status = list(result?.data?.lines).join("\n");
          } catch { /* The dispatch rows remain useful when breaker status is unavailable. */ }
          data = { ...data, breaker: breakerState(status) };
        }
        if (isCurrent()) {
          const checkedAt = Date.now();
          if (selected === "setup-health" && !warning && connection?.status === "ready" &&
            ctx.relay?.snapshot?.()?.scope === connection.scope) rememberMachineReadiness(data as SetupHealthSnapshot | null | undefined, connection.scope);
          if (usesDaemonTopic(selectedDefinition) && !warning) {
            setLastReadAt(checkedAt);
            try { window.localStorage.setItem(LAST_DAEMON_READ_KEY, String(checkedAt)); } catch { /* Keep the timestamp for this session. */ }
          }
          const observation = { ...scope, status: "ready", data, warning, checkedAt };
          // Bound project-specific retained views for the life of this page.
          retainedViews.current.delete(cacheKey);
          retainedViews.current.set(cacheKey, observation);
          const oldest = retainedViews.current.keys().next().value;
          if (retainedViews.current.size > 40 && oldest !== undefined) retainedViews.current.delete(oldest);
          setState(observation);
        }
        return warning ? null : data;
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        const message = projectAction && detail.includes(`Unsupported Operator action: ${projectAction}`)
          ? selected === "mrs"
            ? "Update the managed CLI to load this project, then refresh. Project-scoped merge requests require the release containing DEV-16280."
            : "Update the managed CLI to a release with project-scoped pipeline support, then refresh."
          : selectedDefinition.readAction && detail.includes(`Unsupported Operator action: ${selectedDefinition.readAction}`)
          ? "Update the managed CLI to a release that reads CI for main (DEV-16668), then refresh."
          : detail;
        const missingBridge = /^Could not start buzz-operator-agent:.*(?:no such file|os error 2\b|cannot find the file)/i.test(detail);
        // readTopicSnapshot's RuntimeError names its runtime problem; any other failure has none.
        const runtimeProblem = missingBridge ? "bridge-missing" : fieldOf(error, "runtimeProblem") as string | undefined;
        if (isCurrent()) setState((previous) => ({ ...retain(previous), status: "error", message, runtimeProblem, warning: null, checkedAt: Date.now() }));
        return null;
      }
    }, [gitLabProject]);
    function startOperation(kind: string, id: string, label: string) {
      if (operation?.busy) return false;
      setOperation({ kind, id, label, topic, busy: true, lines: [], message: "", error: false, command: "" });
      return true;
    }
    function finishOperation(id: string, message: string, error = false, command = "") {
      setOperation((previous) => previous?.id === id ? { ...previous, busy: false, message, error, command } : previous);
    }
    async function connect(account: UsageAccount) {
      if (!startOperation("connect", account.id, `Connect ${account.label}`)) return;
      try {
        const result = await controller.connect(account.id, (line) => {
          if (!line) return;
          setOperation((previous) => previous?.id === account.id
            ? { ...previous, lines: [...previous.lines, line].slice(-12) } : previous);
        });
        finishOperation(account.id, result.message ?? "The provider login finished; refreshing account state.");
        await load("usage");
      } catch (error) {
        finishOperation(account.id, error instanceof Error ? error.message : String(error), true);
      }
    }
    async function accept(issue: string) {
      if (!startOperation("accept", issue, `Claim ${issue}`)) return;
      try {
        const result = await controller.accept(issue);
        if (!result.data?.accepted) throw new Error(`${issue} is already taken or unavailable.`);
        const snapshot = await load("dispatch");
        // The dispatch topic's observation, read as dispatch tasks as it always was.
        const row = list((snapshot as DispatchSnapshot | null)?.tasks).find((task) => task.issue === issue);
        const confirmation = row?.status && row.status !== "queued"
          ? `Claimed. Dispatch now reports ${row.status}.`
          : "The claim was accepted. The queue hasn’t confirmed the new state yet. Check Dispatch before starting work.";
        finishOperation(issue, `${confirmation} Run the task in your supervised terminal:`, false, text(result.data.command, 4000) ?? "");
      } catch (error) {
        finishOperation(issue, error instanceof Error ? error.message : String(error), true);
      }
    }
    async function sidecar(id: string, label: string, action: string, payload: ActionPayload = {}, refresh = true): Promise<SidecarFrame | null> {
      if (!startOperation(action, id, label)) return null;
      try {
        const result = await controller.request(action, payload, (line) => {
          if (!line) return;
          setOperation((previous) => previous?.id === id ? { ...previous, lines: [...previous.lines, line].slice(-12) } : previous);
        });
        if ((action === "catalogDetail" && result.data?.name === payload.name && result.data?.kind === payload.kind) ||
            (action === "readAutoClean" && typeof result.data?.enabled === "boolean")) {
          setOperation((previous) => previous?.id === id ? null : previous);
        } else {
          finishOperation(id, result.message ?? `${label} completed.`);
        }
        if (refresh) await load(topic);
        return result;
      } catch (error) {
        finishOperation(id, error instanceof Error ? error.message : String(error), true);
        return null;
      }
    }
    async function cli(id: string, label: string, args: string[], input = "", processId = "deck-cli"): Promise<string | null> {
      if (!startOperation("cli", id, label)) return null;
      const abort = new AbortController();
      cliAbort.current = abort;
      try {
        const output = await runDeckProcess(host, args, { input, timeoutMs: 15 * 60_000, processId, signal: abort.signal });
        finishOperation(id, `${label} completed.`, false, text(output, 12_000) ?? "");
        await load(topic);
        return output;
      } catch (error) {
        finishOperation(id, error instanceof Error ? error.message : String(error), true);
        return null;
      } finally {
        if (cliAbort.current === abort) cliAbort.current = null;
      }
    }
    async function breaker(action: string) {
      const id = `dispatch-${action}`;
      if (!startOperation("breaker", id, action === "abort" ? "Pause all dispatch claims" : "Resume dispatch")) return;
      try {
        await changeDispatchBreaker(controller, action);
        await load("dispatch");
        finishOperation(id, action === "abort" ? "Dispatch halt confirmed by status readback." : "Dispatch resume confirmed by status readback.");
      } catch (error) {
        finishOperation(id, error instanceof Error ? error.message : String(error), true);
      }
    }
    useEffect(() => {
      if (definition.static) return;
      if (definition.pollMs) {
        // One read at a time: a poll that started a new read would discard the one still running.
        let reading = true;
        const done = () => { reading = false; };
        void load(topic).then(done, done);
        const timer = setInterval(() => {
          if (reading || document.visibilityState === "hidden") return;
          reading = true;
          void load(topic, { quiet: true }).then(done, done);
        }, definition.pollMs);
        return () => { clearInterval(timer); generation.current += 1; };
      }
      void load(topic);
      if (definition.live) return () => { generation.current += 1; };
      const timer = setInterval(() => void load(topic), 60_000);
      return () => { clearInterval(timer); generation.current += 1; };
    }, [topic, attempt, load, definition?.live, definition?.static, definition?.pollMs]);
    const streamed = topic !== "sync" && definition.live && definition.topic ? liveSnapshot.aggregate?.topics?.[definition.topic] : undefined;
    const selectedState = state.topic === topic && (!definition.projectAction || state.project === gitLabProject) ? state : { status: "loading" };
    const current = definition.static ? { status: "ready", data: {} } :
      streamed !== undefined ? { ...selectedState, data: streamed } : selectedState;
    const freshness = viewFreshness(definition, current, now, gitLabProject);
    const viewState = freshness.state;
    const connectionProblem = liveSnapshot.daemonStartupFailed
      ? (liveSnapshot.daemonHandshakeTimedOut ? "handshake-timeout" : "disconnected") : null;
    const runtimeProblem = current.status === "error"
      ? current.runtimeProblem || connectionProblem || (usesDaemonTopic(definition) ? "topic-read-failed" : null)
      : connectionProblem;
    const operationPanel = operation ? h(OperationPanel, { operation,
      onCancel: () => cliAbort.current ? cliAbort.current.abort() : controller.cancel(),
      onDismiss: () => setOperation(null) }) : null;
    const feedback = (...actions: string[]) => operation?.topic === topic && actions.some((action) => matchesAction(operation.id, action)) ? operationPanel : null;
    const actionInView = operation?.topic === topic;
    const placedInView = (current.data || topic === "workbench") && actionInView &&
      contextualOperations[topic]?.some((action) => matchesAction(operation.id, action));
    const fallbackPanel = !placedInView && (actionInView || operation?.busy) ? operationPanel : null;
    function chooseTopic(id: string, event?: { detail: number } | null, fromTour = false, finding = "", workId: string | null = null) {
      setWorkSource(workId ? { topic: id, id: workId } : null);
      setHealthFilter(finding);
      if (!fromTour) setTourReturn(null);
      lastTopic = id;
      setTopic(id);
      setNavOpen(false);
      if (!wide) navSummary.current?.focus();
      else if (!event || event.detail === 0) {
        if (id === topic) titleRef.current?.focus();
        else focusSelectedTitle.current = true;
      }
    }
    return h("section", { ref: page, "data-el-deck": "", "aria-label": "Operator" },
      h("div", { className: "el-deck-layout", "data-work-home": topic === "work" ? "" : undefined },
      h("details", { className: "el-deck-nav-disclosure", open: (wide && topic !== "work") || navOpen,
        onToggle: (event: ToggleEvent<HTMLDetailsElement>) => { if (!wide || topic === "work") setNavOpen(event.currentTarget.open); } },
      h("summary", { ref: navSummary }, `Operator views · ${definition.title}`),
      h("nav", { className: "el-deck-nav", "aria-label": "Operator topics" }, TOPIC_GROUPS.map((group) =>
        h("section", { key: group.title }, h("h2", { className: "el-deck-nav-label" }, group.title), group.ids.map((id) => {
          const item = TOPICS.find((entry) => entry.id === id);
          return h("button", { key: id, type: "button", "aria-current": topic === id ? "page" : undefined, onClick: (event: MouseEvent) => chooseTopic(id, event) }, item?.title);
        }))))),
      h("div", { className: "el-deck-content", "data-operator-view": topic, role: "region", "aria-labelledby": titleId,
        "data-narrow-content": ["hygiene", "notifications", "setup-wizard", "sync", "utilities", "visual-evidence"].includes(topic) ? "" : undefined },
      h(ViewHeader, { definition, freshness, current, now, titleId, titleRef, onRefresh: () => setAttempt((value) => value + 1) }),
      h(RuntimeHealth, { attempt, setup: topic === "setup-health", problem: runtimeProblem, lastReadAt }),
      fallbackPanel,
      (topic === "setup-health" || topic === "setup-wizard") && ctx.navigation?.open ? h(ReadinessLink) : null,
      topic === "work" ? h(WorkHome, { onThreads: () => chooseTopic("work-threads"), onSource: (id, workId) => chooseTopic(id, null, false, "", workId) }) : null,
      workSource?.topic === topic && h("div", { className: "el-deck-toolbar" },
        h("button", { type: "button", onClick: () => chooseTopic("work") }, "Back to work"),
        h("span", null, workSource.id), h("button", { type: "button", onClick: () => setWorkSource(null) }, topic === "workflows" ? "Show all runs" : "Show all tasks")),
      topic === "work-threads" ? h("section", { className: "el-deck-work-threads", "aria-label": "Work threads" }, h(WorkThreadIndex, null)) : null,
      tourReturn && topic !== "setup-wizard" ? h("button", { type: "button", onClick: () => chooseTopic("setup-wizard", null, true) }, "Return to setup tour") : null,
      definition.projectAction ? h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
        event.preventDefault();
        const project = validatedGitLabProject(gitLabProjectInput);
        if (!project) {
          setGitLabProjectError("Enter a GitLab namespace/project, such as vertical-int/tools."); return;
        }
        setGitLabProjectError("");
        if (project === gitLabProject) return;
        try { window.localStorage.setItem(GITLAB_PROJECT_STORAGE_KEY, project); } catch { /* Read remains usable without persistence. */ }
        generation.current += 1;
        setState({ status: "loading", topic, project });
        setGitLabProject(project);
      } },
        h("input", { "aria-label": "GitLab project", value: gitLabProjectInput, placeholder: "namespace/project", "aria-invalid": Boolean(gitLabProjectError), onInput: (event: FieldInputEvent<HTMLInputElement>) => {
          setGitLabProjectInput(event.target.value);
          setGitLabProjectError("");
        } }),
        h("button", { type: "submit", disabled: gitLabProjectInput.trim() === gitLabProject }, "Load project"),
        gitLabProjectError ? h("p", { role: "alert" }, gitLabProjectError) : null,
        !gitLabProject ? h("p", { className: "el-deck-meta" }, "Choose a project to load merge requests and pipelines.") : null) : null,
      topic === "workbench" ? h("p", { className: "el-deck-meta" }, "Local sessions store evidence on this machine. Use Work threads for Buzz conversations.") : null,
      current.status === "loading" && !current.data && viewState !== "choose" ? h("p", { className: "el-deck-meta" }, "Waiting for the source to respond.") : null,
      current.status === "error" ? h(Notice, { title: `Couldn’t refresh ${definition.title.toLowerCase()}`, tone: "danger" },
        !current.runtimeProblem && h("p", null, current.message),
        current.data && freshness.usable ? h("p", null, "Showing the last successful snapshot. Use Refresh to retry.") : null) : null,
      current.warning ? h(Notice, { title: "Refresh could not be confirmed", tone: "warning" }, h("p", null, current.warning)) : null,
      !current.data && current.status === "ready" && topic !== "workbench" ? h(Notice, { title: "Observation unavailable", tone: "warning" },
        "The Operator runtime cleared this observation. Refresh to check again.") : null,
      // Each view reads the observation of its topic (or read) as that topic's type, checking it as it always did.
      topic === "workbench" ? h(Workbench, { data: current.data as WorkbenchSnapshot | null | undefined, viewState,
        inventoryNoticeShown: current.status === "error" || Boolean(current.warning), operation, feedback, onCli: cli }) : null,
      current.data ? h(React.Fragment, null,
        topic === "usage" ? h(Usage, { data: current.data as UsageSnapshot, operation, feedback, onConnect: connect, onSignIn: () => sidecar("capacity-login", "Sign in to Control Panel", "capacity.login") }) : null,
        topic === "fleet" ? h(Fleet, { data: current.data as FleetSnapshot, operation, feedback, viewState, onOpen: (kind, session) => sidecar(`fleet:${kind}:${session.sessionId}`, "Open Fleet destination", "openFleet", { kind, session }) }) : null,
        topic === "dispatch" ? h(Dispatch, { data: { ...current.data, breaker: viewState === "current" ? current.data.breaker : "unknown" } as DispatchSnapshot, operation, feedback, onAccept: accept, onBreaker: breaker, exactIssue: workSource?.id }) : null,
        topic === "mrs" ? h(Mrs, { data: current.data as MergeRequestsSnapshot, viewState }) : null,
        topic === "setup-health" ? h(SetupHealth, { key: healthFilter, data: current.data as SetupHealthSnapshot, initialFilter: healthFilter, operation, feedback, onHeal: () => sidecar("heal-setup", "Repair setup", "healSetup") }) : null,
        topic === "hygiene" ? h(Hygiene, { data: current.data as HygieneSnapshot, operation, feedback,
          onReadAutoClean: () => sidecar("read-auto-clean", "Read automatic cleanup setting", "readAutoClean", {}, false), onToggle: async () => {
          const result = await sidecar("toggle-auto-clean", "Toggle automatic worktree cleanup", "toggleAutoClean");
          if (typeof result?.data?.enabled === "boolean") finishOperation("toggle-auto-clean", `Automatic cleanup ${result.data.enabled ? "enabled" : "disabled"}.`);
          return result;
        }, onCli: cli }) : null,
        topic === "factory-durability" ? h(FactoryDurability, { data: current.data as FactoryDurabilitySnapshot }) : null,
        topic === "agent-graph" ? h(AgentGraph, { data: current.data as AgentGraphSnapshot, viewState }) : null,
        topic === "convergence-graph" ? h(ConvergenceGraph, { data: current.data as ConvergenceSnapshot, operation, feedback, onCli: cli }) : null,
        topic === "sync" ? h(Sync, { data: current.data as SyncSnapshot, bookmark: liveSnapshot.aggregate?.topics?.sync, viewState }) : null,
        topic === "pipelines" ? h(Pipelines, { data: current.data as PipelinesSnapshot, viewState }) : null,
        topic === "checks" ? h(Checks, { data: current.data as ChecksSnapshot }) : null,
        topic === "notifications" ? h(Notifications, { data: current.data as NotificationsSnapshot, viewState, onNavigate: chooseTopic }) : null,
        topic === "workflows" ? h(Workflows, { data: current.data as WorkflowsSnapshot, operation, feedback, onCli: cli, exactRun: workSource?.id }) : null,
        topic === "presence" ? h(Presence, { data: current.data as PresenceSnapshot }) : null,
        topic === "visual-evidence" ? h(VisualEvidence, { data: current.data as VisualEvidenceSnapshot, viewState, operation, feedback, onAction: (action, label, payload) => sidecar(`visual:${action}`, label, action, payload) }) : null,
        topic === "catalog" ? h(Catalog, { data: current.data as CatalogSnapshot, initialKind: catalogKind, operation, feedback, onDetail: (id, label, action, payload) => sidecar(id, label, action, payload, false) }) : null,
        topic === "setup-wizard" ? h(SetupWizard, { data: current.data as WizardFlow, operation, feedback, initialStep: tourReturn, catalog: liveSnapshot.aggregate?.topics?.catalog as CatalogSnapshot | null | undefined, health: liveSnapshot.aggregate?.topics?.setupHealth as SetupHealthSnapshot | null | undefined,
          onNavigate: (id, step, kind) => { setTourReturn(step); if (kind) setCatalogKind(kind); chooseTopic(id, null, true); }, onAction: (action, label, payload) => sidecar(`wizard:${action}`, label, action, payload,
          action === "runCredentialCeremony" || (action === "onboardingRun" && payload.apply === true)) }) : null,
        topic === "utilities" ? h(Utilities, { operation, feedback, onCli: cli }) : null) : null)));
  }

  /** Who and where a task dashboard is for: the viewer, the community and the work thread. */
  type TaskDashboardScope = { viewer: string | undefined; origin: string; channelId: string; threadId: string | undefined };
  /** The panel props Buzz gives a panel (PanelProps). */
  type PanelProps = ComponentProps<Panel["component"]>;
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

  // Buzz hands route data as any JSON value; readinessRoute, workbenchRoute and unboundWorkbenchId check its fields.
  ctx.pages.register({ id: "operator", title: "Operator", icon: PAGE_ICON, primary: true, route: { version: 1, validate: readinessRoute as (params: JsonValue) => boolean }, component: DeckPage });
  // Not primary, so it has no navigation slot; Buzz page search can still list it, where it shows the
  // work-thread index. It exists so posted session links still open their thread.
  ctx.pages.register({ id: "workbench", title: "Work thread", icon: PAGE_ICON,
    route: { version: 1, validate: (params) => Boolean(workbenchRoute(params as RouteParams) || unboundWorkbenchId(params as RouteParams)) }, component: WorkThreadLinkPage });
  // Older hosts have no panel service; the Operator page still works there.
  ctx.panels?.register({ id: "task-dashboard", title: "Task dashboard", matches: target => target === "enrichlayer.deck:task-dashboard", component: TaskDashboardPanel });
  ctx.panels?.register({ id: "workbench", title: "Workbench", matches: (target) => target === WORKBENCH_PANEL_TARGET,
    component: WorkbenchPanel, channelLauncher: WorkbenchLauncher, channelPlacement: "side" });
}

