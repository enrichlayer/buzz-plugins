// el-unfurl's card in Buzz's Settings, for the selected community: its channels, each with Buzz's own switch for "no
// link preview cards here". Modelled on Buzz's settings rows (SwitchPreferenceRow in a SettingsGroup, as Notifications
// lists its choices: src/shared/design-system/ui/SwitchPreferenceRow.tsx, styles/settings-group.css), drawn with
// core tokens only.
import type * as React from "react";
import type { SwitchUi } from "./host";
import type { QuietChannelRow, QuietChannels } from "./quiet";

/** The parts of the host's React the settings card uses (ctx.react). */
export type SettingsReact = Pick<typeof React, "createElement" | "useEffect" | "useId" | "useState">;

/** What the card says first: what the switches do, and where they apply. */
export const QUIET_SETTINGS_INTRO =
  "No link preview cards in the channels switched on here, for you on this device. It applies to the channel you " +
  "have open and its threads: where a channel's messages show elsewhere, such as on a plugin's page, cards still show.";

/** The line under a channel the team default names. */
export function teamDefaultHint(row: QuietChannelRow): string | null {
  if (!row.teamDefault) return null;
  return row.chosen ? "Team default: no previews" : "Quiet by team default";
}

/** The Settings card's component: re-drawn whenever a choice, the team default or the channel list changes. */
export function createQuietSettings(
  react: SettingsReact, quiet: QuietChannels, ui: SwitchUi, loadChannels: () => void,
): React.FC {
  const { createElement: h, useEffect, useId, useState } = react;
  const { Switch } = ui;

  function ChannelRow({ row, scope, id }: { row: QuietChannelRow; scope: string; id: string }) {
    const hint = teamDefaultHint(row);
    return h("div", { className: "el-unfurl-settings-row", "data-channel": row.id },
      h("span", { className: "el-unfurl-settings-text" },
        h("label", { className: "el-unfurl-settings-name", htmlFor: id, dir: "auto" }, row.name),
        hint && h("span", { className: "el-unfurl-settings-hint" }, hint)),
      h(Switch, {
        id,
        "aria-label": "No link previews in " + row.name,
        checked: row.quiet,
        onCheckedChange: (checked: boolean) => quiet.choose(scope, row.id, checked),
      }));
  }

  function QuietChannelsSettings() {
    const [, setVersion] = useState(0);
    const prefix = useId();
    useEffect(() => quiet.subscribe(() => setVersion(version => version + 1)), []);
    useEffect(loadChannels, []);
    const view = quiet.settingsView();
    const note = (text: string) => h("p", { className: "el-unfurl-settings-note" }, text);
    return h("section", { className: "el-unfurl-settings", "aria-label": "Channels without link previews" },
      h("p", { className: "el-unfurl-settings-intro" }, QUIET_SETTINGS_INTRO),
      view.kind === "offline" ? note("Your channels show here once Buzz is connected to this community.")
        : view.kind === "loading" ? note("Loading channels…")
          : !view.rows.length ? note("No channels yet.")
            : h("div", { className: "el-unfurl-settings-group" },
              view.rows.map(row => h(ChannelRow, { key: row.id, row, scope: view.scope, id: prefix + "-" + row.id }))));
  }

  return QuietChannelsSettings;
}
