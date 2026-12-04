// Generated from shared/buzz-components.css. Do not edit this block.
// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`
const BUZZ_COMPONENT_CSS = "/* Shared component styles for every plugin: a Buzz adapter for the el-lander packages/ui\n * {Buttons,Inputs,Cards,Sidebar} conventions. Buttons, fields and cards are square;\n * SegmentedControl uses 8px/4px. Edit this file, then run `npm run sync` to embed it in\n * each plugin.js (scripts/sync-buzz-components.mjs; `npm run sync:check` verifies).\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n\n/* Shared UX rules for every plugin root (the EL Hub consistency rules):\n * one focus ring, one notice style, one outline style for secondary buttons, one chip height,\n * and busy buttons that keep their label and size (aria-busy only). */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is(button,a,input,select,textarea,summary,[tabindex]):focus-visible {\n  outline:2px solid var(--border-focus,var(--accent-9)); outline-offset:2px;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice) {\n  box-sizing:border-box; padding:1rem; border:1px solid var(--border); border-radius:0;\n  background:var(--neutral-2); color:var(--neutral-12); font-size:.875rem; line-height:1.45;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice):is([role=alert],[data-el-notice=alert]) {\n  border-color:color-mix(in srgb,var(--text-danger,#e5484d) 45%,var(--border));\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]) {\n  background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]):hover:not(:disabled) {\n  background:var(--neutral-4) !important; border-color:var(--border) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) [data-el-badge] {\n  box-sizing:border-box; min-height:1.5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) button[aria-busy=true] { cursor:progress; }\n";
// END shared/buzz-components.css
// BEGIN version: generated by `npm run sync` from shared/versions.json
export const VERSION = 1;
/** Tells EL Hub which version is running: one key in the app's shared storage. Never throws. */
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.provision", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version
// Enrich Layer provisioning for stock Buzz 1.0 (plugin API v1, no build step).
//
// Why this reaches native: Buzz 1.0 has no author-facing create-agent API. The
// plugin `.agents` service routes sessions and executes turns, and the manifest
// accepts agent type keys, but neither mints an identity. `app_agent_create` is
// the only persistence path (src-tauri/src/app_agents.rs): it generates the key,
// has the signed-in owner attest it, and saves the key, attestation and record
// together, or nothing. Installed plugins load as blob ESM in the app realm
// (src/plugins/modules.ts), so the global Tauri invoke is reachable.
//
// This is deliberately not a documented author surface. Re-verify after every
// Buzz upgrade: the command name, its four arguments and this invoke path.

export const inject = ["react", "pages", "navigation"];

/**
 * Display names match agent-runtime/buzz/profiles.json in the Tools repo.
 *
 * `harness` names the family of agent type each role wants, not a type key and
 * not a model. The real key must be resolved from the app at run time: Buzz
 * registers plugin-contributed types namespaced by their plugin owner, so the
 * Claude Code harness is `buzz.claude-code/claude-code`, and an agent stored
 * under the bare string `claude-code` renders as "Type unavailable" and cannot
 * start. `app_agent_create` only rejects an empty or overlong key, so passing a
 * plausible-but-wrong key mints a dead agent instead of failing.
 */
export const TEAM_SPEC = [
  { role: "orchestrator", name: "Tools Orchestrator", harness: "claude-code" },
  { role: "engineering", name: "Tools Engineering", harness: "claude-code" },
  { role: "marketing", name: "Tools Marketing", harness: "claude-code" },
  { role: "sales", name: "Tools Sales", harness: "claude-code" },
];

const SET_TYPE = "app_agent_set_type";

/**
 * The registered type key for a harness family, from the app's own registry.
 *
 * `ctx.agents.types()` is the authority: `/agents` resolves a card with an
 * exact key match, so anything else leaves the agent unrunnable. Preference
 * order is the namespaced key Buzz's own Claude plugin registers, then any key
 * ending in the family name, then a bare family key, then a looser match.
 */
