import type { ReportState } from "./types";

// ---- Team status: one report per person, read by everyone in the community ----
//
// Kind: 30315 (NIP-38 user status) with its own d tag. Checked against upstream source:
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
export const REPORT_STALE_MS = 7 * 24 * 60 * 60 * 1000;
export const REPORT_DEBOUNCE_MS = 3000;
/** Per community and identity (`relayAuthor:viewer`), the EL Hub version whose report the relay refused: that EL Hub
 * sends no more reports there (status-reporter.ts). */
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
