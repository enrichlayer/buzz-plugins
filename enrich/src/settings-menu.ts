// ---------------------------------------------------------------------------------------------------------------
// The API key and the Settings menu: the key, the agent and team switches, Clear history and Remove key.

import type { ComponentType, KeyboardEvent, ReactNode } from "react";
import type { PluginMenuItem, PluginMenuProps, PluginUi } from "./standard/host";
import type { Controls } from "./controls";
import type { HostView } from "./host-view";
import type { Runtime, Settings } from "./runtime";
import type { TeamSync } from "./team-sync";
import { messageText } from "./standard/errors";
import { ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, followsTeamDefault, removeKey, saveKey } from "./settings";
import type { SkipChoice, SkipSite } from "./skip-sites";
import { SKIP_SITES_STORAGE, choiceWithSite, choiceWithSiteOn, choiceWithoutSite, readSkipChoice, skipSiteList } from "./skip-sites";

/** A form's submit event, or none when a form is saved another way. */
type Submitted = Readonly<{ preventDefault?: () => void }>;
/** Opens or closes a dialog. */
type OpenChange = (open: boolean) => void;

/** What Clear history says about the history: kept here, and whether each lookup was also shared. */
const historyNote = (teamSharing: boolean) => (teamSharing
  ? "Your history is kept on this computer; each lookup is also shared with your Buzz community unless it is Private. Clearing it here does not remove what was shared."
  : "Your history is kept on this computer and is not shared.");
/** The Settings menu's two switches: each one's stored setting, its label and note, and what changes with it. */
const SETTING_SWITCHES = [
  { storageKey: ASK_AGENT_STORAGE, setting: "askAgent", label: "Ask before my agent looks someone up",
    note: "Your agent asks you in Buzz before it uses credits. People already in your history are answered without asking.", rereadsTeam: false },
  { storageKey: TEAM_SHARING_STORAGE, setting: "teamSharing", label: "Share lookups with my community",
    note: "Your lookups are published to your Buzz community, without emails, phone numbers or posts, and you see theirs.", rereadsTeam: true },
] as const satisfies readonly { storageKey: string; setting: keyof Settings; label: string; note: string; rereadsTeam: boolean }[];

