import type { CatalogEntry, RetiredPlugin } from "./types";

/**
 * Catalog entry: { id, name, description, required, source?: { repository, reference, path?, commit? } }.
 * Only required plugins count toward team setup.
 */
// The team plugins, in install order. They live in enrichlayer/buzz-plugins; the folder name is the path. enrich/ is a
// copy of Enrich Layer's own repository (scripts/mirror-enrich.mjs), so installs keep updating from here.
export const TEAM_REPOSITORY = "https://github.com/enrichlayer/buzz-plugins.git";
const team = (id: string, name: string, description: string, path: string, required: boolean): CatalogEntry => ({ id, name, description, required, source: { repository: TEAM_REPOSITORY, reference: "main", path } });

/**
 * EL Hub itself: the first team plugin, so the list and the count cover every plugin a teammate needs.
 * It is running, so on its own page it is always installed (never an Install button); its update state is
 * Buzz's like any other row. Reports from EL Hubs before it listed itself have no entry for it: that
 * counts as not reported and never lowers anyone's status (see personStatus and reportRowState).
 */
export const SELF_ID = "enrichlayer.hub";

export const CATALOG: CatalogEntry[] = [
  team(SELF_ID, "EL Hub", "Install and update the team plugins, check readiness and see team status.", "hub", true),
  team("enrichlayer.el-buzz-theme", "Enrich Layer theme", "Customize Buzz colors, icons and code display.", "el-buzz-theme", true),
  team("enrichlayer.linear", "Linear", "Preview issues and move cards using your Linear key.", "linear", true),
  team("enrichlayer.annotations", "Annotations", "Reply to a selected passage or lines of code.", "annotations", true),
  team("enrichlayer.coding", "Coding controls", "Answer agent questions and review requests in a thread.", "coding", true),
  team("enrichlayer.review", "Reviews", "Read diffs with Git or JJ. The optional enrichlayer-review-provider helper reads hosted code and posts to enabled MRs or PRs.", "review", true),
  team("enrichlayer.alerts", "Grafana Alerts", "For responders with private channel access. Claim incidents with ordinary Buzz thread replies.", "alerts", false),
  team("enrichlayer.enrich", "Enrich Layer", "Look up people by work email or profile URL, and companies by name or website, with your own Enrich Layer key; your Buzz agent can too.", "enrich", false),
  team("enrichlayer.standups", "Standups", "Daily updates. Runs the read-only enrichlayer-standups Control Panel helper for Vertical Int.", "standups", true),
  team("enrichlayer.unfurl", "el-unfurl", "Preview public X and Twitter links. X sees your IP address and the post IDs you view.", "unfurl", true),
  team("enrichlayer.deck", "Operator", "Monitor agents and dispatch work. Requires team services and local programs.", "deck", true),
  team("enrichlayer.provision", "Provision", "Can list agents, create identities and change agent types. Buzz omits this native access from its review.", "provision", true),
];

/**
 * Plugins we no longer ship. If one is still installed, Hub shows "No longer used: remove it", counts it
 * as needing action and reports it (payload field `retired`). Buzz gives plugins no remove call, so
 * Remove opens the plugin's page in Manage plugins and shows the steps (see REMOVE_STEPS).
 */
export const RETIRED: RetiredPlugin[] = [
  { id: "enrichlayer.setup", name: "Vertical Int Setup", reason: "EL Hub does everything it did." },
  { id: "el.hub", name: "EL Hub (old version)", reason: "Replaced by EL Hub from github.com/enrichlayer/buzz-plugins." },
  { id: "enrichlayer.linear-web", name: "Linear (web)", reason: "Parked: the embedded linear.app view cannot use password managers or passkeys. Use the Linear plugin." },
];

