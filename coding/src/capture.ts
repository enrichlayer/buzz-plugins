// Visual evidence in a work thread: the attachments its messages carry, described by a capture document
// (capture.json or data.json) posted with them, and timecoded replies that discuss one of them.
import { HEX_64 } from "./constants";
import type { Attachment, ChannelRow, CodingSession } from "./host";
import { isObject, type JsonObject } from "./json";

/** What a capture record says an attachment shows: its categories (device, walkthrough, …) and a label. */
export type EvidenceMetadata = { categories: string[]; label: string };
/** One piece of evidence in the work panel: an attachment (or a referenced review) and what it shows. */
export type EvidenceItem = {
  kind: Attachment["kind"] | "review";
  categories: string[];
  url: string;
  name?: string | undefined;
  label: string;
  messageId: string;
  key: string;
};
/** A reply that discusses a captured image or video: in a thread, replying to the message that carries it. */
export type CaptureReply = ChannelRow & { threadRootId: string; replyParentId: string; mediaTargetUrl: string };

/** `value?.[key]` for parsed JSON: an object's field, else undefined. */
function fieldOf(value: unknown, key: string): unknown {
  return isObject(value) ? value[key] : undefined;
}

// Only capture-declared fields describe the evidence. Names and URLs identify which
// signed attachment the record describes; they never determine a viewport or role.
function captureBasename(ref: unknown): string {
  if (typeof ref !== "string" || !ref || ref.length > 16384) return "";
  let path = ref;
  if (/^https?:\/\//i.test(ref) || ref.startsWith("/api/image?")) {
    try {
      const url = new URL(ref, "https://capture.invalid");
      path = url.pathname === "/api/image" && url.searchParams.has("p")
        ? url.searchParams.get("p") ?? "" : url.pathname;
    } catch { return ""; }
  }
  const name = path.split(/[\\/]/).pop();
  if (!name || name.length > 512) return "";
  try { return decodeURIComponent(name); } catch { return name; }
}

function captureMediaDigest(url: string): string {
  try {
    const { pathname, protocol } = new URL(url, "https://capture.invalid");
    if (protocol !== "http:" && protocol !== "https:") return "";
    return /^\/media\/([a-f0-9]{64})(?:\.[a-z0-9]+)?$/i.exec(pathname)?.[1].toLowerCase() || "";
  } catch { return ""; }
}

function captureDigest(value: unknown): string {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value) ? value.toLowerCase() : "";
}

/** The device category a capture's viewport name starts with. */
const DEVICE_VIEWPORTS: readonly (readonly [RegExp, string])[] = [
  [/^(mobile|phone|iphone|pixel)(?:[ ._-]|$)/i, "Mobile"],
  [/^(tablet|ipad)(?:[ ._-]|$)/i, "Tablet"],
  [/^(desktop|laptop|macbook|wide)(?:[ ._-]|$)/i, "Desktop"],
];

function captureViewport(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,47}$/.test(value)) return "";
  const device = DEVICE_VIEWPORTS.find(([pattern]) => pattern.test(value));
  if (device) return device[1];
  if (value.toLowerCase() === "ios-simulator") return "iOS simulator";
  const label = value.replace(/[-_]/g, " ").trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function captureLabel(record: JsonObject, fallback: string): string {
  const text = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 160) : "";
  const subject = text(record.component) || text(record.area) || text(record.routePath);
  const state = text(record.state);
  return text(record.title) || (subject && state ? subject + " (" + state + ")" : subject || state)
    || text(record.whatToWatch) || fallback;
}

