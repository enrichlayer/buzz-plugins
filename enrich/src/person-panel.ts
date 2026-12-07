// ---------------------------------------------------------------------------------------------------------------
// Enrich Layer's panel beside a conversation: a person or a company, opened from a message's [View].

import type { ComponentProps, ComponentType, ReactNode } from "react";
import type { Panel } from "@buzz/author";
import type { HostPanelContext } from "./standard/host";
import type { HostView } from "./host-view";
import type { PersonLookups } from "./person-lookups";
import type { Runtime } from "./runtime";
import { PERSON_PANEL_PREFIX, companyKey, personKey } from "./identifiers";

/** The panels a person's panel draws: a person's, a company's, and the company of an email address. */
type PanelParts = {
  Detail: ComponentType<{ entryKey: string; companyOffer?: ReactNode }>;
  CompanyDetail: ComponentType<{ entryKey: string; onOpenPerson?: (key: string) => void }>;
  EmailCompanyOffer: ComponentType<{ email: string; context?: HostPanelContext }>;
};

export function registerPersonPanel(rt: Runtime, view: HostView, people: PersonLookups, { Detail, CompanyDetail, EmailCompanyOffer }: PanelParts) {
  const { ctx, h } = rt;
  const { useTabTitle } = view;

  /** One person in Buzz's panel beside the conversation, named by their profile once it is there. */
  function PersonPanel({ target, context }: ComponentProps<Panel["component"]>) {
    rt.useSettings();
    const key = personKey(target);
    const company = key ? null : companyKey(target);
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
    return key ? h(Detail, { entryKey: key, companyOffer })
      : h("div", { "data-el-enrich": "", className: "el-enrich-detail" }, h("p", { className: "el-enrich-note" }, "This link does not name a person."));
  }

  // Its own targets only. A web link in a message is never claimed: Buzz opens a link a panel claims in that panel
  // instead of the website, so a click on a link goes to the link, and [Enrich] beside it is how it is looked up.
  const personPanel: Panel = { id: "person", title: "Enrich Layer", component: PersonPanel,
    matches: (target) => personKey(target) !== null || companyKey(target) !== null };
  if (typeof ctx.panels?.register === "function") ctx.panels.register(personPanel);
}
