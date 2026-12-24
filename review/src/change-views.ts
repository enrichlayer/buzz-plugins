// The recorded review of a jj change, on the Reviews page: a workspace's changes, and one change's verdict, findings,
// checks and diff (DEV-18844). They replace the hosted Workbench's change pages. `change-record.ts` reads the records.
import type { ChangeEvent, MouseEvent, ReactNode, ToggleEvent } from "react";
import {
  byDisposition, changeRoute, ChangeReadError, checksStatus, currentAuthorDecision, currentChangeVerdict, openFindings, pastedChange, readChange, readChanges,
  reviewedAgain, verdictStatus, type ChangeDisposition, type ChangeFailure, type ChangeRecord, type ChangeRoute, type ChangeSummary, type CheckedPackage, type Tone,
} from "./change-record";
import { CHANGE_ROOT as C } from "./change-styles";
import type { ReviewRuntime } from "./runtime";
import type { PluginUi } from "./standard/host";
import { fieldOf } from "./standard/json";

const DISPOSITION: Readonly<Record<ChangeDisposition, readonly [string, Tone]>> = {
  open: ["Open", "danger"], question: ["Question", "warning"], deferred: ["Deferred", "neutral"], fixed: ["Fixed", "success"], resolved: ["Resolved", "success"],
};
const TESTS = {
  none: "Lint and typecheck only. Tests run in the combined merge request's CI.",
  related: "Lint, typecheck and the tests related to the change.",
  full: "Lint, typecheck and every selected package's tests.",
};
const FAILURE: Readonly<Record<ChangeFailure, readonly [string, string]>> = {
  "desktop-only": ["Open this in Buzz desktop", "Recorded reviews are read by a helper on your computer, which Buzz can only run on desktop."],
  missing: ["The review helper isn't installed", "Recorded reviews are read by the review helper. Install it on this computer, then try again."],
  outdated: ["The review helper needs an update", "The installed review helper is from before recorded reviews. Install the current one, then try again."],
  setup: ["The review helper isn't set up", "Its settings on this computer are missing or can't be read. Set the helper up again, then try again."],
  identity: ["This Buzz account isn't linked", "The review helper on this computer is set up for another Buzz account. Switch accounts or link this one."],
  credentials: ["Sign in to Vault to read this", "The helper couldn't get access to the review service. Run el-vault login in a terminal, then try again."],
  forbidden: ["You don't have access", "The review service refused this computer's credentials. Run el-vault login in a terminal, then try again."],
  unreachable: ["The review service can't be reached", "No record was read, so nothing is known about this review. Check your connection, then try again."],
  unexpected: ["The answer couldn't be read", "The review service answered in a form this version of Reviews doesn't know, so nothing is shown rather than part of it."],
};
const CIRCLE = "M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2Z";
const GLYPH: Readonly<Record<Tone, string>> = {
  success: `${CIRCLE}M5.5 8.2l1.8 1.8 3.2-3.8`, danger: `${CIRCLE}M6 6l4 4M10 6l-4 4`, warning: `${CIRCLE}M8 4.8V8l2.2 1.4`, neutral: CIRCLE,
};
const short = (id: string) => id.slice(0, 12);
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
/** An issue in Linear: a link people click. The plugin never requests this origin, so it is built without a literal one. */
const issueAddress = (id: string) => ["https:", "", "linear.app", "verticalint", "issue", encodeURIComponent(id)].join("/");
/** This page's address for a route, which opens it from anywhere in Buzz. */
export function changeAddress(route: ChangeRoute): string {
  const params = new URLSearchParams({ id: "enrichlayer.review", page: "reviews" });
  if (route.workspace) params.set("route.workspace", route.workspace);
  if (route.change) params.set("route.change", route.change);
  return `buzz://plugin?${params}`;
}

/** What the last read of a page gave: the value stays while it is read again, and when that fails. */
type Loaded<T> = Readonly<{ value?: T; readAt?: number; failure?: ChangeFailure; loading: boolean }>;

