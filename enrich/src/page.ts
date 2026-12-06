// ---------------------------------------------------------------------------------------------------------------
// The Enrich Layer page: the search, the lookups table (All, Mine or Team; people, companies or both) and the panels.

import type { ComponentProps, ComponentType, ReactNode } from "react";
import type { Page } from "@buzz/author";
import type { Company, CompanyEntry, CompanyQuery, HistoryEntry, IdentifierFields, PendingLookup, PersonEntry, TeamRow as TeamRowData } from "./types";
import type { CompanyLookups } from "./company-lookups";
import type { Controls, DataHook } from "./controls";
import type { HostView } from "./host-view";
import type { PersonLookups } from "./person-lookups";
import type { Runtime } from "./runtime";
import type { TeamSync } from "./team-sync";
import { companyDomain, companySize, errorKind, errorState } from "./api";
import { companyEntryKey } from "./company-history";
import { noCompanyFound } from "./company-lookups";
import { HISTORY_KINDS, SEARCH_LABEL, SEARCH_PLACEHOLDER, VIEW_STORAGE, WHOSE_VIEWS } from "./constants";
import { LOGOTYPE_PATHS } from "./icons";
import { companyKey, parseCompanyQuery, parseIdentifier, personKey } from "./identifiers";
import { fieldOf, isFiniteNumber } from "./standard/json";
import { storageOrNone } from "./settings";
import { readStored, writeStored } from "./standard/storage";
import { dayOf, join, profileSummary, timeAgo } from "./profile";

/** A form's submit event, or none when a form is saved another way. */
type Submitted = Readonly<{ preventDefault?: () => void }>;
/** Whose lookups the page lists, and which kind: the page's remembered choices. */
type WhoseView = (typeof WHOSE_VIEWS)[number][0];
type HistoryKind = (typeof HISTORY_KINDS)[number][0];
type ViewChoice = { view: WhoseView; kind: HistoryKind };
const isWhoseView = (value: unknown): value is WhoseView => WHOSE_VIEWS.some(([id]) => id === value);
const isHistoryKind = (value: unknown): value is HistoryKind => HISTORY_KINDS.some(([id]) => id === value);
/** The page's company search: its results, or why there are none. */
type CompanyResults = { query: CompanyQuery; companies: Company[] } & (
  | { state: "loading"; durationMs?: undefined; closestByName?: undefined; error?: undefined }
  | { state: "ready"; durationMs: number; closestByName: boolean; error?: undefined }
  | { state: "error"; error: string; durationMs?: undefined; closestByName?: undefined });
/** Whether a history row is a company's: the company history keeps only company:<…> keys, the person history none. */
const isCompanyEntry = (entry: HistoryEntry | CompanyEntry): entry is CompanyEntry => entry.key.startsWith("company:");
/** A panel the page opens for one key, with how it opens another person or company in the page's panels. */
type DetailPanel = ComponentType<{ entryKey: string; onOpenPerson: (key: string) => void; onOpenCompany: (key: string) => void }>;

/** The empty lookups table, by whose lookups it lists and whether companies are listed too. */
const EMPTY_HISTORY = {
  team: { all: "Lookups you and your team make, people and companies, appear here, newest first.", people: "People you and your team look up appear here, newest first." },
  own: { all: "People and companies you look up appear here, newest first.", people: "People you look up appear here, newest first." },
} as const;
const AGENT_LOOKUPS = "Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too.";

/**
 * The page's remembered choices in VIEW_STORAGE: { view: "all" | "mine" | "team", kind: "all" | "people" | "companies" }.
 * Earlier versions stored "personal" (now Mine) or "team", alone or as the view; anything unreadable is All, All.
 */
function readViewChoice(storage: Storage): ViewChoice {
  const raw = readStored(VIEW_STORAGE, storageOrNone(storage)) ?? null;
  let stored: unknown = null;
  try { stored = raw === "team" || raw === "personal" ? { view: raw } : JSON.parse(raw ?? "null"); } catch {}
  const storedView = fieldOf(stored, "view");
  const view = storedView === "personal" ? "mine" : storedView;
  const kind = fieldOf(stored, "kind");
  return {
    view: isWhoseView(view) ? view : "all",
    kind: isHistoryKind(kind) ? kind : "all",
  };
}
function saveViewChoice(storage: Storage, choice: Partial<ViewChoice>) {
  writeStored(VIEW_STORAGE, JSON.stringify({ ...readViewChoice(storage), ...choice }), storageOrNone(storage));
}

