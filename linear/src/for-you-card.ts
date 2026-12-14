// "For you": the viewer's assigned issues that changed since they last caught up. One store for Buzz's sidebar card
// and the in-page fallback. The Linear page feeds it the assigned issues it loads; the card loads them itself when the
// page is not open (every 5 minutes while shown). `baseline` is every assigned issue's status when the person caught
// up (caughtUpStates), so a row can say whether its issue is new, moved or otherwise updated.
import type { SettingsCard } from "@buzz/author";
import type { ComponentType, CSSProperties, HTMLAttributes, ReactNode } from "react";
import { readAgentConfirm, writeAgentConfirm } from "./agent-prefs";
import { linearQuery } from "./client";
import type { Controls } from "./controls";
import { useKey } from "./credentials";
import type { CaughtUpStates, ForYouChange } from "./for-you";
import { CAUGHT_UP_STATES_STORAGE, caughtUpStates, changedSince, FOR_YOU_LIMIT, FOR_YOU_REFRESH_MS, forYouAge, forYouChange, forYouChangeText, forYouSummary, isCaughtUpStates, LAST_SEEN_STORAGE, PAGE_ID, PLUGIN_ID, SIDEBAR_STORAGE } from "./for-you";
import { hasRegister, hasRegisterCard } from "./host-ui";
import { formatSpan } from "./journey";
import { QUERIES } from "./queries";
import type { QuietChannelRow, QuietChannels } from "./quiet-channels";
import { agentBetaPerson, relaySnapshot } from "./relay";
import type { LinearRuntime } from "./runtime";
import type { SprintStore } from "./sprint";
import type { PluginSwitchProps, PluginTarget, SidebarCardBodyProps, SidebarSectionRow } from "./standard/host";
import { fieldOf } from "./standard/json";
import { readStored, readStoredJson, writeStored } from "./standard/storage";
import { styles } from "./styles";
import type { Issue } from "./types";
import { errorText } from "./standard/errors";

/** The For you store, shared by the sidebar card and the page: the assigned issues (null until read), when the person
 * last caught up and the states then, the last read's error, and a version for useSyncExternalStore. */
type ForYouStore = { issues: Issue[] | null; lastSeen: string; baseline: CaughtUpStates | null; error: string; version: number };
/** A row of the For you section on hosts without sidebar cards: an issue's, or the "N more in Linear" row. */
type ForYouRow = SidebarSectionRow & { issue?: Issue; sprint?: true };

// "" when none is stored: its one caller replaces any empty value at once, as it replaced null.
const readLastSeen = (): string => readStored(LAST_SEEN_STORAGE) ?? "";
// Without storage the summary works for this visit.
const writeLastSeen = (value: string) => { writeStored(LAST_SEEN_STORAGE, value); };
function readCaughtUpStates() {
  const value = readStoredJson(CAUGHT_UP_STATES_STORAGE);
  return isCaughtUpStates(value) ? value : null;
}
// Without storage, changes then read "updated".
const writeCaughtUpStates = (value: CaughtUpStates) => { writeStored(CAUGHT_UP_STATES_STORAGE, JSON.stringify(value)); };

/** Opens the issue in the side panel beside the Linear page (see LinearPage). */
const forYouDestination = (issue: Issue): PluginTarget => ({ version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID, params: { issue: issue.identifier, in: "panel" } });
/** The Linear page itself: the key form, and every assigned issue. */
const linearPageDestination: PluginTarget = { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID };
/** The Sprint tab, which the sprint reminder opens (links.ts, linearSprintRoute). */
const sprintDestination: PluginTarget = { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID, params: { view: "sprint" } };
/** The reminder for someone on a sprint track whose sprint for this week is not in Linear yet (sprint.ts). */
export const SPRINT_REMINDER = "Your sprint for this week isn’t set";
const forYouAgo = (issue: { updatedAt: string }) => { const age = forYouAge(issue.updatedAt); return age === "now" ? "just now" : `${age} ago`; };
/** The full story of a row, for its tooltip: "GRO-1449 Confirm … / Moved Backlog → In Progress · 58m ago". */
const forYouTooltip = (issue: Issue, change: ForYouChange) => `${issue.identifier} ${issue.title}\n${forYouChangeText(issue, change)} · ${forYouAgo(issue)}`;

