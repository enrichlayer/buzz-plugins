// ---------------------------------------------------------------------------------------------------------------
// Enrich links in messages: [Enrich] after a profile or company website link, and on a line under a message's emails.
//
// Buzz's message accessory (conversation.registerAccessory, placement "message"; upstream
// src/features/conversation/contracts.ts ComposerAccessory) draws them under the message, after its reactions. Nothing
// is looked up until a click; a click opens the person in Enrich Layer's panel beside the conversation
// (ctx.panels.requestOpen, else the accessory's own open), else on the Enrich Layer page.

import type { ComposerAccessoryProps } from "@buzz/author";
import type { KeyboardEvent, ReactNode, SyntheticEvent } from "react";
import type { IdentifierFields, MessageWebsite, RelayEventLike } from "./types";
import type { HostMessage, HostPanelContext, LinkProps } from "./standard/host";
import type { CompanyLookups } from "./company-lookups";
import type { Controls, DataHook } from "./controls";
import type { HostView, Place } from "./host-view";
import type { PersonLookups } from "./person-lookups";
import type { RelayFilters, Runtime } from "./runtime";
import { companyEnriched } from "./company-history";
import { companyEntryFor } from "./company-lookups";
import { createSignal } from "./runtime";
import { isSkippedSite, offeredLinkKey, skipSiteList } from "./skip-sites";
import { GLOBE_PATHS, LOGOMARK_COLOUR_PATHS } from "./icons";
import { isCompanySite, messageIdentifiers, messageWebsites, ownEmailsFrom, parseIdentifier, websiteDomain } from "./identifiers";
import { profileSummary } from "./profile";
import { hex64 } from "./team";

/** A message link's state: [Enrich], [Enriching…], [Retry] or [View]. */
type Shown = "idle" | "looking" | "failed" | "done";
/** A message accessory's props, its message with the fields the vendored SDK does not list. */
type AccessoryProps = Omit<ComposerAccessoryProps, "message"> & { message?: HostMessage };

/** Each state's word in a message link's text. */
const LINK_WORDS: Readonly<Record<Shown, string>> = { idle: "Enrich", looking: "Enriching", failed: "Retry", done: "View" };
/** A message link's tooltip and accessible name in each state, for `label` (the identifier) and `name` (who was found). */
function linkLabel(shown: Shown, label: string, name: string) {
  return { done: `View ${name} in Enrich Layer`, looking: `Enriching ${label}`, failed: `Retry ${label}`, idle: `Enrich ${label} with Enrich Layer` }[shown];
}

