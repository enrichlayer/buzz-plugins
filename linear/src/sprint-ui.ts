// The Sprint tab of the Linear page (sprint.ts): for each track the viewer is on, last week's sprint, this week's form
// (Weekly objectives, Blockers / dependencies, Notes, all required), and the track's members with their issue for the
// week. Drawn with Buzz's ui controls (ctx.reflect.get("ui")) where the host has them, plain elements otherwise.
import type { ChangeEvent, CSSProperties, FormEvent, ReactNode } from "react";
import { useKey } from "./credentials";
import type { LinearRuntime } from "./runtime";
import type { SprintSections, SprintStore, SprintTrack } from "./sprint";
import { parseSprintDescription, previousWeek, SPRINT_SECTIONS, sprintIssueFor, sprintWeek } from "./sprint";
import type { PluginUi } from "./standard/host";
import { errorText } from "./standard/errors";
import type { SprintIssue } from "./types";

const stack: CSSProperties = { display: "grid", gap: "var(--space-3, 0.75rem)" };
const card: CSSProperties = {
  ...stack,
  padding: "var(--space-4, 1rem)",
  border: "1px solid var(--border-standard, #e4e4e7)",
  borderRadius: "var(--radius-container, 0.75rem)",
};
const subtle: CSSProperties = { margin: 0, color: "var(--text-subtle, #59636e)", fontSize: "var(--text-body-sm, 0.875rem)", lineHeight: "var(--text-body-sm--line-height, 1.25rem)" };
const heading: CSSProperties = { margin: 0, fontSize: "var(--text-body-sm, 0.875rem)", lineHeight: "var(--text-body-sm--line-height, 1.25rem)", fontWeight: 500 };
const textBlock: CSSProperties = { margin: 0, whiteSpace: "pre-wrap", fontSize: "var(--text-body-sm, 0.875rem)", lineHeight: "var(--text-body-sm--line-height, 1.25rem)" };
const textarea: CSSProperties = {
  width: "100%",
  minHeight: "5rem",
  boxSizing: "border-box",
  padding: "var(--space-2, 0.5rem) var(--space-3, 0.75rem)",
  color: "var(--text-standard, #0f0f0f)",
  background: "var(--surface-panel, #fff)",
  border: "1px solid var(--border-standard, #e4e4e7)",
  borderRadius: "var(--radius-container, 0.75rem)",
  font: "inherit",
  resize: "vertical",
};

const emptySections: SprintSections = { objectives: "", blockers: "", notes: "" };

