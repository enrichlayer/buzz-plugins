import type { ReportState } from "./types";

// ---- Team status: one report per person, read by everyone in the community ----
//
// EL Hub now sends its report as a message in the status channel (status-channel.ts): Buzz 1.0.16 and later refuse
// this kind 30315 report ("Status rejected", block/buzz-app src-tauri/src/relay/validation.rs valid_status: a NIP-38
// status must use d = "general"). STATUS_KIND and STATUS_D stay to read the reports older EL Hubs sent, and to clear
// the refused ones from Buzz's outbox. What EL Hub 2.1 and earlier found:
// - buzz-app signs every kind 30078 through `relay_kit_sign`, which only accepts an encrypted channel
//   recipe, so a plain JSON 30078 is refused before it reaches the relay (30078 is not usable here).
// - 30315 is in the native write list and `relay_sign` passes it without content rules; the relay
//   stores it globally (not channel scoped), keyed by (pubkey, kind, d), and it is not an author-only
//   kind, so any member can read anyone's. Buzz's own status UI reads only d = "general", so this
//   d tag never shows up as a person's visible status.
// The content is plugin install states, the Buzz version, the UTC day the mobile app last registered and the
// last Linear connection state with its UTC day, nothing else. Every community member can read it.
export const STATUS_KIND = 30315;
export const STATUS_D = "enrichlayer.hub/status";
/** NIP-43 member list, signed by the relay: ["member", pubkey, role] tags. */
export const ROSTER_KIND = 13534;
/** NIP-IA archived identities, signed by the relay: ["p", pubkey] tags. */
export const ARCHIVED_KIND = 13535;
export const REPORT_KEY = "enrichlayer.hub:lastReport";
export const REPORT_REFRESH_MS = 24 * 60 * 60 * 1000;
/** A report this young is current (Team status' "Updating"): one sent every REPORT_REFRESH_MS, found by the hourly check. */
export const REPORT_FRESH_MS = REPORT_REFRESH_MS + 60 * 60 * 1000;
export const REPORT_STALE_MS = 7 * 24 * 60 * 60 * 1000;
export const REPORT_DEBOUNCE_MS = 3000;
/**
 * On a Mac the first report waits for the first silent update run (SILENT_FIRST_MS after EL Hub starts), which
 * settles each plugin's "update" and the Buzz entry (SilentUpdates.settled, set once both are in place: the run's
 * result alone is known two seconds earlier). Sent before that, the report changed seconds later and every start
 * posted two messages. At most this long, checked every FIRST_REPORT_RETRY_MS, so a run that never ends
 * cannot hold the report back.
 */
export const FIRST_REPORT_WAIT_MS = 90_000;
export const FIRST_REPORT_RETRY_MS = 5000;
/** Per community and identity (`relayAuthor:viewer`, the kind 30315 reports of EL Hub 2.1), or per status channel,
 * community and identity (`channel:channelId:relayAuthor:viewer`, the status messages), the EL Hub version whose report
 * was refused: that EL Hub sends no more reports there (status-reporter.ts). */
export const REPORT_REFUSED_KEY = "enrichlayer.hub:report-refused.v1";
export const REPORT_CONFIRM_MS = 15000;
export const REPORT_STATES: ReadonlySet<unknown> = new Set<ReportState>(["installed", "not-installed", "unknown"]);
export const isReportState = (v: unknown): v is ReportState => REPORT_STATES.has(v);
const HEX64 = /^[0-9a-f]{64}$/;
export const isHex = (v: unknown): v is string => typeof v === "string" && HEX64.test(v);

/** Installer status ("installed" | "absent" | anything) to the reported word. */
export function reportState(status: unknown): ReportState {
  return status === "installed" ? "installed" : status === "absent" ? "not-installed" : "unknown";
}