export function createChangeViews(rt: ReviewRuntime) {
  const { ctx, React, h, ReviewButton } = rt;
  const { useCallback, useEffect, useRef, useState } = React;
  type Go = (route: ChangeRoute | null) => void;
  type Viewer = string | undefined;

  // Records read in this session, drawn at once when their page opens again. Only in memory: they hold review text.
  const recordCache = new Map<string, Loaded<ChangeRecord | null>>();
  const listCache = new Map<string, Loaded<Awaited<ReturnType<typeof readChanges>>>>();

  function useLoaded<T>(cache: Map<string, Loaded<T>>, key: string, read: (signal: AbortSignal) => Promise<T>) {
    const [state, setState] = useState<Loaded<T>>(() => ({ ...cache.get(key), loading: true }));
    const [round, setRound] = useState(0);
    useEffect(() => {
      const controller = new AbortController();
      setState((previous) => ({ ...previous, loading: true }));
      read(controller.signal).then((value) => {
        if (controller.signal.aborted) return;
        const next = { value, readAt: Date.now(), loading: false };
        cache.set(key, next);
        setState(next);
      }, (cause: unknown) => {
        if (controller.signal.aborted) return;
        const failure = cause instanceof ChangeReadError ? cause.reason : "unexpected";
        setState(({ failure: _, ...previous }) => ({ ...previous, failure, loading: false }));
      });
      return () => controller.abort();
      // The caller remounts per key; `read` only closes over it.
    }, [key, round]);
    return { state, refresh: useCallback(() => setRound((value) => value + 1), []) };
  }

  // Beside its words always, so it is hidden from screen readers and never the only signal.
  const glyph = (tone: Tone) => h("svg", { className: `${C}-glyph`, "data-tone": tone, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d: GLYPH[tone] }));
  const time = (iso: string) => h("time", { dateTime: iso, title: iso },
    Number.isNaN(Date.parse(iso)) ? iso : new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }));
  /** Text with its `code` and **strong** drawn as such; every other character as written. */
  const prose = (value: string) => value.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).map((part, index) =>
    index % 2 === 0 ? part : part.startsWith("`") ? h("code", { key: index }, part.slice(1, -1)) : h("strong", { key: index }, part.slice(2, -2)));
  const button = (label: string, onClick: () => void, props: Readonly<{ variant?: "ghost" | "subtle"; disabled?: boolean }> = {}) =>
    h(ReviewButton, { size: "sm", variant: "subtle", onClick, ...props }, label);
  /** A link to a route of this page: a plain click moves there directly, and its address works from anywhere in Buzz. */
  const pageLink = (route: ChangeRoute, go: Go, label: ReactNode, id?: string) => h("a", { href: changeAddress(route), "data-change": id,
    onClick: (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go(route);
    } }, label);
  const row = (key: string, tone: Tone, title: ReactNode, body?: ReactNode, end?: ReactNode) => h("li", { key, className: `${C}-row` }, glyph(tone),
    h("div", { className: `${C}-main` }, h("p", { className: `${C}-title` }, title), body), end ? h("div", { className: `${C}-end` }, end) : null);
  const section = (title: string, note: ReactNode, ...children: ReactNode[]) => h("section", { className: `${C}-section`, "aria-label": title },
    h("div", { className: `${C}-section-head` }, h("h2", null, title), note ? h("span", null, note) : null), ...children);

  /** A long list or text behind its summary: built only once it is opened. */
  function More({ summary, content }: Readonly<{ summary: string; content: () => ReactNode }>) {
    const [open, setOpen] = useState(false);
    return h("details", { className: `${C}-more`, onToggle: (event: ToggleEvent<HTMLDetailsElement>) => setOpen(event.currentTarget.open) }, h("summary", null, summary), open ? content() : null);
  }

  const reflected = fieldOf(ctx.reflect?.get?.("ui"), "Input");
  // Untyped boundary: Buzz's ui service; only its Input is used here, checked to be a component.
  const ui = typeof reflected === "function" ? { Input: reflected as PluginUi["Input"] } : undefined;
  /** Buzz's Input, or a plain field on a Buzz without ui. */
  function TextInput({ label, value, onValue }: Readonly<{ label: string; value: string; onValue(value: string): void }>) {
    return ui?.Input ? h(ui.Input, { "aria-label": label, value, onValueChange: onValue })
      : h("input", { "aria-label": label, value, spellCheck: false, autoComplete: "off", className: `${C}-input`, onChange: (event: ChangeEvent<HTMLInputElement>) => onValue(event.target.value) });
  }

  /** Opens a pasted link or ids. `change` is given when only its workspace is missing. */
  function ChangeLinkForm({ change, go }: Readonly<{ change?: string; go: Go }>) {
    const [value, setValue] = useState("");
    const [error, setError] = useState("");
    const label = change ? "Workspace ID, or a link that includes it" : "Change link, or workspace ID/change ID";
    return h("form", { className: `${C}-form`, onSubmit: (event) => {
      event.preventDefault();
      const pasted = pastedChange(value);
      // A workspace given for a known change opens that change in it.
      const route = change && pasted?.workspace && !pasted.change ? changeRoute({ workspace: pasted.workspace, change }) : pasted;
      if (!route || (change && !route.workspace)) setError(change ? "That has no workspace ID. A workspace ID is 64 letters and digits." : "That isn't a change link or ID.");
      else go(route);
    } }, h("span", { "aria-hidden": true }, label),
      h("div", null, h("div", null, h(TextInput, { label, value, onValue: (next) => { setValue(next); setError(""); } })),
      h(ReviewButton, { type: "submit", size: "sm", variant: "subtle", disabled: !value.trim() }, "Open")),
      error ? h("p", { role: "alert" }, error) : null);
  }

  const notice = (title: string, text: ReactNode, ...actions: ReactNode[]) =>
    h("div", { className: `${C}-notice`, role: "status" }, h("p", { className: `${C}-title` }, title), h("p", { className: `${C}-subtle` }, text), ...actions);
  const failureNotice = ({ failure, value, readAt }: Loaded<unknown>, retry: () => void) => {
    if (!failure) return null;
    const [title, text] = FAILURE[failure];
    // What was read before stays on the page, so it is dated: it may no longer be what the service holds.
    return value === undefined ? notice(title, text, failure === "desktop-only" ? null : button("Try again", retry))
      : notice(`Not refreshed: ${title.charAt(0).toLowerCase()}${title.slice(1)}`, h(React.Fragment, null, "This is the record as read at ", time(new Date(readAt ?? 0).toISOString()), ". It may have changed since."), button("Try again", retry));
  };
  const skeleton = (label: string) => h("div", { role: "status", "aria-label": label, className: `${C}-group` },
    ["a", "b", "c", "d"].map((key) => h("div", { key, className: `${C}-skeleton` })));

  /** The page around both views: the way back, Refresh, and the title focus lands on when it opens. */
  function Frame({ back, refresh, title, facts, children, focusTitle = true }: Readonly<{
    back: Readonly<{ label: string; go: () => void }>; refresh?: Readonly<{ run: () => void; loading: boolean }>; title: ReactNode; facts?: ReactNode; children?: ReactNode; focusTitle?: boolean;
  }>) {
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => { if (focusTitle) heading.current?.focus({ preventScroll: true }); }, []);
    return h("div", { className: C }, h("div", { className: `${C}-inner` },
      h("div", { className: `${C}-top` }, button(`‹ ${back.label}`, back.go, { variant: "ghost" }),
        refresh ? button(refresh.loading ? "Refreshing…" : "Refresh", refresh.run, { variant: "ghost", disabled: refresh.loading }) : null),
      h("header", { className: `${C}-head` }, h("h1", { ref: heading, tabIndex: -1 }, title), facts), children));
  }

  const repository = (record: ChangeSummary) => record.repo.fullpath;
  const issue = (id: string | null) => id ? h("a", { href: issueAddress(id), target: "_blank", rel: "noreferrer" }, id) : h("span", null, "No issue");
  const changeTitle = (record: ChangeSummary) => record.change.title || "(no description)";

  /** Which diff the verdict covers, in a sentence: the part of a stale or carried verdict its label cannot say. */
  function verdictText(record: ChangeRecord): ReactNode {
    const { review, diffIdentity, verdictSource } = record;
    if (!review) return "No review is recorded for this change.";
    const [reviewed, current] = [h("code", { title: review.diffHash }, short(review.diffHash)), h("code", { title: diffIdentity.diffHash }, short(diffIdentity.diffHash))];
    if (currentChangeVerdict(record) === null)
      return h(React.Fragment, null, `The last review ${review.verdict === "approve" ? "approved" : "asked for changes to"} an older diff, `, reviewed, ". It does not cover the current diff, ", current, ".");
    return h(React.Fragment, null, "Covers the current diff, ", current, verdictSource === "carried" ? ". The verdict was carried forward because the diff is identical." : ".");
  }
  function decisionRow(record: ChangeRecord) {
    const { authorDecision: decision } = record;
    if (!decision) return null;
    const applies = currentAuthorDecision(record) !== null;
    const text = !applies ? "This decision is for an older diff and does not cover the current one."
      : currentChangeVerdict(record) === "approve" ? "This decision approves the current diff over the review." : "An open blocker keeps the review's verdict.";
    return row("decision", applies ? "neutral" : "warning", `Author decision by ${decision.by}`, h(React.Fragment, null, h("p", { className: `${C}-text` }, decision.reason), h("p", { className: `${C}-subtle` }, text)), time(decision.at));
  }

  const packageRow = (entry: CheckedPackage) => row(entry.name, entry.checks.every((check) => check.ok) ? "success" : "danger", entry.name,
    entry.checks.map((check, index) => h("div", { key: index },
      h("p", { className: `${C}-subtle` }, `${check.kind}: ${check.ok ? "passed" : "failed"}, ${check.cached ? "cached" : "ran"}, ${Math.round(check.durationMs)} ms`),
      check.failure ? h("p", { className: `${C}-text ${C}-mono` }, check.failure) : null)));

  function checksSection(record: ChangeRecord) {
    const { checks } = record;
    if (!checks) return section("Checks", null, h("div", { className: `${C}-group` }, h("p", { className: `${C}-more ${C}-subtle` }, "No checks are recorded for this change.")));
    const failed = checks.packages.filter((entry) => entry.checks.some((check) => !check.ok));
    const others = checks.packages.filter((entry) => !failed.includes(entry));
    const unchecked = others.filter((entry) => !entry.checks.length).length;
    const { label, tone } = checksStatus(record);
    return section("Checks", checks.packages.length ? `${plural(checks.packages.length, "package")}` : null, h("ul", { className: `${C}-group` },
      row("state", tone, label, h(React.Fragment, null, h("p", null, "Ran on diff ", h("code", { title: checks.diffHash }, short(checks.diffHash)), "."), checks.tests ? h("p", { className: `${C}-subtle` }, TESTS[checks.tests]) : null, checks.reason ? h("p", { className: `${C}-text` }, checks.reason) : null,
        checks.reused ? h("p", { className: `${C}-subtle` }, `Reused from ${checks.reused.source}, checked `, time(checks.reused.checkedAt), ".") : null), time(checks.at)),
      failed.map(packageRow),
      others.length ? h("li", { key: "others" }, h(More, { summary: `${plural(others.length - unchecked, "package")} passed${unchecked ? `, ${unchecked} without checks` : ""}`, content: () => h("ul", { className: `${C}-plain` }, others.map((entry) =>
        h("li", { key: entry.name }, h("span", null, entry.name),
          h("span", { className: `${C}-subtle` }, entry.checks.map((check) => `${check.kind} ${check.cached ? "cached" : "ran"}, ${Math.round(check.durationMs)} ms`).join(" · ") || "No checks recorded")))) })) : null));
  }

  function diffSection(record: ChangeRecord) {
    const { change, diffIdentity: { diffHash, hunks }, commits } = record;
    const again = reviewedAgain(record);
    const pairs: readonly (readonly [string, ReactNode])[] = [
      ["Diff identity", h("code", null, diffHash)], ["Commit", h("code", null, change.commitId)], ["Parent", h("code", null, change.parentCommitId)],
      ["Commits seen", commits.length], ["Change", h("code", null, change.changeId)], ["Bookmark", change.bookmark ?? "None"], ["Workspace", h("code", null, record.workspaceId)],
    ];
    return section("Diff", `${plural(hunks.length, "hunk")} in ${plural(new Set(hunks.map((hunk) => hunk.path)).size, "file")}`, h("div", { className: `${C}-group` },
      h("dl", { className: `${C}-group ${C}-pairs`, style: { border: 0, borderRadius: 0 } }, pairs.map(([name, value]) => h("div", { key: name }, h("dt", null, name), h("dd", null, value)))),
      hunks.length ? h(More, { summary: again.size ? `Hunks, ${again.size} changed since the previous review` : "Hunks", content: () => h("ul", { className: `${C}-plain` }, hunks.map((hunk, index) =>
        h("li", { key: index }, h("span", null, hunk.path), h("span", { className: `${C}-subtle` }, again.has(hunk) ? "Changed since last review " : null, h("code", { title: hunk.hunkEpoch }, hunk.hunkEpoch.slice(0, 16)))))) }) : null));
  }

  function recordBody(record: ChangeRecord) {
    const { review, findings } = record;
    const { label, tone } = verdictStatus(record);
    const reviewer = review && [review.reviewer.provider, review.reviewer.model].filter(Boolean).join(" · ");
    return h(React.Fragment, null,
      section("Verdict", null, h("ul", { className: `${C}-group` },
        row("verdict", tone, label, h(React.Fragment, null, h("p", null, verdictText(record)),
          review ? h("p", { className: `${C}-subtle` }, `Reviewed by ${reviewer}. Scope: ${review.scope === "delta" ? "amended hunks only" : "the full diff"}.`) : null), review ? time(review.at) : null),
        decisionRow(record),
        review?.body ? h("li", { key: "body" }, h(More, { summary: "Full review", content: () => h("pre", { className: `${C}-body`, tabIndex: 0 }, review.body) })) : null)),
      section("Findings", findings.length ? `${openFindings(record)} open of ${findings.length}` : null, h("ul", { className: `${C}-group` }, findings.length
        ? byDisposition(findings).map((finding, index) => {
          const [state, stateTone] = DISPOSITION[finding.disposition];
          return row(`${finding.fingerprint}-${index}`, stateTone, state.toLowerCase() === finding.severity ? state : `${state} · ${finding.severity}`, h("p", { className: `${C}-text` }, prose(finding.text)), h("code", { title: finding.fingerprint }, short(finding.fingerprint)));
        }) : h("li", { className: `${C}-more ${C}-subtle` }, review ? "The review recorded no findings." : "No review is recorded, so there are no findings."))),
      checksSection(record), diffSection(record));
  }

  function ChangePage({ workspace, change, viewer, go }: Readonly<{ workspace: string; change: string; viewer: Viewer; go: Go }>) {
    const { state, refresh } = useLoaded(recordCache, JSON.stringify([viewer, workspace, change]), (signal) => readChange(ctx.host, viewer, workspace, change, signal));
    const record = state.value;
    return h(Frame, { back: { label: "Changes in this workspace", go: () => go({ workspace }) }, refresh: { run: refresh, loading: state.loading }, title: record ? changeTitle(record) : `Change ${short(change)}`,
      facts: record ? h("p", { className: `${C}-facts` }, issue(record.change.issueId), h("code", { title: change }, short(change)), h("span", null, repository(record)), h("span", null, "Updated ", time(record.updatedAt))) : null },
      failureNotice(state, refresh),
      record ? recordBody(record) : record === null ? notice("No review is recorded for this change", h(React.Fragment, null, "The review service has no record of change ", h("code", null, change), " in this workspace. A record appears once el-git factory change review runs on it."))
        : state.failure ? null : skeleton("Loading the review record"));
  }

  function ChangesPage({ workspace, viewer, go, from }: Readonly<{ workspace: string; viewer: Viewer; go: Go; from: string | undefined }>) {
    const { state, refresh } = useLoaded(listCache, JSON.stringify([viewer, workspace]), (signal) => readChanges(ctx.host, viewer, workspace, signal));
    const list = useRef<HTMLUListElement>(null);
    const [returning] = useState(from !== undefined && state.value !== undefined);
    // Back from a change lands on its row, as the reviews list does.
    useEffect(() => { if (returning) list.current?.querySelector<HTMLElement>(`[data-change="${from ?? ""}"]`)?.focus(); }, []);
    const changes = state.value && [...state.value.changes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return h(Frame, { back: { label: "Reviews", go: () => go(null) }, refresh: { run: refresh, loading: state.loading }, title: "Change reviews", focusTitle: !returning,
      facts: h("p", { className: `${C}-facts` }, h("span", null, "Workspace ", h("code", { title: workspace }, workspace.slice(0, 16))), changes?.[0] ? h("span", null, repository(changes[0])) : null, changes ? h("span", null, plural(changes.length, "change")) : null) },
      failureNotice(state, refresh),
      state.value?.unread ? notice(`${plural(state.value.unread, "record")} not shown`, "Written in a form this version of Reviews can't read.") : null,
      changes?.length ? h("ul", { className: `${C}-group`, ref: list }, changes.map((record) => {
        const { changeId } = record.change;
        const verdict = verdictStatus(record);
        return row(changeId, verdict.tone, pageLink({ workspace, change: changeId }, go, changeTitle(record), changeId), h("p", { className: `${C}-facts` },
          h("span", null, verdict.label), h("span", { className: checksStatus(record).tone === "danger" ? `${C}-failed` : undefined }, `Checks: ${checksStatus(record).label.toLowerCase()}`),
          h("span", null, record.findings.length ? `${openFindings(record)} open of ${plural(record.findings.length, "finding")}` : "No findings"), issue(record.change.issueId), h("code", { title: changeId }, short(changeId))), time(record.updatedAt));
      })) : changes && !state.value?.unread ? notice("No change has been reviewed in this workspace yet", "A change appears here once el-git factory change review runs on it.")
        : changes || state.failure ? null : skeleton("Loading the workspace's changes"));
  }

  /** The recorded reviews' part of the Reviews page: `route` says which view; `from` is the change just left. */
  function ChangeReviews({ route, viewer, go, from }: Readonly<{ route: ChangeRoute; viewer: Viewer; go: Go; from?: string | undefined }>) {
    const { workspace, change } = route;
    if (workspace === undefined) return h(Frame, { key: change, back: { label: "Reviews", go: () => go(null) }, title: `Change ${short(route.change)}` },
      notice("This link doesn't say which workspace the change is in", h(React.Fragment, null, "Reviews are recorded per workspace, and change ", h("code", null, route.change), " can't be looked up on its own. Add the workspace to open its record.")),
      h(ChangeLinkForm, { change: route.change, go }));
    return change ? h(ChangePage, { key: workspace + change, workspace, change, viewer, go }) : h(ChangesPage, { key: workspace, workspace, viewer, go, from });
  }
  return { ChangeReviews, ChangeLinkForm };
}
export type ChangeViews = ReturnType<typeof createChangeViews>;
