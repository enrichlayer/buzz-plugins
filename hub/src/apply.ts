// apply: starts EL Hub's parts in order (page state, silent updates, reminders, the outbox watch), then registers its
// two pages.
import type { Context, Page } from "@buzz/author";
import { registerAgentStandard } from "./agent-standard";
import { createBuzzServices } from "./buzz-services";
import { CHANNELS_PAGE_ID, PAGE_ICON, PAGE_ID } from "./catalog";
import { createChannelsPage } from "./channels-page";
import { createHubPage } from "./hub-page";
import { INERT_OUTBOX_WATCH, startOutboxWatch } from "./outbox-watch";
import { createPageStore } from "./page-state";
import { startReminders } from "./reminders";
import { createRuntime } from "./runtime";
import { createSilentUpdates } from "./silent-run";
import { publishTeamDefaults } from "./team-defaults";
import { createUpdateRequests } from "./update-requests";

/** Writes this plugin's version announcement; defined by the version block the build puts first (scripts/plugin-build-config.mjs). */
declare function announceVersion(): void;

export const inject = ["react", "pages", "host", "agents"];

export function apply(ctx: Context) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  publishTeamDefaults();
  const hub = createRuntime(ctx);
  const store = createPageStore(hub);
  const silent = createSilentUpdates(hub, store);
  startReminders(hub, store);
  const buzz = createBuzzServices(hub);
  const updates = createUpdateRequests(hub, store, silent);
  // A watch that throws must not stop the pages from registering below.
  let outbox = INERT_OUTBOX_WATCH;
  try { outbox = startOutboxWatch(hub, buzz); } catch {}
  const app = { hub, store, silent, updates, buzz, outbox };
  const { HubPage, Badge } = createHubPage(app);
  const ChannelsPage = createChannelsPage(app);

  const page = { id: PAGE_ID, title: "EL Hub", component: HubPage, primary: true };
  // Preferred: with its icon and badge (placement "dock" is the icon rail of older Buzz builds). Fall back for hosts that reject a field.
  const attempts = [
    { ...page, placement: "dock", icon: PAGE_ICON, badge: Badge },
    { ...page, badge: Badge },
    page,
  ];
  for (let i = 0; i < attempts.length; i++) {
    // placement "dock" is newer than the vendored SDK's Page; a host that rejects a field throws and the next attempt runs.
    try { ctx.pages.register(attempts[i] as Page); break; } catch (e) { if (i === attempts.length - 1) throw e; }
  }
  // Keep the pages and updater usable even if this Buzz cannot register agent tools.
  try { registerAgentStandard(ctx.agents); } catch {}
  // A second page; a host that rejects it still has the main page.
  try { ctx.pages.register({ id: CHANNELS_PAGE_ID, title: "Browse channels", component: ChannelsPage }); } catch {}
}