export function createSprintUi(rt: LinearRuntime, store: SprintStore) {
  const { React, h } = rt;
  const { useEffect, useState } = React;
  const ui = ((): PluginUi | null => {
    try {
      // ui is optional and untyped in @buzz/author: read it as unknown and check the controls drawn here.
      const value: unknown = rt.ctx.reflect?.get?.("ui");
      return typeof (value as Partial<PluginUi> | null)?.Button === "function" && typeof (value as Partial<PluginUi>).Field === "function" ? value as PluginUi : null;
    } catch { return null; }
  })();

  /** The viewer's tracks, read once the key is there (sprint.ts load). */
  function useSprint() {
    React.useSyncExternalStore(store.subscribe, store.version, store.version);
    const key = useKey(rt);
    // A new week (Monday in the viewer's time zone) reads the tracks again.
    const week = sprintWeek(new Date());
    useEffect(() => { void store.load(); }, [key, week]);
    return store.snapshot();
  }

  /** A required section: Buzz's Field around the text area, or a plain label without ui. */
  function SprintField({ id, label, value, disabled, onChange }: { id: string; label: string; value: string; disabled: boolean; onChange: (value: string) => void }) {
    const area = h("textarea", { id, value, disabled, required: true, "aria-label": label, style: textarea, onChange: (event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value) });
    if (ui) return h(ui.Field, { label }, area);
    return h("div", { style: { display: "grid", gap: "var(--space-1, 0.25rem)" } }, h("label", { htmlFor: id, style: heading }, label), area);
  }

  /** The form's Save: Buzz's prominent button, or a plain submit button without ui. */
  function SaveButton({ busy, disabled, children }: { busy: boolean; disabled: boolean; children?: ReactNode }) {
    if (ui) return h(ui.Button, { type: "submit", variant: "prominent", size: "sm", loading: busy, disabled }, children);
    return h("button", { type: "submit", disabled: disabled || busy }, children);
  }

  const issueLink = (issue: SprintIssue) => h("a", { href: issue.url, target: "_blank", rel: "noreferrer", style: { color: "var(--text-link, #0969da)" } }, issue.identifier);

  function LastWeek({ issue }: { issue: SprintIssue }) {
    const sections = parseSprintDescription(issue.description);
    return h("div", { className: "el-sprint-last-week", style: stack },
      h("h3", { style: heading }, "Last week · ", issueLink(issue)),
      SPRINT_SECTIONS.map(([name, title]) => h("div", { key: name },
        h("p", { style: subtle }, title),
        h("p", { style: textBlock }, sections[name] || "—"))));
  }

  function TrackSprint({ track, viewerId }: { track: SprintTrack; viewerId: string }) {
    const mine = sprintIssueFor(track.issues, viewerId, track.week);
    const lastWeek = sprintIssueFor(track.issues, viewerId, previousWeek(track.week));
    const [draft, setDraft] = useState<SprintSections>(() => (mine ? parseSprintDescription(mine.description) : emptySections));
    // A new week, or the issue read again after a save elsewhere: the form shows that week's text.
    useEffect(() => { setDraft(mine ? parseSprintDescription(mine.description) : emptySections); }, [track.week, mine?.id, mine?.description]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ text: string; alert: boolean } | null>(null);
    const complete = SPRINT_SECTIONS.every(([name]) => draft[name].trim());
    async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (busy || !complete) return;
      setBusy(true);
      setMessage(null);
      try {
        const { issue, missing } = await store.save(track.team, draft);
        setMessage({ text: `Saved ${issue.identifier}.${missing.length ? ` Not found in Linear, so not linked as blockers: ${missing.join(", ")}.` : ""}`, alert: missing.length > 0 });
      } catch (error) {
        setMessage({ text: errorText(error), alert: true });
      } finally {
        setBusy(false);
      }
    }
    const formId = `el-sprint-${track.team.key}`;
    return h("section", { className: "el-sprint-track", "data-sprint-track": track.team.key, style: stack, "aria-label": `${track.team.name} sprint` },
      h("h2", { "data-el-section-title": "", className: "el-section-title" }, `${track.team.name} · week of ${track.week}`),
      lastWeek ? h(LastWeek, { issue: lastWeek }) : null,
      h("form", { id: formId, className: "el-sprint-form", style: card, onSubmit: submit },
        h("h3", { style: heading }, mine ? h(React.Fragment, null, "This week · ", issueLink(mine)) : "This week"),
        SPRINT_SECTIONS.map(([name, title]) => h(SprintField, {
          key: name, id: `${formId}-${name}`, label: title, value: draft[name], disabled: busy,
          onChange: (value) => setDraft((current) => ({ ...current, [name]: value })),
        })),
        h("p", { style: subtle }, "Issue keys under Blockers (like GRO-1478) are linked in Linear as blocking your sprint."),
        h("div", null, h(SaveButton, { busy, disabled: !complete }, mine ? "Update sprint" : "Save sprint")),
        message ? h("p", { role: message.alert ? "alert" : "status", style: subtle }, message.text) : null),
      h("div", { className: "el-sprint-members", style: stack },
        h("h3", { style: heading }, "Track members"),
        h("ul", { style: { ...stack, gap: "var(--space-1, 0.25rem)", margin: 0, padding: 0, listStyle: "none" } },
          track.members.map((member) => {
            const issue = sprintIssueFor(track.issues, member.id, track.week);
            return h("li", { key: member.id, "data-sprint-member": member.name, style: subtle },
              member.name, " · ", issue ? issueLink(issue) : "not set yet");
          }))));
  }

  /** The Sprint tab: each of the viewer's tracks, or what keeps them from showing. */
  function SprintTab() {
    const sprint = useSprint();
    if (sprint.status === "error") return h("p", { role: "alert", style: subtle }, sprint.error);
    if (sprint.status !== "ready" || !sprint.viewer) return h("p", { role: "status", style: subtle }, "Loading your sprint…");
    const viewerId = sprint.viewer.id;
    return h("div", { className: "el-sprint", style: { ...stack, gap: "var(--space-6, 1.5rem)" } },
      sprint.tracks.map((track) => h(TrackSprint, { key: `${track.team.id}:${track.week}`, track, viewerId })));
  }

  return { SprintTab, useSprint };
}
