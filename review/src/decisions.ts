// A review's decisions and status: the head verdict, reviewer requests, the bundle verdict, and CI and merge status.
import type { ChangeEvent, FormEvent } from "react";
import { bundleVerdictInput } from "./bundles";
import { computeDiffIdentity } from "./diff";
import { allowedActors, isActor, mergeRequestInput, reviewActors, reviewEventInput, reviewRequestInput } from "./model";
import { loadReviewDiff } from "./provider";
import { type ReviewStatus } from "./service-keys";
import { styles } from "./styles";
import type { BundleDecisionKind, DiffIdentities, DiffIdentity, Review, ReviewBundle, ReviewDecisionKind, ViewedReview } from "./types";
import type { Publish } from "./diff-view";
import type { ReviewRuntime } from "./runtime";

export function createDecisionViews(rt: ReviewRuntime) {
  const { ctx, React, h, decisionIcon } = rt;
  const { useState } = React;
  type DecisionProps = Readonly<{
    model: ViewedReview;
    publish: Publish;
    diffIdentity: DiffIdentity | null;
    diffLoaded: boolean;
    status: ReviewStatus | null;
    configured: boolean;
    frameNotice?: string | null;
  }>;
  function Decision({ model, publish, diffIdentity, diffLoaded, status, configured, frameNotice = null }: DecisionProps) {
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const trusted = isActor(reviewActors(model), model.viewer);
    if (!trusted) return h("p", { style: styles.meta }, "You are not a requested reviewer for this change. You can comment, but cannot submit a trusted verdict.");
    async function decide(decision: ReviewDecisionKind) {
      if (busy) return;
      if (decision === "changes-requested" && !draft.trim()) {
        setError("Explain the changes you are requesting.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const content = draft.trim() || "Approved these changes.";
        const sent = await publish(reviewEventInput(model, model.viewer, { content, decision, diffIdentity }));
        if (sent) setDraft("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The review decision could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    const reportedAt = status && Number.isFinite(status.createdAt) ? new Date(status.createdAt * 1000) : null;
    return h(
      "section",
      { "aria-label": "Submit review decision", "data-head-decision": "", tabIndex: -1, style: { display: "grid", gap: "8px", margin: "24px 0 0", paddingTop: "16px", borderTop: "1px solid var(--border)", maxWidth: "680px" } },
      h("h2", { "data-el-section-title": "" }, "Your review decision"),
      h("div", { className: "el-review-decision-facts" },
        h("details", null,
          h("summary", { title: "Show full head revision" }, `Head ${model.commit.slice(0, 12)}`),
          h("code", { className: "el-review-head" }, model.commit)),
        h("span", null, model.owner === model.viewer?.toLowerCase() ? "Your role: repository owner" : "Your role: requested reviewer"),
        h("div", { className: "el-review-decision-evidence" },
          h("p", { style: styles.meta }, configured
            ? status && !status.stale ? `CI for this head: ${status.ci.state}.`
              : status ? `Latest CI is for a different head (${status.headSha.slice(0, 12)}). No CI reported for this head.` : "No CI run for this head."
            : "CI reporting is not configured.",
            configured && reportedAt && Number.isFinite(reportedAt.getTime())
              ? h("time", { dateTime: reportedAt.toISOString() }, ` Reported ${reportedAt.toLocaleString()}.`)
              : null),
          h("p", { style: styles.meta }, diffLoaded ? "Diff loaded for this head." : "Diff has not been loaded for this head.")),
        h("p", { style: styles.meta }, "Your verdict records a review of this head. Merging is a separate action.")),
      h("label", { style: { display: "grid", gap: "8px", fontWeight: 600 } }, "Review summary", h("textarea", { rows: 3, maxLength: 60_000, value: draft, disabled: busy, onInput: (event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value), "aria-label": "Review summary", "aria-describedby": "review-summary-help", placeholder: "Share your review…", className: "el-review-summary", style: { fontWeight: 400 } })),
      h("p", { id: "review-summary-help", style: { ...styles.meta, margin: "0 0 4px" } }, "Optional for approval. Required when requesting changes."),
      error ? h("p", { role: "alert" }, error) : null,
      h(
        "div",
        { style: styles.row },
        h("button", { type: "button", disabled: busy, className: "el-decision-action el-approve", "data-el-button": "primary", style: styles.button, onClick: () => decide("approval") }, decisionIcon("M3 8l3 3 7-7"), "Approve this head"),
        h("button", { type: "button", disabled: busy, className: "el-decision-action el-request", "data-el-button": "destructive", style: styles.button, onClick: () => decide("changes-requested") }, decisionIcon("M3 6h7a3 3 0 010 6H8M3 6l3-3M3 6l3 3"), "Request changes"),
        frameNotice ? h("p", { role: "status", className: "el-visual-notice" }, frameNotice) : null,
      ),
    );
  }

  function ReviewRequest({ model, publish }: { model: ViewedReview; publish: Publish }) {
    const [value, setValue] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    if (!isActor(allowedActors(model), model.viewer)) return null;
    async function submit(event: FormEvent) {
      event.preventDefault();
      if (busy) return;
      setBusy(true);
      setError("");
      try {
        const input = reviewRequestInput(model, model.viewer, value.split(/[\s,]+/).filter(Boolean));
        if (await publish(input)) setValue("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The review request could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    return h("form", { onSubmit: submit, className: "el-review-request", style: styles.row },
      h("input", { "aria-label": "Reviewer public keys", value, required: true, disabled: busy,
        placeholder: "Request reviewer · 64-character public key", onInput: (event: ChangeEvent<HTMLInputElement>) => setValue(event.target.value),
        style: { ...styles.input, flex: "1 1 24rem" } }),
      h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: busy || !value.trim() },
        busy ? "Requesting…" : "Request review"),
      error ? h("span", { role: "alert" }, error) : null);
  }

  type BundleDecisionProps = Readonly<{
    bundle: ReviewBundle;
    members: readonly Review[];
    model: ViewedReview;
    publish: Publish;
    currentIdentity: DiffIdentity | null;
    adapter: string;
    directory: string;
    localSource: boolean;
    onIdentities(identities: DiffIdentities): void;
  }>;
  function BundleDecision({ bundle, members, model, publish, currentIdentity, adapter, directory, localSource, onIdentities }: BundleDecisionProps) {
    const summaryHelp = React.useId();
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const trusted = members.every((member) => isActor(reviewActors(member), model.viewer));
    if (!trusted) return h("p", { style: styles.meta }, "A bundle verdict requires a reviewer of every member.");
    async function decide(decision: BundleDecisionKind) {
      if (busy || !draft.trim()) {
        if (!draft.trim()) setError("Write a bundle verdict summary first.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        if (members.length > 20) throw new Error("Bundle verdicts are limited to 20 members at a time.");
        const identities: Record<string, DiffIdentity> = {};
        for (const member of members) {
          if (member.id === model.id && currentIdentity) identities[member.id] = currentIdentity;
          else {
            const patch = await loadReviewDiff(ctx.host, { ...member, viewer: model.viewer }, { hosted: member.cloneUrls.length > 0 && !localSource, adapter, directory });
            identities[member.id] = await computeDiffIdentity(ctx.host, patch.diff);
          }
        }
        onIdentities(identities);
        const input = bundleVerdictInput(bundle, members, model.viewer, decision, draft, identities);
        if (await publish(input, { ...model, conversationId: members[0].conversationId })) setDraft("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The bundle verdict could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    return h("div", { className: "el-bundle-decision" },
      h("label", { className: "el-review-field" }, "Bundle verdict summary",
        h("textarea", { rows: 2, maxLength: 60_000, value: draft, disabled: busy, required: true,
          "aria-describedby": summaryHelp, className: "el-review-summary",
          onInput: (event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value) })),
      h("p", { id: summaryHelp, style: { ...styles.meta, margin: 0 } },
        "A summary is required for both actions. Your decision applies to every listed revision."),
      error ? h("p", { role: "alert" }, error) : null,
      h("div", { style: styles.row },
        h("button", { type: "button", className: "el-approve", "data-el-button": "primary", style: styles.button,
          disabled: busy || !draft.trim(), onClick: () => void decide("bundle-approval") }, busy ? "Queueing…" : "Approve bundle"),
        h("button", { type: "button", className: "el-request", "data-el-button": "outline", style: styles.button,
          disabled: busy || !draft.trim(), onClick: () => void decide("bundle-changes-requested") }, "Request bundle changes")));
  }

  // A per-device override replaces the team's trusted service keys.
  function DevelopmentKeysNotice() {
    return h("p", { role: "status", className: "el-review-notice", "data-development-keys": "" },
      "Development service keys are set on this device. CI and merge status shown here is not checked against the team's trusted keys.");
  }

  function ChangeStatusPanel({ status, model, publish, configured }: { status: ReviewStatus | null; model: ViewedReview; publish: Publish; configured: boolean }) {
    const [busy, setBusy] = useState(false);
    if (!configured) return null;
    if (!status) return h("p", { role: "status", className: "el-review-notice" }, "No CI run for this head.");
    const running = new Set(["would_execute", "executed"]);
    const failed = new Set(["failed", "refused"]);
    const passed = status.ci.tasks.filter((task) => task.state === "passed").length;
    const active = status.ci.tasks.filter((task) => running.has(task.state)).length;
    const failures = status.ci.tasks.filter((task) => failed.has(task.state)).length;
    const requestVoid = status.merge.requestHeadSha && status.merge.requestHeadSha !== model.commit;
    return h("section", { "aria-label": "CI and merge status", className: "el-review-notice" },
      h("div", { style: styles.row },
        h("strong", { "data-ci-state": status.ci.state }, status.stale ? `CI ${status.ci.state} · stale head` : `CI ${status.ci.state}`),
        status.ci.runId ? h("span", { style: styles.meta }, `Run ${status.ci.runId}`) : null,
        h("span", { style: styles.meta }, `Head ${status.headSha.slice(0, 12)}`)),
      status.ci.tasks.length ? h("p", { role: "status", style: styles.meta }, `${passed} passed · ${active} running · ${failures} failed · ${status.ci.tasks.length} total`) : null,
      status.ci.tasks.length ? h("div", { role: "table", "aria-label": "Pipeline tasks" }, status.ci.tasks.map((task) => {
        const start = task.startedAt ? Date.parse(task.startedAt) : NaN;
        const end = task.endedAt ? Date.parse(task.endedAt) : NaN;
        const duration = Number.isFinite(start) && Number.isFinite(end) && end >= start ? `${Math.round((end - start) / 1000)}s` : null;
        return h("div", { role: "row", key: task.name, style: { padding: "6px 0", borderTop: "1px solid var(--border)" } },
          h("div", { role: "cell" }, h("strong", null, task.name), " · ", task.state,
            task.reusedFrom ? ` · reused from ${task.reusedFrom}` : "", duration ? ` · ${duration}` : ""),
          task.detail ? h("p", { style: styles.meta }, task.detail) : null,
          task.logExcerpt ? h("pre", null, task.logExcerpt) : null,
          task.logUrl ? h("a", { href: task.logUrl, target: "_blank", rel: "noreferrer" }, "Full logs") : null);
      })) : null,
      status.gates.length ? h("ul", { "aria-label": "Merge gates" }, status.gates.map((gate) =>
        h("li", { key: gate.id, "data-gate-state": gate.state }, `${gate.id}: ${gate.state} · ${gate.reason}`))) : null,
      status.merge.state !== "none" ? h("p", { role: status.merge.state === "refused" ? "alert" : "status" },
        requestVoid ? "Merge request void: the review head changed." :
          status.merge.state === "merged" ? `Merged${status.merge.mergeSha ? ` at ${status.merge.mergeSha}` : ""}` :
            status.merge.state === "refused" ? `Merge refused: ${status.merge.reason}` :
              `Merge requested${status.merge.requestedBy ? ` by ${status.merge.requestedBy.slice(0, 8)}…` : ""}`) : null,
      h("button", { type: "button", "data-el-button": "outline", style: styles.button, disabled: busy,
        onClick: async () => {
          setBusy(true);
          try { await publish(mergeRequestInput(model, model.viewer)); } finally { setBusy(false); }
        } }, busy ? "Queueing…" : "Request merge"),
      h("span", { style: styles.meta }, " The service re-checks authority and gates. A queued request is not a merge."));
  }
  return { Decision, ReviewRequest, BundleDecision, ChangeStatusPanel, DevelopmentKeysNotice };
}
export type DecisionViews = ReturnType<typeof createDecisionViews>;