export function captureEvidenceMetadata(document: unknown, attachments: unknown): Map<string, EvidenceMetadata> {
  const result = new Map<string, EvidenceMetadata>();
  if (!Array.isArray(attachments) || attachments.length > 512) return result;
  const hosted = typeof fieldOf(document, "captureRef") === "string" && Array.isArray(fieldOf(document, "shots"));
  const payload = hosted ? document : fieldOf(document, "data");
  if (!isObject(payload) || !(Array.isArray(payload.captured) || Array.isArray(payload.composites) ||
      Array.isArray(payload.motion) || hosted)) return result;
  const groups: [unknown, "shot" | "composite" | "motion"][] = [
    [hosted ? payload.shots : payload.captured, "shot"],
    [payload.composites, "composite"],
    [payload.motion, "motion"],
  ];
  if (groups.reduce((count, [rows]) => count + (Array.isArray(rows) ? rows.length : 0), 0) > 2048) return result;

  // Null is an ambiguous key. Distinct records can legitimately use the same
  // basename (for example mobile/session.webm and desktop/session.webm).
  const byUrl = new Map<string, EvidenceMetadata | null>();
  const byDigest = new Map<string, EvidenceMetadata | null>();
  const byName = new Map<string, EvidenceMetadata | null>();
  const digestByName = new Map<string, string | null>();
  const nameOwners = new Map<string, string | null>();
  function index<V>(map: Map<string, V | null>, key: string | undefined, value: V) {
    if (key) map.set(key, !map.has(key) || map.get(key) === value ? value : null);
  }
  for (const [rows, group] of groups) {
    if (!Array.isArray(rows)) continue;
    for (const record of rows) {
      if (!isObject(record)) continue;
      const viewport = captureViewport(record.viewport);
      const categories: string[] = [];
      if (group === "motion") categories.push("Walkthrough");
      else if (record.compositeKind === "responsive-overview") categories.push("Responsive overview");
      else if (record.compositeKind === "workflow-storyboard") categories.push("Storyboard");
      else if (group === "composite" || viewport === "Composite") categories.push("Composite");
      if (record.comparison === "before-after") categories.push("Comparison");
      if (viewport && viewport !== "Composite") categories.push(viewport);
      if (!categories.length) categories.push("Screenshot");
      const metadata: EvidenceMetadata = { categories, label: captureLabel(record, categories[0]) };
      const sourceDigest = captureDigest(record.sha256);
      const artifactDigest = captureDigest(fieldOf(record.artifact, "sha256"));
      // The motion SHA identifies the source recording only. GIF and viewer files
      // have separate bytes and the raw capture contract carries no digest for them.
      const videoRefs = [record.videoPath, record.videoR2Url, record.webmPath, record.webmR2Url];
      const frameDigest = sourceDigest && artifactDigest && sourceDigest !== artifactDigest
        ? "" : artifactDigest || sourceDigest;
      if (!hosted && group !== "motion") index(byDigest, frameDigest, metadata);
      const refs = group === "motion"
        ? hosted ? [record.gifUrl, record.videoUrl, record.webmUrl, record.viewerUrl]
          : [record.gifPath, record.gifR2Url, ...videoRefs, record.viewerPath, record.viewerR2Url]
        : hosted ? [record.imageUrl] : [fieldOf(record.artifact, "url"), record.r2Url, record.relativePath, record.localPath];
      for (const ref of refs) {
        if (typeof ref !== "string" || ref.length > 16384) continue;
        if (/^https?:\/\//i.test(ref)) index(byUrl, ref, metadata);
        const name = captureBasename(ref);
        index(byName, name, metadata);
        // Rehydrated remote review bundles name their assets <sha256>.<ext>.
        const digest = hosted ? /^([a-f0-9]{64})\.[a-z0-9]+$/i.exec(name)?.[1].toLowerCase()
          : group === "motion" ? (videoRefs.includes(ref) ? sourceDigest : "") : frameDigest;
        if (digest) {
          index(byDigest, digest, metadata);
          index(digestByName, name, digest);
        }
      }
    }
  }
  const files: { url: string; names: Set<string> }[] = [];
  for (const file of attachments) {
    const fileUrl = fieldOf(file, "url");
    if (typeof fileUrl !== "string" || !fileUrl || fileUrl.length > 16384) continue;
    const names = new Set([captureBasename(fileUrl), captureBasename(fieldOf(file, "name"))].filter(Boolean));
    for (const name of names) index(nameOwners, name, fileUrl);
    files.push({ url: fileUrl, names });
  }
  for (const { url, names } of files) {
    const digest = captureMediaDigest(url);
    // A record that names the file's URL, else its media digest, decides alone (null: ambiguous, no metadata).
    const [exact, key] = byUrl.has(url) ? [byUrl, url] : [byDigest, digest];
    if (exact.has(key)) {
      const known = exact.get(key);
      if (known) result.set(url, known);
      continue;
    }
    const candidates = new Set<EvidenceMetadata | null | undefined>();
    for (const name of names) {
      if (!byName.has(name)) continue;
      const expected = digestByName.get(name);
      candidates.add(nameOwners.get(name) === url && !(expected && digest && expected !== digest)
        ? byName.get(name) : null);
    }
    const [match] = candidates;
    if (candidates.size === 1 && match) result.set(url, match);
  }
  return result;
}

export function isCaptureDocument(file: Attachment): boolean {
  return file.kind === "file" && (file.name === "capture.json" || file.name === "data.json");
}

export async function readCaptureDocument(session: Pick<CodingSession, "media">, url: string, signal: AbortSignal): Promise<unknown> {
  const src = session.media(url);
  if (!src || src === url) throw new Error("Expected a relay media URL");
  const media = new URL(src, window.location.href);
  const native = media.host === "localhost" && media.protocol === "buzz-media:" ||
    media.origin === "http://buzz-media.localhost";
  const relay = media.origin === window.location.origin &&
    /^\/api\/relay(?:\/[^/]+)?\/media$/.test(media.pathname) && media.searchParams.get("url") === url;
  if ((!native && !relay) || media.username || media.password) throw new Error("Expected Buzz media");
  const response = await fetch(media.href, { signal, redirect: "error", credentials: "same-origin" });
  const limit = 4 * 1024 * 1024;
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw new Error("Unreadable capture metadata");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "", bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new Error("Capture metadata is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export function workEvidenceItems(row: ChannelRow, documents: ReadonlyMap<string, unknown> | undefined): EvidenceItem[] {
  const items: Omit<EvidenceItem, "messageId" | "key">[] = [];
  const attachments = row.attachments ?? [];
  const metadata = new Map<string, EvidenceMetadata>();
  const sources = new Set<string>();
  // Prefer the original capture over the published review's flattened shot list.
  for (const name of ["data.json", "capture.json"]) {
    for (const source of attachments.filter((file) => isCaptureDocument(file) && file.name === name)) {
      const doc = documents?.get(source.url);
      if (!doc) continue;
      const matched = captureEvidenceMetadata(doc, attachments);
      if (matched.size) sources.add(source.url);
      for (const [url, entry] of matched) metadata.set(url, entry);
    }
  }
  for (const file of attachments) {
    if (sources.has(file.url) || !["image", "video", "audio", "file"].includes(file.kind)) continue;
    const entry = metadata.get(file.url);
    items.push({ kind: file.kind, categories: entry?.categories ?? ["Other evidence"], url: file.url,
      name: file.name, label: entry?.label || file.name || "Attachment" });
  }
  return items.map((item) => ({ ...item, messageId: row.id, key: evidenceKey(row.id, item.kind, item.url) }));
}

/** The key of a piece of evidence: its message, kind and URL. */
export function evidenceKey(messageId: string, kind: EvidenceItem["kind"], url: string): string {
  return JSON.stringify([messageId, kind, url]);
}

// Stock Buzz media replies identify the attachment with buzz:media and the source
// with a signed reply parent. Its bracketed timecode syntax also accepts milliseconds.
export const CAPTURE_PANEL = "enrichlayer.coding:capture/";
export function captureTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const whole = Math.floor(ms / 1000);
  const minutes = Math.floor(whole / 60);
  const clock = (minutes >= 60 ? Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0") : minutes) +
    ":" + String(whole % 60).padStart(2, "0");
  return ms % 1000 ? clock + "." + String(ms % 1000).padStart(3, "0") : clock;
}

export function captureReplyTime(content: string): number | null {
  const match = /^\s*(?:\[((?:\d+:)?\d{1,2}:\d{2}(?:\.\d{1,3})?)\](?![[(:])|⏱\uFE0F?\s*((?:\d+:)?\d{1,2}:\d{2})\s+—)/u.exec(content);
  if (!match) return null;
  const parts = (match[1] ?? match[2]).split(":").map(Number);
  if (parts[parts.length - 1] >= 60 || (parts.length === 3 && parts[1] >= 60)) return null;
  const seconds = parts.reduce((value, unit) => value * 60 + unit, 0);
  return Number.isFinite(seconds) ? seconds : null;
}

export function isCaptureReply(row: ChannelRow | null | undefined): row is CaptureReply {
  return Boolean(row?.audience !== "agents" && HEX_64.test(row?.id ?? "") && HEX_64.test(row?.threadRootId ?? "") &&
    HEX_64.test(row?.replyParentId ?? "") && typeof row?.mediaTargetUrl === "string" && row.mediaTargetUrl);
}

export function uniqueCaptureKind(row: ChannelRow, url: string): Attachment["kind"] | null {
  const kinds = new Set((row.attachments ?? []).filter((file) => file.url === url).map((file) => file.kind));
  return kinds.size === 1 ? [...kinds][0] : null;
}

export function evidencePickerLabels(files: readonly EvidenceItem[], filter: string | null): string[] {
  const labels = files.map((file) => {
    const context = file.categories.filter((category) => category !== filter &&
      category !== "Other evidence" && category !== "Full review" && category !== file.label);
    return [...context, file.label].join(" · ");
  });
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return labels.map((label, i) => (counts.get(label) ?? 0) > 1 && files[i].name && files[i].name !== files[i].label
    ? label + " (" + files[i].name + ")" : label);
}

export function evidenceCategoryOrder(a: string, b: string): number {
  const first = ["Walkthrough", "Mobile", "Tablet", "Desktop"];
  const rank = (category: string) => category === "Other evidence" ? first.length + 1 :
    first.includes(category) ? first.indexOf(category) : first.length;
  return rank(a) - rank(b) || a.localeCompare(b);
}
