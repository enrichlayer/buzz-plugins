// EL Hub: one page that lists the team plugins, shows which are installed, opens Buzz's own
// install review for each missing one, and reminds people while something is missing.
// Buzz plugin API v1: single self-contained module, React from ctx.react, no imports, no build step.
// No host grants, no network, no secrets. The only write is one localStorage key for the reminder time.
//
// Add it once (Settings > Plugins > Add a plugin, this repository, folder `hub`), then install the
// rest from its page. It never installs silently: every Install button opens Buzz's review.

/** Catalog entry: { id, name, description, source?: { repository, reference, path?, commit? } }. */
// The team plugins, in install order. They live in enrichlayer/buzz-plugins; the folder name is the path.
const TEAM_REPOSITORY = "https://github.com/enrichlayer/buzz-plugins.git";
const team = (id, name, description, path) => ({ id, name, description, source: { repository: TEAM_REPOSITORY, reference: "main", path } });

export const CATALOG = [
  team("enrichlayer.setup", "Vertical Int Setup", "Check this machine and browse every open channel", "setup"),
  team("enrichlayer.el-buzz-theme", "Enrich Layer theme", "Dark brand palette, status colours and code rendering", "el-buzz-theme"),
  team("enrichlayer.linear", "Linear", "Linear issues, the writable board and links from Buzz", "linear"),
  team("enrichlayer.annotations", "Annotations", "Turn a message or code selection into a threaded reply", "annotations"),
  team("enrichlayer.coding", "Coding controls", "Answer agent questions and permission prompts in the thread", "coding"),
  team("enrichlayer.review", "Reviews", "Review merge requests, JJ stacks and Buzz review roots", "review"),
  team("enrichlayer.deck", "Operator", "Usage and limits, fleet, dispatch and el-deck utilities", "deck"),
  team("enrichlayer.provision", "Provision", "Mint one agent identity per team role for the signed-in owner", "provision"),
];

const PLUGIN_ID = "enrichlayer.hub";
const PAGE_ID = "main";
const API_VERSION = 1;
const REMINDER_KEY = "enrichlayer.hub:lastReminder";
const REMINDER_GAP_MS = 20 * 60 * 60 * 1000;
const REMINDER_CHECK_MS = 60 * 60 * 1000;
/** Dock icon: the Enrich Layer logomark on a dark tile, as an SVG data URL (the pages API takes data:image URLs only). */
export const DOCK_ICON = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#282828"/><svg x="12" y="10" width="40" height="44" viewBox="6 3 40 44"><polygon points="7.261 18.9527 32.827 14.916 15.2552 12.7424 7.261 18.9527" fill="#688466"/><polygon points="7.2611 12.2248 7.261 18.9527 15.2552 12.7424 7.2611 12.2248" fill="#597358"/><polygon points="15.2552 12.7424 32.827 14.916 36.8637 4.1514 15.2552 12.7424" fill="#8eaa8c"/><polygon points="7.261 32.7449 26.0991 32.0721 13.1011 27.2819 7.261 32.7449" fill="#688466"/><polygon points="7.2611 25.3442 7.261 32.7449 13.1011 27.2819 7.2611 25.3442" fill="#597358"/><polygon points="13.1011 27.2819 26.0991 32.0721 30.1358 19.9619 13.1011 27.2819" fill="#8eaa8c"/><polygon points="30.1357 19.9621 7.2611 25.3442 13.1011 27.2819 30.1357 19.9621" fill="#769174"/><polygon points="7.2611 12.2248 15.2552 12.7424 36.8635 4.1514 7.2611 12.2248" fill="#769174"/><polygon points="7.261 45.8643 32.827 45.8643 15.2552 41.4196 7.261 45.8643" fill="#688466"/><polygon points="7.2612 39.1364 7.261 45.8643 15.2552 41.4196 7.2612 39.1364" fill="#597358"/><polygon points="15.2552 41.4196 32.827 45.8643 36.8637 35.8046 15.2552 41.4196" fill="#8eaa8c"/><polygon points="7.2612 39.1364 15.2552 41.4195 36.8637 35.8046 7.2612 39.1364" fill="#769174"/><path d="M44.9372,12.2248v6.7279l-12.1102-4.0367,4.0367-10.7646,8.0735,8.0735ZM26.0991,32.0721l18.8381.6728v-7.4007l-14.8014-5.3823-4.0367,12.1102ZM32.827,45.8643h12.1102v-6.7279l-8.0735-3.3317-4.0367,10.0596Z" fill="#f3eee8"/></svg></svg>');
const INSTALL_HINT = "Open Settings > Plugins and try again";

