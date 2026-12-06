// Realistic Operator observations for deck/test/conversion.test.ts. Every time is relative to NOW, which the test
// freezes, so relative labels ("5m ago") and calendar placement never depend on when the test runs.
export const NOW = Date.UTC(2026, 10, 18, 12, 0, 0); // Wednesday 18 November 2026, 12:00 UTC
export const iso = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000).toISOString();
export const VIEWER = "a".repeat(64);
export const ORIGIN = "https://community.test";
export const SCOPE = `${ORIGIN}:${VIEWER}`;
export const THREAD = "f".repeat(64);
export const THREAD_2 = "e".repeat(64);
export const AGENT = "b".repeat(64);

export const capacityUsage = {
  generatedAt: iso(1),
  capacityAccess: { mode: "interactive", canSignIn: true },
  capacity: {
    schemaVersion: 1, generatedAt: iso(2), rolloutPending: false, canRegister: true,
    accounts: [
      { id: "acc-1", provider: "anthropic", displayLabel: "Team Claude", email: "team@example.test", planType: "max", status: "reporting",
        lastSuccessAt: iso(5), creditBalances: [], resetCredits: null,
        windows: [
          { id: "5h", label: "Five hours", usedPercent: 42, resetsAt: iso(-90), scope: "account" },
          { id: "wk", label: "Weekly", usedPercent: 61.5, resetsAt: iso(-3 * 1440), scope: "account" },
          { id: "opus", label: "Weekly Opus", usedPercent: 12, resetsAt: iso(-3 * 1440), scope: "model", model: "opus" },
        ] },
      { id: "acc-2", provider: "openai", displayLabel: "Codex Pro", email: "", planType: "pro", status: "rate-limited", lastSuccessAt: iso(10),
        windows: [{ id: "p", label: "Primary", usedPercent: 100, resetsAt: iso(-30), scope: "account" }],
        creditBalances: [{ currency: "USD", total: "12.50", granted: "10.00", purchased: "2.50" }],
        resetCredits: { available: 2, history: [{ id: "r1", summary: "Manual reset", usedAt: iso(1440) }] } },
      { id: "acc-3", provider: "google", displayLabel: "Gemini", status: "stale", stale: true, windows: [], creditBalances: [] },
      { id: "acc-4", provider: "anthropic", displayLabel: "Anthropic spare", email: "spare@example.test", status: "reporting", lastSuccessAt: iso(3),
        windows: [{ id: "5h", label: "Five hours", usedPercent: 5, resetsAt: iso(-200), scope: "account" }], creditBalances: [] },
    ],
    averages: [
      { id: "avg-1", provider: "anthropic", planType: "max", label: "Five hours", sampleSize: 4, remainingPercent: 55.25, validUntil: iso(-60) },
      { id: "avg-old", provider: "anthropic", planType: "max", label: "Weekly", sampleSize: 4, remainingPercent: 40, validUntil: iso(60) },
      { id: "avg-small", provider: "openai", planType: "pro", label: "Primary", sampleSize: 1, remainingPercent: 40, validUntil: iso(-60) },
    ],
    resetEvents: [
      { id: "e1", accountId: "acc-1", label: "Five hours", resetsAt: iso(-90), period: "5h", scope: "account" },
      { id: "e2", accountId: "acc-2", label: "Primary", resetsAt: iso(-30), model: "gpt-5", scope: "model" },
      { id: "e3", accountId: "acc-1", label: "Weekly", resetsAt: iso(-3 * 1440), scope: "account" },
      { id: "e-unknown", accountId: "nobody", label: "Orphan", resetsAt: iso(-10) },
    ],
  },
};

