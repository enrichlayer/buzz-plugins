// Sprint Focus in Buzz: the form that posts a person's two-week focus to the standups channel (a proposal in the hand-in
// window, the active focus from the sprint's Wednesday on), edits their own post for the same sprint and mode in place,
// the card that draws a Sprint Focus post in the channel, and the reminder of the active focus in the check-out form.
//
// Linear is optional and reached only through Linear's own bridge (standard/shared-slots.ts: SPRINT_FOCUS_KEY): Standups
// never holds a Linear key and never calls Linear. Once the relay has confirmed the post (delivery.ts), and only then,
// the bridge attaches the post's link to the person's one open Sprint Focus issue for the sprint and moves it on. With
// no bridge, no matching issue, two or more, or a Linear failure, the post still stands and the form says so, with a
// Copy link button for the person to paste it by hand. The form never writes the focus for anyone: every word is
// theirs (SOP step 3).
import type { ChangeEvent, ComponentType, KeyboardEvent, MouseEvent, ReactNode, SyntheticEvent } from "react";
import { deliver } from "./delivery";
import { openModal } from "./modal";
import { rootPosts } from "./roster";
import { linearIssueUrl, shortenLinks, teamKeysFrom } from "./short-links";
import type { HostServices, PluginButtonProps, PluginFieldProps, PluginSwitchProps } from "./standard/host";
import { fieldOf, isObject } from "./standard/json";
import type { ClaimedMessage, LinearSprintFocusBridge, SprintFocusContext, SprintFocusCycle, SprintFocusIssue, SprintFocusSubmitResult } from "./standard/shared-slots";
import { SPRINT_FOCUS_KEY, TEAM_KEYS_KEY } from "./standard/shared-slots";
import {
  cycleSprints, EMPTY_SPRINT_VALUES, focusSnippet, latestSprintPost, messageLink, modeAt, proposalDeadline, repeatsSprintHeading,
  SPRINT_FIELDS, sprintBefore, sprintFocusPost, sprintFocusText, sprintName, sprintOfPost, sprintPhase, sprintPostsBy,
} from "./sprint";
import type { Sprint, SprintField, SprintMode, SprintPhase, SprintValues } from "./sprint";
import type { HostChannel, HostContext, RelaySession, VisibleEvent } from "./types";

/** The Sprint panel's target, beside the standups channel (sprint-panel.ts). */
export const SPRINT_TARGET = "enrichlayer.standups:sprint";
/** How long the form waits for Linear's context, and for its link submission, before saying Linear did not answer. */
export const CONTEXT_TIMEOUT_MS = 10_000;
export const SUBMIT_TIMEOUT_MS = 30_000;
/** How long one context read is reused (the form, the panel and the card share it). */
const CONTEXT_FRESH_MS = 60_000;
/** How far back a person's own posts are read: the previous sprint's hand-in window and on. */
const OWN_READ_DAYS = 24;
/** The state a post moves its issue to: a proposal to In Review, the active focus to In Progress (SOP steps 4 and 7). */
export const targetState = (mode: SprintMode): "In Review" | "In Progress" => mode === "proposal" ? "In Review" : "In Progress";
/** The flag icon of the Sprint focus action. */
export const SPRINT_ICON_PATH = "M4 22V4 M4 4h11l-1.5 4L15 12H4";

/** A message as the card reads it: what the claim reads, and the time Buzz gives a renderer. */
export type SprintMessage = ClaimedMessage & Readonly<{ createdAt?: number | undefined }>;

// Untrusted values from the window slot ----------------------------------------------------------------------------