/**
 * Event kinds layer 2 might publish; diagnostics only asks session.outbox.supports(kind), never sends.
 * 9 is the ordinary channel message, shown as a baseline next to the two candidates.
 */
export const DIAGNOSTIC_KINDS = [
  { kind: 9, label: "channel message (baseline)" },
  { kind: 1078, label: "regular app event (candidate: status report)" },
  { kind: 30078, label: "addressable app data (candidate: catalog and per-person status)" },
];

// ---- Validation: same grammar as Buzz src/plugins/installer.ts (git sources) ----

const pluginIdRe = /^[a-z][a-z0-9.-]{0,127}$/;
const referenceRe = /^[A-Za-z0-9._/-]{1,200}$/;
const pathSegmentRe = /^[A-Za-z0-9._@+-]{1,100}$/;
const commitRe = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const sshUserRe = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const scpRepositoryRe = /^([A-Za-z0-9][A-Za-z0-9._-]{0,63})@([A-Za-z0-9.-]+):([A-Za-z0-9._~/+-]+)$/;

/** Installer id regex plus the manifest rules: at most 80 bytes, no empty segments, no trailing dot. */
export function isValidPluginId(id) {
  return typeof id === "string" && pluginIdRe.test(id) && id.length <= 80 && !id.includes("..") && !id.includes("-.") && !id.endsWith(".");
}

function githubTree(host, path) {
  const name = host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  return name === "github.com" && path.split("/").filter(Boolean).length !== 2;
}

function gitRepository(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  if (/[\s\p{Cc}\p{Cf}\P{ASCII}]/u.test(value)) return null;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\/[^/?#]*%/.test(value)) return null;
  const scp = scpRepositoryRe.exec(value);
  if (scp) return scp[2].startsWith("-") || githubTree(scp[2], scp[3]) ? null : value;
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "ssh:") ||
      !url.hostname ||
      url.hostname.startsWith("-") ||
      url.password ||
      (url.protocol === "https:" && url.username) ||
      (url.protocol === "ssh:" && url.username && !sshUserRe.test(url.username)) ||
      url.search ||
      url.hash ||
      url.pathname.replaceAll("/", "") === "" ||
      githubTree(url.hostname, url.pathname)
    ) return null;
    return value;
  } catch {
    return null;
  }
}

function gitReference(value) {
  if (
    typeof value !== "string" ||
    !referenceRe.test(value) ||
    value.startsWith("-") ||
    value.startsWith("/") ||
    value.endsWith("/") ||
    value.includes("//") ||
    value.includes("..")
  ) return null;
  return value;
}

function relativePath(value) {
  if (value === ".") return value;
  if (typeof value !== "string" || value.length > 512) return null;
  return value.split("/").every((s) => s !== "." && s !== ".." && pathSegmentRe.test(s)) ? value : null;
}

/** The normalized git install source, or null when any field is outside the grammar Buzz accepts. */
export function parseInstallSource(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { repository, reference, path, commit, ...rest } = input;
  if (Object.keys(rest).length) return null;
  const repo = gitRepository(repository);
  const ref = gitReference(reference);
  if (!repo || !ref) return null;
  const p = path === undefined ? undefined : relativePath(path);
  if (p === null) return null;
  let pin;
  if (commit !== undefined) {
    if (typeof commit !== "string" || !commitRe.test(commit.toLowerCase())) return null;
    pin = commit.toLowerCase();
  }
  return { repository: repo, reference: ref, ...(p === undefined ? {} : { path: p }), ...(pin === undefined ? {} : { commit: pin }) };
}

/**
 * Checks every catalog entry; never throws.
 * Returns rows: { ok: true, id, name, description, source? } or { ok: false, label, error }.
 */
export function validateCatalog(catalog) {
  if (!Array.isArray(catalog)) return [{ ok: false, label: "Plugin list", error: "The plugin list could not be read" }];
  const seen = new Set();
  return catalog.map((entry, i) => {
    const e = entry && typeof entry === "object" ? entry : {};
    const name = typeof e.name === "string" ? e.name.trim() : "";
    const label = name || (typeof e.id === "string" && e.id) || `Entry ${i + 1}`;
    const bad = (error) => ({ ok: false, label, error });
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return bad("This entry is not set up correctly");
    if (!isValidPluginId(e.id)) return bad("This entry has an invalid plugin id");
    if (seen.has(e.id)) return bad("This plugin is listed twice");
    if (!name || name.length > 80) return bad("This entry needs a name");
    if (e.description !== undefined && typeof e.description !== "string") return bad("This entry has an invalid description");
    let source;
    if (e.source !== undefined) {
      source = parseInstallSource(e.source);
      if (!source) return bad("This entry has an invalid install link");
    }
    seen.add(e.id);
    return { ok: true, id: e.id, name, description: e.description ?? "", ...(source ? { source } : {}) };
  });
}