// ---- The "Linear · For you" sidebar card ----
// Buzz (upstream src/features/channel-navigation/SidebarCard.tsx) draws the frame: title, icon,
// collapse and header actions, and hands the body its own sidebar Row ({ label, icon?, trailing?,
// destination }). A Row's label is one ellipsised line and its trailing text wraps once the card is
// narrow (Channels.module.css .contributionMetadata), so a row keeps its trailing text to the age,
// shows the status as its icon and leaves the title the rest of the line; the identifier and what
// changed are in its tooltip and the summary line.

/** Text colour of a workflow state's glyph, by Linear state type, from Buzz's own tokens. */
const STATE_TONE: Record<string, string> = {
  triage: "var(--orange-11, var(--text-metadata))",
  started: "var(--amber-11, #efc078)",
  completed: "var(--accent-11, var(--text-metadata))",
  canceled: "var(--neutral-10, var(--text-metadata))",
};
/**
 * Quiet card text, set like Buzz's own card notices (.contributionFeedback: body-sm) in the metadata
 * colour, and inset to start where a Row's icon starts (SidebarFrame.module.css row padding).
 */
const quietStyle: CSSProperties = {
  margin: 0,
  padding: "var(--space-1, 4px) var(--sidebar-row-inset, var(--space-3, 12px)) var(--space-1, 4px) calc(var(--space-2, 8px) + var(--space-half, 2px) - var(--channel-row-fill-start, 0px))",
  marginInlineStart: "var(--channel-row-fill-start, 0px)",
  color: "var(--text-metadata)",
  fontSize: "var(--text-body-sm, 0.8125rem)",
  lineHeight: "var(--text-body-sm--line-height, 1.25rem)",
  letterSpacing: "var(--text-body-sm--letter-spacing, normal)",
};
/** The summary above the rows is metadata, set in Buzz's caption size so it stays one quiet line. */
const summaryStyle: CSSProperties = {
  ...quietStyle,
  fontSize: "var(--text-caption, 0.75rem)",
  lineHeight: "var(--text-caption--line-height, 1rem)",
  letterSpacing: "var(--text-caption--letter-spacing, normal)",
};