/** Linear's bridge, when the slot holds something with both functions. */
export function sprintBridge(): LinearSprintFocusBridge | undefined {
  const slot = window[SPRINT_FOCUS_KEY];
  return typeof slot?.getMySprintFocusContext === "function" && typeof slot.submitSprintFocusLink === "function" ? slot : undefined;
}
const text = (value: unknown) => typeof value === "string" ? value : undefined;
/** The bridge's context answer, read field by field; undefined when it is not one. */
export function sprintContextFrom(value: unknown): SprintFocusContext | undefined {
  const cyclesValue = fieldOf(value, "cycles");
  if (!isObject(value) || !Array.isArray(cyclesValue)) return;
  const cycles = cyclesValue.flatMap((cycle: unknown): SprintFocusCycle[] => {
    const id = text(fieldOf(cycle, "id")), startsAt = text(fieldOf(cycle, "startsAt")), endsAt = text(fieldOf(cycle, "endsAt"));
    if (!id || !startsAt || !endsAt) return [];
    const number = fieldOf(cycle, "number"), ambiguous = fieldOf(cycle, "ambiguousCount"), found = fieldOf(cycle, "issue");
    const issueId = text(fieldOf(found, "id")), identifier = text(fieldOf(found, "identifier"));
    const issue: SprintFocusIssue | null = issueId && identifier ? {
      id: issueId, identifier, title: text(fieldOf(found, "title")) ?? "", url: text(fieldOf(found, "url")) ?? "",
      stateName: text(fieldOf(found, "stateName")) ?? "", stateType: text(fieldOf(found, "stateType")) ?? "",
      reviewerOutcome: fieldOf(found, "reviewerOutcome") === true,
    } : null;
    return [{ id, startsAt, endsAt, number: typeof number === "number" ? number : 0, issue,
      ambiguousCount: typeof ambiguous === "number" && ambiguous > 1 ? ambiguous : 0 }];
  });
  return { viewerName: text(fieldOf(value, "viewerName")) ?? "", teamKey: text(fieldOf(value, "teamKey")) ?? "", cycles };
}
/** The bridge's submission answer, read field by field. */
export function submitResultFrom(value: unknown): SprintFocusSubmitResult {
  return {
    ok: fieldOf(value, "ok") === true,
    linked: fieldOf(value, "linked") === true,
    alreadyLinked: fieldOf(value, "alreadyLinked") === true,
    issueIdentifier: text(fieldOf(value, "issueIdentifier")),
    movedTo: text(fieldOf(value, "movedTo")),
    closedPrevious: text(fieldOf(value, "closedPrevious")),
    error: text(fieldOf(value, "error")),
  };
}
/** A promise that rejects after ms when the given one has not settled. */
function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Linear did not answer in time.")), ms);
    promise.then((value) => { clearTimeout(timer); resolve(value); }, (failure: unknown) => { clearTimeout(timer); reject(failure); });
  });
}
const failureText = (failure: unknown) => text(fieldOf(failure, "message")) ?? "Linear could not be reached.";

/**
 * The viewer's own clock: the IANA time zone of their Buzz profile when it is one this device knows, else undefined
 * (this device's). Sprint phase, deadlines and own-post modes all read it, as the roster does for each person.
 */
export function viewerZone(session: RelaySession): string | undefined {
  const viewer = session.viewer;
  if (!viewer) return;
  let zone: unknown;
  try { zone = fieldOf(session.profiles.snapshot().get(viewer), "tz"); } catch { return; }
  if (typeof zone !== "string" || !zone) return;
  try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); } catch { return; }
  return zone;
}

/** The cycle of a context that is a sprint (by its first day). */
export function cycleFor(context: SprintFocusContext | undefined, sprint: Sprint): SprintFocusCycle | undefined {
  return context?.cycles.find((cycle) => cycleSprints([cycle])[0]?.start === sprint.start);
}
/** Whether the bridge will move an issue to a state, as it decides (linear/src/sprint-focus.ts, forwardState). */
export function willMove(issue: SprintFocusIssue, state: string): boolean {
  if (issue.stateName.toLowerCase() === state.toLowerCase() || ["completed", "canceled", "duplicate"].includes(issue.stateType)) return false;
  return !(state === "In Review" && issue.stateType === "started");
}

// Buzz's controls, with a plain fallback each -------------------------------------------------------------------------

const hasButton = (ui: unknown): ui is Readonly<{ Button: ComponentType<PluginButtonProps> }> => typeof fieldOf(ui, "Button") === "function";
const hasField = (ui: unknown): ui is Readonly<{ Field: ComponentType<PluginFieldProps> }> => typeof fieldOf(ui, "Field") === "function";
const hasSwitch = (ui: unknown): ui is Readonly<{ Switch: ComponentType<PluginSwitchProps> }> => typeof fieldOf(ui, "Switch") === "function";

/** What the form tells the person about Linear after a post. */
export type LinearOutcome =
  | Readonly<{ kind: "absent" }>
  | Readonly<{ kind: "unconfirmed" }>
  | Readonly<{ kind: "unavailable"; error: string }>
  | Readonly<{ kind: "unmatched"; count: number }>
  | Readonly<{ kind: "linked"; issue: string; already: boolean; movedTo?: string | undefined; closedPrevious?: string | undefined }>
  | Readonly<{ kind: "failed"; issue: string; error: string }>;
