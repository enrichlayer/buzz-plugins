// The work plan: its message in chat, the steps of the thread's latest plan in the composer and the work panel, and
// each step's blocker, waits, evidence, results and question.
import type { SyntheticEvent } from "react";
import { parseChoice } from "./choice";
import { inCodingThread } from "./coding-question";
import { isHex64 } from "./constants";
import type { ChannelRow, CodingSession, MessageProps } from "./host";
import type { MessageLink } from "./message-links";
import { parseCodingPlan, PLAN_TAG, type PlanEvidence, type PlanItem } from "./plan";
import type { createPromptViews } from "./prompt-views";
import { deliveredEvent } from "./questions-buzz";
import type { CodingRuntime } from "./runtime";
import type { VisibleEvent } from "./standard/host";

/** Opens a step's evidence in the work panel's Evidence view. */
export type OpenStepEvidence = (ref: PlanEvidence, step: { index: number; title: string }) => void;

const STEP_LABELS: Readonly<Record<PlanItem["status"], string>> = { pending: "To do", in_progress: "In progress", blocked: "Blocked", skipped: "Skipped", done: "Done" };
// Skipped steps leave the count; "x of y steps done" counts only the steps still meant to be done.
function planCounts(items: readonly PlanItem[]) {
  const done = items.filter((item) => item.status === "done").length;
  const skipped = items.filter((item) => item.status === "skipped").length;
  return { done, skipped, counted: items.length - skipped };
}
// The thread root's first line names the task; markers and markup are not part of the name.
export function threadTitle(row: ChannelRow | null | undefined): string | null {
  const line = String(row?.sourceContent ?? row?.content ?? "").replace(/<!--[\s\S]*?-->/g, "")
    .split("\n").map((text) => text.replace(/<\/?[A-Za-z][^<>]*>/g, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/^\s*(?:[#>*+-]+\s*|\d+[.)]\s+)(?:\[[ xX]\]\s+)?/, "").replace(/[*`]|(^|\W)_+|_+(?=\W|$)/g, "$1").trim()).find(Boolean);
  return line ? (line.length > 120 ? line.slice(0, 119) + "…" : line) : null;
}
// When a message last changed: the later of its edit and creation times, read in seconds or milliseconds.
function updatedAt(row: ChannelRow) {
  const value = [row?.editedAt, row?.createdAt].filter((time): time is number => typeof time === "number" && Number.isFinite(time)).sort((a, b) => b - a)[0];
  return value === undefined ? null : new Date(value < 1e12 ? value * 1000 : value);
}

export function createPlanViews({ ctx, React, h, useConnection, useThreadRead }: CodingRuntime,
  { ChoiceMessage }: Pick<ReturnType<typeof createPromptViews>, "ChoiceMessage">) {
  function planTimeLabel(iso: string) {
    const time = new Date(iso);
    const today = time.toDateString() === new Date().toDateString();
    return h("time", { dateTime: iso, title: time.toLocaleString() }, today
      ? time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : time.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }));
  }
  /** A time after its label, as a step's blocker and waits show it. */
  function timeAfter(label: string, iso: string) {
    return [label, h(React.Fragment, { key: "t" }, planTimeLabel(iso))];
  }
  function PlanIssueLink({ issue }: { issue: string }) {
    const [error, setError] = React.useState("");
    const connection = useConnection();
    const viewer = connection?.session?.viewer;
    const scope = connection?.scope;
    const suffix = ":" + viewer;
    if (!ctx.navigation?.open || connection?.status !== "ready" || !isHex64(viewer) ||
        typeof scope !== "string" || !scope.endsWith(suffix)) return h("span", { className: "el-step-key" }, issue);
    const open = async () => {
      setError("");
      const current = ctx.relay.snapshot();
      if (current.status !== "ready" || current.scope !== scope || current.session !== connection.session) {
        setError("Return to this community to open the issue.");
        return;
      }
      // A plan step names its issue only by key (PLAN_ISSUE), so Linear's page is the one place to open it; without Linear
      // (disabled, missing or failing) the link says so in a sentence (test/isolation.test.ts).
      try {
        const result = await ctx.navigation.open({
          version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues",
          params: { issue }, scope: { communityOrigin: scope.slice(0, -suffix.length), viewer },
        });
        // Buzz's failure reasons are codes, not sentences; every failure reads as the plugin's own sentence.
        if (result?.status !== "opened") setError("Buzz could not open the issue.");
      } catch { setError("Buzz could not open the issue."); }
    };
    return h(React.Fragment, null,
      h("button", { type: "button", className: "el-step-key el-step-link", "aria-label": `Open issue ${issue}`, onClick: open }, issue),
      error && h("span", { role: "alert" }, " ", error));
  }
  // The chat card: one line per step; a blocker and criterion open under their step.
  function PlanSteps({ items }: { items: readonly PlanItem[] }) {
    return h("ol", { className: "el-work-plan-steps" }, items.map((item, index) => {
      const line = [h("span", { key: "title" }, item.text), h("small", { key: "state" }, STEP_LABELS[item.status])];
      const more = [
        item.status === "blocked" && item.blocker && h("p", { key: "blocker" }, h("strong", null, "Blocked by "), item.blocker.what,
          item.blocker.issue && " · ", item.blocker.issue && h(PlanIssueLink, { issue: item.blocker.issue })),
        item.criterion && h("p", { key: "criterion" }, h("strong", null, "Done when "), item.criterion),
      ].filter(Boolean);
      return h("li", { key: item.text + ":" + index, "data-state": item.status }, more.length
        ? h("details", null, h("summary", null, line), more) : line);
    }));
  }
  // The Work panel row: everything needed to judge a step stays visible; only finished steps fold.
  function PanelStep({ item, index, session, channelId, root, onEvidence, messageLink }: {
    item: PlanItem; index: number; session: CodingSession; channelId: string; root: string; onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined;
  }) {
    const [open, setOpen] = React.useState(false);
    const [opened, setOpened] = React.useState(false);
    const evidence = item.evidence ?? [];
    const head = [
      h("span", { key: "n", className: "el-step-n" }, h("span", { className: "el-sr" }, "Step "), index + 1, h("span", { className: "el-sr" }, ":")),
      h("span", { key: "title", className: "el-step-title" }, item.text),
      h("span", { key: "state", className: "el-step-badge" }, STEP_LABELS[item.status]),
    ];
    const issue = (key: string | undefined) => key ? [" · ", h(PlanIssueLink, { key: "issue", issue: key })] : null;
    const body = [
      item.status === "blocked" && item.blocker && h("p", { key: "blocker", className: "el-step-blocker" },
        h("span", null, "Blocked by"), " ", item.blocker.what, item.blocker.note ? " — " + item.blocker.note : null, issue(item.blocker.issue),
        item.blocker.since ? timeAfter(" · since ", item.blocker.since) : null),
      onEvidence && evidence.length > 0 && h("div", { key: "evidence", className: "el-step-evidence", role: "group", "aria-label": "Evidence" },
        evidence.map((ref, i) => h("button", { type: "button", key: i, onClick: () => onEvidence(ref, { index, title: item.text }) },
          ref.label ?? ("Open " + ref.kind + (evidence.length > 1 ? " " + (i + 1) : ""))))),
      item.questionEvent && h(StepQuestion, { key: "question", session, channelId, root, messageId: item.questionEvent, messageLink }),
      item.status !== "done" && item.status !== "skipped" && (item.waits ?? []).map((wait, i) => {
        const overdue = wait.until && Date.parse(wait.until) < Date.now();
        return h("p", { key: "wait" + i, className: "el-step-wait", "data-overdue": overdue ? "" : undefined },
          h("span", null, overdue ? "Overdue" : "Waiting on"), " ", wait.what, wait.note ? " — " + wait.note : null, issue(wait.issue),
          wait.until ? timeAfter(" · due ", wait.until) : wait.since ? timeAfter(" · since ", wait.since) : null);
      }),
      item.criterion && h("p", { key: "criterion", className: "el-step-criterion" }, h("span", null, "Done when"), " ", item.criterion),
      item.detail && h("p", { key: "detail", className: "el-step-detail" }, item.detail),
      item.results !== undefined && item.results.length > 0 && h("ul", { key: "results", className: "el-step-results", "aria-label": "Results" },
        item.results.map((result, i) => h("li", { key: i }, result.url
          ? h("a", { href: result.url, target: "_blank", rel: "noopener noreferrer" }, result.title, h("span", { className: "el-sr" }, " (opens in a new tab)"))
          : result.title,
          result.note ? " — " + result.note : null))),
      item.issue && h("p", { key: "issue", className: "el-step-issue" }, h("span", null, "Issue"), " ", h("span", { className: "el-step-key" }, item.issue)),

    ].flat().filter(Boolean);
    // A finished step's details, including any question read, mount once it is first opened and then stay mounted.
    if ((item.status === "done" || item.status === "skipped") && body.length) return h("li", { "data-state": item.status },
      h("details", { className: "el-step-fold", open, onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => { setOpen(event.currentTarget.open); if (event.currentTarget.open) setOpened(true); } },
        h("summary", { className: "el-step-head" }, head), opened ? h("div", { className: "el-step-body" }, body) : null));
    return h("li", { "data-state": item.status }, h("div", { className: "el-step-head" }, head),
      body.length ? h("div", { className: "el-step-body" }, body) : null);
  }
  // A question the step waits on, answered in place; the answer posts to the thread as before.
  function StepQuestion({ session, channelId, root, messageId, messageLink }: {
    session: CodingSession; channelId: string; root: string; messageId: string; messageLink?: MessageLink | undefined;
  }) {
    const { snapshot } = useThreadRead(session, channelId, messageId, true);
    const row = snapshot?.targetStatus === "ready" ? snapshot.target : null;
    const valid = row && row.id === messageId && row.channelId === channelId && (row.threadRootId ?? row.id) === root &&
      parseChoice(row.sourceContent ?? row.content);
    return h("div", { className: "el-step-question" },
      valid ? h(ChoiceMessage, { message: row }) : snapshot && snapshot.targetStatus !== "loading"
        ? h("p", { role: "status" }, "This question is not available in the panel.") : null,
      messageLink && h("a", { className: "el-step-question-link", ...messageLink(messageId) }, "View question in chat"));
  }
  function WorkNow({ title, items, updated }: { title?: string | null | undefined; items: readonly PlanItem[]; updated?: Date | null | undefined }) {
    const { done, skipped, counted } = planCounts(items);
    const currentIndex = items.findIndex((item) => item.status === "in_progress");
    const blockedIndex = items.findIndex((item) => item.status === "blocked");
    const nextIndex = items.findIndex((item) => item.status === "pending");
    const focus: [string, number] | null = currentIndex >= 0 ? ["Working on", currentIndex] : blockedIndex >= 0 ? ["Blocked at", blockedIndex]
      : nextIndex >= 0 ? ["Next", nextIndex] : null;
    const blocked = items.filter((item) => item.status === "blocked").length;
    const progress = counted === 0 ? "All steps skipped" : done === counted ? "All steps done" : `${done} of ${counted} steps done`;
    return h("header", { className: "el-work-now" },
      title ? h("h2", null, title) : null,
      h("p", { className: "el-work-progress" }, h("strong", null, progress), skipped && counted ? ` · ${skipped} skipped` : null,
        updated ? h(React.Fragment, null, " · Updated ", h("time", { dateTime: updated.toISOString(), title: updated.toLocaleString() },
          updated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))) : null),
      counted ? h("progress", { max: counted, value: done, "aria-hidden": true }) : null,
      focus ? h("p", { className: "el-work-focus", "data-blocked": focus[0] === "Blocked at" ? "" : undefined },
        h("span", null, focus[0]), ` step ${focus[1] + 1}`) : null,
      blocked && focus?.[0] !== "Blocked at" ? h("p", { className: "el-work-focus", "data-blocked": "" },
        h("span", null, blocked === 1 ? "Blocked" : `${blocked} blocked`), ` · step ${blockedIndex + 1}`) : null);
  }
  function PlanSummary({ items, expanded = false, onEvidence, messageLink, panel, title, updated }: {
    items: PlanItem[]; expanded?: boolean; onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined;
    panel?: { session: CodingSession; channelId: string; root: string } | null; title?: string | null | undefined; updated?: Date | null;
  }) {
    const current = items.find((item) => item.status === "in_progress");
    const { done, counted } = planCounts(items);
    const [open, setOpen] = React.useState(expanded);
    if (panel) return h("section", { className: "el-work-plan", "data-el-choice": "", "aria-label": "Work plan" },
      h(WorkNow, { title, items, updated }),
      h("ol", { className: "el-work-plan-steps", role: "list" }, items.map((item, index) => h(PanelStep, { key: item.text + ":" + index, item, index,
        session: panel.session, channelId: panel.channelId, root: panel.root, onEvidence, messageLink }))));
    return h("details", { className: "el-work-plan", "data-el-choice": "", "data-compact-work-plan": expanded ? undefined : "", open,
      onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => setOpen(event.currentTarget.open) },
      h("summary", null, h("strong", null, "Work plan"), " · ", counted ? `${done} of ${counted} done` : "all skipped",
        current && !open ? h("span", { className: "el-work-plan-current" }, "Now: ", current.text) : null),
      h(PlanSteps, { items }));
  }
  function PlanMessage({ message }: MessageProps) {
    const items = parseCodingPlan(message.sourceContent ?? message.content);
    return items ? h(PlanSummary, { items, expanded: true }) : null;
  }
  function RetainedPlan({ session, channelId, root, anchor, panel, onEvidence, messageLink, title }: {
    session: CodingSession; channelId: string; root: string; anchor: VisibleEvent; panel: boolean;
    onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined; title?: string | null | undefined;
  }) {
    const { snapshot } = useThreadRead(session, channelId, anchor.id, true);
    if (snapshot?.targetStatus === "error" || snapshot?.status === "error") {
      return h("small", { role: "status" }, "Could not refresh the work plan. Open its message in the thread.");
    }
    const row = snapshot?.targetStatus === "ready" && snapshot.target;
    if (!row || row.id !== anchor.id || row.authorId !== anchor.pubkey || row.channelId !== channelId || row.threadRootId !== root) {
      return panel ? h("p", { role: "status" }, !snapshot || snapshot.targetStatus === "loading" ? "Loading checklist…" : "This checklist is no longer available.") : null;
    }
    const items = parseCodingPlan(row.sourceContent ?? row.content);
    return items ? h(PlanSummary, { items, expanded: panel, onEvidence, messageLink, title, updated: panel ? updatedAt(row) : null,
      panel: panel ? { session, channelId, root } : null }) : panel ? h("p", null, "This message no longer contains a checklist.") : null;
  }
  function ThreadPlan({ session, channelId, threadRootId, panel = false, onEvidence, messageLink, title }: {
    session: CodingSession; channelId: string; threadRootId?: string | undefined; panel?: boolean;
    onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined; title?: string | null | undefined;
  }) {
    const [anchors, setAnchors] = React.useState<VisibleEvent[]>([]);
    const [status, setStatus] = React.useState<string>("loading");
    React.useEffect(() => {
      if (!threadRootId || !session.observe || !session.thread) return;
      const view = session.observe([{ kinds: [9], "#h": [channelId], "#e": [threadRootId], "#t": [PLAN_TAG], limit: 16 }]);
      const update = () => {
        const latest = new Map<string, VisibleEvent>();
        const snapshot = view.snapshot();
        setStatus(snapshot.status);
        for (const event of snapshot.events) {
          if (!deliveredEvent(event) || !inCodingThread(event, channelId, threadRootId) || !parseCodingPlan(event.content) ||
              !event.tags.some(([name, value]) => name === "t" && value === PLAN_TAG)) continue;
          const previous = latest.get(event.pubkey);
          if (!previous || previous.created_at < event.created_at || (previous.created_at === event.created_at && previous.id < event.id))
            latest.set(event.pubkey, event);
        }
        setAnchors([...latest.values()]);
      };
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); view.dispose(); };
    }, [session, channelId, threadRootId]);
    if (!threadRootId) return null;
    if (panel && !anchors.length) return h(React.Fragment, null,
      title && h("h2", { className: "el-work-thread-name" }, title),
      h("p", { role: "status" }, status === "error" ? "Could not load this thread’s checklist."
        : status === "loading" || status === "idle" ? "Loading checklist…" : "The agent hasn’t posted a checklist in this thread yet."));
    return h(React.Fragment, null, anchors.map((anchor, index) =>
      h(RetainedPlan, { key: anchor.id, session, channelId, root: threadRootId, anchor, panel, onEvidence, messageLink,
        title: index === 0 ? title : null })));
  }

  return { PlanMessage, ThreadPlan };
}