export function resolveAgentType(types, harness = "claude-code") {
  const keys = (types ?? [])
    .map((type) => (typeof type === "string" ? type : type?.key))
    .filter((key) => typeof key === "string" && key.length > 0);
  return (
    keys.find((key) => key === `buzz.${harness}/${harness}`) ??
    keys.find((key) => key.endsWith(`/${harness}`)) ??
    keys.find((key) => key === harness) ??
    keys.find((key) => key.split("/").includes(harness)) ??
    null
  );
}

const CREATE = "app_agent_create";
const LIST = "app_agent_list";

/** Agent names are compared without case or surrounding space. */
export function normalizeName(name) {
  return String(name ?? "")
    .trim()
    .toLowerCase();
}

// Buzz stores secure community origins as WebSocket relay URLs.
function relayKey(value) {
  try {
    const url = new URL(value);
    if (
      !["https:", "wss:"].includes(url.protocol) ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash
    ) {
      return value;
    }
    return `wss://${url.hostname.replace(/\.$/, "")}${url.port ? `:${url.port}` : ""}`;
  } catch {
    return value;
  }
}

/**
 * Which roles still need an identity.
 *
 * A role is ready when the spec already carries its pubkey, or when a live
 * agent on that relay has the same owner and name. Deleted agents never count,
 * so a deleted role is created again rather than reported present.
 */
export function planProvisioning({ spec, existing, owner, relay, agentType }) {
  const targetRelay = relayKey(relay);
  const live = (existing ?? []).filter(
    (agent) =>
      !agent?.deleted &&
      (!owner || !agent.owner || agent.owner === owner) &&
      (!relay || !agent.relay || relayKey(agent.relay) === targetRelay),
  );
  const byName = new Map(live.map((agent) => [normalizeName(agent.name), agent]));
  const ready = [];
  const create = [];
  for (const role of spec ?? []) {
    const found = role.pubkey
      ? live.find((agent) => agent.pubkey === role.pubkey)
      : byName.get(normalizeName(role.name));
    if (found) {
      // A row whose stored type does not resolve renders as "Type unavailable"
      // and offers no Start, so the page reports it and can repair the key.
      const mismatch = typeof agentType === "string" && agentType.length > 0 && found.type !== agentType;
      ready.push({ role, agent: found, mismatch });
    } else create.push(role);
  }
  return { ready, create };
}

/**
 * The owner pubkey and relay a new agent belongs to.
 *
 * `communityReader.snapshot()` reports the viewer and the selected membership;
 * membership ids can be device-local aliases, so only a URL is accepted as a
 * relay (pass `relayOverride` when the id is an alias).
 */
export function targetFromSnapshot(snapshot, relayOverride) {
  const viewer = snapshot?.viewer;
  if (typeof viewer !== "string" || !/^[0-9a-f]{64}$/.test(viewer)) {
    return { error: "Sign in to Buzz first: provisioning mints an agent for the signed-in owner." };
  }
  const selected = snapshot?.selected ?? snapshot?.memberships?.[0]?.id;
  const relay = isUrl(relayOverride) ? relayOverride : isUrl(selected) ? selected : undefined;
  if (!relay) {
    return {
      owner: viewer,
      error: "Choose a community whose address is a relay URL, or type the relay address.",
    };
  }
  return { owner: viewer, relay };
}

function isUrl(value) {
  return typeof value === "string" && /^https?:\/\/[^\s]+$/i.test(value);
}

/** The main window's Tauri invoke, or undefined outside the desktop app. */
export function nativeInvoke() {
  const internals = globalThis.window?.__TAURI_INTERNALS__;
  return typeof internals?.invoke === "function" ? internals.invoke.bind(internals) : undefined;
}

/**
 * Create the missing roles, one native call each.
 *
 * Roles are independent: a refusal on one is reported and the rest still run,
 * because a half-provisioned team is easier to finish than one that stopped.
 */