export function createEnrichPage(rt: Runtime, hostView: HostView, sync: TeamSync, people: PersonLookups, companyLookups: CompanyLookups, controls: Controls,
  { KeyCard, SettingsMenu, Detail, CompanyDetail }: { KeyCard: ComponentType<{ onSaved: () => void }>; SettingsMenu: ComponentType<{ hasHistory: boolean }>; Detail: DetailPanel; CompanyDetail: DetailPanel }) {
  const { companyHistory, companyWanted, ctx, h, pending, pendingChanges, React, storage, teamProfiles } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const { workspace } = hostView;
  const { Avatar, Button, IncognitoIcon, LockIcon, RetryButton, drawShapes } = controls;

  /**
   * One company row: logo, name, website and industry, size, then the location in the company lists (results and the
   * Companies history) or, with `lookedUpBy` (a node, or null in Mine), the lookups table's Looked up by cell.
   */
  function CompanyRow({ company, at, current, onOpen, marked = false, lookedUpBy }: { company: Company; at?: number; current: boolean; onOpen: () => void; marked?: boolean; lookedUpBy?: ReactNode }) {
    const domain = companyDomain(company);
    return h("li", null, h("button", { type: "button", className: "el-enrich-item", "data-company-row": domain || company.name, "aria-current": current ? "true" : undefined, onClick: onOpen },
      h(Avatar, { name: company.name, src: company.logoUrl, size: "sm" }),
      h("span", { className: "el-enrich-name", title: company.name, "data-kind-marker": marked ? "Company" : undefined }, company.name),
      h("span", { className: "el-enrich-headline", title: company.industry || undefined }, join(domain, company.industry)),
      h("span", { className: "el-enrich-company el-enrich-col-wide" }, companySize(company)),
      lookedUpBy === undefined ? h("span", { className: "el-enrich-id el-enrich-col-wide", title: company.location || undefined }, company.location) : lookedUpBy,
      h("span", { className: "el-enrich-time" }, isFiniteNumber(at) ? timeAgo(at) : "")));
  }

  /**
   * One of your rows in the lookups table: avatar, name, title, company where the list is wide, `lookedUpBy` (All's
   * You; null in Mine) and the time. A failed lookup shows the error's title and, in place of the time, Retry.
   */
  function HistoryRow({ entry, lookup, identifier, current, open, apiKey, marked = false, lookedUpBy = null }: {
    entry: PersonEntry | null; lookup: PendingLookup | undefined; identifier: IdentifierFields; current: boolean; open: (key: string) => void; apiKey: string;
    marked?: boolean; lookedUpBy?: ReactNode;
  }) {
    const failed = lookup?.state === "error" && !entry;
    const summary = entry ? profileSummary(entry.profile, entry) : null;
    const name = summary?.name ?? identifier.label;
    const headline = lookup?.state === "loading" && !entry ? "Enriching…"
      : lookup?.state === "error" && !entry ? errorState(lookup.error.kind).title
      : summary?.headline; // a row has a lookup or an entry, so summary is there
    const company = summary?.company ?? "";
    return h("li", { "data-failed": failed ? "" : undefined }, h("button", { type: "button", className: "el-enrich-item", "aria-current": current ? "true" : undefined, "data-state": entry ? "done" : lookup?.state, onClick: () => open(identifier.key) },
      h(Avatar, { name: summary?.name ?? identifier.value, src: summary?.avatar, size: "sm" }),
      h("span", { className: "el-enrich-name", title: name, "data-kind-marker": marked ? "Person" : undefined },
        entry?.private ? h("span", { className: "el-enrich-private", role: "img", "aria-label": "Private", title: "Private: not shared with your team" }, h(LockIcon)) : null,
        name),
      h("span", { className: "el-enrich-headline", title: headline || undefined }, headline),
      h("span", { className: "el-enrich-company el-enrich-col-wide", title: company || undefined }, company),
      lookedUpBy,
      h("span", { className: "el-enrich-time" }, entry ? timeAgo(entry.at) : "")),
    failed ? h(RetryButton, { what: identifier.label, apiKey, className: "el-enrich-retry", onRetry: () => people.retry(identifier) }) : null);
  }

  /**
   * One teammate's row in the lookups table (Team and All): the person looked up, then who looked them up (the newest,
   * +N more; the tooltip lists everyone and when).
   */
  function TeamRow({ row, viewer, current, open, marked = false }: { row: TeamRowData; viewer: string | undefined; current: boolean; open: (row: TeamRowData) => void; marked?: boolean }) {
    const [first, ...others] = row.lookers;
    const firstName = sync.personName(first.pubkey, viewer);
    const who = row.lookers.map((l) => `${sync.personName(l.pubkey, viewer)} · ${dayOf(l.at)}`).join("\n");
    return h("li", null, h("button", { type: "button", className: "el-enrich-item", "aria-current": current ? "true" : undefined, onClick: () => open(row) },
      h(Avatar, { name: row.name, src: row.avatar, size: "sm" }),
      h("span", { className: "el-enrich-name", title: row.name, "data-kind-marker": marked ? "Person" : undefined }, row.name),
      h("span", { className: "el-enrich-headline", title: row.headline || undefined }, row.headline),
      h("span", { className: "el-enrich-company el-enrich-col-wide", title: row.company || undefined }, row.company),
      h("span", { className: "el-enrich-by", title: `Looked up by\n${who}` },
        h(Avatar, { name: firstName, src: sync.personPicture(rt.team.people.get(first.pubkey)?.picture), size: "xs" }),
        h("span", null, firstName),
        others.length ? h("span", { className: "el-enrich-more" }, `+${others.length}`) : null),
      h("span", { className: "el-enrich-time" }, timeAgo(row.at))));
  }

  /** All's Looked up by cell for your own rows: You, with your Buzz picture when there is one, else a plain You chip. */
  function YouCell({ viewer }: { viewer: string | undefined }) {
    const picture = viewer ? sync.personPicture(rt.team.people.get(viewer)?.picture) : "";
    return h("span", { className: "el-enrich-by", "data-you": "", title: "Looked up by you" },
      picture ? h(Avatar, { name: (viewer ? rt.team.people.get(viewer)?.name : undefined) || "You", src: picture, size: "xs" }) : null,
      h("span", { className: picture ? undefined : "el-enrich-you" }, "You"));
  }

  /** A segmented control: one button per option ([id, text, tip?]), marked with its id, the selected one pressed. */
  function segmented<Id extends string>(label: string, hook: DataHook | undefined, marker: "data-kind" | "data-view", options: readonly (readonly [Id, string, string?])[],
    selected: Id, select: (id: Id) => void) {
    return h("div", { className: "el-enrich-segmented", role: "group", "aria-label": label, ...hook },
      options.map(([id, text, tip]) => h("button", { key: id, type: "button", [marker]: id, "aria-pressed": selected === id ? "true" : "false", title: tip, onClick: () => select(id) }, text)));
  }

  /** The page's panel for one key: a company's or a person's. */
  const detailFor = (key: string): DetailPanel => (key.startsWith("company:") ? CompanyDetail : Detail);
  function EnrichPage({ navigation }: ComponentProps<Page["component"]> = {}) {
    // A message's Enrich button opens its person here when no panel beside the conversation can (see openPerson).
    const routed = fieldOf(fieldOf(fieldOf(navigation?.target, "route"), "params"), "person");
    const routeKey = personKey(routed) ?? companyKey(routed);
    const entries = rt.useHistory();
    const companyEntries = rt.useCompanies();
    const [kind, setKindState] = useState(() => readViewChoice(storage).kind);
    const [found, setFound] = useState<CompanyResults | null>(null);
    const apiKey = rt.useKey();
    const teamList = rt.useTeam();
    const { teamSharing } = rt.useSettings();
    const [view, setViewState] = useState(() => readViewChoice(storage).view);
    const [isPrivate, setPrivateState] = useState(rt.privateMode);
    const setPrivate = (next: boolean) => { rt.privateMode = next; setPrivateState(next); };
    const [note, setNote] = useState("");
    const [query, setQuery] = useState("");
    const [problem, setProblem] = useState("");
    const [tabs, setTabs] = useState<string[]>([]);
    const [tab, setTab] = useState<string | null>(null);
    const [inline, setInline] = useState<string | null>(null);
    const relayConnection = useSyncExternalStore(ctx.relay?.subscribe ?? (() => () => {}), ctx.relay?.snapshot ?? (() => null), ctx.relay?.snapshot ?? (() => null));
    const split = workspace ? workspace.useSplit(relayConnection?.scope, "enrichlayer.enrich.person", 440, 316) : null;
    const inputRef = useRef<HTMLInputElement>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const focusSearch = () => (inputRef.current ?? formRef.current?.querySelector?.("input"))?.focus?.();
    function open(key: string) {
      if (!workspace) { setInline(key); return; }
      setTabs((current) => (current.includes(key) ? current : [...current, key]));
      setTab(key);
    }
    function close(key: string) {
      setTabs((current) => {
        const next = current.filter((item) => item !== key);
        setTab((selected) => (selected === key ? next.at(-1) ?? null : selected));
        return next;
      });
    }
    function setView(next: WhoseView) {
      setViewState(next);
      saveViewChoice(storage, { view: next });
    }
    function setKind(next: HistoryKind) {
      setKindState(next);
      saveViewChoice(storage, { kind: next });
    }
    useEffect(() => { if (view !== "mine") sync.readTeam(); }, [view, teamSharing]);
    useEffect(() => { if (routeKey) open(routeKey); }, [routeKey]);
    const person = query.trim() ? parseIdentifier(query) : null;
    const company = person?.error ? parseCompanyQuery(query) : null;
    const parsed = person && !person.error ? person : company && !company.error ? { ...company, kind: "company" } : person;
    // Finds before asking (history, then the team, then Enrich Layer) and says quietly where the profile came from.
    // Private applies to this lookup only: the switch goes back off as soon as it is submitted, whatever the outcome.
    function show(identifier: IdentifierFields) {
      setNote("");
      open(identifier.key);
      people.lookup(identifier, { private: isPrivate, background: true }).then((result) => setNote(sync.sourceNote(result)), () => {}); // the panel and the row show a failure
      if (isPrivate) setPrivate(false);
    }
    function submit(event?: Submitted) {
      event?.preventDefault?.();
      const identifier = parseIdentifier(query);
      const companyQuery = identifier.error ? parseCompanyQuery(query) : null;
      // Something shaped like a person (an @ or a profile path) gets the person's hint, anything else the company's.
      if (identifier.error && companyQuery?.error) { setProblem(/@|\/in\//i.test(query) ? identifier.error : companyQuery.error); return; }
      setProblem("");
      setQuery("");
      if (!identifier.error) { show(identifier); return; }
      // Here the text is a company: companyQuery is parsed and valid.
      if (companyQuery && !companyQuery.error) searchCompany(companyQuery);
    }
    // Company search: the results list over the history; a website with one exact match opens it at once.
    function searchCompany(companyQuery: CompanyQuery) {
      setNote("");
      setKindState("companies"); // the results are listed under Companies; the remembered filter stays as chosen
      setFound({ query: companyQuery, state: "loading", companies: [] });
      companyLookups.findCompanies(companyQuery).then(({ companies, durationMs, closestByName = false }) => {
        setFound({ query: companyQuery, state: "ready", companies, durationMs, closestByName });
        if (companyQuery.domain && companies[0] && !closestByName) openCompany(companies[0], durationMs);
      }, (error: unknown) => setFound({ query: companyQuery, state: "error", companies: [], error: errorState(errorKind(error)).title }));
    }
    // Opening a result enriches it: its panel gets the full profile.
    function openCompany(item: Company, durationMs?: number) {
      const key = companyHistory.put(item, Date.now(), { durationMs }).key;
      companyWanted.set(key, { private: isPrivate });
      if (isPrivate) setPrivate(false);
      pendingChanges.notify();
      open(key);
    }
    const pendingRows = [...pending.values()].filter((lookup) => !entries.some((entry) => entry.key === lookup.identifier.key)).reverse();
    const selected = workspace ? tab : inline;
    if (!workspace && inline) {
      return h("div", { "data-el-enrich": "", style: { height: "100%", display: "grid", gridTemplateRows: "auto minmax(0,1fr)" } },
        h("div", { style: { padding: "var(--space-3, .75rem) var(--space-panel-inset, 1.5rem) 0" } }, h(Button, { variant: "ghost", onClick: () => setInline(null) }, "← Back to history")),
        h(detailFor(inline), { entryKey: inline, onOpenPerson: open, onOpenCompany: open }));
    }
    // What the field will look up, or why it cannot; a half-typed value stays quiet until it is a few characters long.
    const invalid = problem || (parsed?.error && query.trim().length > 3 ? parsed.error : "");
    const hint = invalid || (parsed && !parsed.error ? (parsed.kind === "email" ? `Email · ${parsed.label}` : parsed.kind === "company" ? `${parsed.domain ? "Website" : "Company"} · ${parsed.label} · no credits` : `Profile · ${parsed.label}`) : "");
    // The caption counts the rows shown (lookups in flight and failed ones included) and says how many failed.
    const shown = pendingRows.length + entries.length;
    // An ask for every section behind a profile already shown is neither looking up nor failed.
    const states = [...pendingRows, ...entries.map((entry) => people.lookupState(entry.key, entry))].map((lookup) => (lookup?.upgrade ? undefined : lookup?.state));
    const failed = states.filter((state) => state === "error").length;
    const looking = states.filter((state) => state === "loading").length;
    const status = hint || [looking ? "Enriching…" : "", failed ? `${failed} failed` : "", looking ? "" : note].filter(Boolean).join(" · ");
    const viewer = rt.relaySession()?.viewer;
    const kindFilter = segmented("All, people or companies", { "data-kind-filter": "" }, "data-kind", HISTORY_KINDS, kind, setKind);
    // One caption row in every view: the kind filter, then the status, left-aligned.
    const caption = (text: string) => h("div", { className: "el-enrich-caption" }, kindFilter,
      h("p", { className: "el-enrich-hint", "data-invalid": invalid ? "" : undefined, "aria-live": "polite" }, text));
    const teamLoading = teamList.state === "loading" || teamList.state === "idle";
    const skeleton = (label: string) => h("div", { className: "el-enrich-table", role: "status", "aria-label": label },
      h("ul", { className: "el-enrich-list" }, [0, 1, 2].map((i) => h("li", { key: i }, h("div", { className: "el-enrich-item" },
        h("span", { className: "el-enrich-avatar", "data-size": "sm" }), h("span", { className: "el-enrich-skeleton", style: { width: "70%" } }), h("span", { className: "el-enrich-skeleton", style: { width: "50%" } }), h("span", null))))));
    const companyHead = h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
      h("span", null), h("span", null, "Name"), h("span", null, "Website · industry"),
      h("span", { className: "el-enrich-col-wide" }, "Size"), h("span", { className: "el-enrich-col-wide" }, "Location"), h("span", { className: "el-enrich-time" }, ""));
    // Company search results, above the list under Companies in every view.
    const companyResults = found ? h("div", { "data-company-results": "" },
      h("div", { className: "el-enrich-caption" },
        h("h2", null, found.closestByName ? "Closest matches by name" : `Results for ${found.query.label}`),
        h("p", { className: "el-enrich-hint", "aria-live": "polite" }, found.state === "loading" ? "Searching…" : found.state === "error" ? found.error
          : found.closestByName ? `No company with the website ${found.query.domain} was found; these are named ${found.query.name}. No credits used`
          : found.companies.length ? (found.query.domain ? "Exact website match first · no credits used" : "No credits used")
          : noCompanyFound(found.query))),
      found.companies.length ? h("div", { className: "el-enrich-table" }, companyHead,
        h("ul", { className: "el-enrich-list" }, found.companies.map((item, i) => h(CompanyRow, { key: `${companyEntryKey(item)}:${i}`, company: item, current: selected === companyEntryKey(item), onOpen: () => openCompany(item, found.durationMs) })))) : null) : null;
    const teamSection = h("section", { "aria-label": "Team lookups" },
      kind === "companies" ? companyResults : null,
      caption(status || (teamSharing ? "Lookups you make are shared with your Buzz community, except Private ones." : "")),
      kind === "companies"
        ? h("p", { className: "el-enrich-empty", "data-team-companies": "" }, "Companies aren't shared with your team. Yours are under Mine.")
        : teamList.rows.length
        ? h("div", { className: "el-enrich-table", "data-view": "team" },
          h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
            h("span", null), h("span", null, "Name"), h("span", null, "Title"),
            h("span", { className: "el-enrich-col-wide" }, "Company"), h("span", null, "Looked up by"),
            h("span", { className: "el-enrich-time" }, "Looked up")),
          h("ul", { className: "el-enrich-list" },
            teamList.rows.map((row) => h(TeamRow, { key: row.key, row, viewer, current: selected === row.key, open: (item) => show(item) }))))
        : !teamSharing
        ? h("p", { className: "el-enrich-empty", "data-team-off": "" },
          "Team sharing is off. To share your lookups with your Buzz community and see theirs, open Settings and turn on Share lookups with my community. Emails, phone numbers and posts are never shared.")
        : teamLoading
          ? skeleton("Loading team lookups")
          : h("p", { className: "el-enrich-empty" }, teamList.state === "unavailable"
            ? "Team lookups appear here when Buzz is connected to your community."
            : "Nobody on your team has looked anyone up yet. Lookups appear here, newest first, with who looked them up."));
    const companySection = h("section", { "aria-label": "Companies" },
      companyResults,
      caption(hint),
      companyEntries.length
        ? h("div", { className: "el-enrich-table" }, companyHead,
          h("ul", { className: "el-enrich-list" }, companyEntries.map((entry) => h(CompanyRow, { key: entry.key, company: entry.company, at: entry.at, current: selected === entry.key, onOpen: () => open(entry.key) }))))
        : h("p", { className: "el-enrich-empty" }, "Companies you open appear here, newest first. A company's full profile is shared with your team unless Private."));
    // Mine and All: kind All lists people and companies together, each with a kind marker. All adds the team's lookups
    // (people only), your own entry winning over a teammate's copy. Newest first; lookups in flight stay on top.
    const showAll = kind === "all";
    const ownKeys = new Set([...entries, ...pendingRows.map((lookup) => lookup.identifier)].map((item) => item.key));
    const teammateRows = view === "all" ? teamList.rows.filter((row) => !ownKeys.has(row.key)) : [];
    const historyRows = showAll || teammateRows.length
      ? [...entries, ...(showAll ? companyEntries : []), ...teammateRows].sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
      : entries;
    const historyCount = pendingRows.length + historyRows.length;
    const withTeam = view === "all" && teamSharing;
    // Team's table in every view: All keeps its Looked up by column (You on your rows), Mine drops it.
    const lookedUpBy = view === "all" ? h(YouCell, { viewer }) : null;
    const historySection = h("section", { "aria-label": "Lookup history" },
      caption(status),
      historyCount
        ? h("div", { className: "el-enrich-table", "data-view": view },
          h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
            h("span", null), h("span", null, "Name"), h("span", null, showAll ? "Title or website" : "Title"),
            h("span", { className: "el-enrich-col-wide" }, showAll ? "Company or size" : "Company"),
            view === "all" ? h("span", null, "Looked up by") : null,
            h("span", { className: "el-enrich-time" }, "Looked up")),
          h("ul", { className: "el-enrich-list" },
            pendingRows.map((lookup) => h(HistoryRow, { key: lookup.identifier.key, entry: teamProfiles.get(lookup.identifier.key)?.entry ?? null, lookup, identifier: lookup.identifier, current: selected === lookup.identifier.key, open, apiKey, marked: showAll, lookedUpBy })),
            historyRows.map((entry) => ("lookers" in entry
              ? h(TeamRow, { key: entry.key, row: entry, viewer, current: selected === entry.key, open: (item) => show(item), marked: showAll })
              : isCompanyEntry(entry)
              ? h(CompanyRow, { key: entry.key, company: entry.company, at: entry.at, current: selected === entry.key, onOpen: () => open(entry.key), marked: true, lookedUpBy })
              : h(HistoryRow, { key: entry.key, entry: entry.profile ? entry : null, lookup: people.lookupState(entry.key, entry), identifier: entry, current: selected === entry.key, open, apiKey, marked: showAll, lookedUpBy })))))
        : withTeam && teamLoading
          ? skeleton("Loading lookups")
          : h("p", { className: "el-enrich-empty" }, `${EMPTY_HISTORY[withTeam ? "team" : "own"][showAll ? "all" : "people"]} ${AGENT_LOOKUPS}`));
    const browse = h("div", { "data-el-enrich": "" }, h("div", { className: "el-enrich-page" },
      h("header", { className: "el-enrich-head" }, h("h1", { className: "el-enrich-brand" },
        h("svg", { viewBox: "0 0 330 60", role: "img", "aria-label": "Enrich Layer" }, drawShapes(LOGOTYPE_PATHS)))),
      apiKey ? null : h(KeyCard, { onSaved: focusSearch }),
      // One toolbar row: the search field (Enter looks up), Look up, then one tight cluster of icon controls: Don't share,
      // All | Mine | Team (whose lookups), Settings.
      h("div", { className: "el-enrich-toolbar" },
        h("form", { role: "search", onSubmit: submit, ref: formRef },
          // Buzz's SearchField, capsule variant (search-field.css .search-field), drawn here with core tokens because
          // the plugin ui exposes no SearchField: magnifier, a plain search input, Clear while there is text, and Look up
          // inside at the end, enabled once there is text (Enter submits too).
          h("label", { className: "el-enrich-search", "data-search-field": "" },
            h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
              h("circle", { cx: 11, cy: 11, r: 7 }), h("path", { d: "m20 20-3.5-3.5" })),
            h("input", { ref: inputRef, type: "search", value: query, disabled: !apiKey, enterKeyHint: "search", placeholder: SEARCH_PLACEHOLDER, "aria-label": SEARCH_LABEL,
              autoCorrect: "off", autoCapitalize: "none", spellCheck: false,
              "aria-invalid": invalid ? "true" : undefined, onChange: (event) => { setQuery(event.target.value); setProblem(""); } }),
            query ? h("button", { type: "button", className: "el-enrich-clear", "data-search-clear": "", "aria-label": "Clear search", title: "Clear",
              onClick: () => { setQuery(""); setProblem(""); inputRef.current?.focus?.(); } },
              h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", "aria-hidden": "true" }, h("path", { d: "M4.5 4.5l7 7M11.5 4.5l-7 7" }))) : null,
            h("button", { type: "submit", className: "el-enrich-search-submit", "data-search-submit": "", disabled: !apiKey || !query.trim() }, "Look up"))),

        h("div", { className: "el-enrich-tools" },
          // Don't share this lookup: the next lookup stays in the Personal history and is not shared; it then goes back off.
          teamSharing && h("button", { type: "button", className: "el-enrich-incognito", "data-private-toggle": "", "aria-pressed": isPrivate ? "true" : "false",
            "aria-label": isPrivate ? "This lookup won't be shared" : "Don't share this lookup", title: isPrivate ? "This lookup won't be shared" : "Don't share this lookup",
            onClick: () => setPrivate(!isPrivate) }, h(IncognitoIcon)),
          segmented("Whose lookups", undefined, "data-view", WHOSE_VIEWS, view, setView),
          apiKey ? h(SettingsMenu, { hasHistory: shown > 0 || companyEntries.length > 0 }) : null)),
      view === "team" ? teamSection : kind === "companies" ? companySection : historySection));
    if (!workspace || !split || !tabs.length) return h("div", { style: { height: "100%", overflow: "auto" } }, browse);
    // Buzz's own panel workspace beside the history: its tabs, Close and resize handle (the width is remembered
    // per community by useSplit). Narrow panes show the panel over the list.
    const labelFor = (key: string) => (key.startsWith("company:") ? companyHistory.get(key)?.company.name ?? key.slice(8) : people.personLabel(key, entries));
    return h("div", { ref: split.ref, className: "el-enrich-split", "data-panel-open": "" },
      browse,
      h("aside", { className: "el-enrich-panel", "aria-label": "Enrich Layer profile" },
        split.handle,
        h(workspace.Workspace, {
          label: "Enrich Layer profiles",
          value: tab ?? tabs[tabs.length - 1],
          select: setTab,
          items: tabs.map((key) => ({ id: key, label: labelFor(key), content: h(detailFor(key), { key, entryKey: key, onOpenPerson: open, onOpenCompany: open }), close: () => close(key) })),
        })));
  }

  return { EnrichPage };
}
