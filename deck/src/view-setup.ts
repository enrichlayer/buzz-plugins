// The Setup & maintenance views: Setup health, Hygiene (disk, worktrees and cleanup), Catalog (tools, skills and agents
// with their manuals), the Setup wizard (the setup tour and repository onboarding) and Utilities.
import type { ReactElement, ReactNode } from "react";
import type { ActionPayload, SidecarFrame } from "./controller";
import type { FieldChangeEvent, FieldInputEvent } from "./elements";
import type { DeckMarkdown } from "./markdown";
import type { DeckParts } from "./parts";
import { matches } from "./parts";
import type { DeckRuntime } from "./runtime";
import { readTopicSnapshot } from "./snapshots";
import type { CatalogEntry, CatalogManualDetail, CatalogSnapshot, HygieneReport, HygieneSnapshot, OnboardingPlan, SetupFinding, SetupHealthSnapshot, WizardFlow } from "./types";
import { diagnosticSummary, formatNumber, list, number, text } from "./values";
import type { Feedback, Operation, RunCli } from "./view-types";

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

/** The Catalog view's props: the catalog topic, the manual reads, and the kind the setup tour asked for. */
type CatalogProps = {
  data: CatalogSnapshot;
  operation: Operation | null;
  onDetail: (id: string, label: string, action: string, payload: ActionPayload) => Promise<SidecarFrame | null>;
  feedback: Feedback;
  initialKind?: string;
};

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

/** The Setup & maintenance views, drawn with the runtime's React, the shared parts and Markdown. */
export function createSetupViews(rt: DeckRuntime, ui: DeckParts, markdown: DeckMarkdown) {
  const { controller, React, h } = rt;
  const { Distribution, ProgressBar, StatRow } = rt.charts;
  const { useEffect, useRef, useState } = React;
  const { Status, Notice, Table, Filter, Time, Output } = ui;
  const { inlineMarkdown, CatalogManual } = markdown;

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

  return { SetupHealth, Hygiene, Catalog, SetupWizard, Utilities };
}