export function createSettingsMenu(rt: Runtime, view: HostView, sync: TeamSync, controls: Controls) {
  const { doc, h, keyChanges, React, storage } = rt;
  const { useEffect, useRef, useState } = React;
  const { hostUi, HostMenu } = view;
  const { Button, GearIcon, SettingSwitch, TermsNote } = controls;
  const forgetKey = () => { removeKey(storage); keyChanges.notify(); };
  /** The two switches, as the Settings menu's children. */
  const settingSwitches = (settings: Settings) => SETTING_SWITCHES.map(({ storageKey, setting, label, note, rereadsTeam }) => h(SettingSwitch, { label, note,
    checked: settings[setting], organizationDefault: followsTeamDefault(storage, storageKey),
    onChange: (on) => { rt.saveSetting(storageKey, on ? "on" : "off"); if (rereadsTeam) sync.readTeam(); } }));

  /** Paste and save a key; `replace` words it for replacing the saved one. */
  function KeyForm({ replace, onSaved }: { replace?: boolean; onSaved?: () => void }) {
    const [draft, setDraft] = useState("");
    const [problem, setProblem] = useState("");
    const save = (event?: Submitted) => {
      event?.preventDefault?.();
      try { saveKey(storage, draft); setDraft(""); setProblem(""); keyChanges.notify(); onSaved?.(); } catch (error) { setProblem(messageText(error)); }
    };
    const placeholder = replace ? "Replace with a new key" : "Paste your API key";
    const submit = replace ? "Replace" : "Save key";
    return h(React.Fragment, null,
      h("form", { className: "el-enrich-row-actions", onSubmit: save },
        hostUi
          ? h("span", { className: "el-enrich-host-field" }, h(hostUi.Input, { type: "password", placeholder,
            "aria-label": "Enrich Layer API key", value: draft, onValueChange: (value) => { setDraft(value); setProblem(""); } }))
          : h("input", { className: "el-enrich-key", type: "password", autoComplete: "off", spellCheck: false, placeholder,
            "aria-label": "Enrich Layer API key", value: draft, onChange: (event) => setDraft(event.target.value) }),
        hostUi
          ? h(Button, { type: "submit", variant: "prominent", size: "md", disabled: !draft.trim() }, submit)
          : h("button", { type: "submit", className: "el-enrich-button", "data-variant": "prominent", disabled: !draft.trim() }, submit)),
      problem ? h("p", { role: "alert", className: "el-enrich-note" }, problem) : null);
  }

  /** Saves the person's Skip these sites choices, which every link and panel reads at once. */
  const saveSkipChoice = (choice: SkipChoice) => rt.saveSetting(SKIP_SITES_STORAGE, JSON.stringify({ added: choice.added, off: choice.off }));
  /**
   * Skip these sites: add a site (a URL or a domain, kept as its bare domain), remove one you added, and switch each
   * built-in or organization site off or on. Buzz's Input, Switch and Button when the host has them.
   */
  function SkipSitesEditor() {
    rt.useSettings();
    const sites = skipSiteList(storage);
    const [draft, setDraft] = useState("");
    const [problem, setProblem] = useState("");
    const add = (event?: Submitted) => {
      event?.preventDefault?.();
      const next = choiceWithSite(readSkipChoice(storage), sites, draft);
      if (next.error !== undefined) { setProblem(next.error); return; }
      saveSkipChoice(next.choice);
      setDraft("");
      setProblem("");
    };
    const source = { you: "Added by you", organization: "Set by your organization", "built-in": "Built in" } as const;
    const row = (site: SkipSite) => {
      const setOn = (on: boolean) => saveSkipChoice(choiceWithSiteOn(readSkipChoice(storage), site.domain, on));
      const note = h("span", { className: "el-enrich-note" }, source[site.source]);
      const control = site.source === "you"
        ? h(React.Fragment, null, h("span", { className: "el-enrich-site-name" }, site.domain),
          h(Button, { variant: "ghost", label: `Remove ${site.domain}`, onClick: () => saveSkipChoice(choiceWithoutSite(readSkipChoice(storage), site.domain)) }, "Remove"))
        : hostUi ? h(hostUi.Switch, { label: site.domain, checked: site.on, onCheckedChange: setOn })
          : h("label", { className: "el-enrich-menu-switch" }, h("input", { type: "checkbox", role: "switch", checked: site.on, onChange: (event) => setOn(event.target.checked) }),
            h("span", { className: "el-enrich-menu-switch-label" }, site.domain));
      return h("li", { key: site.domain, "data-skip-site": site.domain, "data-source": site.source }, control, note);
    };
    return h("div", { className: "el-enrich-sites", "data-skip-sites": "" },
      h("p", { className: "el-enrich-note" }, "Links to these sites and their subdomains get no [Enrich]. Switch one off to get [Enrich] there again."),
      h("form", { className: "el-enrich-row-actions", onSubmit: add },
        hostUi
          ? h("span", { className: "el-enrich-host-field" }, h(hostUi.Input, { placeholder: "example.com", "aria-label": "Site to skip", value: draft,
            onValueChange: (value) => { setDraft(value); setProblem(""); } }))
          : h("input", { className: "el-enrich-key", type: "text", autoComplete: "off", spellCheck: false, placeholder: "example.com", "aria-label": "Site to skip", value: draft,
            onChange: (event) => { setDraft(event.target.value); setProblem(""); } }),
        h(Button, { type: "submit", disabled: !draft.trim() }, "Add")),
      problem ? h("p", { role: "alert", className: "el-enrich-note" }, problem) : null,
      h("ul", { className: "el-enrich-site-list" }, sites.map(row)));
  }

  /** Without a key: the page asks for one before anything else. */
  function KeyCard({ onSaved }: { onSaved: () => void }) {
    return h("section", { className: "el-enrich-card", "aria-label": "Enrich Layer API key" },
      h("h3", { className: "el-enrich-card-title" }, "Enrich Layer API key"),
      h("p", null, "Add your key to look people up."),
      h(KeyForm, { onSaved }),
      h("p", { className: "el-enrich-note" }, "Stored only in Buzz's local storage on this computer, never shared or synced. Get a key at enrichlayer.com/dashboard."),
      h(TermsNote, { className: "el-enrich-note" }, "By adding a key you agree to the Enrich Layer "));
  }

  /**
   * The Settings menu beside the search: the key, the agent and team settings, and the history. A details/summary menu:
   * Escape and a click outside close it; its content is drawn only while it is open.
   */
  function SettingsMenu({ hasHistory }: { hasHistory: boolean }) {
    return hostUi && HostMenu ? h(HostSettingsMenu, { ui: hostUi, menu: HostMenu, hasHistory }) : h(OwnSettingsMenu, { hasHistory });
  }

  /** A Dialog body inside Buzz's portal: our root attribute, so the plugin's scoped notes and spacing apply there too. */
  const dialogBody = (...children: ReactNode[]) => h("div", { "data-el-enrich": "", className: "el-enrich-dialog-body" }, ...children);

  /** Asks before something that cannot be undone: Cancel, then the destructive action. */
  function ConfirmDialog({ ui, open, onOpenChange, title, description, confirm, onConfirm }: { ui: PluginUi; open: boolean; onOpenChange: OpenChange; title: string; description: string; confirm: string; onConfirm: () => void }) {
    return h(ui.Dialog, { open, onOpenChange, title, description, size: "compact",
      actions: h(React.Fragment, null,
        h(ui.Button, { onClick: () => onOpenChange(false) }, "Cancel"),
        h(ui.Button, { variant: "destructive", onClick: () => { onConfirm(); onOpenChange(false); } }, confirm)) });
  }

  /** Replaces the saved key: Buzz's Field and Input, Cancel then Replace key, and the terms the key is used under. */
  function KeyDialog({ ui, open, onOpenChange }: { ui: PluginUi; open: boolean; onOpenChange: OpenChange }) {
    const [draft, setDraft] = useState("");
    const [problem, setProblem] = useState("");
    const formId = "el-enrich-key-dialog";
    const change = (next: boolean) => { if (!next) { setDraft(""); setProblem(""); } onOpenChange(next); };
    const save = (event?: Submitted) => {
      event?.preventDefault?.();
      try { saveKey(storage, draft); keyChanges.notify(); change(false); } catch (error) { setProblem(messageText(error)); }
    };
    return h(ui.Dialog, { open, onOpenChange: change, title: "Enrich Layer API key", size: "compact", dismissOnOutsideClick: !draft,
      description: "Saved only in Buzz's local storage on this computer, never shared or synced.",
      actions: h(React.Fragment, null,
        h(ui.Button, { onClick: () => change(false) }, "Cancel"),
        h(ui.Button, { variant: "prominent", type: "submit", form: formId, disabled: !draft.trim() }, "Replace key")) },
      dialogBody(
        h("form", { id: formId, onSubmit: save },
          h(ui.Field, { label: "New key", error: problem || undefined },
            h(ui.Input, { type: "password", placeholder: "Paste your API key", value: draft, onValueChange: (value) => { setDraft(value); setProblem(""); } }))),
        h(TermsNote, { className: "el-enrich-note" }, "Using a key means you agree to the Enrich Layer ")));
  }

  /**
   * Settings on Buzz's Menu (a gear icon button): the key, the agent and team switches (in a Dialog: a Menu holds only
   * actions), Clear history and Remove key, each confirmed in a Dialog.
   */
  function HostSettingsMenu({ ui, menu: Menu, hasHistory }: { ui: PluginUi; menu: ComponentType<PluginMenuProps>; hasHistory: boolean }) {
    const settings = rt.useSettings();
    const [dialog, setDialog] = useState<"key" | "settings" | "sites" | "clear" | "remove" | null>(null);
    const closeOn = (open: boolean) => { if (!open) setDialog(null); };
    const items: PluginMenuItem[] = [
      { label: "Replace API key…", onSelect: () => setDialog("key") },
      { label: "Agent and team…", onSelect: () => setDialog("settings") },
      { label: "Skip these sites…", onSelect: () => setDialog("sites") },
      { label: "Clear history…", tone: "destructive", disabled: !hasHistory, onSelect: () => setDialog("clear") },
      { label: "Remove API key…", tone: "destructive", onSelect: () => setDialog("remove") },
    ];
    return h(React.Fragment, null,
      h("span", { className: "el-enrich-host-menu", "data-settings-menu": "" }, h(Menu, { items, "aria-label": "Settings", icon: h(GearIcon), align: "end" })),
      h(KeyDialog, { ui, open: dialog === "key", onOpenChange: closeOn }),
      h(ui.Dialog, { open: dialog === "settings", onOpenChange: closeOn, title: "Agent and team",
        actions: h(ui.Button, { variant: "prominent", onClick: () => setDialog(null) }, "Done") },
        dialogBody(...settingSwitches(settings))),
      h(ui.Dialog, { open: dialog === "sites", onOpenChange: closeOn, title: "Skip these sites",
        actions: h(ui.Button, { variant: "prominent", onClick: () => setDialog(null) }, "Done") },
        dialogBody(h(SkipSitesEditor))),
      h(ConfirmDialog, { ui, open: dialog === "clear", onOpenChange: closeOn, title: "Clear your history?", confirm: "Clear history",
        description: historyNote(settings.teamSharing),
        onConfirm: rt.clearHistory }),
      h(ConfirmDialog, { ui, open: dialog === "remove", onOpenChange: closeOn, title: "Remove your API key?", confirm: "Remove key",
        description: "Lookups stop until you add a key again. Your history stays on this computer.",
        onConfirm: forgetKey }));
  }

  function OwnSettingsMenu({ hasHistory }: { hasHistory: boolean }) {
    const menu = useRef<HTMLDetailsElement>(null);
    const settings = rt.useSettings();
    const [open, setOpen] = useState(false);
    const [showSites, setShowSites] = useState(false);
    useEffect(() => {
      // A DOM boundary: a pointerdown on the document targets a node (lib.dom types target as any EventTarget).
      const closeOutside = (event: Event) => { if (menu.current?.open && !menu.current.contains(event.target as Node | null)) menu.current.open = false; };
      doc?.addEventListener("pointerdown", closeOutside);
      return () => doc?.removeEventListener("pointerdown", closeOutside);
    }, []);
    const close = () => {
      if (!menu.current) return;
      menu.current.open = false;
      setOpen(false);
      menu.current.querySelector("summary")?.focus?.();
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDetailsElement>) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    return h("details", { ref: menu, className: "el-enrich-menu", onToggle: (event) => setOpen(event.currentTarget.open), onKeyDown },
      h("summary", { "aria-label": "Settings", title: "Settings" }, h(GearIcon)),
      open ? h("div", { className: "el-enrich-menu-popup" },
        h("div", { className: "el-enrich-menu-label" }, "Enrich Layer API key"),
        h("p", { className: "el-enrich-menu-note" }, "Saved only in Buzz's local storage on this computer, never shared or synced."),
        h(KeyForm, { replace: true, onSaved: close }),
        h("button", { type: "button", className: "el-enrich-menu-item", "data-variant": "danger", onClick: forgetKey }, "Remove key"),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h("div", { className: "el-enrich-menu-label" }, "Agent and team"),
        ...settingSwitches(settings),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h("div", { className: "el-enrich-menu-label" }, "Skip these sites"),
        showSites ? h(SkipSitesEditor) : h("div", null, h(Button, { variant: "ghost", hook: { "data-show-skip-sites": "" }, onClick: () => setShowSites(true) }, "Show sites…")),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h("div", { className: "el-enrich-menu-label" }, "History"),
        h("p", { className: "el-enrich-menu-note" }, historyNote(settings.teamSharing)),
        h("button", { type: "button", className: "el-enrich-menu-item", "data-variant": "danger", disabled: !hasHistory, onClick: () => { rt.clearHistory(); close(); } }, "Clear history"),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h(TermsNote, { className: "el-enrich-menu-note" }, "Enrich Layer ")) : null);
  }

  return { KeyCard, SettingsMenu };
}