/** The words for a Linear outcome. */
export function outcomeText(outcome: LinearOutcome): string {
  switch (outcome.kind) {
    case "absent": return "Linear isn’t connected here, so no issue was updated. Copy the post’s link into your Sprint Focus issue.";
    case "unconfirmed": return "Buzz couldn’t confirm that the relay received the post, so no issue was updated. Check the post in the channel, then copy its link into your Sprint Focus issue.";
    case "unavailable": return "Couldn’t read Linear (" + outcome.error + "), so no issue was updated. Copy the post’s link into your Sprint Focus issue.";
    case "unmatched": return (outcome.count > 1 ? "Found " + outcome.count + " open Sprint Focus issues for this sprint in Linear"
      : "Couldn’t match a single open Sprint Focus issue for this sprint in Linear") + ", so none was updated. Copy the link manually and tell your reviewer.";
    case "failed": return "Couldn’t update " + outcome.issue + " (" + outcome.error + "). Copy the post’s link into it by hand.";
    case "linked": return (outcome.already ? outcome.issue + " already has this post’s link." : "Linked to " + outcome.issue + ".") +
      (outcome.movedTo ? " Moved it to " + outcome.movedTo + "." : "") + (outcome.closedPrevious ? " Closed " + outcome.closedPrevious + "." : "");
  }
}

/** Linear's part of the form while it is open. */
type LinearState =
  | Readonly<{ state: "absent" }>
  | Readonly<{ state: "loading" }>
  | Readonly<{ state: "failed"; error: string }>
  | Readonly<{ state: "ready"; context: SprintFocusContext }>;

type SprintParts = Readonly<{
  ctx: HostContext;
  dailyChannel: (session?: RelaySession) => HostChannel | null;
  subscribe: (listener: () => void) => () => void;
}>;

/** Opens the Sprint panel beside the standups channel; false where Buzz cannot. */
export function openSprintPanel(ctx: HostContext, channelId: string): boolean {
  try {
    return !!ctx.panels?.requestOpen?.({ target: SPRINT_TARGET, channelId });
  } catch {
    return false;
  }
}