export const legacyUsage = {
  generatedAt: iso(1),
  usageAuthority: "control-panel",
  accountRegistry: { state: "degraded", detail: "One source is late" },
  accounts: [
    { id: "claude-team", provider: "anthropic", label: "Claude team", plan: "Max", state: "available",
      windows: [{ id: "5h", label: "Five hours", usedPercent: 33.3, resetsAt: iso(-45) }, { id: "wk", label: "Weekly", usedPercent: 91 }],
      creditBalances: [],
      ledger: { today: { calls: 12, ctx: 3400, output: 900 }, d7: { calls: 80, ctx: 20000, output: 5000 }, lastAt: iso(3),
        exhausted: { at: iso(120), trigger: "429" } } },
    { id: "codex-1", provider: "openai", label: "Codex", state: "auth-expired", detail: "Sign in again", windows: [],
      creditBalances: [{ currency: "USD", total: "5.00", granted: "5.00" }],
      resetCredits: { available: 1, history: [{ id: "h1", usedAt: iso(100), summary: "Reset" }] } },
    { id: "ignored", provider: "x", state: "not-a-state" },
  ],
  claude: { available: true, plan: "Max", fiveHour: { usedPercent: 20, resetsAt: iso(-60) }, weekly: { usedPercent: 85, label: "This week" } },
  codex: { usage: { planType: "pro", total: { totalTokens: 12345, outputTokens: 678 }, primary: { usedPercent: 10 }, secondary: { usedPercent: null } } },
  pi: { usage: { totalTokens: 1000, input: 600, output: 400, estimatedCost: 1.25, sessionCount: 3 } },
};

export const fleet = {
  generatedAt: iso(1), active: 2, total: 3, sessionWindow: { total: 5, count: 3, truncated: true },
  sessions: [
    { sessionId: "0123456789abcdef", title: "Fix the pipeline", linearIssue: "DEV-101", branch: "dev-101-fix", kind: "claude", cwd: "/home/x/code/tools", lastActivity: iso(3), active: true },
    { sessionId: "short", kind: "codex", cwd: "/home/x/code/lander", lastActivity: iso(90), active: false },
    { sessionId: "s3", branch: "main", kind: "pi", active: true, lastActivity: iso(1) },
    { kind: "claude", active: "maybe" },
  ],
};

export const dispatch = {
  generatedAt: iso(1),
  tasks: [
    { id: "t1", issue: "DEV-201", title: "Ready task", repo: "vertical-int/tools", status: "queued", harness: "claude" },
    { id: "t2", issue: "queued-without-id", status: "queued" },
    { id: "t3", issue: "DEV-202", status: "blocked", blockedReason: "Waiting on review" },
    { id: "t3b", issue: "DEV-206", status: "blocked" },
    { id: "t4", issue: "DEV-203", status: "running", who: "alex", harness: "codex" },
    { id: "t5", issue: "DEV-204", status: "done" },
    { id: "t6", issue: "DEV-205", status: "failed" },
  ],
};

export const mrs = {
  available: true, repo: "group/project", generatedAt: iso(2),
  mrs: [
    { iid: 12, title: "Add the pricing table", webUrl: "https://gitlab.test/group/project/-/merge_requests/12", author: "Sam", sourceBranch: "feat/pricing", draft: false, reviewState: "approved", updatedAt: iso(30) },
    { iid: 13, title: "WIP: new hero", draft: true, updatedAt: iso(300) },
    { iid: 14, title: "Fix links", webUrl: "http://insecure.test/14", reviewState: "changes_requested", updatedAt: iso(2000) },
  ],
};

export const setupHealth = {
  generatedAt: iso(1), available: true,
  findings: [
    { id: "gitlab-token", severity: "broken", category: "operator", fix: "el-vault login gitlab", title: "GitLab token", impact: "Pushes fail; renew the token", detail: "Token expired at noon. More detail follows here." },
    { id: "disk-space", severity: "degraded", transient: true, detail: "Low disk — retry later" },
    { id: "cf-access", severity: "degraded", category: "gated-credential", fixKind: "interactive", detail: "Needs a browser sign-in" },
    { id: "shared-db", severity: "broken", category: "gated-infra", detail: "The shared database is down" },
    { id: "node", severity: "ok", detail: "Node 22" },
    { id: "mystery", severity: "unheard-of" },
  ],
};

export const hygiene = { generatedAt: iso(1), available: true, freeDiskGb: 12.5, pressureThresholdGb: 20, pressured: true, totalWorktrees: 42, reaperDryCycles: 3 };
export const hygieneScan = { summary: { safe: 2, review: 1 }, coverage: { partial: false }, worktrees: [
  { klass: "SAFE", repoName: "tools", branch: "dev-1", path: "/w/tools-dev-1", reason: "merged" },
  { klass: "REVIEW", repoName: "lander", branch: "x", path: "/w/lander-x" },
] };

