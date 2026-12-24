// The plugin list and its toolbar: a row per catalog plugin (status chip, Install or Update, More), the retired
// plugins still installed, Check for updates with when it last checked, Update all and their notices.
import type { HubApp } from "./runtime";
import type { CatalogRow, Details, InstallStatus, PluginDetail, SilentRun, Statuses } from "./types";
import { isMac } from "./approve";
import { BELOW_MINIMUM_TEXT } from "./buzz-versions";
import { RETIRED } from "./catalog";
import { actionIcon, button } from "./controls";
import { isBehind } from "./page-state";
import { trackLabel } from "./silent-constants";
import { checkResultText, lastCheckText } from "./silent-updates";
import { removeSteps, rowChip } from "./status";
import { bakedVersionOf, readAnnouncedVersion, versionLabel } from "./versions";

/** One plugin row's props (PluginRow). */
interface PluginRowProps {
  row: CatalogRow;
  status: InstallStatus | undefined;
  detail: PluginDetail | undefined;
  first: boolean;
}

export function createPluginList({ hub, store, silent, updates, buzz }: HubApp) {
  const { React, h, validRows, teamNames, getInstaller } = hub;
  const { refresh, useStore } = store;
  // Before this EL Hub's first updater run has a verdict (and it did not fail or skip): "Checking…", not "Not checked".
  const updaterChecking = (last: SilentRun | null) => isMac() && !hub.updaterRun && last?.outcome !== "failed" && last?.outcome !== "skipped";

  function PluginRow({ row, status, detail, first }: PluginRowProps) {
    const [busy, setBusy] = React.useState(false);
    const [hint, setHint] = React.useState("");
    const u = updates.useUpdates();
    const last = silent.useLast();
    if (!row.ok) return h("li", null, h("p", { role: "alert" }, row.label, " · ", row.error));
    const pinned = status === "installed" && detail?.update === "pinned";
    const outdated = status === "installed" && detail?.update === "available";
    const updating = u.busyIds.includes(row.id);
    const updateNote = updating && u.scope === "all" ? "" : u.notes[row.id];
    // Why a plugin (or an old copy) is still behind after the last silent run, and the one action that works
    // (where to approve it when Buzz holds it), or that it updates by itself.
    const updateHint = (outdated || pinned) && !updating && !updateNote
      ? silent.offerFor([row.id], { candidate: !!detail?.latest }).hint : "";
    const install = async () => {
      setBusy(true);
      setHint("");
      let outcome: unknown = "unavailable";
      try {
        const installer = getInstaller();
        // Only the Install button calls this, and it shows only for a row with a source.
        if (typeof installer?.requestInstall === "function" && row.source) outcome = await installer.requestInstall(hub.trackSource(row.source));
      } catch {}
      if (outcome === "unavailable") setHint(hub.installHint(row.source?.path));
      else if (outcome === "installed" || outcome === "updated") refresh();
      setBusy(false);
    };
    const [removing, setRemoving] = React.useState(false);
    const [removeNote, setRemoveNote] = React.useState("");
    const uninstall = async () => {
      setRemoving(true);
      setRemoveNote(await buzz.openUninstall(row.id, row.name));
      setRemoving(false);
    };
    // The right-hand column has three fixed slots, so a row never reflows between states: the status
    // chip, the primary action (Install / Opening…, Update / Updating…, or reserved empty space) and,
    // for installed plugins, More (Buzz's ui.Menu with Uninstall) or a plain Uninstall button.
    const chip = rowChip(status, detail?.update, updaterChecking(last));
    const primary = status === "absent" && row.source
      ? h("button", { ...button(first), onClick: install, disabled: busy, "data-el-action": "install", "aria-busy": busy || undefined,
          "aria-label": "Install " + row.name, "aria-describedby": row.id },
          busy ? "Opening…" : "Install")
      : updating || ((outdated || pinned) && silent.updatable(row.id))
        ? h("button", { ...button(), onClick: () => { void updates.requestUpdates([row.id], row.id); }, disabled: u.busyIds.length > 0,
            "data-el-action": "update", "aria-busy": updating || undefined, "aria-label": "Update " + row.name, "aria-describedby": row.id },
            updating ? "Updating…" : "Update")
        : null;
    const Menu = buzz.hostMenu();
    const more = status !== "installed" ? null
      : Menu
        ? h(Menu, { items: [{ label: "Uninstall", tone: "destructive", onSelect: () => { void uninstall(); }, disabled: removing || updating }],
            "aria-label": "More actions for " + row.name, align: "end" })
        : h("button", { ...button(), onClick: () => { void uninstall(); }, disabled: removing || updating, "data-el-action": "uninstall",
            "aria-busy": removing || undefined, "aria-label": "Uninstall " + row.name, "aria-describedby": row.id }, "Uninstall");
    return h("li", { "data-plugin": row.id, "data-el-plugin-row": "" },
      h("div", null,
        h("h2", null, row.name),
        h("p", { id: row.id }, row.description),
        status === "installed" && detail?.seen && h("p", { "data-el-plugin-version": "" }, versionLabel(detail.seen.version, detail.seen.since, Date.now())),
        hint && status === "absent" && h("p", { role: "status" }, hint),
        updateNote && (outdated || pinned || updating) && h("p", { role: "status", "data-el-update-note": "" }, updateNote),
        updateHint && h("p", { "data-el-update-hint": "" }, updateHint),
        removeNote && status === "installed" && h("p", { role: "status", "data-el-remove-note": "" }, removeNote)),
      h("div", { "data-el-row-action": "plugin", "data-el-more": Menu ? "menu" : "button" },
        h("span", { "data-el-slot": "status" }, h("span", { "data-el-badge": chip.tone, ...(chip.title ? { title: chip.title } : {}) }, chip.label)),
        h("span", { "data-el-slot": "primary" }, primary),
        h("span", { "data-el-slot": "more" }, more)));
  }

  function UpdateCheck() {
    const busy = updates.useChecking();
    return h("button", { ...button(), "data-el-action": "check-updates", disabled: busy, "aria-busy": busy || undefined,
      "aria-describedby": "el-hub-update-check", onClick: () => { void updates.checkForUpdates(); } },
      actionIcon(hub, "M2 7a6 6 0 0 1 10-3l2 2m0-4v4h-4M14 9a6 6 0 0 1-10 3l-2-2m0 4v-4h4"), "Check for updates");
  }

  function LastChecked() {
    const busy = updates.useChecking();
    const checkedAt = React.useSyncExternalStore(silent.changed.subscribe, () => silent.checkedAt, () => silent.checkedAt);
    const last = silent.useLast();
    const [, tick] = React.useState(0);
    const now = Date.now();
    // A run's result (checkResultText) replaces "Checked <age>" for a minute; the record may come from the EL Hub
    // this one replaced, which writes it after Buzz loaded this one, so re-read it often while it applies.
    const result = busy ? null : checkResultText({ record: updates.readCheckRecord(), now, names: teamNames, outdated: silent.outdatedIds(),
      versionOf: (id) => readAnnouncedVersion(id) ?? bakedVersionOf(id) });
    const recheck = result !== null;
    React.useEffect(() => { const t = setInterval(() => tick((n) => n + 1), recheck ? 5000 : 60000); return () => clearInterval(t); }, [recheck]);
    return h("small", { id: "el-hub-update-check", "data-el-last-checked": "", role: "status", "aria-live": "polite" },
      busy ? "Checking…" : result ?? lastCheckText(last, checkedAt, now));
  }

  /** "No longer used: remove it" for every retired plugin still installed here. */
  function RetiredRows() {
    const { retired } = useStore();
    const [opened, setOpened] = React.useState<Record<string, string>>({});
    if (!retired.length) return null;
    return h("ul", { "aria-label": "Plugins no longer used", "data-el-section": "retired" }, retired.map((id) => {
      const r = RETIRED.find((x) => x.id === id);
      // Never: retired lists installed ids of RETIRED (installedRetired). Reading r.name would throw here too.
      if (!r) throw new TypeError(`${id} is not a retired plugin`);
      const note = opened[id];
      return h("li", { key: id, "data-plugin": id },
        h("div", null,
          h("h2", null, r.name, " ", h("span", { "data-el-badge": "warning" }, "No longer used: remove it")),
          h("p", { id: `retired-${id}` }, r.reason),
          h("p", { role: "status" }, note === undefined ? removeSteps(r.name) : note)),
        h("div", { "data-el-row-action": "" },
          h("button", { ...button(), "data-el-action": "remove", "aria-label": `Remove ${r.name}`, "aria-describedby": `retired-${id}`,
            onClick: async () => { const line = await buzz.openUninstall(id, r.name); setOpened((o) => ({ ...o, [id]: line })); } }, "Remove")));
    }));
  }

  /** Catalog ids (team and optional) that Buzz lists with an update. */
  const outdatedIds = (statuses: Statuses, details: Details) =>
    validRows.filter((r) => statuses[r.id] === "installed" && isBehind(details[r.id]) && silent.updatable(r.id)).map((r) => r.id);

  /** Update all (N): one requestUpdates for every out-of-date plugin. Hidden below two. */
  function UpdateAll() {
    const { statuses, details } = useStore();
    const u = updates.useUpdates();
    const ids = outdatedIds(statuses, details);
    const running = u.scope === "all";
    if (!running && ids.length < 2) return null;
    // Secondary: Set me up is the one primary action. Same place and size while it runs.
    return h("button", { ...button(), "data-el-action": "update-all", disabled: u.busyIds.length > 0, "aria-busy": running || undefined,
      onClick: () => { void updates.requestUpdates(ids, "all"); } }, running ? "Updating…" : `Update all (${ids.length})`);
  }

  /** A Buzz below MIN_BUZZ (or of unknown version): one line above the plugin list (Update still works). */
  function SilentNotice() {
    const last = silent.useLast();
    if (!last?.unsupported) return null;
    return h("div", { "data-el-notice": "", "data-el-section": "silent-updates", role: "group", "aria-label": "Automatic updates" },
      h("p", { role: "status" }, BELOW_MINIMUM_TEXT));
  }

  /** Update all's status line, below the toolbar. Dismiss hides it. */
  function UpdateAllNotice() {
    const { statuses, details } = useStore();
    const u = updates.useUpdates();
    const note = u.notes.all;
    if (!note || (u.scope !== "all" && !outdatedIds(statuses, details).length)) return null;
    return h("div", { "data-el-notice": "", "data-el-section": "updates", role: "group", "aria-label": "Update all" },
      h("p", { role: "status", "aria-live": "polite" }, note),
      u.scope !== "all" && h("div", { "data-el-notice-actions": "" },
        h("button", { ...button(), "data-el-action": "dismiss-updates", onClick: () => updates.setUpdateNote("all", "") }, "Dismiss")));
  }

  function ReleaseRole() {
    const track = hub.useTrack();
    const busy = updates.useChecking();
    const Button = buzz.hostButton();
    const Menu = buzz.hostMenu();
    const isBleeding = track === "bleeding-edge";
    const controls = Button
      ? h("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-2, .5rem)", flexShrink: 0, maxWidth: "100%" }, role: "group", "aria-label": "Release role" },
          h(Button, {
            size: "sm",
            variant: isBleeding ? "subtle" : "prominent",
            disabled: busy,
            onClick: () => silent.setTrack("stable"),
          }, "Stable"),
          h(Button, {
            size: "sm",
            variant: isBleeding ? "prominent" : "subtle",
            disabled: busy,
            onClick: () => silent.setTrack("bleeding-edge"),
          }, "Bleeding edge"))
      : Menu
        ? h(Menu, {
            label: trackLabel(track),
            "aria-label": "Release role",
            align: "end",
            disabled: busy,
            items: [
              { label: "Stable (default)", disabled: !isBleeding, onSelect: () => silent.setTrack("stable") },
              { label: "Bleeding edge", disabled: isBleeding, onSelect: () => silent.setTrack("bleeding-edge") },
            ],
          })
        : null;
    return h("section", { "data-el-section": "release-role", style: { display: "grid", gap: "var(--space-2, .5rem)" }, "aria-labelledby": "el-hub-release-role" },
      h("h2", { "data-el-section-title": "", id: "el-hub-release-role" }, "Release role"),
      h("ul", { "aria-label": "Release role" },
        h("li", { "data-el-role-row": "" },
          h("div", null,
            h("h2", null,
              trackLabel(track), " ",
              h("span", { "data-el-badge": isBleeding ? "warning" : "success" }, isBleeding ? "development" : "Default · main")),
            h("p", null, "Applies to all team plugins on this Mac. Stable follows main (default for everyone); Bleeding edge follows development to test updates early.")),
          controls)));
  }

  return { PluginRow, UpdateCheck, ReleaseRole, LastChecked, RetiredRows, UpdateAll, SilentNotice, UpdateAllNotice };
}