// ---- Status helpers ----

/** Maps the host answer to "installed" | "absent" | "unknown". A missing method is unknown, not absent. */
export function readStatus(installer, id) {
  try {
    if (typeof installer?.getInstallationStatus !== "function") return "unknown";
    const s = installer.getInstallationStatus(id);
    return s === "installed" || s === "absent" ? s : "unknown";
  } catch {
    return "unknown";
  }
}

/** Counts over the valid rows: { missing, unknown, installed }. */
export function countStatuses(rows, statuses) {
  const out = { missing: 0, unknown: 0, installed: 0 };
  for (const r of rows) {
    if (!r.ok) continue;
    const s = statuses[r.id];
    if (s === "installed") out.installed++;
    else if (s === "absent") out.missing++;
    else out.unknown++;
  }
  return out;
}

/** Page header text. */
export function summary({ missing, unknown }) {
  if (missing > 0) return `${missing} to install`;
  if (unknown > 0) return "Could not check yet";
  return "✅ All set";
}

export function statusChip(status) {
  return status === "installed" ? "✅ Installed" : status === "absent" ? "⬜ Not installed" : "Unknown";
}

export function reminderText(missing) {
  return missing === 1 ? "1 company plugin to install" : `${missing} company plugins to install`;
}

/** True when something is missing and the last reminder is at least 20h old (or unreadable, or in the future). */
export function reminderDue(missing, last, now) {
  if (!(missing > 0)) return false;
  const t = typeof last === "string" && last.trim() !== "" ? Number(last) : typeof last === "number" ? last : NaN;
  if (!Number.isFinite(t) || t <= 0 || t > now) return true;
  return now - t >= REMINDER_GAP_MS;
}

// ---- Diagnostics (read only) ----

const yn = (v) => (v ? "yes" : "no");
const errText = (e) => String(e?.message ?? e).slice(0, 120);