export const factoryDurability = {
  generatedAt: iso(1), available: true,
  report: { days: [
    { date: "2026-11-16", fencesOpened: 1, fenceMinutes: 10, leaseBudgetLapses: 0, setup: { count: 8, p50Ms: 100000, p95Ms: 300000, failureRate: 0 }, createToFirstExec: { count: 0 } },
    { date: "2026-11-17", fencesOpened: 2, fenceMinutes: 30, leaseBudgetLapses: 1, setup: { count: 10, p50Ms: 120000, p95Ms: 400000, failureRate: 0.1 }, createToFirstExec: { count: 5, p50Ms: 60000, p95Ms: 300 } },
  ] },
};

export const agentGraph = {
  generatedAt: iso(1), truncated: true,
  nodes: [
    { id: "parent-agent-1234567890", title: "Lead session", kind: "session", harness: "claude", repo: "tools", branch: "main", linearIssue: "DEV-1", active: true, lastActivity: iso(2) },
    { id: "child-1", subagentType: "reviewer", kind: "subagent", active: false, lastActivity: null },
    { id: "child-2", who: "sam", collision: true },
    { id: "child-3", subagentType: "reviewer", kind: "subagent" },
    null,
  ],
  edges: [
    { from: "parent-agent-1234567890", to: "child-1", label: "spawned", state: "live", source: "fleet", durationMs: 1000 },
    { from: "parent-agent-1234567890", to: "child-3", state: "done" },
    { from: "parent-agent-1234567890", to: "ghost-entity", state: "done", stale: true },
    { from: 1, to: "x" },
  ],
};

export const convergence = {
  generatedAt: iso(1), available: true, temporalObservedAt: NOW - 1000,
  sources: { temporal: "available", observations: "ok" },
  lanes: [
    { runId: "run-1", issue: "DEV-5", repo: "tools", phase: "review", state: "safety_hold",
      reason: "Factory MR repair parked after non-retryable author refusal in tools: The author refused the rebase because the branch moved. Retrying will not help." },
    { workflowId: "wf-2", iid: 44, status: "running", phase: "ci" },
    { id: "a-very-long-run-identifier-that-is-truncated", temporalStatus: "failed" },
  ],
  observations: [{}, {}], malformedLanes: 0, malformedObservations: 1, errors: ["One lane was malformed"],
};
export const convergencePartial = { generatedAt: iso(1), sources: { temporal: "unavailable", observations: "ok" }, lanes: [{ runId: "run-9", state: "waiting" }], temporalObservedAt: NOW - 600_000 };

export const pipelines = {
  available: true, repo: "group/project", generatedAt: iso(1),
  pipelines: [
    { id: 901, status: "failed", ref: "refs/merge-requests/12/head", webUrl: "https://gitlab.test/p/901", failedJob: "lint", durationMs: 125000 },
    { id: 902, status: "success", ref: "main", durationMs: 30000 },
    { id: 903, status: "running", ref: "feat", stuck: true, stuckMs: 3600000, runningJob: "test" },
  ],
};

const sha = (c: string) => c.repeat(40);
export const checks = {
  available: true, repo: "group/project", ref: "main", generatedAt: NOW - 30_000,
  commits: [
    { sha: sha("1"), shortSha: "11111111", title: "Fix the build", authorName: "Sam", committedAt: iso(20),
      pipeline: { id: 77, status: "failed", user: "Sam", duration: 754, webUrl: "https://gitlab.test/p/77", createdAt: iso(19),
        stages: [
          { name: "test", jobs: [{ id: 1, name: "unit", status: "success", duration: 65 }, { id: 2, name: "lint", status: "failed", failureReason: "script_failure", allowFailure: true, webUrl: "https://gitlab.test/j/2" }] },
          { name: "deploy", jobs: [{ id: 3, name: "deploy", status: "manual" }] },
        ],
        downstream: [{ name: "child pipeline", stage: "trigger", status: "success",
          pipeline: { id: 78, status: "failed", webUrl: "https://gitlab.test/p/78", truncated: true, stages: [{ name: "build", jobs: [{ id: 9, name: "b", status: "failed" }] }] } },
          { name: "never started", stage: "test", status: "failed", failureReason: "downstream_bridge_project_not_found", error: "403 Forbidden" }] } },
    { sha: sha("2"), title: "Docs only", pipeline: null },
    { sha: sha("3"), title: "Green", committedAt: iso(60), pipeline: { id: 70, status: "success", duration: 30, stages: [{ name: "test", jobs: [{ id: 5, name: "unit", status: "success" }] }] } },
  ],
};