export function createMessageLinks(rt: Runtime, view: HostView, people: PersonLookups, companies: CompanyLookups, controls: Controls) {
  const { bracketRuns, ctx, h, React, teamCompanies, teamProfiles } = rt;
  const { useEffect, useSyncExternalStore } = React;
  const { openPerson } = view;
  const { Button, drawShapes } = controls;
  // Profile and company website links carry their own [Enrich] once Buzz draws them with this plugin (registerLink).
  let linksInline = false;

  // The viewer's own email addresses, from their Buzz profile, read once per session and only for a message with an email.
  let ownEmails: Set<string> | null = null;
  let ownEmailsRead: Promise<void> | null = null;
  const ownChanges = createSignal();
  const useOwnEmails = () => useSyncExternalStore(ownChanges.subscribe, ownChanges.version);
  function readOwnEmails() {
    if (ownEmails || ownEmailsRead) return;
    const settle = (emails: Set<string>) => { ownEmails = emails; ownChanges.notify(); };
    const session = rt.relaySession();
    const viewer = session?.viewer;
    const read: ((filters: RelayFilters) => Promise<readonly RelayEventLike[]>) | undefined = typeof session?.read === "function" ? session.read : session?.readRemote;
    if (!hex64(viewer) || typeof read !== "function") { settle(new Set()); return; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    ownEmailsRead = Promise.race([
      Promise.resolve().then(() => read.call(session, [{ kinds: [0], authors: [viewer], limit: 1 }])).then((events) => ownEmailsFrom(events, viewer), () => new Set<string>()),
      new Promise<Set<string>>((resolve) => { timer = setTimeout(() => resolve(new Set()), 2_000); }),
    ]).then((emails) => { clearTimeout(timer); settle(emails); });
  }

  /**
   * One message's text link for one person: [Enrich] before a lookup, [Enriching…] while it runs, [Retry] after a
   * failure, and [View] once someone has looked them up (Personal history, or the team's copy opened this
   * session), from the first frame; an older copy is asked again behind it, never shown as enriching. [Enrich] and
   * [Retry] look the person up where they are (runFromBracket), without opening anything; [View] opens them beside the
   * conversation. With several people or companies in the message, each text names its identifier. Tooltip and
   * accessible name: Enrich <identifier> with Enrich Layer, or View <name> in Enrich Layer.
   */
  function MessageButton({ identifier, place, named, inline = false }: { identifier: IdentifierFields; place: Place; named?: boolean; inline?: boolean }) {
    const entries = rt.useHistory();
    // The team's list once the page has read it: a teammate's shared lookup reads Open (nothing is read for a link).
    const teamNow = rt.useTeam();
    const stored = entries.find((item) => item.key === identifier.key);
    const entry = (stored?.profile ? stored : null) ?? teamProfiles.get(identifier.key)?.entry ?? null;
    const shared = !entry && teamNow.state === "ready" ? teamNow.rows.find((row) => row.key === identifier.key) : null;
    // Wherever the lookup started (this link, another message, a panel, the page, the agent), from the shared state.
    const state = people.lookupState(identifier.key, stored)?.state;
    const run = bracketRuns.get(identifier.key);
    const shown = run === "running" ? "looking" : entry || shared ? "done" : state === "loading" ? "looking"
      : state === "error" || run === "failed" ? "failed" : "idle";
    const name = entry ? profileSummary(entry.profile, entry).name : shared ? shared.name || shared.label : "";
    const label = linkLabel(shown, identifier.label, name);
    function activate() {
      if (shown === "looking") return;
      // A normal lookup: the Personal history, then the team's shared lookups, then Enrich Layer (saved and shared).
      if (shown !== "done") { companies.runFromBracket(identifier.key, () => people.lookup(identifier, { via: "page", background: true })); return; }
      // An older copy is asked again behind the one opened.
      people.lookup(identifier, { via: "page", background: true }).catch(() => {});
      openPerson(identifier.key, place);
    }
    return h(BracketControl, { inline, state: shown, label, onActivate: activate }, messageLinkText(shown, named ? identifier.label : ""));
  }

  /**
   * One bracketed text link: a button under a message, or, inline after a link inside Buzz's anchor, a span with
   * role=button whose click, Enter or Space never reaches the anchor (the website does not open).
   */
  function BracketControl({ inline, state, label, onActivate, hook, children }: { inline: boolean; state: Shown; label: string; onActivate: () => void; hook?: DataHook; children?: ReactNode }) {
    const common = { "data-state": state, "aria-busy": state === "looking" ? "true" as const : undefined, "aria-label": label, title: label, ...hook };
    if (!inline) return h("button", { type: "button", ...common, onClick: (event: SyntheticEvent) => { event.stopPropagation(); onActivate(); } }, children);
    const activate = (event: SyntheticEvent) => { event.preventDefault(); event.stopPropagation(); onActivate(); };
    const ignore = (event: SyntheticEvent) => { event.preventDefault(); event.stopPropagation(); };
    return h("span", { role: "button", tabIndex: 0, className: "el-enrich-link-action", ...common, onClick: activate, onAuxClick: ignore,
      onKeyDown: (event: KeyboardEvent<HTMLSpanElement>) => { if (event.key === "Enter" || event.key === " ") activate(event); } }, children);
  }

  /**
   * The bracketed text of a message link, the Enrich Layer logomark before its word: [◧ Enrich], [◧ Enriching…],
   * [◧ Retry], [◧ View], with the identifier when named. The mark is hidden from assistive technology.
   */
  function messageLinkText(shown: Shown, identifier: string) {
    return h(React.Fragment, null, "[", h(BracketMark), `${LINK_WORDS[shown]}${identifier ? ` ${identifier}` : ""}`, shown === "looking" ? h(EnrichingDots) : null, "]");
  }
  /**
   * The ellipsis after Enriching: three dots appearing one by one (. .. ...) in a slot of fixed width, so the line never
   * moves; the text is a static … (shown instead with reduced motion), the moving dots are drawn by the stylesheet.
   */
  function EnrichingDots() {
    return h("span", { className: "el-enrich-dots", "aria-hidden": "true" },
      h("span", { className: "el-enrich-dots-static" }, "…"), h("span", { className: "el-enrich-dot" }), h("span", { className: "el-enrich-dot" }), h("span", { className: "el-enrich-dot" }));
  }
  function BracketMark() {
    return h("svg", { className: "el-enrich-mark", viewBox: "0 0 60 60", "aria-hidden": "true", focusable: "false" }, drawShapes(LOGOMARK_COLOUR_PATHS));
  }

  /**
   * One message's text link for one company website, as a person's: [Enrich] (tooltip Enrich <domain> with Enrich
   * Layer), or [View] once its full profile has been looked up (View <company> in Enrich Layer); a summary alone
   * reads [Enrich]. [Enrich] looks the website up as its root domain and gets the full profile where it is
   * (enrichCompanyKey), reading [Enriching…] until both are done; [View] opens the company, as it does when there was no full profile to get.
   */
  function CompanyButton({ website, place, named, inline = false }: { website: MessageWebsite; place: Place; named?: boolean; inline?: boolean }) {
    const companyEntries = rt.useCompanies();
    rt.usePending();
    const search = rt.useCompanySearch(website.key);
    const entry = companyEntryFor(companyEntries, website.key);
    const profileKey = entry?.key ?? website.key;
    // The free summary alone is not enriched: [Enrich] until the full profile is kept (or a teammate's opened).
    const done = companyEnriched(entry) || teamCompanies.has(profileKey);
    const profile = rt.companyPending.get(profileKey);
    const run = bracketRuns.get(website.key);
    const shown = run === "running" ? "looking" : done ? "done" : search?.state === "loading" || profile?.state === "loading" ? "looking"
      : search?.state === "failed" || profile?.state === "error" || run === "failed" ? "failed" : run === "answered" ? "done" : "idle";
    const name = entry?.company.name ?? teamCompanies.get(profileKey)?.company.name ?? website.label;
    const label = linkLabel(shown, website.label, name);
    function activate() {
      if (shown === "looking") return;
      if (shown === "done") openPerson(website.key, place);
      else companies.runFromBracket(website.key, () => companies.enrichCompanyKey(website.key));
    }
    return h(BracketControl, { inline, state: shown, label, hook: { "data-company-button": website.domain }, onActivate: activate },
      messageLinkText(shown, named ? website.label : ""));
  }

  /** Buzz's globe link icon (Tabler's world outline, as Buzz's GlobeIcon), 1em. */
  function GlobeIcon() {
    return h("svg", { className: "el-enrich-link-icon", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
      GLOBE_PATHS.map((d) => h("path", { key: d, d })));
  }
  /**
   * A profile or company website link in a message, as Buzz draws a bare web link (LinkLabel): the globe and the URL,
   * shortened past 45 characters to its first 34 and last 10, the icon kept with the first character. Then, in a
   * message and with a key saved, a non-breaking space and [Enrich] / [Enriching…] / [Retry] / [View].
   * A labeled link shows its URL: Buzz gives renderers no label. A composer or preview (interactive false) draws the
   * link only.
   */
  function EnrichLink({ url, interactive }: LinkProps) {
    const apiKey = rt.useKey();
    rt.useSettings(); // a site added to or switched off Skip these sites applies at once
    const key = offeredLinkKey(url, skipSiteList(rt.storage));
    const characters = Array.from(url);
    const text = characters.length > 45 ? `${characters.slice(0, 34).join("")}…${characters.slice(-10).join("")}` : url;
    const link = h("span", { className: "el-enrich-link-url", "data-link-kind": "web" },
      h("span", { className: "el-enrich-link-lead" }, h(GlobeIcon), characters[0] ?? ""), text.slice((characters[0] ?? "").length));
    if (!interactive || !apiKey || !key) return link;
    // Any other key is a profile URL's (offeredLinkKey), so the URL parses as that person.
    const person = key.startsWith("company:") ? null : parseIdentifier(url);
    const bracket = key.startsWith("company:")
      ? h(CompanyButton, { website: { key, domain: key.slice("company:".length), label: key.slice("company:".length) }, place: {}, inline: true })
      : person && !person.error ? h(MessageButton, { identifier: person, place: {}, inline: true }) : null;
    return h(React.Fragment, null, link, " ", bracket);
  }

  /**
   * In a person's panel opened from an email: Look up <domain>, the company of the address (a company website, not
   * the viewer's own domain), opened in this panel's place.
   */
  function EmailCompanyOffer({ email, context }: { email: string; context?: HostPanelContext }) {
    useOwnEmails();
    useEffect(() => { readOwnEmails(); }, []);
    const domain = websiteDomain(email.split("@")[1] ?? "");
    if (!domain || !isCompanySite(domain) || !ownEmails || [...ownEmails].some((own) => own.split("@")[1] === domain)) return null;
    const key = `company:${domain}`;
    const open = () => view.openInPanel(context, key);
    return h("div", { className: "el-enrich-row-actions", "data-email-company": domain },
      h(Button, { title: `Look up ${domain} in Enrich Layer`, onClick: open }, `Look up ${domain}`));
  }

  function MessageButtons({ message, session, channelId, threadRootId, open }: AccessoryProps) {
    const apiKey = rt.useKey();
    useOwnEmails();
    const skipped = !message || message.diff || message.agentEnvelope || message.audience === "agents" || message.pluginRequest;
    const text = skipped ? "" : message.forward?.note ?? message.content;
    // Links carry their own [Enrich] where Buzz lets plugins draw links (registerLink); only emails, which Buzz draws
    // as text, keep a line under the message there. An email's company is offered in the person's panel.
    // A link to a site on Skip these sites (a profile link only when its own host is listed) gets none.
    const ownVersion = ownChanges.version();
    rt.useSettings();
    const sites = skipSiteList(rt.storage);
    const identifiers = React.useMemo(() => (apiKey ? messageIdentifiers(text, { ownEmails }) : [])
      .filter((identifier) => (!linksInline || identifier.kind === "email") && (identifier.kind !== "profile" || !isSkippedSite(websiteDomain(identifier.value), sites))),
    [apiKey, text, ownVersion, sites]);
    const websites = React.useMemo(() => (apiKey && !linksInline ? messageWebsites(text, { ownEmails, emails: false }) : []).filter((website) => !isSkippedSite(website.domain, sites)),
      [apiKey, text, ownVersion, sites]);
    const hasEmail = identifiers.some((identifier) => identifier.kind === "email");
    useEffect(() => { if (hasEmail) readOwnEmails(); }, [hasEmail]);
    // An email waits for the viewer's own addresses (once a session), so their own never flashes up.
    if ((!identifiers.length && !websites.length) || (hasEmail && !ownEmails)) return null;
    const place = { channelId, threadRootId, open };
    const named = identifiers.length + websites.length > 1;
    const viewer = session?.viewer ?? rt.relaySession()?.viewer;
    const isOwn = Boolean(viewer && message?.authorId === viewer && !message?.workflowOwnerId);
    return h("div", { "data-el-enrich-message": "", "data-el-own": isOwn ? "" : undefined, role: "group", "aria-label": "Enrich Layer" },
      identifiers.map((identifier) => h(MessageButton, { key: identifier.key, identifier, place, named })),
      websites.map((website) => h(CompanyButton, { key: website.key, website, place, named })));
  }
  /** A failure while drawing the buttons leaves the message as Buzz drew it. */
  class MessageButtonsBoundary extends React.Component<AccessoryProps, { failed: boolean }> {
    constructor(props: AccessoryProps) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() {}
    render() { return this.state.failed ? null : h(MessageButtons, this.props); }
  }
  function EnrichMessageAccessory(props: AccessoryProps) {
    return h(MessageButtonsBoundary, props);
  }

  /**
   * Profile and company website links get [Enrich] inline, after the link inside Buzz's anchor. The order wins over
   * Buzz's catch-all web link (100) and leaves links another renderer claims at the default band (0) or lower to it.
   * A registration Buzz rejects fails activation, so the error shows in Settings and plugin_status. Then the line
   * under messages.
   */
  function register() {
    if (typeof ctx.conversation?.registerLink === "function") {
      ctx.conversation.registerLink({ id: "enrich-links", title: "Enrich Layer", matches: (url) => offeredLinkKey(url, skipSiteList(rt.storage)) !== null, order: 50,
        className: "el-enrich-link", component: EnrichLink });
      linksInline = true;
    }
    ctx.conversation?.registerAccessory?.({ id: "enrich-people", title: "Enrich Layer", placement: "message", component: EnrichMessageAccessory });
  }

  return { EmailCompanyOffer, register };
}
