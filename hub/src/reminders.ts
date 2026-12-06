// Reminders: one OS notification at most every 20h while something is missing.
import type { HubNotification } from "./host-types";
import type { PageStore } from "./page-state";
import type { HubRuntime } from "./runtime";
import { REMINDER_CHECK_MS, REMINDER_KEY } from "./catalog";
import { service } from "./runtime";
import { readStored, writeStored } from "./standard/storage";
import { reminderDue, reminderText } from "./status";

/** Registers EL Hub's notifications (hub.submit) and checks for a due reminder now, on every change and every REMINDER_CHECK_MS. */
export function startReminders(hub: HubRuntime, store: PageStore) {
  const { ctx } = hub;
  try {
    const n = service(ctx, "notifications");
    // Buzz takes EL Hub's plugin target (PluginTarget), which the vendored SDK's NotificationInput predates.
    if (typeof n?.register === "function") hub.submit = n.register({ id: "reminders", label: "Plugin reminders" })?.submit as ((input: HubNotification) => Promise<boolean>) | undefined;
  } catch {}
  let sending = false;
  async function maybeRemind() {
    const submit = hub.submit;
    if (sending || typeof submit !== "function") return;
    const { missing } = store.counts();
    const now = Date.now();
    if (!reminderDue(missing, readStored(REMINDER_KEY), now)) return;
    sending = true;
    try {
      const accepted = await submit({ sourceKey: `missing:${now}`, target: hub.target, title: "EL Hub", body: reminderText(missing) });
      if (!accepted) return;
      writeStored(REMINDER_KEY, String(now));
    } catch {} finally { sending = false; }
  }
  ctx.effect(() => {
    let stopped = false;
    const check = () => { if (!stopped) void maybeRemind(); };
    store.onChange = check; // the plugin list may not be ready at activation; re-check when a status arrives
    check();
    const t = setInterval(check, REMINDER_CHECK_MS);
    return () => { stopped = true; store.onChange = () => {}; clearInterval(t); };
  });
}