export const notifications = {
  generatedAt: iso(1), count: 5,
  alerts: [
    { kind: "pipeline-failed", text: "Pipeline #1 failed on main — run: el-git ci status 1", webUrl: "https://gitlab.test/p/1" },
    { kind: "pipeline-failed", text: "Pipeline #2 failed", webUrl: "https://gitlab.test/p/2" },
    { kind: "disk-low", text: "Disk at 5 GB" },
    { kind: "release-backlog", text: "managed-release estate backlogged: 3 release(s) on disk\ninspect: el-sync releases" },
    { kind: "custom_new-kind", text: "**Bold** move with `code` and [a link](https://example.test)" },
  ],
};

export const workflows = {
  generatedAt: iso(1),
  runs: [
    { workflowId: "wf-gate-1", title: "Deploy gate", status: "paused", stepName: "Approve deploy", stepIndex: 3, okSteps: 2, detail: "Waiting for approval", updatedAt: iso(5) },
    { workflowId: "wf-fail", status: "failed", stepName: "Build", updatedAt: iso(10) },
    { workflowId: "wf-run", title: "Nightly", status: "running", updatedAt: iso(1) },
  ],
};
export const workflowDefinitions = [{ id: "deploy", name: "Deploy", description: "Deploys the site.", steps: 4 }, { id: "bad id!" }, { id: "nightly" }];

export const presence = {
  generatedAt: iso(1), collisions: [{}], issueOverlaps: [{}],
  sessions: [
    { sessionId: "sess-aaaaaaaaaaaaaaaa", who: "sam", harness: "claude", linearIssue: "DEV-9", branch: "dev-9", status: "active", collision: true },
    { sessionId: "sess-b", who: "alex", harness: "codex", linearIssue: "DEV-9", status: "active", collision: false, issueOverlap: true },
    { sessionId: "s-c", who: "kim", harness: "pi", status: "idle", collision: false },
    { sessionId: "s-d", who: "lee", harness: "claude", status: "working", worktreeCollision: true },
    { sessionId: "s-e", who: "lee", status: "working" },
  ],
};

export const visualEvidence = {
  generatedAt: iso(1),
  review: { title: "Lander hero", repo: "el-lander", mrIid: 55, shotCount: 6, replyCount: 2, status: "awaiting_review" },
  uploadProgress: { done: false, total: 10, uploaded: 4, component: "Hero" },
};

export const workbench = {
  generatedAt: iso(1), available: true, total: 3, live: 1, bytes: 2098152, maxBytes: 67110912, quotaPressured: 1, artifacts: 5, promotedArtifacts: 2,
  sessions: [
    { id: "wb-1", state: "live", issue: "DEV-77", bytes: 2097152, maxBytes: 67108864, artifactCount: 5, promotedArtifactCount: 2 },
    { id: "0123456789abcdef0123", state: "expired", bytes: 1000, maxBytes: 2048, artifactCount: 0, promotedArtifactCount: 0 },
    { id: "wb-locked", state: "locked", bytes: 4096, maxBytes: 8192, artifactCount: 1, promotedArtifactCount: 0 },
    { id: "not valid!" },
  ],
};

export const catalog = {
  generatedAt: iso(1), counts: { cli: 2, skill: 1, agent: 1 },
  entries: [
    { kind: "cli", name: "el-git", description: "GitLab and GitHub wrapper for **every** repository. It does more." },
    { kind: "cli", name: "el-ask", description: "Ask a question about the codebase and get a sourced answer, quickly, with citations, even across many repositories at once." },
    { kind: "skill", name: "slack", description: "Slack access through el-slack." },
    { kind: "agent", name: "reviewer", description: "Reviews code." },
  ],
};
export const catalogManual = [
  "# el-git",
  "",
  "Wraps `glab` and `gh`. See [the docs](https://docs.example.test) or [local](file:///x).",
  "",
  "## Commands",
  "",
  "- `el-git mr create` opens a merge request",
  "- `el-git ci status`",
  "",
  "## Usage",
  "",
  "```sh",
  "el-git mr list",
  "```",
  "",
  "1. First",
  "2. Second",
  "",
  "## Development",
  "",
  "Run *tests* with __care__.",
].join("\n");

