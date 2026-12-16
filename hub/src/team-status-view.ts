// Team status: who on the team is set up, from the reports every EL Hub publishes (see status-report.ts).
import type { FunctionComponent, ComponentType, ReactNode } from "react";
import type { ReadFilter, RelayFilter } from "./report";
import type { HubApp } from "./runtime";
import type { DecoratedRow, LoadedTeam } from "./team-status";
import type { RelayEvent, RelaySession } from "./types";
import type { JsonObject } from "./standard/json";
import { button } from "./controls";
import { errText } from "./diagnostics";
import { ageText } from "./format";
import { LINEAR_COLUMN_NOTE, linearCell } from "./linear";
import { MOBILE_COLUMN_NOTE } from "./mobile";
import { AGENT_PROFILE_KIND, CHANNEL_MEMBERS_KIND, MANAGED_AGENT_KIND, NOT_PEOPLE_D, PROFILE_KIND, hasOwnerAttestation } from "./people";
import { loadTeam, publishNotPeople, readConfirmed } from "./report";
import { STATUS_MESSAGE_KIND, findStatusChannel, isStatusMessage, statusChannels, statusChannelReporting } from "./status-channel";
import type { StatusChannelQueries } from "./status-channel";
import { ARCHIVED_KIND, ROSTER_KIND, STATUS_D, STATUS_KIND, isHex } from "./status-report";
import { applyStatusEvents, hideAgentsChange, lastUpdateCell, mergeTeamRows, notPeopleChange, teamStatusModel } from "./team-status";

/** One Team status row's props (TeamRow). */
interface TeamRowProps {
  row: DecoratedRow;
  session: RelaySession | undefined;
  minute: number;
  expanded: boolean;
  onToggle: (pubkey: string) => void;
}

/** Team status's view: the loaded team (or why it failed), and whether a load is running. */
type TeamView = Partial<Omit<LoadedTeam, "error">> & { loading: boolean; error?: string; refreshError?: string };

/** A person's picture or initial: 32px in the agents panel, 24px (small) in a row. */
const avatarStyle = { width: 32, height: 32, borderRadius: "50%", flex: "0 0 32px", objectFit: "cover", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "var(--affordance-subtle, #f5f5f6)", color: "var(--text-subtle, #525252)", fontSize: "var(--text-caption, .75rem)", fontWeight: 500 };
const smallAvatarStyle = { ...avatarStyle, width: 24, height: 24, flex: "0 0 24px", fontSize: "var(--text-caption, .75rem)" };

// Where Buzz has no channel list: the same values on every call (useSyncExternalStore).
const noSubscribe = () => () => {};
const EMPTY_CHANNELS: ReturnType<NonNullable<StatusChannelQueries["list"]>> = Object.freeze({ channels: Object.freeze([]) });
const emptyChannels = () => EMPTY_CHANNELS;

