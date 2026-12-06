// ---------------------------------------------------------------------------------------------------------------
// Enrich Layer's panel beside a conversation: a person or a company, opened from a message link or its link menu.

import type { ComponentProps, ComponentType, ReactNode } from "react";
import type { Panel } from "@buzz/author";
import type { IdentifierFields } from "./types";
import type { HostPanel, HostPanelContext } from "./standard/host";
import type { Controls } from "./controls";
import type { HostView } from "./host-view";
import type { PersonLookups } from "./person-lookups";
import type { Runtime } from "./runtime";
import { LOGOMARK_PATHS } from "./icons";
import { PERSON_PANEL_PREFIX, companyKey, parseIdentifier, personKey } from "./identifiers";
import { offeredLinkKey, skipSiteList } from "./skip-sites";

/** The panels a person's panel draws: a person's, a company's, and the company of an email address. */
type PanelParts = {
  Detail: ComponentType<{ entryKey: string; starting?: IdentifierFields | null; companyOffer?: ReactNode }>;
  CompanyDetail: ComponentType<{ entryKey: string; onOpenPerson?: (key: string) => void }>;
  EmailCompanyOffer: ComponentType<{ email: string; context?: HostPanelContext }>;
};

export function registerPersonPanel(rt: Runtime, view: HostView, people: PersonLookups, controls: Controls, { Detail, CompanyDetail, EmailCompanyOffer }: PanelParts) {
  const { ctx, h, history, React } = rt;
  const { useEffect } = React;
  const { useTabTitle } = view;

  /** One person in Buzz's panel beside the conversation, named by their profile once it is there. */
  function PersonPanel({ target, context }: ComponentProps<Panel["component"]>) {
    rt.useSettings();
    const linked = String(target).startsWith(PERSON_PANEL_PREFIX) ? null : offeredLinkKey(target, skipSiteList(rt.storage));
    const key = personKey(target) ?? (linked?.startsWith("company:") ? null : linked);
    const company = key ? null : companyKey(target) ?? linked;
    // Opened from a profile link's link menu: the same lookup as the message's button (history, the team, then Enrich
    // Layer); the panel shows it looking from the first frame.
    // key and linked are a profile URL's person (offeredLinkKey), so target parses as that person.
    const parsedLink = key && linked ? parseIdentifier(target) : null;
    const linkedPerson = parsedLink && !parsedLink.error ? parsedLink : null;
    useEffect(() => {
      if (!linkedPerson || !key || people.lookupState(key, history.get(key))?.state === "loading") return;
      people.lookup(linkedPerson, { via: "page", background: true }).catch(() => {});
    }, [target]);
    const entries = rt.useHistory();
    const companies = rt.useCompanies();
    rt.useTeam();
    useTabTitle?.(key ? people.personLabel(key, entries) : company ? companies.find((item) => item.key === company)?.company.name ?? company.slice(8) : "Enrich Layer");
    if (company) {
      // A person at this company opens in this panel's place, else beside the conversation or on the page.
      const openPersonHere = (personKeyToOpen: string) => view.openInPanel(context, personKeyToOpen);
      return h(CompanyDetail, { entryKey: company, onOpenPerson: openPersonHere });
    }
    const companyOffer = key?.startsWith("email:") ? h(EmailCompanyOffer, { email: key.slice("email:".length), context }) : null;
    return key ? h(Detail, { entryKey: key, starting: linkedPerson, companyOffer })
      : h("div", { "data-el-enrich": "", className: "el-enrich-detail" }, h("p", { className: "el-enrich-note" }, "This link does not name a person."));
  }

  /** The link menu's icon: the Enrich glyph at Buzz's 16px menu icon size. */
  function LinkMenuIcon() {
    return h("svg", { viewBox: "0 0 60 60", width: 16, height: 16, fill: "currentColor", "aria-hidden": "true" }, controls.drawShapes(LOGOMARK_PATHS));
  }

  // Its own targets, and web links to a profile or a company website, whose link menu offers Enrich profile. Only the
  // link menu field, which an older Buzz may refuse, is retried without.
  const personPanel: Panel = { id: "person", title: "Enrich Layer", component: PersonPanel,
    matches: (target) => (String(target).startsWith(PERSON_PANEL_PREFIX) ? personKey(target) !== null || companyKey(target) !== null : offeredLinkKey(target, skipSiteList(rt.storage)) !== null) };
  const withLinkMenu: HostPanel = { ...personPanel, linkMenu: { label: "Enrich profile", icon: LinkMenuIcon } };
  if (typeof ctx.panels?.register === "function") {
    try { ctx.panels.register(withLinkMenu); } catch { ctx.panels.register(personPanel); }
  }
}
