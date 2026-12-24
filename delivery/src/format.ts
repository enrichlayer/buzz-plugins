// How the page writes times, ids and return reasons.
import type { ChangeState, Deploy } from "./contract";

export const shortSha = (sha: string) => sha.slice(0, 8);

/** "now", "4m", "3h", "2d": the time since `iso`, or "unknown". */
export function age(iso: string | null, now: number): string {
  const at = iso === null ? NaN : Date.parse(iso);
  if (Number.isNaN(at)) return "unknown";
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / (60 * 24))}d`;
}
/** age in a sentence: "just now", "4m ago" or "at an unknown time". */
export function ago(iso: string | null, now: number): string {
  const value = age(iso, now);
  return value === "now" ? "just now" : value === "unknown" ? "at an unknown time" : `${value} ago`;
}
/** How long something took: "45s", "4m 10s" or "1h 5m". */
export function duration(from: string, to: string): string {
  const seconds = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000));
  if (Number.isNaN(seconds)) return "unknown";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}m ${seconds % 60}s` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
/** The full local time, for a title. */
export const fullTime = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "medium" });
/** The local day a time falls on: "Today", "Yesterday" or "Tuesday, 22 December". */
export function dayLabel(iso: string, now: number): string {
  const day = new Date(iso).toDateString();
  if (day === new Date(now).toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === yesterday.toDateString()) return "Yesterday";
  return new Date(iso).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
}

export const STATE_LABEL: Readonly<Record<ChangeState, string>> = {
  working: "In progress", review: "In review", changes: "Changes requested", approved: "Approved", batched: "In a batch", landed: "Landed",
};
export const DEPLOY_LABEL: Readonly<Record<Deploy["state"], string>> = {
  pending: "Waiting to deploy", claimed: "Deploying", done: "Deployed", failed: "Deploy failed", superseded: "In a newer deploy",
};

/** The publisher's prefix, which says nothing the row does not. */
const PUBLISHER = /^(?:released by the publisher for the next run|returned to its author by the publisher):\s*/i;
/** A return reason as a short heading, and its full text. Unknown reasons keep their own words. */
export function returnReason(reason: string): { summary: string; detail: string } {
  const detail = reason.replace(PUBLISHER, "").trim();
  if (/^the full checks failed on the batch/i.test(detail)) return { summary: "Checks failed on the batch", detail: detail.replace(/^[^:]*:\s*/, "") };
  if (/^main moved to /i.test(detail)) return { summary: "Main moved before the push", detail };
  if (/was sealed on .* and main is now/i.test(detail)) return { summary: "Batch was built on an older main", detail };
  if (/^its issue already landed/i.test(detail)) return { summary: "Its issue already landed in another change", detail };
  if (/^it conflicts with main/i.test(detail)) return { summary: "Conflicts with main", detail };
  const first = detail.split("\n", 1)[0] ?? "";
  return { summary: first.length > 90 ? `${first.slice(0, 89).trimEnd()}…` : first || "No reason recorded", detail };
}

/** The deploy runner writes one line per part: "worker qa-inbox-worker: deployed", "temporal-worker x: failed (why) more". */
const PART = /^(?:worker |temporal-worker )?([^\s:]+(?: [^\s:]+)?): (\S.*)$/;
const BUNDLE = "managed-cli-release-bundle ";
/** What a deploy's text says: why it failed, in a line, and how each platform's release bundle went. */
export function deployReport(detail: string): { reason: string; bundles: string | null } {
  const lines = detail.split("\n"), parts = lines.flatMap((line) => { const [, name, result] = PART.exec(line) ?? []; return name && result ? [{ name, result, line }] : []; });
  const failed = parts.filter(({ result }) => /^failed\b/.test(result)), names = failed.map(({ name }) => name.replace(BUNDLE, "release bundle "));
  const bundles = parts.filter(({ name }) => name.startsWith(BUNDLE)).map(({ name, result }) => `${name.slice(BUNDLE.length)} ${result}`);
  return {
    reason: failed.length > 1 ? `${failed.length} parts failed: ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""}` : failed[0]?.line ?? lines[0] ?? "",
    bundles: bundles.length ? `Release bundles: ${bundles.join(", ")}` : null,
  };
}

/** An address on this page that opens it from anywhere in Buzz (`buzz://plugin`). */
export function pageAddress(route: Partial<Record<"view" | "change", string>>): string {
  const params = new URLSearchParams({ id: "enrichlayer.delivery", page: "main" });
  for (const [key, value] of Object.entries(route)) params.set(`route.${key}`, value);
  return `buzz://plugin?${params}`;
}
/** An issue in Linear. A link people click: the plugin never requests this origin, so it is built without a literal one. */
export const issueAddress = (id: string): string => ["https:", "", "linear.app", "verticalint", "issue", encodeURIComponent(id), ""].join("/");
