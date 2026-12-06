import type { Context } from "@buzz/author";
import { registerAgentTools } from "./agent-tools";
import { createCompanyDetail } from "./company-detail";
import { createCompanyLookups } from "./company-lookups";
import { createControls } from "./controls";
import { createHostView } from "./host-view";
import { PAGE_ICON } from "./icons";
import { companyKey, personKey } from "./identifiers";
import { fieldOf } from "./standard/json";
import { createMessageLinks } from "./message-links";
import { createEnrichPage } from "./page";
import { createPersonDetail } from "./person-detail";
import { createPersonLookups } from "./person-lookups";
import { registerPersonPanel } from "./person-panel";
import { createRuntime } from "./runtime";
import { createSettingsMenu } from "./settings-menu";
import { ENRICH_CSS } from "./styles";
import { createTeamSync } from "./team-sync";

// ---------------------------------------------------------------------------------------------------------------
// Plugin: apply creates the runtime (the state every part shares) and hands it to each part in turn: the team's
// relay, person and company lookups, the agent tools, then what Buzz draws (controls, Settings, the panels, the page,
// the message links), registered in that order.

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

export function apply(ctx: Context) {
  announceVersion();
  const doc = globalThis.document;
  if (doc?.head) {
    const sheet = doc.createElement("style");
    sheet.textContent = ENRICH_CSS;
    doc.head.appendChild(sheet);
    ctx.effect?.(() => () => sheet.remove());
  }
  const rt = createRuntime(ctx);
  const sync = createTeamSync(rt);
  const people = createPersonLookups(rt, sync);
  const companies = createCompanyLookups(rt, sync);
  registerAgentTools(rt, sync, people, companies);

  const view = createHostView(ctx);
  const controls = createControls(rt, view);
  const { KeyCard, SettingsMenu } = createSettingsMenu(rt, view, sync, controls);
  const { Detail } = createPersonDetail(rt, sync, people, controls);
  const { CompanyDetail } = createCompanyDetail(rt, view, sync, companies, controls);
  const { EnrichPage } = createEnrichPage(rt, view, sync, people, companies, controls, { KeyCard, SettingsMenu, Detail, CompanyDetail });
  const messageLinks = createMessageLinks(rt, view, people, companies, controls);
  messageLinks.register();
  registerPersonPanel(rt, view, people, controls, { Detail, CompanyDetail, EmailCompanyOffer: messageLinks.EmailCompanyOffer });

  ctx.pages.register({
    id: "enrich",
    title: "Enrich Layer",
    layout: "workspace",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => personKey(fieldOf(params, "person")) !== null || companyKey(fieldOf(params, "person")) !== null },
    component: EnrichPage,
  });
}
