// Local two-stage check-in / check-out color reminders (Orange at reminder time, Red past overdue time) and Standups'
// Settings card (Settings → Plugins → Standups), including the toggle to show or hide the Standups sidebar widget.
import type { SettingsCard } from "@buzz/author";
import type { ComponentType } from "react";
import type { PluginUi } from "./standard/host";
import { fieldOf, isObject, parseJson } from "./standard/json";
import { readStored, writeStored } from "./standard/storage";
import type { HostContext } from "./types";

export const REMINDERS_STORAGE_KEY = "enrichlayer.standups.reminders";
export const DEFAULT_CHECK_IN_ORANGE = "10:00";
export const DEFAULT_CHECK_IN_RED = "12:00";
export const DEFAULT_CHECK_OUT_ORANGE = "17:00";
export const DEFAULT_CHECK_OUT_RED = "19:00";
export const REMINDER_TICK_MS = 30_000;

export type ReminderStage = "none" | "orange" | "red";

export type ReminderSettings = Readonly<{
  showSidebar: boolean;
  enabled: boolean;
  weekdaysOnly: boolean;
  checkInOrange: string;
  checkInRed: string;
  checkOutOrange: string;
  checkOutRed: string;
}>;

export const DEFAULT_REMINDERS: ReminderSettings = {
  showSidebar: true,
  enabled: true,
  weekdaysOnly: true,
  checkInOrange: DEFAULT_CHECK_IN_ORANGE,
  checkInRed: DEFAULT_CHECK_IN_RED,
  checkOutOrange: DEFAULT_CHECK_OUT_ORANGE,
  checkOutRed: DEFAULT_CHECK_OUT_RED,
};

