// ---- Silent updates (macOS) ----
// EL Hub keeps team plugins at the versions the signed policy pins, without a review, through Buzz's own
// code: buzzodz (Buzz's plugin CLI) built with our policy signer compiled in, running
// `buzzodz plugin managed --apply`. Buzz still leaves an update that changes host access or publisher for
// review and never replaces a folder install. Everything here fails closed: anything unsigned, mismatched,
// missing or failing is logged to Diagnostics and Buzz's own update prompt (and Hub's Update) stays the path.
// Steps: read Buzz's version and the machine, fetch SHA256SUMS(.sig) for that Buzz version and the policy
// (.sig), check both signatures against SILENT_SIGNER, then start the declared "apply-updates" process
// (hub/updater.sh, verbatim in manifest.json) with the hashes. It downloads the files again, refuses any whose
// SHA-256 differs, runs buzzodz against our copy of the policy, then installs the policy in Buzz's app data
// folder unless another organization's policy is there.
// A Buzz version without its own buzzodz release yet runs the newest supported older one instead
// (fallbackBuzzodzVersion: never a newer one, nothing below the catalog's fallbackFloor, nothing the catalog's
// noFallback lists); its SHA256SUMS is checked the same way. Only when no buzzodz is usable is the person told
// (unsupportedBuzzText).

export const SILENT_SIGNER = "2372a688a8aa4b246bad7df5eb91e22ebf39d18d764585cf7c72fc32b7cb2b3b";
export const SILENT_SOURCE = "Enrich Layer";
export const POLICY_MARKER = "buzz-managed-plugins-v2"; // Buzz's own domain for policy signatures
export const SUMS_MARKER = "enrichlayer-buzzodz-sha256sums-v1"; // ours, so neither signature stands in for the other
export const SIGNATURE_KIND = 1064;
export const RELEASES = "https://github.com/enrichlayer/buzz-plugins/releases/download/";
export const POLICY_TAG = "managed-policy";
export const SILENT_ORIGINS = ["https://github.com", "https://release-assets.githubusercontent.com", "https://objects.githubusercontent.com"];
export const SILENT_FIRST_MS = 15 * 1000; // after EL Hub starts
export const SILENT_POLL_MS = 5 * 60 * 1000; // a policy check; buzzodz runs only when something changed
export const SILENT_SETTLE_MS = 5 * 1000; // after an applied run, how long Update waits for Buzz to reload the plugins
export const SILENT_RUN_LIMIT_MS = 15 * 60 * 1000; // an updater process still running after this is abandoned (problem "hung"); silentUpdater never starts a second run meanwhile, and the updater's lock refuses one (exit 75)
export const OTHER_COPY_MIN_MS = 15 * 1000; // a revision still unchanged this long after the run, at the next poll: another Buzz copy
// The versions with a published buzzodz (README "Silent updates"): { supported: [versions], stable: newest
// stable one, noFallback: [versions], fallbackFloor }, uploaded next to the policy by the buzzodz workflow.
// Unsigned: it only picks which of our signed releases runs, and noFallback can only turn the fallback off.
export const BUZZ_VERSIONS_ASSET = "buzz-versions.json";
export const BUZZ_DOWNLOAD = "github.com/block/buzz-app/releases/latest";
export const BUZZ_PREVIEWS = "github.com/block/buzz-app/releases";
export const SILENT_EXIT: Readonly<Partial<Record<number, string>> & Record<64 | 65 | 66 | 69 | 70 | 71 | 75 | 143, string>> = {
  64: "the updater refused its arguments", 65: "a download did not match its signed SHA-256", 66: "another organization's plugin policy is installed; updates applied, policy left alone",
  69: "download failed", 70: "buzzodz failed", 71: "could not write the policy to Buzz's app data folder", 75: "another update run is in progress", 143: "stopped",
};