export async function provisionTeam({
  spec,
  invoke,
  owner,
  relay,
  agentType,
  create = CREATE,
  list = LIST,
  inspectOnly = false,
  approvedRoles,
}) {
  if (!invoke) {
    return {
      status: "unavailable",
      error:
        "This plugin needs the Buzz desktop app. The browser build has no native agent store, so nothing can be minted here.",
      rows: [],
    };
  }
  if (!agentType && !inspectOnly) {
    return {
      status: "blocked",
      error:
        "The app registered no agent type for this harness, so a new agent could not run. Enable the plugin that provides it in Settings, then press again.",
      rows: [],
    };
  }
  const existing = await invoke(list);
  const { ready, create: missing } = planProvisioning({ spec, existing, owner, relay, agentType });
  const rows = ready.map(({ role, agent, mismatch }) => ({
    role: role.role,
    name: agent.name,
    pubkey: agent.pubkey,
    type: agent.type,
    state: "present",
    mismatch,
  }));
  if (inspectOnly) {
    return { status: "checked", rows: [...rows, ...missing.map(role => ({ ...role, state: "missing" }))] };
  }
  for (const role of missing) {
    if (approvedRoles && !approvedRoles.has(role.role)) {
      rows.push({ ...role, state: "missing" });
      continue;
    }
    try {
      const agent = await invoke(create, {
        destination: relay,
        owner,
        agentType,
        name: role.name,
      });
      rows.push({ role: role.role, name: agent?.name ?? role.name, pubkey: agent?.pubkey, type: agent?.type ?? agentType, state: "created" });
    } catch (error) {
      rows.push({ role: role.role, name: role.name, state: "failed", error: String(error) });
    }
  }
  const failed = rows.filter((row) => row.state === "failed");
  return {
    status: failed.length ? "partial" : "ok",
    rows,
    error: failed.length ? `${failed.length} of ${spec.length} roles were refused: ${failed[0].error}` : undefined,
  };
}

/** Repairs one existing agent whose stored type key does not resolve. */
export async function repairType({ invoke, pubkey, agentType, setType = SET_TYPE }) {
  if (!invoke) throw new Error("This plugin needs the Buzz desktop app.");
  if (!agentType) throw new Error("No agent type was resolved, so nothing was changed.");
  if (!/^[0-9a-f]{64}$/i.test(String(pubkey ?? "")))
    throw new Error("Enter the agent's full public key: 64 hex characters.");
  await invoke(setType, { pubkey, agentType });
  return { pubkey, agentType };
}

const PROVISION_CSS = `
[data-el-provision] { max-width:58rem; margin:auto; min-width:0; color:var(--neutral-12); container:el-provision / inline-size; }
[data-el-provision] :is(h1,h2,p) { margin:0; }
[data-el-provision] h2 { font-size:1rem; }
[data-el-provision] :is(p,small,code), [data-el-provision] td:nth-child(n+4) { overflow-wrap:anywhere; }
[data-el-provision] .type-repair { display:block; margin-top:4px; }
[data-el-provision] td :is([role=status],[role=alert]) { display:block; }
[data-el-provision] .meta { color:var(--neutral-11); }
[data-el-provision] :is(input,button) { max-width:100%; min-width:0; min-height:36px; padding:6px 10px; box-sizing:border-box; color:var(--neutral-12); background:var(--neutral-3); border:1px solid var(--border); font:inherit; }
[data-el-provision] button { cursor:pointer; }
[data-el-provision] button[data-primary] { background:var(--accent-9); color:var(--accent-contrast); }
[data-el-provision] :is(button,input,summary):focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
[data-el-provision] .actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
[data-el-provision] label, [data-el-provision] details[open] > div { display:grid; gap:6px; margin-block:8px; }
[data-el-provision] table { width:100%; border-collapse:collapse; font-size:.875rem; }
[data-el-provision] :is(td,th) { padding:8px; text-align:left; vertical-align:top; border-bottom:1px solid var(--border); }
[data-el-provision] summary { cursor:pointer; }
[data-el-provision] td summary { white-space:nowrap; }
[data-el-provision] code { user-select:all; }
@container el-provision (max-width:34rem) {
  [data-el-provision] thead { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  [data-el-provision] tbody { display:grid; gap:10px; }
  [data-el-provision] tr { display:grid; grid-template-columns:minmax(0,1fr) auto; border-bottom:1px solid var(--border); padding-bottom:8px; }
  [data-el-provision] td { border:0; padding:3px 0; }
  [data-el-provision] td:first-child { grid-area:2/1; }
  [data-el-provision] td:nth-child(2) { grid-area:1/1; font-weight:600; }
  [data-el-provision] td:nth-child(3) { grid-area:1/2; }
  [data-el-provision] td:nth-child(n+4) { grid-column:1/-1; }
}
`;