export function createTeamStatus({ hub, buzz }: HubApp) {
  const { React, h, validRows } = hub;
  function Avatar({ row, session, small = false }: { row: Readonly<{ name: string; picture?: string }>; session: RelaySession | undefined; small?: boolean }) {
    const style = small ? smallAvatarStyle : avatarStyle;
    let src: string | undefined;
    if (row.picture) {
      try { const m = session?.media?.(row.picture, "small"); src = typeof m === "string" && m ? m : row.picture; } catch { src = row.picture; }
    }
    return src
      ? h("img", { src, alt: "", style, referrerPolicy: "no-referrer" })
      : h("span", { "aria-hidden": "true", style }, row.name.slice(0, 1).toUpperCase());
  }

  /**
   * A quiet glyph for the narrow layout's collapsed row: { kind: "mobile" | "linear", tone: "on" | "warning" | "unknown" }.
   * Its text alternative and tooltip say what the expanded cell says ("Mobile: Yes", "Linear: Check failing").
   */
  function TeamIndicator({ kind, cell, tone }: { kind: "mobile" | "linear"; cell: Readonly<{ known: boolean; text: string; title: string }>; tone: string }) {
    const label = `${kind === "mobile" ? "Mobile" : "Linear"}: ${cell.known ? cell.text : "unknown"}`;
    return h("span", { role: "img", "aria-label": label, title: `${label}. ${cell.title}`, "data-el-indicator": kind, "data-el-indicator-tone": tone });
  }
  const linearTone = (cell: ReturnType<typeof linearCell>) => (cell.state === "connected" ? "on" : cell.known ? "warning" : "unknown");

  /**
   * One Team status row. Memoized on the row object, the minute and whether it is expanded, so unchanged rows
   * are not re-rendered. One line per person in both layouts. The Name cell is a toggle: in the wide table it
   * shows Details whole; in the narrow list it is the row itself (avatar, name, status chip, Mobile and Linear
   * glyphs, last update) and shows Mobile, Linear and Details under it.
   */
  const memo: <P extends object>(component: FunctionComponent<P>, same: (a: Readonly<P>, b: Readonly<P>) => boolean) => ComponentType<P> =
    typeof React.memo === "function" ? React.memo : (component) => component;
  const TeamRow = memo(function TeamRow({ row, session, minute, expanded, onToggle }: TeamRowProps) {
    const updated = lastUpdateCell(row, minute * 60000);
    return h("tr", { "data-status": row.status, ...(expanded ? { "data-el-expanded": "" } : {}) },
      h("th", { scope: "row", "data-label": "Name" },
        h("button", { type: "button", "data-el-team-toggle": "", "aria-expanded": expanded ? "true" : "false", onClick: () => onToggle(row.pubkey) },
          h("span", { "data-el-person": "" }, h(Avatar, { row, session, small: true }), h("span", { title: row.name }, row.name)),
          h("span", { "data-el-team-summary": "" },
            h("span", { "data-el-badge": row.chip.tone, title: row.chip.title }, row.chip.label),
            row.lag ? h("span", { "data-el-team-lag": "", title: row.lag }, row.lag) : null,
            h(TeamIndicator, { kind: "mobile", cell: row.mobile, tone: row.mobile.known ? "on" : "unknown" }),
            h(TeamIndicator, { kind: "linear", cell: row.linear, tone: linearTone(row.linear) }),
            h("span", { "data-el-team-updated": "", title: updated.title }, updated.text)),
          h("span", { "data-el-chevron": "", "aria-hidden": "true" }))),
      h("td", { "data-label": "Status" }, h("span", { "data-el-status": row.status, "data-el-badge": row.chip.tone, title: row.chip.title }, row.chip.label)),
      h("td", { "data-label": "Mobile" }, row.mobile.known
        ? h("span", { "data-el-mobile": "yes", title: row.mobile.title }, row.mobile.text)
        : h("span", { "data-el-mobile": "unknown", "data-el-quiet": "", title: row.mobile.title }, row.mobile.text)),
      h("td", { "data-label": "Linear" },
        h("span", { "data-el-linear-state": row.linear.state, ...(row.linear.known ? {} : { "data-el-quiet": "" }), title: row.linear.title }, row.linear.text)),
      h("td", { "data-label": "Details", title: row.details.map((line) => line.text).join("\n") }, row.details.map((line, i) => h("p", { key: i, ...(line.quiet ? { "data-el-quiet": "" } : {}) }, line.text))),
      h("td", { "data-label": "Last update" }, h("span", { title: updated.title, ...(updated.old ? { "data-el-quiet": "" } : {}) }, updated.text)));
  }, (a, b) => a.row === b.row && a.minute === b.minute && a.session === b.session && a.expanded === b.expanded && a.onToggle === b.onToggle);

  /**
   * Who on the team is set up: an always-visible section with a Name / Status / Details table. Details
   * name the plugins in plain text (personDetails, the same wording as hub_get_team_status and the CLI).
   * Reads the relay and writes nothing, except an admin's own hidden-agents list when they save the
   * "Which of these are agents?" panel.
   */
  // Pubkeys of the people expanded in the narrow layout, kept for this app session only.
  let teamExpandedPeople = new Set<string>();
  function TeamStatus({ pageProps }: { pageProps: JsonObject }) {
    const [expanded, setExpanded] = React.useState(() => teamExpandedPeople);
    const setExpandedPeople = (update: (cur: Set<string>) => Set<string>) => setExpanded((cur) => (teamExpandedPeople = update(cur)));
    const toggleRow = React.useCallback((pubkey: string) => setExpandedPeople((cur) => {
      const next = new Set(cur);
      if (!next.delete(pubkey)) next.add(pubkey);
      return next;
    }), []);
    const [view, setView] = React.useState<TeamView>({ loading: true });
    const [nonce, setNonce] = React.useState(0);
    const [picking, setPicking] = React.useState<string[] | null>(null);
    const [action, setAction] = React.useState({ busy: false, error: "" });
    const [mode, setMode] = React.useState(""); // "live" (relay subscription) | "polling" | ""
    const [now, setNow] = React.useState(() => Date.now());
    // Older Buzz passed the relay session as a page prop (untyped); every member used is checked first.
    const session = (pageProps?.session && typeof pageProps.session === "object" ? pageProps.session as RelaySession : undefined) ?? buzz.getSession();
    const viewer = session?.viewer;
    // The status channel (status-channel.ts): whether this person can post their report, and which channels to read.
    const queries: StatusChannelQueries | undefined = session?.channels;
    const channelList = React.useSyncExternalStore(queries?.subscribeList ?? noSubscribe, queries?.list ?? emptyChannels, queries?.list ?? emptyChannels);
    const channelFind = findStatusChannel({ list: () => channelList }, viewer);
    const channelNote = statusChannelReporting() && "note" in channelFind ? channelFind.note : "";
    const channelKey = statusChannels(channelList.channels ?? []).map((c) => c.id).join(",");
    const viewRef = React.useRef(view);
    viewRef.current = view;
    // Full loads (first load, Refresh, a changed hidden-agents list). After the first load the table stays:
    // a reload shows "Updating…" in the status slot and keeps every unchanged row object.
    React.useEffect(() => {
      let live = true;
      setView((v) => ({ ...v, loading: true, refreshError: "" }));
      loadTeam(session, validRows).then(
        (result) => { if (live) setView((v) => (result.error && v.rows ? { ...v, loading: false, refreshError: result.error }
          : { loading: false, ...result, ...(result.rows && v.rows ? { rows: mergeTeamRows(v.rows, result.rows) } : {}) })); },
        (e: unknown) => { if (live) setView((v) => (v.rows ? { ...v, loading: false, refreshError: errText(e) } : { loading: false, error: errText(e) })); });
      return () => { live = false; };
    }, [nonce, session, channelKey]);
    // Relative times tick once a minute, without refetching.
    React.useEffect(() => {
      const t = setInterval(() => setNow(Date.now()), 60000);
      return () => clearInterval(t);
    }, []);
    // Live updates after the first load: a relay subscription when the session offers one, else a
    // background poll every 60 s while the page is visible (only reports newer than the newest held).
    // Identity changes require a fresh join against the signed roster, including previously excluded keys.
    const loaded = Boolean(view.rows);
    React.useEffect(() => {
      if (!loaded || !session) return undefined;
      let stopped = false;
      const authorities = [...new Set([session.workflowAuthority, session.relayAuthor].filter(isHex))];
      const listAuthors = [...new Set([...(viewRef.current.admins ?? []), ...authorities])];
      const members = view.memberKeys ?? [];
      // Set by the first load (loaded), which this effect waits for.
      const since = Math.floor(Number(viewRef.current.loadedAt) / 1000) - 60;
      const filters: RelayFilter[] = [{ kinds: [STATUS_KIND], "#d": [STATUS_D], limit: 500 }];
      if (channelKey) filters.push({ kinds: [STATUS_MESSAGE_KIND], "#h": channelKey.split(","), since });
      if (listAuthors.length) filters.push({ kinds: [STATUS_KIND], "#d": [NOT_PEOPLE_D], authors: listAuthors, since });
      if (authorities.length) filters.push({ kinds: [ROSTER_KIND, ARCHIVED_KIND, CHANNEL_MEMBERS_KIND], authors: authorities, since });
      for (let i = 0; i < members.length; i += 100) {
        const batch = members.slice(i, i + 100);
        filters.push({ kinds: [PROFILE_KIND, AGENT_PROFILE_KIND], authors: batch, since },
          { kinds: [MANAGED_AGENT_KIND], "#d": batch, since });
      }
      // Feed snapshots replay events. Overlap the initial read so a profile published in the
      // same second as enrollment is picked up, but reload only once per signed change.
      const seen = new Set<string>();
      const applyEvents = (events: readonly RelayEvent[]) => {
        if (stopped) return;
        let reload = false;
        for (const e of events) {
          if (!e?.id || seen.has(e.id) || e.created_at < since) continue;
          // A report (a status message, or an older EL Hub's 30315) updates its row in place (applyStatusEvents).
          if (e.kind === STATUS_MESSAGE_KIND && (!hasOwnerAttestation(e) || !isStatusMessage(e))) continue;
          if (e.kind === STATUS_KIND && !hasOwnerAttestation(e) &&
              !e.tags?.some((t) => t[0] === "d" && t[1] === NOT_PEOPLE_D)) continue;
          seen.add(e.id);
          reload = true;
        }
        if (reload) { setNonce((n) => n + 1); return; }
        setView((v) => {
          const { team, changed } = applyStatusEvents(v, events, validRows, Date.now());
          return changed.length ? { ...v, ...team } : v;
        });
      };
      let feed: ReturnType<RelaySession["observe"]> | undefined;
      // Buzz reads these filters without a limit (RelayFilter), which the SDK's ReadFilter requires.
      try { feed = typeof session.observe === "function" ? session.observe(filters as ReadFilter[]) : undefined; } catch { feed = undefined; }
      if (feed && typeof feed.subscribe === "function" && typeof feed.snapshot === "function") {
        setMode("live");
        let off: (() => void) | undefined;
        const live = feed;
        try { off = live.subscribe(() => applyEvents(live.snapshot()?.events ?? [])); } catch {}
        try { void feed.refresh?.(); } catch {}
        return () => { stopped = true; try { off?.(); } catch {} try { live.dispose?.(); } catch {} };
      }
      setMode("polling");
      let pollSince = since;
      const poll = async () => {
        if (stopped || globalThis.document?.visibilityState === "hidden") return;
        const started = Math.floor(Date.now() / 1000);
        try {
          applyEvents(await readConfirmed(session, filters.map((f) => ({ ...f, since: pollSince }))));
          pollSince = started - 60;
        } catch { /* the next poll or Refresh retries */ }
      };
      const t = setInterval(() => { void poll(); }, 60000);
      return () => { stopped = true; clearInterval(t); };
    }, [session, loaded, channelKey, view.memberKeys?.join(","), view.admins?.join(",")]);
    const model = view.rows && !view.error ? teamStatusModel(view, viewer) : null;
    const openPanel = () => { setAction({ busy: false, error: "" }); setPicking(model?.hidden.map((p) => p.pubkey) ?? null); };
    async function saveAgents() {
      const change = hideAgentsChange(model?.hidden.map((p) => p.pubkey) ?? [], picking ?? []);
      if (!change.hide.length && !change.show.length) { setPicking(null); return; }
      setAction({ busy: true, error: "" });
      const error = await publishNotPeople(session, notPeopleChange(view, viewer ?? "", change));
      setAction({ busy: false, error });
      if (!error) { setPicking(null); setNonce((n) => n + 1); }
    }
    const toolbar = h("div", { "data-el-toolbar": "team" },
      h("span", { role: "status", "aria-live": "polite", "data-el-toolbar-summary": "" },
        model ? model.summary : view.error ? "Could not load" : "Loading…"),
      h("div", { "data-el-toolbar-actions": "" },
        h("button", { ...button(), "data-el-action": "refresh", disabled: !!view.loading, "aria-busy": view.loading || undefined, onClick: () => setNonce((n) => n + 1) }, "Refresh"),
        h("small", { "data-el-last-checked": "", ...(view.refreshError ? { title: view.refreshError } : {}) },
          !view.rows ? "" : view.loading ? "Updating…" : view.refreshError ? "Could not refresh"
            : mode === "live" ? "Live" : view.loadedAt ? `Loaded ${ageText(view.loadedAt, now)}` : "")));
    let body: ReactNode = null;
    if (view.error) body = h("p", { role: "alert" }, view.error);
    else if (!model) body = h("p", { "data-el-muted": "" }, "Loading team status…");
    else {
      const small = { ...button(), "data-el-size": "sm", disabled: action.busy };
      const picked = new Set(picking ?? []);
      const toggle = (pk: string) => setPicking((cur) => (cur?.includes(pk) ? cur.filter((x) => x !== pk) : [...(cur ?? []), pk]));
      const choices = [...model.hidden, ...model.candidates];
      const panel = picking ? h("fieldset", { "data-el-section": "hide-agents" },
        h("legend", null, "Which of these are agents?"),
        h("p", { "data-el-muted": "" }, `Checked identities are hidden from Team status for everyone. Uncheck one to show it again.${view.counts?.bots ? " Agents Buzz already marks are hidden automatically and are not listed." : ""}`),
        choices.length
          ? h("ul", { "aria-label": "Team members" }, choices.map((p) => h("li", { key: p.pubkey },
              h("label", null,
                h("input", { type: "checkbox", "data-el-agent-choice": p.pubkey, checked: picked.has(p.pubkey), disabled: action.busy, onChange: () => toggle(p.pubkey) }),
                h(Avatar, { row: p, session }),
                h("span", null, p.name)))))
          : h("p", { "data-el-muted": "" }, "Nobody to choose from."),
        h("div", { "data-el-notice-actions": "" },
          h("button", { ...button(true), disabled: action.busy, "aria-busy": action.busy || undefined, "data-el-action": "save-agents", onClick: () => void saveAgents() }, "Save"),
          h("button", { ...button(), disabled: action.busy, "data-el-action": "cancel-agents", onClick: () => { setPicking(null); setAction({ busy: false, error: "" }); } }, "Cancel"))) : null;
      const allExpanded = model.rows.length > 0 && model.rows.every((row) => expanded.has(row.pubkey));
      body = h(React.Fragment, null,
        h("div", { "data-el-team-note": "" },
          view.rosterAvailable
            ? h("p", { "data-el-muted": "" }, "Status counts the team plugins only; optional plugins are shown for information.")
            : h("p", { role: "alert" }, `The member list could not be read (${view.rosterNote}), so this lists only people whose EL Hub has reported. Members without EL Hub are not shown.`),
          model.rows.length
            ? h("button", { ...button(), "data-el-size": "sm", "data-el-team-expand-all": allExpanded ? "collapse" : "expand",
                onClick: () => setExpandedPeople(() => new Set(allExpanded ? [] : model.rows.map((row) => row.pubkey))) }, allExpanded ? "Collapse all" : "Expand all")
            : null),
        channelNote ? h("p", { role: "status", "data-el-status-channel": "" }, channelNote)
          : statusChannelReporting() && view.statusChannelNote ? h("p", { role: "status", "data-el-status-channel": "" }, view.statusChannelNote) : null,
        view.botNote ? h("p", { role: "status" }, view.botNote) : null,
        view.notPeopleNote ? h("p", { role: "status" }, view.notPeopleNote) : null,
        model.rows.length
          ? h("table", { "data-el-team-table": "", "aria-label": "Team status" },
              h("colgroup", null, h("col", { "data-el-col": "name" }), h("col", { "data-el-col": "status" }), h("col", { "data-el-col": "mobile" }), h("col", { "data-el-col": "linear" }), h("col", { "data-el-col": "details" }), h("col", { "data-el-col": "updated" })),
              h("thead", null, h("tr", null, ["Name", "Status", "Mobile", "Linear", "Details", "Last update"].map((c) => h("th", { key: c, scope: "col" }, c)))),
              h("tbody", null, model.rows.map((row) => h(TeamRow, { key: row.pubkey, row, session, minute: Math.floor(now / 60000), expanded: expanded.has(row.pubkey), onToggle: toggleRow }))))
          : h("p", { "data-el-muted": "" }, "Nobody to show yet."),
        model.rows.length ? h("p", { "data-el-muted": "" }, MOBILE_COLUMN_NOTE) : null,
        model.rows.length ? h("p", { "data-el-muted": "" }, LINEAR_COLUMN_NOTE) : null,
        h("p", { "data-el-agents": "" },
          h("span", null, model.agentsLine),
          model.canManage && model.hidden.length && !picking ? h(React.Fragment, null, h("span", { "aria-hidden": "true" }, "·"),
            h("button", { ...small, "data-el-action": "manage-agents", onClick: openPanel }, "Manage")) : null),
        model.canManage && !picking ? h("p", { "data-el-agents": "" }, "Agents showing up here?",
          h("button", { ...small, "data-el-action": "hide-agents", onClick: openPanel }, "Hide agents")) : null,
        panel,
        action.error ? h("p", { role: "alert" }, action.error) : null);
    }
    return h("section", { "data-el-section": "team-status", "aria-labelledby": "el-hub-team-title" },
      h("h2", { id: "el-hub-team-title", "data-el-section-title": "" }, "Team status"),
      toolbar,
      body);
  }

  return TeamStatus;
}
