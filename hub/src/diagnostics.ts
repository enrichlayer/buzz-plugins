import type { Context, RelayData } from "@buzz/author";
import type { HubInstaller } from "./host-types";
import type { MobileReadRecord } from "./mobile";
import type { Details, RelaySession } from "./types";
import type { JsonObject } from "./standard/json";
import { API_VERSION, DIAGNOSTIC_KINDS } from "./catalog";
import { yn } from "./format";
import { MOBILE_LEASE_KIND, mobileDiagnostics } from "./mobile";
import { REVISION_CHARS, readUpdateSnapshot } from "./update-state";
import { fieldOf } from "./standard/json";

/** A thrown value as one short line: its message when it has one, else the value itself, cut to 120 characters. */
export const errText = (e: unknown) => String(fieldOf(e, "message") ?? e).slice(0, 120);

/** The team status report's last outcome, for Diagnostics (setReport in apply). */
export interface ReportOutcome {
  status: string;
  at?: number;
  detail?: string;
}

/** What collectDiagnostics reads (see there). */
export interface DiagnosticsInput {
  installer: HubInstaller | undefined;
  relay: RelayData | undefined;
  pageProps: JsonObject | null | undefined;
  owner: Context["pluginOwner"];
  ids?: readonly string[];
  report: ReportOutcome | null;
  mobile: MobileReadRecord | null;
  details: Details | undefined;
}

/** Plain text lines describing what this Buzz and relay offer. Reads only; never throws. */
export function collectDiagnostics({ installer, relay, pageProps, owner, ids = [], report, mobile, details }: DiagnosticsInput) {
  const lines: string[] = [];
  const add = (label: string, fn: () => string) => {
    try { lines.push(`${label}: ${fn()}`); } catch (e) { lines.push(`${label}: error (${errText(e)})`); }
  };
  add("pluginInstaller available", () => yn(installer));
  add("getInstallationStatus available", () => yn(typeof installer?.getInstallationStatus === "function"));
  add("subscribeInstallationStatus available", () => yn(typeof installer?.subscribeInstallationStatus === "function"));
  add("requestInstall available", () => yn(typeof installer?.requestInstall === "function"));
  add("getInstallationSource available", () => yn(typeof installer?.getInstallationSource === "function"));
  add("getInstallationArtifactHash available", () => yn(typeof installer?.getInstallationArtifactHash === "function"));
  add("update checker (updates) available", () => yn(typeof installer?.updates?.getSnapshot === "function"));
  add("update check", () => {
    const s = readUpdateSnapshot(installer);
    if (!s) return "n/a";
    const at = Number(s.checkedAt);
    return `${s.status ?? "?"}${at > 0 ? ` at ${new Date(at).toISOString()}` : ""}, ${Array.isArray(s.candidates) ? s.candidates.length : 0} updates known`;
  });
  add("install source kinds accepted", () => (Array.isArray(installer?.sources) ? installer.sources.join(", ") : "not listed"));
  for (const id of ids) {
    add(`${id}`, () => {
      const status = typeof installer?.getInstallationStatus === "function" ? installer.getInstallationStatus(id) : "n/a";
      const source = typeof installer?.getInstallationSource === "function" ? installer.getInstallationSource(id) : "n/a";
      const d = details?.[id];
      const rev = d?.revision ? `, revision ${d.revision.slice(0, REVISION_CHARS)}` : "";
      const version = d?.latestVersion ? `, version ${d.version} (EL Hub's list ${d.latestVersion})` : "";
      return `status ${status}, source ${source}${rev}, update ${d?.update ?? "n/a"}${version}`;
    });
  }

  let session: RelaySession | undefined;
  let how = "";
  add("page props received", () => Object.keys(pageProps ?? {}).join(", ") || "none");
  add("session from page prop", () => {
    const s = pageProps?.session;
    // Older Buzz passed the relay session as a page prop (untyped); every member used below is checked first.
    if (s && typeof s === "object") { session = s as RelaySession; how = "page prop `session`"; return "yes"; }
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
  add("team status report", () => {
    if (!report) return "not started";
    const at = report.at ? ` at ${new Date(report.at).toISOString()}` : "";
    return `${report.status}${at}${report.detail ? ` (${report.detail})` : ""}`;
  });
  add(`mobile push leases (own kind ${MOBILE_LEASE_KIND})`, () => mobileDiagnostics(mobile));
  add("plugin apiVersion", () => `${API_VERSION} (from this plugin manifest)`);
  add("plugin revision", () => (owner ? `${owner.id} ${owner.revision ?? "?"}` : "not exposed"));
  return lines;
}