/** The For you store, read from this device's storage now (the first visit records its baseline), and its views. */
export function createForYou(rt: LinearRuntime, { stateGlyph }: Controls, sprint: SprintStore) {
  const { React, h } = rt;
  const { useEffect } = React;
  const forYou: ForYouStore = { issues: null, lastSeen: readLastSeen(), baseline: readCaughtUpStates(), error: "", version: 0 };
  // The first visit records a baseline; changes show from the next visit on. Its statuses are the
  // first issues loaded.
  let forYouFirstVisit = false;
  if (!forYou.lastSeen) { forYou.lastSeen = new Date().toISOString(); writeLastSeen(forYou.lastSeen); forYouFirstVisit = true; }
  const forYouListeners = new Set<() => void>();
  const subscribeForYou = (listener: () => void) => { forYouListeners.add(listener); return () => forYouListeners.delete(listener); };
  const forYouVersion = () => forYou.version;
  const setForYou = (patch: Partial<ForYouStore>) => {
    Object.assign(forYou, patch);
    if (forYouFirstVisit && patch.issues) {
      forYouFirstVisit = false;
      forYou.baseline = caughtUpStates(patch.issues, forYou.lastSeen);
      writeCaughtUpStates(forYou.baseline);
    }
    forYou.version += 1;
    for (const listener of [...forYouListeners]) { try { listener(); } catch { /* one listener must not stop the rest */ } }
  };
  const forYouChanged = () => changedSince(forYou.issues ?? [], forYou.lastSeen);
  let forYouLoading: Promise<void> | null = null;
  function loadForYou() {
    const key = rt.auth.key;
    if (!key || forYouLoading) return forYouLoading;
    forYouLoading = linearQuery(rt.queryHost, key, QUERIES.assigned, { filter: { state: { type: { nin: ["completed", "canceled"] } } }, after: null })
      .then((data) => setForYou({ issues: data.viewer.assignedIssues.nodes ?? [], error: "" }))
      .catch((error: unknown) => setForYou({ error: errorText(error) }))
      .finally(() => { forYouLoading = null; });
    return forYouLoading;
  }
  function caughtUp() {
    const now = new Date().toISOString();
    writeLastSeen(now);
    // Without loaded issues there is nothing to compare against: changes then read "updated".
    const baseline = forYou.issues ? caughtUpStates(forYou.issues, now) : null;
    if (baseline) writeCaughtUpStates(baseline);
    forYouFirstVisit = false;
    setForYou({ lastSeen: now, baseline });
  }
  /** The changed issues, newest first, each with what changed (forYouChange). */
  const forYouChanges = () => forYouChanged().map((issue) => ({ issue, change: forYouChange(issue, forYou.baseline, forYou.lastSeen) }));

  /** A Row's leading icon slot, the size of Buzz's own sidebar icons (.sidebarIcon, 1.125rem). */
  const rowIconSlot = (children: ReactNode, props: HTMLAttributes<HTMLSpanElement> = {}) => h("span", {
    ...props,
    style: { display: "inline-grid", placeItems: "center", width: "1.125rem", height: "1.125rem", flex: "0 0 1.125rem", ...props.style },
  }, children);
  /** The issue's status as Linear draws it, named for assistive technology. */
  const forYouStateIcon = (issue: Issue) => rowIconSlot(
    stateGlyph(issue.state?.type, { width: "0.875rem", height: "0.875rem" }),
    { role: "img", "aria-label": issue.state?.name || "No status", style: { color: STATE_TONE[issue.state?.type] ?? "var(--icon-subtle, var(--text-metadata))" } },
  );
  /** Linear's mark, 1em: the card's title icon and the icon of a row that opens the Linear page. */
  const linearMark = () => h("svg", { viewBox: "0 0 24 24", width: "1em", height: "1em", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
    h("circle", { cx: 12, cy: 12, r: 9 }), h("path", { d: "m6 15 9-9M8 18 10-10M5 11l6-6" }));

  /** The body of the "Linear · For you" card in Buzz's sidebar; Buzz draws the title, collapse and Mark all as seen. */
  function ForYouCard({ Row }: SidebarCardBodyProps) {
    React.useSyncExternalStore(sprint.subscribe, sprint.version, sprint.version);
    const key = useKey(rt);
    useEffect(() => {
      if (!key) return undefined;
      void sprint.load();
      const timer = setInterval(() => void sprint.load(true), FOR_YOU_REFRESH_MS);
      return () => clearInterval(timer);
    }, [key]);
    // Above the changes, until this week's sprint is saved.
    const reminder = key && sprint.unset()
      ? h(Row, { key: "sprint", label: SPRINT_REMINDER, icon: rowIconSlot(linearMark(), { "aria-hidden": "true" }), destination: sprintDestination })
      : null;
    return h(React.Fragment, null, reminder, h(ForYouChanges, { Row }));
  }

  /** The card's changed issues, or what keeps them from showing. */
  function ForYouChanges({ Row }: SidebarCardBodyProps) {
    React.useSyncExternalStore(subscribeForYou, forYouVersion, forYouVersion);
    const key = useKey(rt);
    useEffect(() => {
      if (!key) return undefined;
      if (forYou.issues === null) void loadForYou();
      const timer = setInterval(() => void loadForYou(), FOR_YOU_REFRESH_MS);
      return () => clearInterval(timer);
    }, [key]);
    const quiet = (text: string, role?: string) => h("p", { role, style: quietStyle }, text);
    // A row that opens the Linear page: its mark when it is the card's action, an empty icon slot when
    // it continues the issue rows, so its label lines up with their titles.
    const openLinear = (label: string, icon: ReactNode = linearMark()) =>
      h(Row, { key: "open-linear", label, icon: rowIconSlot(icon, { "aria-hidden": "true" }), destination: linearPageDestination });
    if (!key) {
      return h(React.Fragment, null,
        quiet("Connect Linear to see what changes on your issues."),
        openLinear("Add your Linear key"));
    }
    if (forYou.issues === null) {
      if (!forYou.error) return quiet("Loading your issues…", "status");
      return h(React.Fragment, null, quiet(forYou.error, "alert"), openLinear("Open Linear"));
    }
    const changes = forYouChanges();
    if (!changes.length) return quiet("You’re all caught up.", "status");
    const shown = changes.slice(0, FOR_YOU_LIMIT);
    const hidden = changes.length - shown.length;
    return h(React.Fragment, null,
      h("p", { style: summaryStyle, title: `Since you last caught up, ${forYouAgo({ updatedAt: forYou.lastSeen })}` },
        forYouSummary(changes.map(({ change }) => change))),
      shown.map(({ issue, change }) => h("div", { key: issue.id, title: forYouTooltip(issue, change) },
        h(Row, { label: issue.title || issue.identifier, icon: forYouStateIcon(issue), trailing: forYouAge(issue.updatedAt), destination: forYouDestination(issue) }))),
      hidden > 0 && openLinear(`${hidden} more in Linear`, null));
  }

  // "Linear · For you" in Buzz's sidebar (optional sidebarSections service). registerCard gives the body
  // Buzz's own Row; older hosts get the rows shorthand. Buzz draws the title, icon, collapse and the
  // Mark all as seen header action. Without the service, sidebarCards stays false and the Linear page
  // shows the fallback section on top of the list.
  let sidebarCards = false;
  const checkIcon = () => h("svg", { viewBox: "0 0 16 16", width: 16, height: 16, "aria-hidden": "true", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" },
    h("path", { d: "M3 8.5l3 3 7-7" }));
  /**
   * The card's title icon, marked up like Buzz's own section icons (SidebarGroupIcon: a 1rem
   * span[data-sidebar-group-icon]): Buzz's header rule for that attribute gives it the same slot and
   * gap before the title as every other card. A bare image has neither.
   */
  const forYouHeaderIcon = () => h("span", {
    "data-sidebar-group-icon": "", "aria-hidden": "true",
    style: { position: "relative", display: "inline-grid", height: "1rem", flex: "0 0 auto", placeItems: "center", lineHeight: 1 },
  }, linearMark());

  let showSidebar = readStoredJson(SIDEBAR_STORAGE) !== false;
  let hostCanSidebar = false;
  let syncSidebarRegistration = () => {};

  function setShowSidebar(next: boolean) {
    if (next === showSidebar) return;
    showSidebar = next;
    writeStored(SIDEBAR_STORAGE, JSON.stringify(next));
    sidebarCards = hostCanSidebar && showSidebar;
    syncSidebarRegistration();
    setForYou({});
  }

  function registerOnSections(sections: unknown): boolean {
    const title = "Linear · For you";
    const icon = forYouHeaderIcon();
    const actions = [{ id: "got-it", label: "Mark all as seen", icon: checkIcon(), onSelect: caughtUp }];
    try {
      if (hasRegisterCard(sections)) {
        sections.registerCard({ id: "linear-for-you", title, icon, actions, component: ForYouCard });
        return true;
      }
      if (hasRegister<ForYouRow>(sections)) {
        let rows: ForYouRow[] = [];
        let rowsVersion = "";
        sections.register({
          version: 1, id: "linear-for-you", title, icon, actions,
          rows: {
            snapshot() {
              if (rowsVersion !== `${forYou.version}:${sprint.version()}`) {
                rowsVersion = `${forYou.version}:${sprint.version()}`;
                const changes = forYouChanges();
                const reminder: ForYouRow[] = sprint.unset() ? [{ id: "sprint", label: SPRINT_REMINDER, icon: rowIconSlot(linearMark(), { "aria-hidden": "true" }), sprint: true }] : [];
                rows = [...reminder, ...changes.slice(0, FOR_YOU_LIMIT).map(({ issue }) => ({
                  id: issue.id, label: issue.title || issue.identifier, icon: forYouStateIcon(issue), status: forYouAge(issue.updatedAt), issue,
                }))];
                if (changes.length > FOR_YOU_LIMIT) rows.push({ id: "more", label: `${changes.length - FOR_YOU_LIMIT} more in Linear`, icon: rowIconSlot(null, { "aria-hidden": "true" }) });
              }
              return rows;
            },
            subscribe(listener: () => void) {
              if (forYou.issues === null) void loadForYou();
              void sprint.load();
              const timer = setInterval(() => { void loadForYou(); void sprint.load(true); }, FOR_YOU_REFRESH_MS);
              const off = subscribeForYou(listener);
              const offSprint = sprint.subscribe(listener);
              return () => { clearInterval(timer); off(); offSprint(); };
            },
          },
          select: (row: ForYouRow) => (row.issue ? forYouDestination(row.issue) : row.sprint ? sprintDestination : linearPageDestination),
        });
        return true;
      }
    } catch (error) {
      console.warn("[enrichlayer.linear] Buzz refused the For you sidebar card; showing it on the Linear page instead.", error);
    }
    return false;
  }

  function registerForYouCard() {
    let initialSections: unknown;
    try { initialSections = rt.ctx.reflect?.get?.("sidebarSections"); } catch { initialSections = undefined; }
    hostCanSidebar = hasRegisterCard(initialSections) || hasRegister<ForYouRow>(initialSections);
    if (!hostCanSidebar) return;

    if (typeof rt.ctx.plugin !== "function") {
      let registered = false;
      syncSidebarRegistration = () => {
        if (!registered && showSidebar) {
          registered = registerOnSections(initialSections);
          sidebarCards = registered;
        }
      };
      syncSidebarRegistration();
      return;
    }

    sidebarCards = showSidebar;
    let child: Readonly<{ dispose: () => unknown; await?: () => unknown }> | null = null;
    let chain = Promise.resolve();
    let stopped = false;

    syncSidebarRegistration = () => {
      chain = chain.then(async () => {
        const want = !stopped && showSidebar;
        if (!want && child) {
          const prev = child;
          child = null;
          try { await prev.dispose(); } catch {}
        } else if (want && !child) {
          try {
            let ok = false;
            child = rt.ctx.plugin((subCtx) => {
              ok = registerOnSections(subCtx.reflect?.get?.("sidebarSections"));
            });
            await child.await?.();
            if (!ok) {
              sidebarCards = false;
              setForYou({});
            }
          } catch {
            child = null;
            sidebarCards = false;
            setForYou({});
          }
        }
      });
    };

    syncSidebarRegistration();
    rt.ctx.effect?.(() => () => {
      stopped = true;
      syncSidebarRegistration();
    });
  }

  function registerLinearSettings(ctx: LinearRuntime["ctx"], quiet?: QuietChannels) {
    let cards: LinearRuntime["ctx"]["settingsCards"] | undefined;
    try { cards = ctx.settingsCards; } catch { cards = undefined; }
    if (typeof cards?.register !== "function") return;

    function LinearSettingsIcon(props: Record<string, unknown> = {}) {
      const size = typeof props.size === "number" ? props.size : 20;
      const strokeWidth = typeof props.strokeWidth === "number" ? props.strokeWidth : 2;
      return h("svg", {
        ...props,
        viewBox: "0 0 24 24",
        width: size,
        height: size,
        fill: "none",
        stroke: "currentColor",
        strokeWidth,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true,
        focusable: false,
      }, h("circle", { cx: 12, cy: 12, r: 9 }), h("path", { d: "m6 15 9-9M8 18 10-10M5 11l6-6" }));
    }

    const hasSwitch = (ui: unknown): ui is Readonly<{ Switch: ComponentType<PluginSwitchProps> }> =>
      typeof fieldOf(ui, "Switch") === "function";

    const teamDefaultHint = (row: QuietChannelRow): string | null => {
      if (!row.teamDefault) return null;
      return row.chosen ? "Team default: no previews" : "Quiet by team default";
    };

    function LinearSettingsCard() {
      React.useSyncExternalStore(subscribeForYou, forYouVersion, forYouVersion);
      const [, setQuietTick] = React.useState(0);
      const prefix = React.useId();
      React.useEffect(() => quiet ? quiet.subscribe(() => setQuietTick((n) => n + 1)) : undefined, []);
      React.useEffect(() => { quiet?.loadChannels(); }, []);
      let ui: unknown;
      try { ui = rt.ctx.reflect?.get?.("ui"); } catch { ui = undefined; }
      if (!hasSwitch(ui)) {
        return h("p", { "data-el-linear-settings": "", style: styles.meta },
          `Linear · For you sidebar widget: ${showSidebar ? "Shown" : "Hidden"}.`);
      }
      const Switch = ui.Switch;
      const view = quiet?.settingsView();
      const person = agentBetaPerson(relaySnapshot(rt.ctx));
      const note = (text: string) => h("p", { className: "el-linear-quiet-note" }, text);
      return h("div", {
        "data-el-linear-settings": "",
        style: { display: "grid", gap: "var(--space-4, 1rem)" },
      },
        h("div", { style: { display: "grid", gap: "var(--space-2, 0.5rem)" } },
          h(Switch, {
            label: "Show 'Linear · For you' widget in left sidebar",
            checked: showSidebar,
            onCheckedChange: (checked) => setShowSidebar(checked),
          }),
          h("p", { style: { ...styles.meta, margin: 0 } },
            "When turned off, changed assigned issues appear at the top of the Linear page instead of in Buzz's left sidebar.")),
        person && h("div", { style: { display: "grid", gap: "var(--space-2, 0.5rem)" } },
          h(Switch, {
            label: "Ask before my agent changes Linear",
            checked: readAgentConfirm(globalThis.localStorage, person),
            onCheckedChange: (checked) => { writeAgentConfirm(globalThis.localStorage, person, checked); setQuietTick((n) => n + 1); },
          }),
          h("p", { style: { ...styles.meta, margin: 0 } },
            "With Ask agent on, your agent changes Linear directly unless this is on; then you Allow each change first.")),
        view && h("section", { className: "el-linear-quiet-settings", "aria-label": "Channels without issue previews" },
          h("p", { className: "el-linear-quiet-intro" },
            "No Linear issue preview cards in the channels switched on here, for you on this device. Issue key links still open in Linear."),
          view.kind === "offline" ? note("Your channels show here once Buzz is connected to this community.")
            : view.kind === "loading" ? note("Loading channels…")
              : !view.rows.length ? note("No channels yet.")
                : h("div", { className: "el-linear-quiet-group" },
                    view.rows.map((row) => {
                      const rowId = `${prefix}-${row.id}`;
                      const hint = teamDefaultHint(row);
                      return h("div", { key: row.id, className: "el-linear-quiet-row", "data-channel": row.id },
                        h("span", { className: "el-linear-quiet-text" },
                          h("label", { className: "el-linear-quiet-name", htmlFor: rowId, dir: "auto" }, row.name),
                          hint && h("span", { className: "el-linear-quiet-hint" }, hint)),
                        h(Switch, {
                          id: rowId,
                          "aria-label": "No issue previews in " + row.name,
                          checked: row.quiet,
                          onCheckedChange: (checked) => quiet?.choose(view.scope, row.id, checked),
                        }));
                    }))));
    }

    try {
      cards.register({
        id: "linear",
        title: "Linear",
        icon: (LinearSettingsIcon as ComponentType) as unknown as SettingsCard["icon"],
        group: "Plugins",
        component: LinearSettingsCard,
      });
    } catch {}
  }

  /**
   * Fallback for hosts without sidebar cards: one simple section on top of the list, with every changed
   * issue and Mark all as seen, or one quiet line when nothing changed.
   */
  function SinceLastLooked({ onOpen }: { onOpen: (issue: Issue, element: HTMLElement) => void }) {
    React.useSyncExternalStore(subscribeForYou, forYouVersion, forYouVersion);
    const changes = forYouChanges();
    if (!changes.length) return h("p", { className: "el-since el-since-quiet", style: styles.meta }, "You’re all caught up.");
    return h("section", { className: "el-since", "aria-label": "Since you last caught up" },
      h("div", { className: "el-since-head" },
        h("h2", null, "Since you last caught up", " ", h("span", { className: "el-count" }, changes.length)),
        h("span", { style: styles.meta }, `${formatSpan(Date.now() - Date.parse(forYou.lastSeen))} ago · ${forYouSummary(changes.map(({ change }) => change))}`),
        h("button", { type: "button", style: styles.button, onClick: caughtUp }, "Mark all as seen")),
      h("ul", null, changes.map(({ issue, change }) => h("li", { key: issue.id },
        h("span", { className: "el-issue-id" }, issue.identifier),
        h("span", { className: "el-since-title" }, issue.title, h("span", { style: styles.subtle }, ` · ${forYouChangeText(issue, change)} · ${forYouAgo(issue)}`)),
        h("button", { type: "button", style: styles.button, "aria-label": `Open ${issue.identifier}`, onClick: (event) => onOpen(issue, event.currentTarget) }, "Open")))));
  }

  const useSidebarCards = () => React.useSyncExternalStore(subscribeForYou, () => sidebarCards, () => sidebarCards);
  const useShowSidebarPref = () => React.useSyncExternalStore(subscribeForYou, () => showSidebar, () => showSidebar);

  return {
    setForYou,
    registerForYouCard,
    registerLinearSettings,
    SinceLastLooked,
    hasSidebarCards: () => sidebarCards,
    canSidebarCards: () => hostCanSidebar,
    useSidebarCards,
    useShowSidebarPref,
    setShowSidebar,
  };
}