export const PLUGIN_ID = SELF_ID;
export const PAGE_ID = "main";
export const CHANNELS_PAGE_ID = "channels";
export const API_VERSION = 1;
export const REMINDER_KEY = "enrichlayer.hub:lastReminder";
export const REMINDER_GAP_MS = 20 * 60 * 60 * 1000;
export const REMINDER_CHECK_MS = 60 * 60 * 1000;
/** Dock icon: the Enrich Layer logomark on a dark tile, as an SVG data URL (the pages API takes data:image URLs only). */
export const DOCK_ICON = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#282828"/><svg x="12" y="10" width="40" height="44" viewBox="6 3 40 44"><polygon points="7.261 18.9527 32.827 14.916 15.2552 12.7424 7.261 18.9527" fill="#688466"/><polygon points="7.2611 12.2248 7.261 18.9527 15.2552 12.7424 7.2611 12.2248" fill="#597358"/><polygon points="15.2552 12.7424 32.827 14.916 36.8637 4.1514 15.2552 12.7424" fill="#8eaa8c"/><polygon points="7.261 32.7449 26.0991 32.0721 13.1011 27.2819 7.261 32.7449" fill="#688466"/><polygon points="7.2611 25.3442 7.261 32.7449 13.1011 27.2819 7.2611 25.3442" fill="#597358"/><polygon points="13.1011 27.2819 26.0991 32.0721 30.1358 19.9619 13.1011 27.2819" fill="#8eaa8c"/><polygon points="30.1357 19.9621 7.2611 25.3442 13.1011 27.2819 30.1357 19.9621" fill="#769174"/><polygon points="7.2611 12.2248 15.2552 12.7424 36.8635 4.1514 7.2611 12.2248" fill="#769174"/><polygon points="7.261 45.8643 32.827 45.8643 15.2552 41.4196 7.261 45.8643" fill="#688466"/><polygon points="7.2612 39.1364 7.261 45.8643 15.2552 41.4196 7.2612 39.1364" fill="#597358"/><polygon points="15.2552 41.4196 32.827 45.8643 36.8637 35.8046 15.2552 41.4196" fill="#8eaa8c"/><polygon points="7.2612 39.1364 15.2552 41.4195 36.8637 35.8046 7.2612 39.1364" fill="#769174"/><path d="M44.9372,12.2248v6.7279l-12.1102-4.0367,4.0367-10.7646,8.0735,8.0735ZM26.0991,32.0721l18.8381.6728v-7.4007l-14.8014-5.3823-4.0367,12.1102ZM32.827,45.8643h12.1102v-6.7279l-8.0735-3.3317-4.0367,10.0596Z" fill="#f3eee8"/></svg></svg>');
/**
 * Update and Update all go through requestUpdates (see "Updates" in apply). Buzz's queueUpdates refuses
 * tokens it still lists in its snapshot while a check runs, once a plugin's own check is over an hour
 * old, and after its provider is replaced, so requestUpdates reads fresh tokens, waits out a running
 * check, refreshes and retries once. Still behind: Buzz's own review at the team's freshly verified pin
 * (approveInBuzz), where updateOffer says only an approval is missing. These are its texts.
 */
export const UPDATE_OPENED = "Buzz opened the update review. Confirm it there.";
export const UPDATE_FAILED = "EL Hub could not finish this update. Choose Update to try again; Diagnostics has details.";
/** How long requestUpdates waits for a running check, and Buzz's per-caller refresh throttle. */
export const UPDATE_SETTLE_MS = 30000;
export const UPDATE_THROTTLE_MS = 60000;
export const INSTALL_HINT = "In Settings → Plugins → Manage plugins → Add, use https://github.com/enrichlayer/buzz-plugins.git on main and select folder ";

/**
 * Event kinds layer 2 might publish; diagnostics only asks session.outbox.supports(kind), never sends.
 * 9 is the ordinary channel message, shown as a baseline next to the two candidates.
 */
export const DIAGNOSTIC_KINDS = [
  { kind: 9, label: "channel message (baseline)" },
  { kind: 1078, label: "regular app event (not in the Buzz write list)" },
  { kind: 30078, label: "addressable app data (Buzz signs it only as an encrypted channel recipe)" },
  { kind: 30315, label: "user status (team status reports use this)" },
];