export function createSprintFocus({ ctx, dailyChannel, subscribe }: SprintParts) {
  const React = ctx.react;
  const { createElement: h, useEffect, useRef, useState } = React;
  const conversation = ctx.conversation;

  // Linear's context, shared by the form, the panel and the card ------------------------------------------------------
  type Cached = { bridge: LinearSprintFocusBridge; at: number; result: Promise<SprintFocusContext | undefined>; value?: SprintFocusContext | undefined };
  let cached: Cached | null = null;
  /** The sprints Linear's cycles last said, or none (the fallback cadence then). */
  const known = (): Sprint[] => cached && cached.bridge === sprintBridge() ? cycleSprints(cached.value?.cycles) : [];
  /** Linear's context through its bridge (reused for a minute unless fresh), or undefined without a bridge; rejects on failure. */
  function loadContext(fresh = false): Promise<SprintFocusContext | undefined> {
    const bridge = sprintBridge();
    if (!bridge) return Promise.resolve(undefined);
    if (!fresh && cached && cached.bridge === bridge && Date.now() - cached.at < CONTEXT_FRESH_MS) return cached.result;
    const entry: Cached = { bridge, at: Date.now(), result: Promise.resolve(undefined) };
    entry.result = within(Promise.resolve().then(() => bridge.getMySprintFocusContext()), CONTEXT_TIMEOUT_MS).then((value) => {
      const context = sprintContextFrom(value);
      if (!context) throw new Error("Linear answered something unexpected.");
      entry.value = context;
      return context;
    });
    entry.result.catch(() => { if (cached === entry) cached = null; });
    cached = entry;
    return entry.result;
  }
  const forget = () => { cached = null; };

  // The person's own Sprint Focus posts --------------------------------------------------------------------------------
  // A post is recorded the moment the relay accepts it, as own-posts.ts records a check-in, so the form edits it at once
  // even before a read has it.
  type OwnRecord = Readonly<{ id: string; at: Date; content: string }>;
  const records = new Map<string, OwnRecord[]>();
  const ownKey = (scope: string, dailyId: string) => scope + "\n" + dailyId;
  let ownVersion = 0;
  const ownListeners = new Set<() => void>();
  const subscribeOwn = (listener: () => void) => { ownListeners.add(listener); return () => { ownListeners.delete(listener); }; };
  function record(key: string, post: OwnRecord) {
    records.set(key, [...(records.get(key) ?? []).filter((r) => r.id !== post.id), post]);
    ownVersion++;
    for (const listener of [...ownListeners]) listener();
  }
  /** A channel's root posts with this device's delivered posts over them. */
  function withRecords(key: string, viewer: string, dailyId: string, roots: ReadonlyMap<string, VisibleEvent>): Map<string, VisibleEvent> {
    const merged = new Map(roots);
    for (const own of records.get(key) ?? []) {
      if (!own.id) continue;
      const read = merged.get(own.id);
      merged.set(own.id, read ? { ...read, content: own.content }
        : { id: own.id, pubkey: viewer, kind: 9, created_at: Math.floor(+own.at / 1000), content: own.content, tags: [["h", dailyId]] });
    }
    return merged;
  }
  async function readOwn(session: RelaySession, viewer: string, dailyId: string, key: string, now: Date) {
    const since = Math.floor(+now / 1000) - OWN_READ_DAYS * 86400;
    const events = await session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId], authors: [viewer], since, limit: 200 }], { fresh: true });
    return withRecords(key, viewer, dailyId, rootPosts(events, dailyId, now));
  }

  /** The first line or two of the viewer's focus for the sprint running now (the active focus, else the proposal), or "". */
  async function activeSnippet(session: RelaySession, scope: string, dailyId: string): Promise<string> {
    const viewer = session.viewer;
    if (!viewer) return "";
    const now = new Date();
    const roots = await readOwn(session, viewer, dailyId, ownKey(scope, dailyId), now);
    const sprints = known(), zone = viewerZone(session);
    const mine = sprintPostsBy(roots, [viewer], sprintPhase(now, zone, sprints).current, zone, sprints);
    const best = latestSprintPost(mine, "kickoff", zone) ?? latestSprintPost(mine, "proposal", zone);
    return best ? focusSnippet(best.post.values) : "";
  }

  /** Whether the viewer has posted for the phase's sprint and mode; read only while `enabled`. */
  function useOwnSprintPosted(session: RelaySession, scope: string, dailyId: string, phase: SprintPhase, enabled: boolean): boolean {
    const [roots, setRoots] = useState<ReadonlyMap<string, VisibleEvent> | null>(null);
    React.useSyncExternalStore(subscribeOwn, () => ownVersion);
    const key = ownKey(scope, dailyId);
    useEffect(() => {
      const viewer = session.viewer;
      if (!enabled || !viewer) return;
      let stopped = false;
      const load = () => { readOwn(session, viewer, dailyId, key, new Date()).then((read) => { if (!stopped) setRoots(read); }, () => {}); };
      load();
      let off: (() => void) | undefined;
      try {
        off = session.subscribeIncoming?.((messages) => { if (messages.some((m) => m.channelId === dailyId)) load(); });
      } catch {}
      return () => { stopped = true; off?.(); };
    }, [session, dailyId, key, enabled]);
    const viewer = session.viewer;
    if (!enabled || !viewer) return false;
    const merged = withRecords(key, viewer, dailyId, roots ?? new Map());
    const zone = viewerZone(session);
    return !!latestSprintPost(sprintPostsBy(merged, [viewer], phase.target, zone, known()), phase.mode, zone);
  }

  /** Whether a message is a Sprint Focus post in the standups channel (a root post, not a forward, diff or agent's). */
  function isSprintMessage(message: ClaimedMessage, dailyId = dailyChannel()?.id): boolean {
    if (!dailyId || message.channelId !== dailyId || message.threadRootId || message.replyParentId || message.forward ||
        message.diff || message.agentEnvelope || message.pluginRequest || message.audience === "agents") return false;
    return !!sprintFocusPost(message.content);
  }

  // Controls -------------------------------------------------------------------------------------------------------------
  const readUi = (): unknown => { try { return ctx.reflect?.get?.("ui"); } catch { return undefined; } };
  /** Buzz's button, or a plain one with the form's look. */
  function control(ui: unknown, label: string, onClick: () => void, { disabled = false, primary = false } = {}): ReactNode {
    return hasButton(ui) ? h(ui.Button, { key: label, size: "sm", variant: primary ? "prominent" : "subtle", disabled, onClick }, label)
      : h("button", { key: label, type: "button", className: primary ? "el-primary" : "", disabled, onClick }, label);
  }
  /** A field's text area in Buzz's labelled field, or in a plain label. */
  function textArea(ui: unknown, field: SprintField, value: string, onChange: (value: string) => void,
    { required, disabled, placeholder }: Readonly<{ required: boolean; disabled: boolean; placeholder: string }>): ReactNode {
    const area = h("textarea", { rows: field === "Sprint focus" ? 3 : 2, value, required, disabled, placeholder, "aria-label": field,
      "data-el-sprint-field": field, onChange: (event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value) });
    return hasField(ui) ? h(ui.Field, { key: field, label: field, optional: !required }, area)
      : h("label", { key: field }, field, required ? null : " (optional)", area);
  }
  /** Buzz's switch, or a plain checkbox in its label. */
  function toggle(ui: unknown, label: string, checked: boolean, onChange: (checked: boolean) => void, disabled: boolean): ReactNode {
    return hasSwitch(ui) ? h(ui.Switch, { key: label, label, checked, disabled, onCheckedChange: onChange })
      : h("label", { key: label, className: "el-sprint-check" },
        h("input", { type: "checkbox", checked, disabled, onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.checked) }), label);
  }
  /** Copies text the way Buzz does, else through the browser. */
  async function copyText(value: string) {
    const host: HostServices = ctx.host;
    if (typeof host.writeClipboardText === "function") return host.writeClipboardText(value);
    return navigator.clipboard.writeText(value);
  }

  const PLACEHOLDERS: Readonly<Record<SprintField, string>> = {
    "Last sprint": "What happened with your last focus, in your own words",
    "Sprint focus": "The one or two things you will focus on",
    Why: "Why this matters now",
    Connections: "Who and what this connects to: people, issues, projects",
    "Done looks like": "How you and your reviewer will know it is done",
  };
  /** A date (YYYY-MM-DD) as "Monday, Dec 21". */
  const longDay = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }); };

  /** The Sprint Focus dialog for one standups channel: show() opens it, dialogEl is drawn while it is open. */
  function useSprintDialog({ session, scope, dailyId }: { session: RelaySession; scope: string; dailyId: string }) {
    const key = ownKey(scope, dailyId);
    const channelName = dailyChannel(session)?.name ?? "team-daily";
    const dialog = useRef<HTMLDialogElement>(null);
    const waiting = useRef<AbortController | null>(null);
    useEffect(() => () => waiting.current?.abort(), []);
    const [open, setOpen] = useState(false);
    const [phase, setPhase] = useState<SprintPhase>(() => sprintPhase(new Date(), viewerZone(session), known()));
    // The read of the person's own posts that decides whether posting edits one: until it answers, Post waits; if it
    // fails, Post needs the person's word that there is no earlier post (else a duplicate could go out).
    const [history, setHistory] = useState<"loading" | "ready" | "failed">("ready");
    const [riskAccepted, setRiskAccepted] = useState(false);
    const [values, setValues] = useState<SprintValues>(EMPTY_SPRINT_VALUES);
    const [skipLookBack, setSkip] = useState(false);
    const [closePrevious, setClosePrevious] = useState(false);
    const [linear, setLinear] = useState<LinearState>({ state: "absent" });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [done, setDone] = useState<Readonly<{ url: string; edited: boolean; outcome: LinearOutcome }> | null>(null);
    const [copied, setCopied] = useState("");
    const editing = useRef<{ id: string; at: Date } | undefined>(undefined);
    const touched = useRef(false);
    const opening = useRef(0);
    useEffect(() => { if (open) openModal(dialog.current); }, [open]);

    const context = linear.state === "ready" ? linear.context : undefined;
    const sprints = context ? cycleSprints(context.cycles) : known();
    const cycle = cycleFor(context, phase.target);
    const issue = cycle?.issue ?? null;
    const previous = phase.mode === "kickoff" ? cycleFor(context, sprintBefore(phase.target, sprints))?.issue ?? null : null;
    const state = targetState(phase.mode);
    // Last sprint is required in a proposal unless the person ticks First sprint; it is not asked at kickoff.
    const required = (field: SprintField) => field !== "Last sprint" || (phase.mode === "proposal" && !skipLookBack);
    const incomplete = SPRINT_FIELDS.some((field) => required(field) && !values[field].trim());
    const waitingForHistory = history === "loading" || (history === "failed" && !riskAccepted);

    function update(field: SprintField, value: string) {
      touched.current = true;
      setValues((old) => ({ ...old, [field]: value }));
      setError("");
    }
    function close() {
      if (busy) return;
      dialog.current?.close();
      setOpen(false);
    }

    function show() {
      const now = new Date();
      const bridge = sprintBridge();
      const zone = viewerZone(session);
      setPhase(sprintPhase(now, zone, known()));
      setValues(EMPTY_SPRINT_VALUES); setSkip(false); setClosePrevious(false); setError(""); setDone(null); setCopied("");
      setHistory(session.viewer ? "loading" : "failed"); setRiskAccepted(false);
      setLinear(bridge ? { state: "loading" } : { state: "absent" });
      editing.current = undefined;
      touched.current = false;
      const opened = ++opening.current;
      setOpen(true);
      const viewer = session.viewer;
      const own = viewer ? readOwn(session, viewer, dailyId, key, now).catch(() => null) : Promise.resolve(null);
      const read = bridge ? loadContext() : Promise.resolve(undefined);
      read.then((value) => {
        if (opened !== opening.current || !value) return;
        setLinear({ state: "ready", context: value });
      }, (failure: unknown) => { if (opened === opening.current) setLinear({ state: "failed", error: failureText(failure) }); });
      void Promise.all([own, read.catch(() => undefined)]).then(([roots, value]) => {
        if (opened !== opening.current) return;
        const found = value ? cycleSprints(value.cycles) : known();
        const next = sprintPhase(new Date(), zone, found);
        setPhase(next);
        const before = next.mode === "kickoff" ? cycleFor(value, sprintBefore(next.target, found))?.issue : undefined;
        setClosePrevious(!!before);
        if (!roots || !viewer) { setHistory("failed"); return; }
        const mine = sprintPostsBy(roots, [viewer], next.target, zone, found);
        const same = latestSprintPost(mine, next.mode, zone);
        if (same) editing.current = { id: same.event.id, at: same.at };
        setHistory("ready");
        // A kickoff with no active post yet starts from the person's own proposal for the sprint: their words to adjust.
        const source = same ?? (next.mode === "kickoff" ? latestSprintPost(mine, "proposal", zone) : undefined);
        if (source && !touched.current) setValues(source.post.values);
      });
    }

    async function post() {
      if (busy || incomplete || waitingForHistory) return;
      if (SPRINT_FIELDS.some((field) => repeatsSprintHeading(values[field]))) {
        setError("Remove repeated section headings from your answers.");
        return;
      }
      setBusy(true);
      setError("");
      const mode = phase.mode, target = phase.target;
      const matched = issue, prior = previous, read = linear;
      const answers = mode === "proposal" && skipLookBack ? { ...values, "Last sprint": "" } : values;
      const content = sprintFocusText(answers, mode, target, matched?.identifier);
      const edit = editing.current;
      let id = "";
      let confirmed = false;
      try {
        if (dailyChannel(session)?.id !== dailyId) throw new Error("Channel changed");
        waiting.current = new AbortController();
        let sent: unknown;
        confirmed = await deliver(session.outbox, () => sent = edit ? session.messages.edit(edit.id, content, edit.id)
          : session.messages.send(dailyId, content), waiting.current.signal);
        id = edit ? edit.id : typeof sent === "string" ? sent : "";
        const at = edit ? edit.at : new Date();
        record(key, { id, at, content });
        if (id) editing.current = { id, at };
      } catch {
        // Not confirmed: nothing is written to Linear.
        setError("Couldn’t confirm delivery. Check the channel before retrying. Linear was not changed.");
        setBusy(false);
        return;
      }
      const url = id ? messageLink(dailyId, id) : "";
      const bridge = sprintBridge();
      let outcome: LinearOutcome;
      if (!bridge || read.state === "absent") outcome = { kind: "absent" };
      // Only the relay's own acceptance or echo lets Linear be written: a Buzz whose outbox cannot be followed sent the
      // post, but nothing confirmed it.
      else if (!confirmed) outcome = { kind: "unconfirmed" };
      else if (read.state !== "ready") outcome = { kind: "unavailable", error: read.state === "failed" ? read.error : "Linear was still loading" };
      else if (!matched) outcome = { kind: "unmatched", count: cycleFor(read.context, target)?.ambiguousCount ?? 0 };
      else if (!url) outcome = { kind: "failed", issue: matched.identifier, error: "Buzz gave no link for the post" };
      else {
        try {
          const result = submitResultFrom(await within(Promise.resolve().then(() => bridge.submitSprintFocusLink({
            issueId: matched.id, buzzMessageUrl: url, targetStateName: targetState(mode),
            closePreviousIssueId: mode === "kickoff" && closePrevious && prior ? prior.id : undefined,
          })), SUBMIT_TIMEOUT_MS));
          outcome = result.ok
            ? { kind: "linked", issue: result.issueIdentifier ?? matched.identifier, already: !!result.alreadyLinked, movedTo: result.movedTo, closedPrevious: result.closedPrevious }
            : { kind: "failed", issue: result.issueIdentifier ?? matched.identifier, error: result.error ?? "Linear refused the change" };
        } catch (failure) {
          outcome = { kind: "failed", issue: matched.identifier, error: failureText(failure) };
        }
        forget();
      }
      setDone({ url, edited: !!edit, outcome });
      setBusy(false);
    }

    async function copy(url: string) {
      try {
        await copyText(url);
        setCopied("Link copied.");
      } catch {
        setCopied("Couldn’t copy. Select the link below and copy it.");
      }
    }

    const ui = readUi();
    const canPanel = typeof ctx.panels?.requestOpen === "function";
    const deadline = proposalDeadline(phase.target);
    const banner = "Sprint " + sprintName(phase.target) + (phase.target.number ? " · Cycle " + phase.target.number : "") + " · " +
      (phase.mode === "proposal" ? (phase.today > deadline ? "Late: proposals were due " : "Proposal due ") + longDay(deadline) + ", 23:59 your time"
        : "Active focus");
    const linearLine = linear.state === "absent" ? "Linear isn’t connected here: after posting, copy the post’s link into your Sprint Focus issue."
      : linear.state === "loading" ? "Finding your Sprint Focus issue in Linear…"
      : linear.state === "failed" ? "Couldn’t read Linear (" + linear.error + "). Posting still works; copy the link into your issue afterwards."
      : issue ? issue.identifier + " · " + issue.stateName + (willMove(issue, state) ? " → will move to " + state : "")
      : cycle?.ambiguousCount ? "Found " + cycle.ambiguousCount + " open Sprint Focus issues for this sprint in Linear, so none will be updated."
      : "No open Sprint Focus issue for this sprint in Linear, so none will be updated.";

    function formView(): ReactNode[] {
      return [
        h("small", { key: "channel" }, "# " + channelName),
        h("h2", { key: "title" }, phase.mode === "proposal" ? "Sprint focus proposal" : "Sprint focus"),
        h("p", { key: "banner", className: "el-sprint-banner" }, banner),
        h("p", { key: "linear", className: "el-sprint-linear", "data-el-sprint-linear": linear.state, role: "status" }, linearLine),
        phase.mode === "kickoff" && issue?.reviewerOutcome
          ? h("p", { key: "reviewer", className: "el-sprint-note" }, "Reviewer adjusted your focus — review " + issue.identifier + " before posting.") : null,
        h("small", { key: "hint" }, "Write in your own words. Issue links are optional."),
        phase.mode === "proposal" ? toggle(ui, "First sprint — skip look-back", skipLookBack, (checked) => { setSkip(checked); setError(""); }, busy) : null,
        ...SPRINT_FIELDS.flatMap((field) => field === "Last sprint" && (phase.mode !== "proposal" || skipLookBack) ? []
          : [textArea(ui, field, values[field], (value) => update(field, value), { required: required(field), disabled: busy, placeholder: PLACEHOLDERS[field] })]),
        phase.mode === "kickoff" && previous
          ? toggle(ui, "Also close previous sprint’s Linear issue (" + previous.identifier + ")", closePrevious, setClosePrevious, busy) : null,
        history === "failed" ? h("p", { key: "history", className: "el-sprint-note", role: "alert" },
          "Couldn’t read your earlier posts, so posting could duplicate a sprint focus you already posted. Check the channel first.") : null,
        history === "failed" ? toggle(ui, "Post anyway: I checked and have no earlier post for this sprint", riskAccepted, setRiskAccepted, busy) : null,
        error ? h("p", { key: "error", role: "alert" }, error) : null,
        h("footer", { key: "footer" }, control(ui, "Cancel", close, { disabled: busy }),
          control(ui, busy ? "Posting…" : history === "loading" ? "Checking your earlier posts…"
            : (editing.current ? "Update in " : "Post to ") + channelName, () => { void post(); },
            { disabled: busy || incomplete || waitingForHistory, primary: true })),
      ];
    }
    function doneView(result: NonNullable<typeof done>): ReactNode[] {
      const quiet = result.outcome.kind === "linked";
      return [
        h("small", { key: "channel" }, "# " + channelName),
        h("h2", { key: "title" }, result.edited ? "Sprint focus updated" : "Sprint focus posted"),
        h("p", { key: "posted", className: "el-sprint-banner" }, (result.edited ? "Updated in #" : "Posted to #") + channelName + "."),
        h("p", { key: "outcome", className: quiet ? "el-sprint-linear" : "el-sprint-note", role: "status", "data-el-sprint-outcome": result.outcome.kind },
          outcomeText(result.outcome)),
        result.url ? h("code", { key: "url", className: "el-sprint-url" }, result.url) : null,
        copied ? h("p", { key: "copied", className: "el-sprint-linear", role: "status" }, copied) : null,
        h("footer", { key: "footer" },
          result.url ? control(ui, "Copy Buzz post link", () => { void copy(result.url); }) : null,
          canPanel ? control(ui, "See team sprint focus", () => { openSprintPanel(ctx, dailyId); close(); }) : null,
          control(ui, "Done", close, { primary: true })),
      ];
    }

    const dialogEl = open ? h("dialog", {
      ref: dialog, className: "el-checkin el-sprint-dialog", "aria-label": "Sprint focus", "data-el-standups": "", "data-el-plugin": "standups",
      onClose: () => { if (!busy) setOpen(false); },
      onCancel: (event: SyntheticEvent<HTMLDialogElement>) => { if (busy) event.preventDefault(); },
      onKeyDown: (event: KeyboardEvent<HTMLDialogElement>) => event.stopPropagation(),
    }, ...(done ? doneView(done) : formView())) : null;
    return { show, busy, dialogEl, phase };
  }

  /** A Sprint Focus post drawn as a card: its sprint and mode, its issue, and each answer under its caption. */
  function SprintCard({ message, open }: { message: SprintMessage; open?: ((target: string) => boolean) | undefined }) {
    const teamSlot: unknown = React.useSyncExternalStore(subscribe, () => window[TEAM_KEYS_KEY]);
    const teams = React.useMemo(() => teamKeysFrom(teamSlot), [teamSlot]);
    const post = sprintFocusPost(message.content);
    if (!post) return message.content;
    const at = typeof message.createdAt === "number" ? new Date(message.createdAt * 1000) : undefined;
    const sprint = at ? sprintOfPost(post, at, undefined, known()) : undefined;
    const mode = at && sprint ? modeAt(at, sprint) : undefined;
    const url = post.issueKey && teams?.teams.has(post.issueKey.split("-")[0]) ? linearIssueUrl(teams.workspace, post.issueKey) : undefined;
    const skip = new Set(post.issueKey ? [post.issueKey] : []);
    return h("div", { className: "el-daily el-sprint-card", "data-el-standups": "", "data-el-plugin": "standups" },
      h("article", { "aria-label": "Sprint focus" },
        h("header", { className: "el-sprint-head" },
          h("strong", null, "Sprint focus"),
          post.dates || sprint ? h("span", { className: "el-sprint-dates" }, post.dates || (sprint ? sprintName(sprint) : "")) : null,
          mode ? h("span", { className: "el-sprint-badge", "data-el-sprint-mode": mode }, mode === "proposal" ? "Proposal" : "Active focus") : null,
          post.issueKey ? url
            ? h("a", { className: "el-sprint-issue", href: url, target: "_blank", rel: "noopener noreferrer",
              onClick: (event: MouseEvent<HTMLAnchorElement>) => { if (!event.metaKey && !event.ctrlKey && open?.(url)) event.preventDefault(); } }, post.issueKey)
            : h("span", { className: "el-sprint-issue" }, post.issueKey) : null),
        h("section", null, SPRINT_FIELDS.filter((field) => post.values[field]).map((field) => {
          const content = shortenLinks(post.values[field].replace(/^• +/gm, "- "), teams && { ...teams, skip });
          return h("div", { key: field }, h("strong", { className: "el-caption" }, field),
            conversation.ui?.Markdown ? h(conversation.ui.Markdown, { content, openLink: open })
              : h("div", { style: { whiteSpace: "pre-wrap" } }, content));
        }))));
  }

  return { useSprintDialog, useOwnSprintPosted, activeSnippet, isSprintMessage, SprintCard, loadContext, known };
}

export type SprintFocus = ReturnType<typeof createSprintFocus>;