export function apply(ctx) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  ctx.pages.register({
    id: "provision",
    title: "Provision",
    primary: true,
    layout: "workspace",
    route: { version: 1, validate: (params) => TEAM_SPEC.some(role => role.role === params?.role) },
    component: function ProvisionPage({ navigation } = {}) {
      const requestedRole = TEAM_SPEC.find(role => role.role === navigation?.target?.route?.params?.role);
      const roleRow = React.useRef(null);
      const [report, setReport] = React.useState(null);
      const [busy, setBusy] = React.useState("");
      const [relay, setRelay] = React.useState("");
      const [repairs, setRepairs] = React.useState({});
      const [navigationError, setNavigationError] = React.useState("");
      const [repairKey, setRepairKey] = React.useState("");
      const keyInput = React.useRef(null);
      const action = React.useRef(false);
      const agents = ctx.agents ?? ctx.reflect.get?.("agents");
      const agentType = resolveAgentType(agents?.types?.());
      const community = ctx.reflect.get("communityReader");
      const getTarget = () => targetFromSnapshot(community?.snapshot?.(), relay);
      const target = getTarget();
      const missing = (report?.rows ?? []).filter((row) => row.state === "missing" || row.state === "failed");
      const created = (report?.rows ?? []).filter((row) => row.state === "created").length;
      const present = (report?.rows ?? []).filter((row) => row.state === "present").length;
      const rows = TEAM_SPEC.map(
        (role) => report?.rows?.find((row) => row.role === role.role) ?? { ...role, state: "Not checked" },
      );

      React.useEffect(() => {
        if (!report?.target?.owner || !report.target.relay || !report.observedAt) return;
        const unresolved = (report.rows ?? []).filter(row => ["missing", "failed"].includes(row.state) ||
          row.mismatch);
        const unavailable = !report.rows?.length || !report.agentType;
        const observation = {
          state: unavailable ? "unavailable" : unresolved.length ? "attention" : "ready",
          summary: unavailable ? "Role check unavailable" : unresolved.length
            ? `${unresolved[0].name}${unresolved.length > 1 ? ` and ${unresolved.length - 1} more` : ""} · ${unresolved[0].mismatch ? "type needs repair" : unresolved[0].state}` : `All ${TEAM_SPEC.length} roles checked`,
          checkedAt: report.observedAt,
          ...(unresolved.length ? { checkId: unresolved[0].role } : {}),
        };
        try {
          const origin = relayKey(report.target.relay).replace(/^wss:/, "https:");
          window.sessionStorage.setItem(`el.readiness.v1:roles:${origin}:${report.target.owner}`, JSON.stringify(observation));
          window.dispatchEvent(new window.Event("el-readiness-changed"));
        } catch { /* Displaying the local result does not require session storage. */ }
      }, [report]);
      React.useEffect(() => {
        if (requestedRole && report?.rows?.length) roleRow.current?.focus();
      }, [requestedRole, report]);

      async function run(inspectOnly) {
        if (action.current) return;
        const selected = getTarget();
        if (selected.error) {
          setReport({ error: selected.error });
          return;
        }
        const sameTarget =
          selected.owner === report?.target?.owner && selected.relay === report?.target?.relay;
        if (!inspectOnly && !sameTarget) {
          setReport({ error: "Check team agents for this community before creating identities." });
          return;
        }
        action.current = true;
        setBusy(inspectOnly ? "check" : "create");
        try {
          // A write rechecks the store and is limited to the roles in the last preview.
          const result = await provisionTeam({
            spec: TEAM_SPEC,
            approvedRoles: new Set(missing.map(row => row.role)),
            invoke: nativeInvoke(),
            ...selected,
            agentType,
            inspectOnly,
          });
          setReport({
            ...result,
            agentType, target: selected,
            observedAt: Date.now(), checkedAt: new Date().toLocaleTimeString(),
          });
          setRepairs({});
        } catch (error) {
          setReport({ error: String(error?.message ?? error), target: selected, observedAt: Date.now() });
        } finally {
          action.current = false;
          setBusy("");
        }
      }

      async function repair(pubkey) {
        setRepairs((current) => ({ ...current, [pubkey]: { busy: true } }));
        try {
          await repairType({ invoke: nativeInvoke(), pubkey, agentType });
          setRepairs((current) => ({ ...current, [pubkey]: { fixed: true } }));
        } catch (error) {
          setRepairs((current) => ({ ...current, [pubkey]: { error: String(error?.message ?? error) } }));
        }
      }
      async function configureAgents() {
        setNavigationError("");
        try {
          const result = await ctx.navigation.open({
            version: 1,
            kind: "page",
            pluginId: "buzz.agents",
            pageId: "agents",
          });
          if (result?.status !== "opened")
            setNavigationError(result?.reason || "Buzz could not open Agents.");
        } catch (error) {
          setNavigationError(String(error?.message || error));
        }
      }
      // Progress shows in the caption, the page's one status line; button labels never change while busy.
      const caption = busy === "check" ? "Checking team…" : busy === "create" ? "Creating agents…" : created
        ? `${created} agent${created === 1 ? "" : "s"} created${present ? ` · ${present} already present` : ""}`
        : present === TEAM_SPEC.length
          ? `All ${present} agents already present`
          : missing.length
            ? `${present} present · ${missing.length} to create`
            : "";
      const matching = rows.find((row) => row.pubkey && row.pubkey === repairKey);
      const feedback = (key) =>
        repairs[key]?.error
          ? h("span", { role: "alert" }, repairs[key].error)
          : repairs[key]?.fixed
            ? h("span", { role: "status" }, "Type fixed")
            : null;
      return h(
        "section",
        { "data-el-provision": "", "data-el-page-stack": "", "aria-label": "Provision" },
        h("style", null, PROVISION_CSS + BUZZ_COMPONENT_CSS),
        h("header", { "data-el-page-header": "" }, h("div", null,
          h("h1", { "data-el-page-title": "" }, "Provision"),
          h("p", { "data-el-page-description": "" },
          target.owner
            ? `Owner ${target.owner.slice(0, 8)}… · ${target.relay ?? "Choose a relay"}`
            : "Select your Buzz community to check its team agents."))),
        h(
          "p",
          { className: "meta" },
          agentType
            ? `Agent type: ${agentType}`
            : "No agent type is registered for this harness. Enable its plugin before creating agents.",
        ),
        h(
          "details",
          null,
          h("summary", null, "Use a different relay"),
          h(
            "label",
            null,
            "Relay address",
            h("input", {
              type: "url",
              placeholder: "https://community.example",
              value: relay,
              disabled: Boolean(busy),
              onChange: (e) => {
                setRelay(e.target.value);
                setReport(null);
                setRepairs({});
              },
            }),
          ),
        ),
        requestedRole && !report && h("p", null, `Check team agents to inspect ${requestedRole.name} in this community.`),
        // Always rendered: a reserved line, so the actions below never move when the status changes.
        h("h2", { role: "status", style: { minHeight: "1.5em" } }, caption),
        h(
          "div",
          { className: "actions" },
          h(
            "button",
            {
              type: "button",
              "data-primary": !missing.length || undefined,
              disabled: Boolean(busy),
              "aria-busy": busy === "check" || undefined,
              "data-testid": "provision-check",
              onClick: () => run(true),
            },
            report?.checkedAt ? "Check again" : "Check team agents",
          ),
          missing.length > 0 &&
            h(
              "button",
              {
                type: "button",
                "data-primary": "",
                disabled: Boolean(busy) || !agentType,
                "aria-busy": busy === "create" || undefined,
                "data-testid": "provision-run",
                onClick: () => run(false),
              },
              `Create ${missing.length} missing agent${missing.length === 1 ? "" : "s"}`,
            ),
          (created > 0 || present > 0) &&
            ctx.navigation?.open &&
            h("button", { type: "button", onClick: configureAgents }, "Configure agents"),
        ),
        navigationError && h("p", { role: "alert" }, navigationError),
        missing.length > 0 &&
          h("p", { className: "meta" }, "To create · ", missing.map((row) => row.name).join(", ")),
        report?.error && h("p", { role: "alert" }, report.error),
        h(
          "table",
          { "aria-label": "Team roles" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              ["Role", "Agent", "State", "Public key", "Agent type"].map((label) =>
                h("th", { key: label, scope: "col" }, label),
              ),
            ),
          ),
          h(
            "tbody",
            null,
            rows.map((row) =>
              h(
                "tr",
                { key: row.role, ...(requestedRole?.role === row.role ? { ref: roleRow, tabIndex: -1, "aria-label": row.name } : {}) },
                h("td", null, row.role),
                h("td", null, row.name),
                h("td", null, row.state),
                h(
                  "td",
                  null,
                  row.pubkey
                    ? h(
                        "details",
                        null,
                        h("summary", null, `${row.pubkey.slice(0, 8)}…`),
                        h("code", null, row.pubkey),
                      )
                    : "—",
                ),
                h(
                  "td",
                  null,
                  repairs[row.pubkey]?.fixed
                    ? agentType
                    : row.type || (row.state === "created" || row.state === "present" ? "Not reported" : "—"),
                  row.error && h("p", { role: "alert" }, row.error),
                  row.mismatch &&
                    !repairs[row.pubkey]?.fixed &&
                    h(
                      "button",
                      {
                        type: "button",
                        className: "type-repair",
                        "aria-label": `Fix type for ${row.name} to ${agentType}`,
                        "data-testid": `fix-type-${row.role}`,
                        disabled: repairs[row.pubkey]?.busy,
                        onClick: () => repair(row.pubkey),
                      },
                      "Fix type",
                    ),
                  feedback(row.pubkey),
                ),
              ),
            ),
          ),
        ),
        report?.checkedAt && h("small", { className: "meta" }, `Last checked ${report.checkedAt}.`),
        h(
          "details",
          null,
          h("summary", null, "Repair a stranded agent"),
          h(
            "div",
            null,
            h(
              "label",
              null,
              "Agent public key",
              h("input", {
                ref: keyInput,
                type: "text",
                "data-testid": "repair-pubkey-input",
                placeholder: "64 hexadecimal characters",
                onChange: (e) => setRepairKey(e.target.value.trim().toLowerCase()),
              }),
            ),
            matching && h("p", null, `${matching.name} · ${matching.type ?? "Type not reported"}`),
            h(
              "button",
              {
                type: "button",
                "data-testid": "repair-pubkey-run",
                disabled: !agentType || repairs[repairKey]?.busy,
                onClick: () => {
                  const key = keyInput.current.value.trim().toLowerCase();
                  setRepairKey(key);
                  void repair(key);
                },
              },
              `Repair type to ${agentType ?? "registered type"}`,
            ),
            feedback(repairKey),
          ),
        ),
      );
    },
  });
}
