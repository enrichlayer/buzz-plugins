// Readiness (credentials and local services, read from what Operator, Provision, Linear and the theme record) and
// the setup report a person can copy or send to a channel. Both moved from the retired Setup plugin.
import type { ChangeEvent } from "react";
import type { Notice } from "./controls";
import type { HubApp } from "./runtime";
import { button } from "./controls";
import { errText } from "./diagnostics";
import { communityHost, readinessChecks, readinessSummary, setupReportText } from "./readiness";
import { stopAll } from "./runtime";

/** A readiness state's chip: its tone and label. */
const CHECK_CHIP: Readonly<Partial<Record<string, readonly [string, string]>> & Record<"unknown", readonly [string, string]>> = { ready: ["success", "Ready"], attention: ["warning", "Needs attention"], unavailable: ["warning", "Unavailable"], stale: ["warning", "Check again"], unknown: ["outline", "Not checked"] };

export function createReadiness({ hub, store, buzz }: HubApp) {
  const { React, h, validRows } = hub;
  const { useStore } = store;
  /** Credentials and local services, read from what Operator, Provision, Linear and the theme record. */
  function Readiness() {
    const { statuses } = useStore();
    const [, tick] = React.useState(0);
    const [notice, setNotice] = React.useState("");
    React.useEffect(() => {
      const changed = () => tick((n) => n + 1);
      const stops: (() => void)[] = [];
      try {
        globalThis.addEventListener?.("el-readiness-changed", changed);
        globalThis.document?.addEventListener?.("visibilitychange", changed);
        stops.push(() => { globalThis.removeEventListener?.("el-readiness-changed", changed); globalThis.document?.removeEventListener?.("visibilitychange", changed); });
        const Observer = globalThis.MutationObserver;
        if (Observer && globalThis.document?.documentElement) {
          const observer = new Observer(changed);
          observer.observe(globalThis.document.documentElement, { attributes: true, attributeFilter: ["data-el-buzz-theme-status"] });
          stops.push(() => observer.disconnect());
        }
        const off = buzz.getRelay()?.subscribe?.(changed);
        if (typeof off === "function") stops.push(off);
      } catch {}
      return () => stopAll(stops);
    }, []);
    const now = Date.now();
    let themeStatus: string | null = null;
    try { themeStatus = globalThis.document?.documentElement?.getAttribute?.("data-el-buzz-theme-status") ?? null; } catch {}
    const checks = readinessChecks({ statuses, observations: buzz.readObservations(buzz.relayScope()?.scope, now), themeStatus });
    const nextChange = Math.min(...checks.map((c) => c.age?.changesAt ?? Infinity));
    React.useEffect(() => {
      if (!Number.isFinite(nextChange)) return undefined;
      const t = setTimeout(() => tick((n) => n + 1), Math.max(1000, nextChange - Date.now()));
      return () => clearTimeout(t);
    }, [nextChange]);
    if (!checks.length) return null;
    const attention = checks.some((c) => c.state !== "ready" && c.state !== "unknown");
    return h("details", { "data-el-section": "readiness", open: attention || undefined },
      h("summary", null, `Readiness · ${readinessSummary(checks)}`),
      h("p", null, "Credentials and local services the plugins need. Each check runs in its own plugin."),
      h("ul", { "aria-label": "Readiness checks" }, checks.map((check) => {
        const [tone, label] = CHECK_CHIP[check.state] ?? CHECK_CHIP.unknown;
        return h("li", { key: check.id, "data-check": check.id },
          h("div", null,
            h("h2", null, check.title, " ", h("span", { "data-el-badge": tone }, label)),
            h("p", null, check.summary),
            h("p", null, check.owner, check.age ? ` · Last checked ${check.age.label}` : "")),
          h("button", { ...button(), onClick: async () => setNotice(await buzz.openTarget(buzz.checkDestination(check.target), check.action)) }, check.action));
      })),
      notice && h("p", { role: "alert" }, notice));
  }

  function SetupReport({ extraLines = () => [] }: { extraLines?: () => string[] }) {
    const { statuses, details, checker } = useStore();
    const [channel, setChannel] = React.useState("");
    const [notice, setNotice] = React.useState<Notice | null>(null);
    const [busy, setBusy] = React.useState(false);
    const session = buzz.getSession();
    const list = (() => { try { return session?.channels?.list?.()?.channels ?? []; } catch { return []; } })();
    const text = setupReportText({ host: communityHost(buzz.getRelay()?.snapshot?.()), viewer: session?.viewer, rows: validRows, statuses, details, checker, generatedAt: new Date().toISOString(), extra: extraLines() });
    const copy = async () => {
      try { await globalThis.navigator.clipboard.writeText(text); setNotice({ kind: "status", text: "Setup report copied." }); } catch (e) { setNotice({ kind: "alert", text: `Could not copy: ${errText(e)}` }); }
    };
    const send = async () => {
      if (!channel) return setNotice({ kind: "alert", text: "Choose a channel first." });
      setBusy(true);
      // Send shows only when session.messages.send is a function.
      try { await session?.messages.send(channel, text); setNotice({ kind: "status", text: "Setup report sent to the channel." }); } catch (e) { setNotice({ kind: "alert", text: `Could not send: ${errText(e)}` }); } finally { setBusy(false); }
    };
    return h("details", { "data-el-section": "report" },
      h("summary", null, "Share a setup report"),
      h("p", null, "Plugin names, install and update states only. Nothing is sent until you choose Send."),
      h("pre", { "aria-label": "Setup report preview" }, text),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: ".5rem", alignItems: "center" } },
        h("button", { ...button(), onClick: copy }, "Copy report"),
        typeof session?.messages?.send === "function" && h(React.Fragment, null,
          h("select", { "aria-label": "Channel for the report", value: channel, onChange: (e: ChangeEvent<HTMLSelectElement>) => setChannel(e.target.value) },
            h("option", { value: "" }, "Choose a channel…"),
            list.filter((c) => c?.id && c.channelType !== "dm").map((c) => h("option", { key: c.id, value: c.id }, c.name || c.id))),
          h("button", { ...button(), disabled: busy, onClick: send }, busy ? "Sending…" : "Send report"))),
      notice && h("p", { role: notice.kind }, notice.text));
  }

  return { Readiness, SetupReport };
}