export const wizard = {
  needsSetup: true,
  steps: [
    { id: "welcome", kind: "welcome", title: "Welcome" },
    { id: "setup-check", title: "Check setup", blockers: ["GitLab token expired: run el-vault login", "  ", "Another blocker. With detail"] },
    { id: "setup-heal", title: "Hidden heal step" },
    { id: "credentials", title: "Credentials", credentials: [
      { key: "gitlab", label: "GitLab", severity: "broken", text: "Token expired" },
      { key: "linear", label: "Linear", severity: "ok" },
    ] },
    { id: "primer-cli", kind: "primer", primerKind: "cli", title: "Tools" },
    { id: "finish", title: "Finish" },
  ],
};

export const reviewItems = [
  { channelId: "c1", reviewId: "r1", title: "Review the lander hero", canDecide: true, requested: true, issue: "DEV-3", repo: "el-lander",
    head: "abcdef1234567890", observedAt: iso(15), hasVisual: true, threadId: THREAD, threadChannelId: "c1" },
  { channelId: "c2", reviewId: "r2", title: "Team review of the API", canDecide: false, requested: false, head: "0123456789abcdef", observedAt: iso(40) },
];
export const permissionItems = [{ channelId: "c1", threadId: THREAD, messageId: "d".repeat(64), title: "Allow git push", observedAt: iso(4) }];

export const agentFeed = {
  status: "listening",
  local: [
    { channelId: "c1", agent: AGENT, messageId: "m1", sourceRootId: THREAD, state: "working", startedAt: NOW - 120_000, step: { tool: "bash" } },
  ],
  turns: [
    { channelId: "c2", agent: AGENT, state: "done", timestamp: NOW - 3_600_000, requests: [{ messageId: "m2", threadRootId: THREAD_2 }] },
    { channelId: "c1", agent: AGENT, state: "working", timestamp: NOW - 60_000, requests: [{ messageId: "m1", threadRootId: THREAD }] },
    { ambiguous: true, channelId: "c1", requests: [] },
  ],
};

export const channels = [
  { id: "c1", name: "general", channelType: "stream", viewerMembership: { joined: true } },
  { id: "c2", name: "engineering", channelType: "forum" },
  { id: "c3", name: "read-only", readOnly: true },
  { id: "c4", name: "hidden", hidden: true },
];

export const dashboardModel = {
  id: "dash-1",
  resume: "claude --resume abc",
  hosted: "https://dash.example.test/d/1",
  pending: [{ questionId: "q2", answer: "yes" }],
  state: {
    title: "Ship the deck conversion", context: "Typed plugin", overall: "auto", updatedAt: iso(5), note: "Halfway",
    steps: [
      { id: "s1", title: "Characterise", status: "done", detail: "Tests written", doneWhen: "tests pass", issue: "DEV-1",
        history: [{ at: iso(60), field: "status", value: "doing", by: "agent" }] },
      { id: "s2", title: "Convert", status: "doing", startedAt: iso(10) },
    ],
    questions: [
      { id: "q1", question: "Keep the CSS order?", default: "yes" },
      { id: "q2", question: "Bump patch?", default: "patch" },
      { id: "q3", question: "Done?", default: "no", answer: "not yet" },
    ],
    blockers: [{ id: "b1", what: "Review pending", issue: "DEV-2" }],
    waits: [{ id: "w1", what: "CI", until: iso(-30), note: "pipeline" }],
    deliverables: [{ id: "d1", title: "MR", url: "https://gitlab.test/mr/1", note: "draft" }, { id: "d2", title: "Local", url: "file:///tmp/x" }],
    issues: [{ id: "DEV-1", role: "parent", title: "Convert" }],
    events: [{ id: "ev1", at: iso(30), text: "Started" }, { id: "ev2", at: iso(5), text: "Tests green" }],
    agent: { harness: "pi", branch: "ts/deck", runtime: { name: "node" }, sessionId: "sess-1" },
  },
};
