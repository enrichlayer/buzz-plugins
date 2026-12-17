// Diagnostics: technical details for troubleshooting, at the bottom of EL Hub's page.
import type { HubApp } from "./runtime";
import type { JsonObject } from "./standard/json";
import { runningBuzzVersion } from "./buzz-versions";
import { RETIRED } from "./catalog";
import { button } from "./controls";
import { collectDiagnostics } from "./diagnostics";
import { outboxWatchLines } from "./outbox-watch";
import { silentUpdateLines } from "./silent-updates";
import { updateRequestLines } from "./status";

export function createDiagnosticsPanel({ hub, store, silent, updates, reporter, buzz, outbox }: HubApp) {
  const { React, h, ctx, validRows, getInstaller } = hub;
  return function Diagnostics({ pageProps }: { pageProps: JsonObject }) {
    const [version, setVersion] = React.useState("checking…");
    const [revision, retry] = React.useState(0);
    React.useEffect(() => {
      let active = true;
      runningBuzzVersion().then((v) => { if (active) setVersion(v ?? "unavailable"); });
      return () => { active = false; };
    }, [revision]);
    const [, tick] = React.useState(0);
    React.useEffect(() => {
      const relay = buzz.getRelay();
      if (typeof relay?.subscribe !== "function") return undefined;
      try { return relay.subscribe(() => tick((n) => n + 1)); } catch { return undefined; }
    }, []);
    store.useStore();
    updates.useUpdates();
    hub.useTrack();
    outbox.useWatch();
    const last = silent.useLast();
    const lines = collectDiagnostics({
      installer: getInstaller(),
      relay: buzz.getRelay(),
      pageProps,
      owner: (() => { try { return ctx.pluginOwner; } catch { return undefined; } })(),
      ids: [...validRows.map((r) => r.id), ...RETIRED.map((r) => `${r.id}`)],
      report: reporter.report,
      mobile: reporter.mobileRead,
      details: store.getState().details,
    }).concat("Running Buzz version: " + version, `Release role: ${hub.track} (${hub.trackBranch()}, ${hub.trackPolicyTag()})`, updateRequestLines(updates.lastRequest), silentUpdateLines(last), outboxWatchLines(outbox.refusals(), outbox.totals));
    return h("details", null,
      h("summary", null, "Diagnostics"),
      h("p", null, "Technical details for troubleshooting. Review before sharing."),
      h("pre", null, lines.join("\n")),
      h("button", { ...button(), onClick: () => { store.refresh(); retry(n => n + 1); } }, "Refresh"));
  };
}