/** Plain text lines describing what this Buzz and relay offer. Reads only; never throws. */
export function collectDiagnostics({ installer, relay, pageProps, owner, ids = [] }) {
  const lines = [];
  const add = (label, fn) => {
    try { lines.push(`${label}: ${fn()}`); } catch (e) { lines.push(`${label}: error (${errText(e)})`); }
  };
  add("pluginInstaller available", () => yn(installer));
  add("getInstallationStatus available", () => yn(typeof installer?.getInstallationStatus === "function"));
  add("subscribeInstallationStatus available", () => yn(typeof installer?.subscribeInstallationStatus === "function"));
  add("requestInstall available", () => yn(typeof installer?.requestInstall === "function"));
  add("getInstallationSource available", () => yn(typeof installer?.getInstallationSource === "function"));
  add("install source kinds accepted", () => (Array.isArray(installer?.sources) ? installer.sources.join(", ") : "not listed"));
  for (const id of ids) {
    add(`${id}`, () => {
      const status = typeof installer?.getInstallationStatus === "function" ? installer.getInstallationStatus(id) : "n/a";
      const source = typeof installer?.getInstallationSource === "function" ? installer.getInstallationSource(id) : "n/a";
      return `status ${status}, source ${source}`;
    });
  }

  let session;
  let how = "";
  add("page props received", () => Object.keys(pageProps ?? {}).join(", ") || "none");
  add("session from page prop", () => {
    const s = pageProps?.session;
    if (s && typeof s === "object") { session = s; how = "page prop `session`"; return "yes"; }
    return "no";
  });
  add("relay service", () => {
    if (!relay) return "not available";
    const snap = relay.snapshot();
    const viaService = snap?.session && typeof snap.session === "object";
    if (!session && viaService) { session = snap.session; how = "service `relay` (ctx.reflect.get), snapshot().session"; }
    return `status ${snap?.status ?? "?"}, generation ${snap?.generation ?? "?"}${snap?.cached ? ", cached" : ""}, session ${yn(viaService)}`;
  });
  add("relay session reachable from page", () => (session ? `yes, via ${how}` : "no"));
  add("session.outbox", () => (session ? yn(typeof session.outbox?.supports === "function") : "n/a"));
  for (const { kind, label } of DIAGNOSTIC_KINDS) {
    add(`outbox.supports(${kind}) ${label}`, () => (typeof session?.outbox?.supports === "function" ? yn(session.outbox.supports(kind)) : "n/a"));
  }
  add("channels visible", () => {
    if (typeof session?.channels?.list !== "function") return "n/a";
    const list = session.channels.list();
    const n = Array.isArray(list?.channels) ? list.channels.length : 0;
    return `${n} (list ${list?.status ?? "?"}${list?.coverage ? `, ${list.coverage}` : ""})`;
  });
  add("channel named el-hub", () => {
    if (typeof session?.channels?.list !== "function") return "n/a";
    const channels = session.channels.list()?.channels ?? [];
    return yn(channels.some((c) => typeof c?.name === "string" && c.name.trim().replace(/^#/, "").toLowerCase() === "el-hub"));
  });
  add("plugin apiVersion", () => `${API_VERSION} (from this plugin manifest)`);
  add("plugin revision", () => (owner ? `${owner.id} ${owner.revision ?? "?"}` : "not exposed"));
  add("Buzz app version", () => "not exposed to plugins");
  return lines;
}

// ---- Plugin ----

/** Optional or core service without listing it in inject, so a host lacking it cannot block activation. */
function service(ctx, name) {
  try {
    const s = ctx.reflect?.get?.(name);
    if (s) return s;
  } catch {}
  try { return ctx[name] ?? undefined; } catch { return undefined; }
}

export const inject = ["react", "pages"];

export function apply(ctx) {
  const React = ctx.react;
  const h = React.createElement;
  const rows = validateCatalog(CATALOG);
  const validRows = rows.filter((r) => r.ok);
  const getInstaller = () => service(ctx, "pluginInstaller");
  const target = { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID };

  // Store: installation status per catalog id; listeners notified on change.
  const readAll = () => {
    const installer = getInstaller();
    const statuses = {};
    for (const r of validRows) statuses[r.id] = readStatus(installer, r.id);
    return statuses;
  };
  let state = { statuses: readAll() };
  const listeners = new Set();
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  const getState = () => state;
  const counts = () => countStatuses(rows, state.statuses);
  let onChange = () => {};
  const refresh = () => {
    const next = readAll();
    if (validRows.every((r) => next[r.id] === state.statuses[r.id])) return;
    state = { statuses: next };
    for (const fn of [...listeners]) { try { fn(); } catch {} }
    onChange();
  };
  const useStore = () => React.useSyncExternalStore(subscribe, getState, getState);

  // Live status: subscribe first, then read (the documented order).
  ctx.effect(() => {
    const installer = getInstaller();
    const stops = [];
    if (typeof installer?.subscribeInstallationStatus === "function") {
      for (const r of validRows) {
        try { stops.push(installer.subscribeInstallationStatus(r.id, () => refresh())); } catch {}
      }
    }
    refresh();
    return () => { for (const stop of stops) { try { stop(); } catch {} } listeners.clear(); };
  });

  // Reminders: one OS notification at most every 20h while something is missing.
  let submit;
  try {
    const n = service(ctx, "notifications");
    if (typeof n?.register === "function") submit = n.register({ id: "reminders", label: "Plugin reminders" })?.submit;
  } catch {}
  let sending = false;
  async function maybeRemind() {
    if (sending || typeof submit !== "function") return;
    const { missing } = counts();
    const now = Date.now();
    let last = null;
    try { last = globalThis.localStorage?.getItem(REMINDER_KEY) ?? null; } catch {}
    if (!reminderDue(missing, last, now)) return;
    sending = true;
    try {
      const accepted = await submit({ sourceKey: `missing:${now}`, target, title: "EL Hub", body: reminderText(missing) });
      if (!accepted) return;
      try { globalThis.localStorage?.setItem(REMINDER_KEY, String(now)); } catch {}
    } catch {} finally { sending = false; }
  }
  ctx.effect(() => {
    let stopped = false;
    const check = () => { if (!stopped) void maybeRemind(); };
    onChange = check; // the plugin list may not be ready at activation; re-check when a status arrives
    check();
    const t = setInterval(check, REMINDER_CHECK_MS);
    return () => { stopped = true; onChange = () => {}; clearInterval(t); };
  });

  const muted = { opacity: 0.65 };
  const rowStyle = { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "14px 0", borderTop: "1px solid color-mix(in srgb, currentColor 15%, transparent)" };

  function PluginRow({ row }) {
    const s = useStore();
    const [busy, setBusy] = React.useState(false);
    const [hint, setHint] = React.useState("");
    if (!row.ok) {
      return h("div", { style: rowStyle, role: "alert" },
        h("div", { style: { flex: "1 1 220px", minWidth: 0 } },
          h("div", { style: { fontWeight: 600 } }, row.label),
          h("div", { style: muted }, `⚠️ ${row.error}. Please tell the EL Hub owner.`)));
    }
    const status = s.statuses[row.id] ?? "unknown";
    const install = async () => {
      setBusy(true);
      setHint("");
      let outcome = "unavailable";
      try {
        const installer = getInstaller();
        if (typeof installer?.requestInstall === "function") outcome = await installer.requestInstall(row.source);
      } catch {}
      if (outcome === "unavailable") setHint(INSTALL_HINT);
      else if (outcome === "installed" || outcome === "updated") refresh();
      setBusy(false);
    };
    let action = null;
    if (status === "absent") {
      action = row.source
        ? h("button", { type: "button", onClick: install, disabled: busy, style: { minHeight: 44, minWidth: 120, padding: "8px 20px", fontSize: "1em" } }, busy ? "Opening…" : "Install")
        : h("small", { style: muted }, "Install link coming soon");
    }
    return h("div", { style: rowStyle },
      h("div", { style: { flex: "1 1 220px", minWidth: 0 } },
        h("div", { style: { fontWeight: 600 } }, row.name),
        row.description ? h("div", { style: muted }, row.description) : null,
        hint ? h("div", { role: "status", style: { marginTop: 6 } }, hint) : null),
      h("span", { style: { whiteSpace: "nowrap", ...(status === "unknown" ? muted : {}) } }, statusChip(status)),
      action);
  }

  function Diagnostics({ pageProps }) {
    const [, tick] = React.useState(0);
    React.useEffect(() => {
      const relay = service(ctx, "relay");
      if (typeof relay?.subscribe !== "function") return undefined;
      try { return relay.subscribe(() => tick((n) => n + 1)); } catch { return undefined; }
    }, []);
    useStore();
    const lines = collectDiagnostics({
      installer: getInstaller(),
      relay: service(ctx, "relay"),
      pageProps,
      owner: (() => { try { return ctx.pluginOwner; } catch { return undefined; } })(),
      ids: validRows.map((r) => r.id),
    });
    return h("details", { style: { marginTop: 24 } },
      h("summary", { style: { cursor: "pointer", padding: "10px 0", ...muted } }, "Diagnostics"),
      h("p", { style: muted }, "For the EL Hub owner. Nothing here changes anything; send a screenshot if asked."),
      h("pre", { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", userSelect: "text", fontSize: "0.85em", margin: 0 } }, lines.join("\n")),
      h("button", { type: "button", onClick: () => tick((n) => n + 1), style: { marginTop: 8 } }, "Refresh"));
  }

  function HubPage(props) {
    useStore();
    return h("section", { className: "ui-card", style: { padding: "var(--space-panel-inset)", width: "100%", maxWidth: 640, boxSizing: "border-box" } },
      h("h1", { style: { marginTop: 0 } }, "EL Hub"),
      h("p", { style: { fontSize: "1.15em", fontWeight: 600 }, "aria-live": "polite" }, summary(counts())),
      h("p", { style: muted }, "These are the plugins our team uses in Buzz."),
      ...rows.map((row, i) => h(PluginRow, { key: row.ok ? row.id : `bad-${i}`, row })),
      h(Diagnostics, { pageProps: props }));
  }

  function Badge() {
    useStore();
    const { missing } = counts();
    return missing > 0 ? h("span", { "aria-label": `${missing} to install` }, String(missing)) : null;
  }

  const page = { id: PAGE_ID, title: "EL Hub", component: HubPage, primary: true };
  // Preferred: an icon in the dock (the icon rail). Fall back for hosts that reject a field.
  const attempts = [
    { ...page, placement: "dock", icon: DOCK_ICON, badge: Badge },
    { ...page, badge: Badge },
    page,
  ];
  for (let i = 0; i < attempts.length; i++) {
    try { ctx.pages.register(attempts[i]); break; } catch (e) { if (i === attempts.length - 1) throw e; }
  }
}
