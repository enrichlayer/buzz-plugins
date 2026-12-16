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
 *
 * One with a `path` keeps a last version there that does nothing, listed in the team policy as install "manual":
 * Buzz updates the copies people have to it and offers it to nobody, so a copy nobody removed changes nothing.
 */
export const RETIRED: RetiredPlugin[] = [
  { id: "enrichlayer.setup", name: "Vertical Int Setup", reason: "EL Hub does everything it did." },
  { id: "el.hub", name: "EL Hub (old version)", reason: "Replaced by EL Hub from github.com/enrichlayer/buzz-plugins." },
  { id: "enrichlayer.linear-web", name: "Linear (web)", reason: "Parked: the embedded linear.app view cannot use password managers or passkeys. Use the Linear plugin." },
  { id: "enrichlayer.el-buzz-theme", name: "Enrich Layer theme", reason: "Parked: the team uses Buzz's own appearance.", path: "el-buzz-theme" },
];

export const PLUGIN_ID = SELF_ID;
export const PAGE_ID = "main";
export const CHANNELS_PAGE_ID = "channels";
export const API_VERSION = 1;
export const REMINDER_KEY = "enrichlayer.hub:lastReminder";
export const REMINDER_GAP_MS = 20 * 60 * 60 * 1000;
export const REMINDER_CHECK_MS = 60 * 60 * 1000;
/** The Enrich Layer logomark's faces and slabs (brand file enrich-layer-logomark.svg, 60×60), as two paths. */
const LOGOMARK_FACES = "M55.2903,12.8387v9.0323l-16.2581-5.4194,5.4194-14.4516,10.8387,10.8387ZM30,39.4839l25.2903.9032v-9.9355l-19.871-7.2258-5.4194,16.2581ZM39.0323,58h16.2581v-9.0323l-10.8387-4.4729-5.4194,13.5052Z";
const LOGOMARK_SLABS = "M44.4516,2L4.7097,12.8387v9.0322l34.3225-5.4193ZM35.4193,23.2258L4.7097,30.4516v9.9355L30,39.4839ZM4.7097,58h34.3226l5.4194-13.5051-39.7419,4.4729Z";
/**
 * EL Hub's page icon: a rounded tile with the Enrich Layer logomark cut out of it, the slabs half cut. It paints only
 * with currentColor, so Buzz draws it in the row's text colour (src/app/shell/PageIcon.tsx): black on light themes,
 * white on dark ones, and inverted on a selected row. The pages API takes data:image URLs only.
 */
export const PAGE_ICON = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 88 88" fill="currentColor">' +
  `<path fill-rule="evenodd" d="M5-14H55A19,19 0 0 1 74,5V55A19,19 0 0 1 55,74H5A19,19 0 0 1-14,55V5A19,19 0 0 1 5-14Z${LOGOMARK_FACES}${LOGOMARK_SLABS}"/>` +
  `<path opacity=".5" d="${LOGOMARK_SLABS}"/></svg>`);
/**
 * Update and Update all go through requestUpdates (update-requests.ts). Buzz's queueUpdates refuses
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