/** Parses "HH:MM" (24h) or "10am" / "5:30 pm" (12h) into normalized "HH:MM", or null when invalid. */
export function parseLocalTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  const m12 = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/.exec(trimmed);
  if (m12) {
    const rawH = Number(m12[1]);
    const mins = Number(m12[2] ?? "0");
    if (rawH < 1 || rawH > 12 || mins < 0 || mins > 59) return null;
    const hours = (rawH % 12) + (m12[3] === "pm" ? 12 : 0);
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  }
  const m24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!m24) return null;
  const hours = Number(m24[1]);
  const mins = Number(m24[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

/** Minutes since local midnight for a valid "HH:MM" string. */
export function timeMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Formats "HH:MM" in this device's locale (e.g. "10:00 AM", "5:00 PM"). */
export function formatLocalTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h ?? 0, m ?? 0).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function readReminderSettings(): ReminderSettings {
  const parsed = parseJson(readStored(REMINDERS_STORAGE_KEY));
  if (!isObject(parsed)) return DEFAULT_REMINDERS;
  return {
    showSidebar: typeof parsed.showSidebar === "boolean" ? parsed.showSidebar : DEFAULT_REMINDERS.showSidebar,
    enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : DEFAULT_REMINDERS.enabled,
    weekdaysOnly: typeof parsed.weekdaysOnly === "boolean" ? parsed.weekdaysOnly : DEFAULT_REMINDERS.weekdaysOnly,
    checkInOrange: parseLocalTime(parsed.checkInOrange) ?? DEFAULT_CHECK_IN_ORANGE,
    checkInRed: parseLocalTime(parsed.checkInRed) ?? DEFAULT_CHECK_IN_RED,
    checkOutOrange: parseLocalTime(parsed.checkOutOrange) ?? DEFAULT_CHECK_OUT_ORANGE,
    checkOutRed: parseLocalTime(parsed.checkOutRed) ?? DEFAULT_CHECK_OUT_RED,
  };
}

export function createRemindersStore() {
  let current = readReminderSettings();
  let version = 0;
  const listeners = new Set<() => void>();
  const save = (next: ReminderSettings) => {
    if (
      next.showSidebar === current.showSidebar &&
      next.enabled === current.enabled &&
      next.weekdaysOnly === current.weekdaysOnly &&
      next.checkInOrange === current.checkInOrange &&
      next.checkInRed === current.checkInRed &&
      next.checkOutOrange === current.checkOutOrange &&
      next.checkOutRed === current.checkOutRed
    ) return;
    current = next;
    version++;
    writeStored(REMINDERS_STORAGE_KEY, JSON.stringify(next));
    for (const fn of [...listeners]) fn();
  };
  return {
    get: () => current,
    version: () => version,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    set(patch: Partial<ReminderSettings>) {
      save({
        showSidebar: typeof patch.showSidebar === "boolean" ? patch.showSidebar : current.showSidebar,
        enabled: typeof patch.enabled === "boolean" ? patch.enabled : current.enabled,
        weekdaysOnly: typeof patch.weekdaysOnly === "boolean" ? patch.weekdaysOnly : current.weekdaysOnly,
        checkInOrange: patch.checkInOrange !== undefined ? (parseLocalTime(patch.checkInOrange) ?? current.checkInOrange) : current.checkInOrange,
        checkInRed: patch.checkInRed !== undefined ? (parseLocalTime(patch.checkInRed) ?? current.checkInRed) : current.checkInRed,
        checkOutOrange: patch.checkOutOrange !== undefined ? (parseLocalTime(patch.checkOutOrange) ?? current.checkOutOrange) : current.checkOutOrange,
        checkOutRed: patch.checkOutRed !== undefined ? (parseLocalTime(patch.checkOutRed) ?? current.checkOutRed) : current.checkOutRed,
      });
    },
    reset() {
      save(DEFAULT_REMINDERS);
    },
  };
}
export type RemindersStore = ReturnType<typeof createRemindersStore>;

/** Whether `now` falls on Monday (1) through Friday (5) in device local time. */
export function isLocalWeekday(now: Date): boolean {
  const d = now.getDay();
  return d >= 1 && d <= 5;
}

/** Color stage ("none" | "orange" | "red") for Check in and Check out at `now` (device local clock). */
export function reminderStages(
  settings: ReminderSettings,
  { checkedIn, checkedOut }: { checkedIn: boolean; checkedOut: boolean },
  now: Date,
): { checkIn: ReminderStage; checkOut: ReminderStage } {
  if (!settings.enabled) return { checkIn: "none", checkOut: "none" };
  if (settings.weekdaysOnly && !isLocalWeekday(now)) return { checkIn: "none", checkOut: "none" };
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const stageAt = (active: boolean, orangeAt: string, redAt: string): ReminderStage => {
    if (!active) return "none";
    if (nowMins >= timeMinutes(redAt)) return "red";
    if (nowMins >= timeMinutes(orangeAt)) return "orange";
    return "none";
  };
  return {
    checkIn: stageAt(!checkedIn && !checkedOut, settings.checkInOrange, settings.checkInRed),
    checkOut: stageAt(checkedIn && !checkedOut, settings.checkOutOrange, settings.checkOutRed),
  };
}

type SettingsUi = Pick<PluginUi, "Button" | "Field" | "Input" | "Switch">;
const hasSettingsUi = (ui: unknown): ui is SettingsUi =>
  typeof fieldOf(ui, "Switch") === "function" &&
  typeof fieldOf(ui, "Field") === "function" &&
  typeof fieldOf(ui, "Input") === "function" &&
  typeof fieldOf(ui, "Button") === "function";

const STANDUPS_ICON_PATH = "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z M9 14l2 2 4-4";

export function registerStandupSettings({
  ctx,
  reminders,
}: {
  ctx: HostContext;
  reminders: RemindersStore;
}) {
  let cards: HostContext["settingsCards"] | undefined;
  try { cards = ctx.settingsCards; } catch { cards = undefined; }
  if (typeof cards?.register !== "function") return;
  const React = ctx.react;
  const { createElement: h, useState } = React;

  function StandupsIcon(props: Record<string, unknown> = {}) {
    const size = typeof props.size === "number" ? props.size : 20;
    const strokeWidth = typeof props.strokeWidth === "number" ? props.strokeWidth : 1.8;
    return h("svg", {
      ...props,
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      strokeWidth,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      focusable: false,
    }, h("path", { d: STANDUPS_ICON_PATH }));
  }

  function StandupSettingsCard() {
    React.useSyncExternalStore(reminders.subscribe, reminders.version);
    const settings = reminders.get();
    const [inOrangeDraft, setInOrangeDraft] = useState(settings.checkInOrange);
    const [inRedDraft, setInRedDraft] = useState(settings.checkInRed);
    const [outOrangeDraft, setOutOrangeDraft] = useState(settings.checkOutOrange);
    const [outRedDraft, setOutRedDraft] = useState(settings.checkOutRed);
    const [inOrangeErr, setInOrangeErr] = useState("");
    const [inRedErr, setInRedErr] = useState("");
    const [outOrangeErr, setOutOrangeErr] = useState("");
    const [outRedErr, setOutRedErr] = useState("");

    let ui: unknown;
    try { ui = ctx.reflect?.get?.("ui"); } catch { ui = undefined; }
    if (!hasSettingsUi(ui)) {
      return h("p", { "data-el-standups-settings": "" },
        `Sidebar widget: ${settings.showSidebar ? "Shown" : "Hidden"} · Reminders: ${settings.enabled ? "On" : "Off"} · Check in ${formatLocalTime(settings.checkInOrange)} / ${formatLocalTime(settings.checkInRed)} · Check out ${formatLocalTime(settings.checkOutOrange)} / ${formatLocalTime(settings.checkOutRed)}.`);
    }
    const uiControls = ui;

    const bindTime = (
      key: "checkInOrange" | "checkInRed" | "checkOutOrange" | "checkOutRed",
      setDraft: (v: string) => void,
      setErr: (v: string) => void,
      example: string,
    ) => (value: string) => {
      setDraft(value);
      const parsed = parseLocalTime(value);
      if (parsed) {
        setErr("");
        reminders.set({ [key]: parsed });
      } else {
        setErr(`Enter a valid time like ${example}.`);
      }
    };

    const isDefault =
      settings.showSidebar === DEFAULT_REMINDERS.showSidebar &&
      settings.enabled === DEFAULT_REMINDERS.enabled &&
      settings.weekdaysOnly === DEFAULT_REMINDERS.weekdaysOnly &&
      settings.checkInOrange === DEFAULT_CHECK_IN_ORANGE &&
      settings.checkInRed === DEFAULT_CHECK_IN_RED &&
      settings.checkOutOrange === DEFAULT_CHECK_OUT_ORANGE &&
      settings.checkOutRed === DEFAULT_CHECK_OUT_RED;
    const hasErr = Boolean(inOrangeErr || inRedErr || outOrangeErr || outRedErr);

    return h("div", {
      "data-el-standups-settings": "",
      style: { display: "grid", gap: "var(--space-3, 0.75rem)" },
    },
      h(uiControls.Switch, {
        label: "Show Standups widget in left sidebar",
        checked: settings.showSidebar,
        onCheckedChange: (checked) => reminders.set({ showSidebar: checked }),
      }),
      h(uiControls.Switch, {
        label: "Color reminders when check-in or check-out is due",
        checked: settings.enabled,
        onCheckedChange: (checked) => reminders.set({ enabled: checked }),
      }),
      h(uiControls.Switch, {
        label: "Show reminders on weekdays only",
        checked: settings.weekdaysOnly,
        disabled: !settings.enabled,
        onCheckedChange: (checked) => reminders.set({ weekdaysOnly: checked }),
      }),
      h("div", {
        style: {
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))",
          gap: "var(--space-3, 0.75rem)",
        },
      },
        h(uiControls.Field, {
          label: "Check-in orange reminder (local)",
          description: `Currently ${formatLocalTime(settings.checkInOrange)} (default 10:00 AM)`,
          error: inOrangeErr || undefined,
        },
          h(uiControls.Input, {
            value: inOrangeDraft,
            placeholder: "10:00",
            disabled: !settings.enabled,
            onValueChange: bindTime("checkInOrange", setInOrangeDraft, setInOrangeErr, "10:00 or 10am"),
          })),
        h(uiControls.Field, {
          label: "Check-in red overdue (local)",
          description: `Currently ${formatLocalTime(settings.checkInRed)} (default 12:00 PM)`,
          error: inRedErr || undefined,
        },
          h(uiControls.Input, {
            value: inRedDraft,
            placeholder: "12:00",
            disabled: !settings.enabled,
            onValueChange: bindTime("checkInRed", setInRedDraft, setInRedErr, "12:00 or 12pm"),
          })),
        h(uiControls.Field, {
          label: "Check-out orange reminder (local)",
          description: `Currently ${formatLocalTime(settings.checkOutOrange)} (default 5:00 PM)`,
          error: outOrangeErr || undefined,
        },
          h(uiControls.Input, {
            value: outOrangeDraft,
            placeholder: "17:00",
            disabled: !settings.enabled,
            onValueChange: bindTime("checkOutOrange", setOutOrangeDraft, setOutOrangeErr, "17:00 or 5pm"),
          })),
        h(uiControls.Field, {
          label: "Check-out red overdue (local)",
          description: `Currently ${formatLocalTime(settings.checkOutRed)} (default 7:00 PM)`,
          error: outRedErr || undefined,
        },
          h(uiControls.Input, {
            value: outRedDraft,
            placeholder: "19:00",
            disabled: !settings.enabled,
            onValueChange: bindTime("checkOutRed", setOutRedDraft, setOutRedErr, "19:00 or 7pm"),
          }))),
      h("div", null,
        h(uiControls.Button, {
          size: "sm",
          variant: "subtle",
          disabled: isDefault && !hasErr,
          onClick: () => {
            reminders.reset();
            setInOrangeDraft(DEFAULT_CHECK_IN_ORANGE);
            setInRedDraft(DEFAULT_CHECK_IN_RED);
            setOutOrangeDraft(DEFAULT_CHECK_OUT_ORANGE);
            setOutRedDraft(DEFAULT_CHECK_OUT_RED);
            setInOrangeErr("");
            setInRedErr("");
            setOutOrangeErr("");
            setOutRedErr("");
          },
        }, "Reset to defaults")));
  }

  try {
    cards.register({
      id: "standups",
      title: "Standups",
      // SDK brands icon as DefinedIcon; Buzz renders components directly (settings-sections.ts).
      icon: (StandupsIcon as ComponentType) as unknown as SettingsCard["icon"],
      group: "Plugins",
      component: StandupSettingsCard,
    });
  } catch {}
}
