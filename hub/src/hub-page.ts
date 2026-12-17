// EL Hub's page: header, toolbar (summary, Set me up, Update all, Check for updates), the plugin lists, Team status,
// then Readiness, the setup report, Diagnostics and the links to Manage plugins and Browse channels; and its badge.
import type { HubApp } from "./runtime";
import type { CatalogRow, ValidRow } from "./types";
import type { JsonObject } from "./standard/json";
import { CHANNELS_PAGE_ID, PLUGIN_ID, RETIRED } from "./catalog";
import { button, muted } from "./controls";
import { createDiagnosticsPanel } from "./diagnostics-panel";
import { OUTBOX_WARN_AT, outboxFullText } from "./outbox-watch";
import { isBehind } from "./page-state";
import { createPluginList } from "./plugin-list";
import { createReadiness } from "./readiness-view";
import { createSetMeUp } from "./set-me-up";
import { summary } from "./status";
import { HUB_STYLES } from "./styles";
import { createTeamStatus } from "./team-status-view";

export function createHubPage(app: HubApp) {
  const { hub, store, silent, buzz } = app;
  const { React, h, teamRows, extraRows } = hub;
  const { refresh, getState, useStore, counts } = store;
  const { PluginRow, UpdateCheck, ReleaseRole, LastChecked, RetiredRows, UpdateAll, SilentNotice, UpdateAllNotice } = createPluginList(app);
  const TeamStatus = createTeamStatus(app);
  const { Readiness, SetupReport } = createReadiness(app);
  const { currentSteps, SetMeUpButton, SetMeUpNotice } = createSetMeUp(app);
  const Diagnostics = createDiagnosticsPanel(app);

  /** Settings → Plugins → Manage plugins (where "Recommended by" sources show), and Browse channels. */
  function MoreLinks() {
    const [notice, setNotice] = React.useState("");
    if (typeof buzz.getNavigation()?.open !== "function") return h("p", { style: muted }, "Manage plugins: Settings → Plugins → Manage plugins.");
    return h("footer", { "data-el-hub-footer": "" },
      h("button", { ...button(), "data-el-action": "manage-plugins", onClick: async () => setNotice(await buzz.openTarget({ kind: "settings", section: "plugins" }, "Manage plugins")) }, "Manage plugins"),
      h("button", { ...button(), "data-el-action": "browse-channels", onClick: async () => setNotice(await buzz.openTarget({ kind: "page", pluginId: PLUGIN_ID, pageId: CHANNELS_PAGE_ID }, "Browse channels")) }, "Browse channels"),
      notice && h("p", { role: "alert" }, notice));
  }

  /** Buzz's outbox half full (outbox-watch.ts): how many unsent items it holds and what the person can do. */
  function OutboxNotice() {
    app.outbox.useWatch();
    const outstanding = app.outbox.totals?.outstanding ?? 0;
    if (outstanding < OUTBOX_WARN_AT) return null;
    return h("div", { "data-el-notice": "", "data-el-section": "outbox", role: "group", "aria-label": "Unsent items" },
      h("p", { role: "status" }, outboxFullText(outstanding)));
  }

  function HubPage(props: JsonObject) {
    const { statuses, details } = useStore();
    const { installed, missing, unknown, outdated, pinned, remove } = counts();
    // Set me up is the prominent action; a row's own button is prominent only when Set me up has no step for it.
    const first = currentSteps().length ? undefined : teamRows.find(row => row.ok && row.source && statuses[row.id] === "absent");
    const required = teamRows.filter((r) => r.ok).length;
    const pluginList = (list: readonly CatalogRow[], label: string) => h("ul", { "aria-label": label },
      list.map((row, i) => h(PluginRow, { key: (row.ok ? row.id : undefined) ?? i, row, status: row.ok ? statuses[row.id] : undefined, detail: row.ok ? details[row.id] : undefined, first: row === first })));
    silent.useLast();
    // One sentence for every row that is behind: what is really happening and the one action that works, or
    // that there is nothing to do (updateOffer, from the last silent run).
    // A plugin Buzz lists an update for itself: Update opens Buzz's own review for it.
    const behindRows = teamRows.filter((r): r is ValidRow => r.ok && statuses[r.id] === "installed" && isBehind(details[r.id]));
    const buzzOffers = behindRows.some((r) => !!details[r.id]?.latest);
    const behind = behindRows.filter((r) => !details[r.id]?.latest);
    const behindOffer = behind.length ? silent.offerFor(behind.map((r) => r.id)) : null;
    const updateHeader = [buzzOffers && "Choose Update to review the newer version in Buzz. ", behindOffer && `${behindOffer.text} `].filter(Boolean).join("");
    // Title and description on top; below, one toolbar: the summary on the left and a right-aligned
    // action group. Same placement in every state and width.
    return h("section", { "data-el-hub": "", "data-el-page-stack": "" },
      h("style", null, HUB_STYLES),
      h("header", { "data-el-page-header": "", "data-el-hub-header": "" },
        h("div", null,
          h("h1", { "data-el-page-title": "" }, "EL Hub"),
          h("p", { "data-el-page-description": "" },
            missing > 0 && "Choose Install, review access in Buzz, then return here for the next plugin. ",
            updateHeader,
            remove > 0 && "Remove the plugins we no longer use. ",
            unknown > 0 && "Check unknown entries in Settings → Plugins → Manage plugins.",
            installed === required && outdated === 0 && pinned === 0 && remove === 0 && "All team plugins are installed. Readiness below checks credentials and local services."))),
      h(OutboxNotice, null),
      h(ReleaseRole, null),
      h("div", { "data-el-toolbar": "plugins" },
        h("div", null,
          h("div", { role: "status", "data-el-toolbar-summary": "" },
            installed + " of " + required + " installed",
            h("span", { "data-el-muted": "" }, (outdated > 0 ? " · " + outdated + " to update" : "") + (pinned > 0 ? " · " + pinned + (pinned === 1 ? " old version" : " old versions") : ""))),
          h(LastChecked, null)),
        h("div", { "data-el-toolbar-actions": "" },
          h(SetMeUpButton, null),
          h(UpdateAll, null),
          unknown > 0 && h("button", { ...button(), "data-el-action": "check-again", onClick: refresh }, "Check again"),
          h(UpdateCheck, null))),
      h(SilentNotice, null),
      h(SetMeUpNotice, null),
      h(UpdateAllNotice, null),
      h("section", { "data-el-plugin-group": "team", "aria-labelledby": "el-hub-team-plugins" },
        h("h2", { "data-el-section-title": "", id: "el-hub-team-plugins" }, "Team plugins"),
        pluginList(teamRows, "Team plugins")),
      extraRows.length > 0 && h("section", { "data-el-plugin-group": "optional", "aria-labelledby": "el-hub-optional-plugins" },
        h("h2", { "data-el-section-title": "", id: "el-hub-optional-plugins" }, "Optional"),
        h("p", { "data-el-section-note": "" }, "Not everyone needs these. Not counted above and not part of Set me up."),
        pluginList(extraRows, "Optional plugins")),
      h(RetiredRows, null),
      // Team status right after the plugin list; every collapsible/secondary section below it.
      h(TeamStatus, { pageProps: props }),
      h(Readiness, null),
      h(SetupReport, { extraLines: () => getState().retired.map((id) => `Remove: ${RETIRED.find((r) => r.id === id)?.name ?? id} (${id}), no longer used`) }),
      h(Diagnostics, { pageProps: props }),
      h(MoreLinks, null));
  }

  function Badge() {
    useStore();
    const c = counts();
    const n = c.missing + c.outdated + c.pinned + c.remove;
    return n > 0 ? h("span", { "aria-label": summary(c) }, String(n)) : null;
  }

  return { HubPage, Badge };
}
