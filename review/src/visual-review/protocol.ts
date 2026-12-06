// The visual review protocol: the signed message that publishes a capture run, its visual-review.json record,
// frame anchors and the per-frame accept/reject decisions reviewers sign beside their verdict.
import type {
  Attachment, DeltaClass, DiffIdentity, Frame, FrameComment, FrameDecision, FrameDecisionMap, FrameFile, FrameRollup,
  FrameState, FrameStatus, LoadedDocument, MechanicsRow, ParsedDocument, Region, ResolvedMedia, Severity, Shot,
  ShotFinding, SignedEvent, Supporting, Verdict, VisualReviewMessage, VisualReviewSelection, VisualReviewState,
  VisualReviewTarget,
} from "./types";

export const REVIEW_PROTOCOL = "enrichlayer.review.v2";
export const VISUAL_REVIEW_LABEL = "visual-review";
export const VISUAL_REVIEW_KIND = "enrichlayer.visual-review";
export const VISUAL_REVIEW_FILE = "visual-review.json";
export const FRAME_COMMENT_LABEL = "frame-comment";
export const FRAME_DECISIONS = Object.freeze<FrameDecision[]>(["accept", "reject"]);
export const MAX_DOCUMENT_BYTES = 1024 * 1024;
export const MAX_SHOTS = 200;
export const MAX_MECHANICS = 500;
const MAX_ATTACHMENTS = 512;
const MAX_TEXT = 4e3;
const MAX_SUMMARY = 2e4;
const MAX_LIST = 50;
const MAX_FINDINGS = 100;
const HEX64 = /^[0-9a-f]{64}$/i;
const COMMIT = /^[0-9a-f]{40,64}$/i;
// Sets read with any value (Set#has answers false for a value it does not hold).
const VERDICTS: ReadonlySet<unknown> = new Set<Verdict>(["APPROVE", "NEEDS_WORK", "BLOCKER"]);
const DELTA_CLASSES: ReadonlySet<unknown> = new Set<DeltaClass>(["exact-match", "noise-candidate", "changed", "unknown"]);
const SEVERITIES: ReadonlySet<unknown> = new Set<Severity>(["blocker", "nit", "question"]);
const VIEWPORT = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const isVerdict = (value: unknown): value is Verdict => VERDICTS.has(value);
const isDeltaClass = (value: unknown): value is DeltaClass => DELTA_CLASSES.has(value);
const isSeverity = (value: unknown): value is Severity => SEVERITIES.has(value);
/** Number.isFinite, as a type guard. */
const finite = (value: unknown): value is number => Number.isFinite(value);

/** A tagged event: its tags are string lists by the relay's contract, still checked before use. */
export type Tagged = Readonly<{ tags?: readonly (readonly string[])[] }> | null | undefined;
export const tagsNamed = (event: Tagged, name: string): (readonly string[])[] =>
  (Array.isArray(event?.tags) ? event.tags : []).filter((tag) => Array.isArray(tag) && tag[0] === name);
export const firstTag = (event: Tagged, name: string): string | null => tagsNamed(event, name)[0]?.[1] ?? null;
const labels = (event: Tagged) => tagsNamed(event, "t").map((tag) => tag[1]);
/** Whether `a` is newer than `b`: later, or at the same second with the larger id. */
export const later = (a: Readonly<{ createdAt: number; id: string }>, b: Readonly<{ createdAt: number; id: string }>) =>
  a.createdAt > b.createdAt || a.createdAt === b.createdAt && a.id > b.id;
const Unreadable = class extends Error {
};
const fail: (message: string) => never = (message) => {
  throw new Unreadable(message);
};
/** A JSON object (not an array), read field by field. */
export type JsonObject = Readonly<Record<string, unknown>>;
export const isObject = (value: unknown): value is JsonObject => Boolean(value) && typeof value === "object" && !Array.isArray(value);
/** `value?.[key]` for a JSON value: an object's field, and undefined for anything else (no JSON array, string, number or boolean has a field of that name). */
export const field = (value: unknown, key: string): unknown => isObject(value) ? value[key] : undefined;

type TextOptions = Readonly<{ optional?: boolean; empty?: boolean }>;
function text(value: unknown, maximum: number, name: string, options: TextOptions & Readonly<{ optional: true }>): string | null;
function text(value: unknown, maximum: number, name: string, options?: TextOptions & Readonly<{ optional?: false }>): string;
function text(value: unknown, maximum: number, name: string, { optional = false, empty = false }: TextOptions = {}) {
  if (value == null && optional) return null;
  if (typeof value !== "string" || value.length > maximum || !empty && !value.trim()) fail(`${name} is missing or too long`);
  return value;
}
function textList(value: unknown, maximum: number, name: string) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > maximum) fail(`${name} is not a bounded list`);
  return value.map((entry) => text(entry, MAX_TEXT, name));
}
export function cleanFrame(frame: unknown): Frame | null {
  const route = field(frame, "route");
  const viewport = field(frame, "viewport");
  const digest = field(frame, "sha256");
  const sha256 = typeof digest === "string" ? digest.toLowerCase() : "";
  if (typeof route !== "string" || !route.trim() || route.length > 2048 || CONTROL.test(route) || typeof viewport !== "string" || !VIEWPORT.test(viewport) || !HEX64.test(sha256)) return null;
  return { route, viewport, sha256 };
}
export const frameKey = (frame: Frame) => JSON.stringify([frame.route, frame.viewport, frame.sha256]);
export const frameTitle = (frame: Frame) => `${frame.route} · ${frame.viewport}`;
// With both frames there, a?.x is a.x.
export const sameFrame = (a: Frame | null | undefined, b: Frame | null | undefined) =>
  Boolean(a && b) && a?.route === b?.route && a?.viewport === b?.viewport && a?.sha256 === b?.sha256;
export function frameAnchorFromEvent(event: Tagged) {
  const tag = tagsNamed(event, "frame")[0];
  return tag ? cleanFrame({ route: tag[1], viewport: tag[2], sha256: tag[3] }) : null;
}
export function frameAnchorTags(frame: Frame) {
  const clean = cleanFrame(frame);
  if (!clean) throw new Error("This frame anchor is invalid.");
  return [["t", FRAME_COMMENT_LABEL], ["frame", clean.route, clean.viewport, clean.sha256]];
}
export function frameDecisionContent(frame: Frame, decision: FrameDecision, note: string | null | undefined = "") {
  const title = frameTitle(frame);
  if (decision === "accept") return `Accepted the ${title} frame.`;
  if (decision !== "reject") throw new Error("Unknown frame decision.");
  const detail = String(note ?? "").trim();
  return detail ? `Rejected the ${title} frame: ${detail}` : `Rejected the ${title} frame.`;
}
function frameFile(value: unknown, name: string): FrameFile {
  if (!isObject(value)) fail(`${name} frame is missing`);
  const file = value.file;
  if (typeof file !== "string" || !file || file.length > 255 || /[/\\]/.test(file) || CONTROL.test(file)) fail(`${name} frame names no attachment`);
  if (typeof value.sha256 !== "string" || !HEX64.test(value.sha256)) fail(`${name} frame has no SHA-256`);
  const size = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n <= 1e5 ? n : null;
  return { file, sha256: value.sha256.toLowerCase(), width: size(value.width), height: size(value.height) };
}
/** The named fields that are short, non-blank strings: of an object, and null for anything else. */
function shortStrings<K extends string>(value: JsonObject, keys: readonly K[]): Partial<Record<K, string>>;
function shortStrings<K extends string>(value: unknown, keys: readonly K[]): Partial<Record<K, string>> | null;
function shortStrings<K extends string>(value: unknown, keys: readonly K[]) {
  if (!isObject(value)) return null;
  const out: Partial<Record<K, string>> = {};
  for (const key of keys) {
    const entry = value[key];
    if (typeof entry === "string" && entry.trim() && entry.length <= 1e3) out[key] = entry;
  }
  return out;
}
function validFindingRegion(region: unknown, frame: FrameFile): region is Region {
  // Every call reads only whether this holds.
  return Boolean(isObject(region) && frame.width && frame.height && finite(region.x) && finite(region.y) && finite(region.width) && finite(region.height) &&
    region.x >= 0 && region.y >= 0 && region.width > 0 && region.height > 0 && region.x + region.width <= frame.width && region.y + region.height <= frame.height);
}
function parseShot(value: unknown): Shot {
  if (!isObject(value)) fail("a shot is not an object");
  const route = text(value.route, 2048, "route");
  const viewport = text(value.viewport, 64, "viewport");
  const after = frameFile(value.after, "after");
  if (!cleanFrame({ route, viewport, sha256: after.sha256 })) fail("a shot has an invalid route or viewport");
  let baselineReplanned = null;
  if (value.baselineReplanned != null) {
    if (!isObject(value.baselineReplanned)) fail("baselineReplanned is not an object");
    const replanned = {
      ...shortStrings(value.baselineReplanned, ["label", "verdict", "reason", "shotId"]),
      decision: shortStrings(value.baselineReplanned.decision, ["decision", "mode", "reason"]),
    };
    if (!replanned.label) fail("baselineReplanned has no label");
    baselineReplanned = replanned;
  }
  const before = baselineReplanned || value.before == null ? null : frameFile(value.before, "before");
  const findings = value.findings == null ? [] : value.findings;
  if (!Array.isArray(findings) || findings.length > MAX_FINDINGS) fail("findings is not a bounded list");
  const ratio = value.deltaRatio;
  return {
    route,
    viewport,
    before,
    after,
    ...typeof value.shotId === "string" && value.shotId.trim() && value.shotId.length <= 300 ? { shotId: value.shotId } : {},
    frame: { route, viewport, sha256: after.sha256 },
    deltaClass: isDeltaClass(value.deltaClass) ? value.deltaClass : "unknown",
    deltaRatio: typeof ratio === "number" && Number.isFinite(ratio) && ratio >= 0 && ratio <= 1 ? ratio : null,
    reviewVerdict: isVerdict(value.reviewVerdict) ? value.reviewVerdict : null,
    reasons: textList(value.reasons, MAX_LIST, "reasons"),
    findings: findings.map((finding): ShotFinding => {
      if (!isObject(finding) || !isSeverity(finding.severity)) fail("a finding has no known severity");
      return {
        description: text(finding.description, MAX_TEXT, "finding description"),
        dimension: text(finding.dimension, 200, "finding dimension", { optional: true }),
        severity: finding.severity,
        ...validFindingRegion(finding.region, after) ? { region: {
          x: finding.region.x,
          y: finding.region.y,
          width: finding.region.width,
          height: finding.region.height
        } } : {}
      };
    }),
    baselineReplanned,
    baselineDecision: value.baselineDecision == null ? null : shortStrings(value.baselineDecision, ["label", "decision", "reason"])
  };
}
/** A pin's position when both its coordinates are finite numbers. */
const pinRegion = (region: unknown) => {
  const x = field(region, "x"), y = field(region, "y");
  return finite(x) && finite(y) ? { region: { x, y } } : {};
};
/** The improvement run's scope notes: at most 200 strings of at most 4,000 characters. */
const scopeNotes = (notes: unknown) =>
  Array.isArray(notes) ? notes.filter((s): s is string => typeof s === "string" && s.length <= 4e3).slice(0, 200) : [];
function parseSupporting(value: unknown): Supporting | null {
  if (!value || !isObject(value)) return null;
  const list = <T>(array: unknown, parse: (entry: JsonObject) => T): T[] => Array.isArray(array) ? array.slice(0, 200).flatMap((entry) => {
    try {
      return isObject(entry) ? [parse(entry)] : [];
    } catch (error) {
      if (error instanceof Unreadable) return [];
      throw error;
    }
  }) : [];
  const counts = <K extends string>(entry: JsonObject, keys: readonly K[]) => {
    const out: Partial<Record<K, number>> = {};
    for (const k of keys) {
      const n = entry[k];
      if (typeof n === "number" && Number.isSafeInteger(n) && n >= 0) out[k] = n;
    }
    return out;
  };
  const result = {
    composites: list(value.composites, (entry) => ({ title: text(entry.title, 500, "composite"), image: frameFile(entry.image, "composite") })),
    motion: list(value.motion, (entry) => ({
      title: text(entry.title, 500, "recording"),
      video: frameFile(entry.video, "video"),
      ...entry.poster ? { poster: frameFile(entry.poster, "poster") } : {},
      ...counts(entry, ["durationMs"])
    })),
    qa: { ...shortStrings(value.qa, ["status"]), actions: list(field(value.qa, "actions"), (entry) => shortStrings(entry, ["workflow", "viewport", "routePath", "state", "kind", "status", "error"])) },
    improveRun: {
      rounds: list(field(value.improveRun, "rounds"), (entry) => ({
        ...shortStrings(entry, ["agent", "overallVerdict"]),
        ...counts(entry, ["round", "shotCount", "actionableFindingCount", "waivedFindingCount", "qaActionCount"])
      })),
      diffScopeNotes: scopeNotes(field(value.improveRun, "diffScopeNotes"))
    },
    existingFeedback: isObject(value.existingFeedback) ? {
      ...shortStrings(value.existingFeedback, ["verdict", "summary"]),
      ...counts(value.existingFeedback, ["pinCount", "findingResponseCount"]),
      pins: list(value.existingFeedback.pins, (p) => ({
        ...shortStrings(p, ["shotId", "route", "kind"]),
        comment: text(p.comment, MAX_TEXT, "pin comment"),
        ...pinRegion(p.region)
      })),
      findingResponses: list(value.existingFeedback.findingResponses, (f) => ({
        ...shortStrings(f, ["shotId", "disposition"]),
        ...counts(f, ["findingIndex"]),
        note: text(f.note, MAX_TEXT, "note", { optional: true }),
        question: text(f.question, MAX_TEXT, "question", { optional: true })
      }))
    } : null
  };
  return result;
}
const isRejectionCause = (value: unknown): value is "source" | "tooling" => value === "source" || value === "tooling";
export function parseVisualReviewDocument(value: unknown): ParsedDocument {
  try {
    if (typeof value === "string") {
      if (value.length > MAX_DOCUMENT_BYTES) fail("the record is too large");
      try {
        value = JSON.parse(value);
      } catch {
        fail("the record is not JSON");
      }
    }
    if (!isObject(value) || value.version !== 1 || value.kind !== VISUAL_REVIEW_KIND) fail("the record is not a version 1 visual review");
    const change = value.change;
    if (!isObject(change) || typeof change.commit !== "string" || !COMMIT.test(change.commit)) fail("the record names no captured commit");
    if (!Array.isArray(value.shots) || value.shots.length > MAX_SHOTS) fail("the record has no bounded shot list");
    const mechanics = value.mechanics == null ? [] : value.mechanics;
    if (!Array.isArray(mechanics) || mechanics.length > MAX_MECHANICS) fail("mechanics is not a bounded list");
    let rejection = null;
    if (value.rejection != null) {
      if (!isObject(value.rejection) || !isRejectionCause(value.rejection.cause)) fail("the rejection has no known cause");
      rejection = { cause: value.rejection.cause, line: text(value.rejection.line, MAX_TEXT, "rejection line") };
    }
    const shots = [];
    let skippedShots = 0;
    for (const shot of value.shots) {
      try {
        shots.push(parseShot(shot));
      } catch (error) {
        if (!(error instanceof Unreadable)) throw error;
        skippedShots += 1;
      }
    }
    return {
      ok: true,
      document: {
        change: {
          commit: change.commit.toLowerCase(),
          diffIdentity: typeof change.diffIdentity === "string" && /^(?:[0-9a-f]{64}|empty)$/.test(change.diffIdentity) ? change.diffIdentity : null,
          issue: typeof change.issue === "string" && /^[A-Z][A-Z0-9]{0,15}-\d{1,9}$/.test(change.issue) ? change.issue : null,
          mr: typeof change.mr === "number" && Number.isSafeInteger(change.mr) && change.mr > 0 ? change.mr : null,
          jjChange: typeof change.jjChange === "string" && /^[a-z0-9]{1,128}$/i.test(change.jjChange) ? change.jjChange : null
        },
        verdict: isVerdict(value.verdict) ? value.verdict : null,
        summary: value.summary == null ? "" : text(value.summary, MAX_SUMMARY, "summary", { empty: true }),
        rejection,
        blockedStages: textList(value.blockedStages, MAX_LIST, "blocked stages"),
        shots,
        skippedShots,
        ...value.supporting ? { supporting: parseSupporting(value.supporting) } : {},
        mechanics: mechanics.map((entry): MechanicsRow => {
          if (!isObject(entry) || typeof entry.count !== "number" || !Number.isSafeInteger(entry.count) || entry.count < 0) fail("a mechanics row is malformed");
          return { frame: text(entry.frame, 300, "mechanics frame"), code: text(entry.code, 200, "mechanics code"), count: entry.count };
        })
      }
    };
  } catch (error) {
    if (error instanceof Unreadable) return { ok: false, reason: error.message };
    throw error;
  }
}
function basename(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
  } catch {
    return "";
  }
}
/** An imeta tag's fields, by name: the first value of each. */
type ImetaFields = Partial<Record<string, string>>;
const hex64 = (value: string | undefined): value is string => HEX64.test(value ?? "");
export function imetaAttachments(event: Tagged): Attachment[] {
  const entries = tagsNamed(event, "imeta").slice(0, MAX_ATTACHMENTS).map((tag) => {
    const fields: ImetaFields = {};
    for (const part of tag.slice(1)) {
      if (typeof part !== "string") continue;
      const space = part.indexOf(" ");
      if (space > 0 && !(part.slice(0, space) in fields)) fields[part.slice(0, space)] = part.slice(space + 1);
    }
    return fields;
  });
  return entries.filter((fields): fields is ImetaFields & Readonly<{ url: string }> => typeof fields.url === "string" && Boolean(fields.url) && fields.url.length <= 16384).map((fields) => ({
    url: fields.url,
    name: fields.filename || basename(fields.url),
    mime: fields.m ?? null,
    sha256: hex64(fields.x) ? fields.x.toLowerCase() : null,
    declaredSha256: fields.x ?? null
  }));
}
export function resolveFrame(attachments: readonly Attachment[], frame: FrameFile | null | undefined): ResolvedMedia {
  if (!frame) return { status: "absent" };
  const named = attachments.filter((file) => file.name === frame.file);
  const urls = new Set(named.map((file) => file.url));
  if (!named.length) return { status: "unavailable", reason: "the attachment is missing" };
  if (urls.size > 1) return { status: "unavailable", reason: "more than one attachment has this name" };
  if (named.some((file) => file.declaredSha256 != null && file.sha256 !== frame.sha256)) {
    return { status: "unavailable", reason: "the attachment digest does not match the record" };
  }
  return { status: "available", url: named[0].url };
}
const isCommitText = (value: string | null): value is string => COMMIT.test(value ?? "");
export function visualReviewMessage(event: SignedEvent | null | undefined, review: VisualReviewTarget): VisualReviewMessage | null {
  if (event?.kind !== 9 || !HEX64.test(event.id ?? "") || !HEX64.test(event.pubkey ?? "") || !Number.isSafeInteger(event.created_at)) return null;
  const tags2 = labels(event);
  const channels = tagsNamed(event, "h");
  const commit = firstTag(event, "c");
  if (!tags2.includes(REVIEW_PROTOCOL) || !tags2.includes(VISUAL_REVIEW_LABEL) || channels.length !== 1 || channels[0][1] !== review.channelId || !tagsNamed(event, "e").some((tag) => tag[1] === review.id && tag[3] === "review") || !isCommitText(commit)) return null;
  if (review.repoAddress && firstTag(event, "a") !== review.repoAddress) return null;
  const attachments = imetaAttachments(event);
  const documents = attachments.filter((file) => file.name === VISUAL_REVIEW_FILE);
  return {
    id: event.id.toLowerCase(),
    event,
    signer: event.pubkey.toLowerCase(),
    createdAt: event.created_at,
    commit: commit.toLowerCase(),
    attachments,
    document: new Set(documents.map((file) => file.url)).size === 1 ? documents[0] : null
  };
}
/** The review's people whose visual review runs count: its author, change author and owner, and the service keys. */
type SignerSource = Readonly<{ author?: string | null; changeAuthor?: string | null; owner?: string | null }>;
export function visualReviewSigners(review: SignerSource, servicePubkeys: Iterable<string> = []) {
  return new Set([review.author, review.changeAuthor, review.owner, ...servicePubkeys].filter((key): key is string => typeof key === "string" && HEX64.test(key)).map((key) => key.toLowerCase()));
}
export function visualReviewMessages(events: readonly SignedEvent[] | null | undefined, review: VisualReviewTarget, signers: ReadonlySet<string>) {
  const unique = new Map<string, VisualReviewMessage>();
  for (const event of events ?? []) {
    const message = visualReviewMessage(event, review);
    if (message && signers.has(message.signer)) unique.set(message.id, message);
  }
  return [...unique.values()];
}
export function selectVisualReview(messages: readonly VisualReviewMessage[], commit: string | null | undefined): VisualReviewSelection | null {
  const head = String(commit ?? "").toLowerCase();
  const latest = (rows: readonly VisualReviewMessage[]) => rows.reduce<VisualReviewMessage | null>((best, row) => !best || later(row, best) ? row : best, null);
  const current = latest(messages.filter((message) => message.commit === head));
  if (current) return { message: current, atHead: true };
  const older = latest(messages);
  return older ? { message: older, atHead: false } : null;
}
type FreshnessDocument = Readonly<{ change: Readonly<{ diffIdentity: string | null }> }>;
export function visualReviewFreshness(selection: VisualReviewSelection | null, document: FreshnessDocument | null | undefined, diffIdentity: DiffIdentity | null | undefined) {
  if (!selection) return null;
  if (selection.atHead) return "current";
  return document?.change.diffIdentity && !diffIdentity?.opaqueBinary && document.change.diffIdentity === diffIdentity?.diffHash ? "carried" : "stale";
}
export function visualReviewState(selection: VisualReviewSelection | null, loaded: LoadedDocument | null, diffIdentity: DiffIdentity | null | undefined): VisualReviewState {
  if (!selection) return { status: "none" };
  const base = { message: selection.message, commit: selection.message.commit };
  if (!selection.message.document) return { ...base, status: "unreadable", reason: `the message has no single ${VISUAL_REVIEW_FILE} attachment` };
  if (!loaded || loaded.status === "loading") return { ...base, status: "loading" };
  if (loaded.status === "error") return { ...base, status: "unreadable", reason: loaded.reason };
  const parsed = parseVisualReviewDocument(loaded.value);
  if (!parsed.ok) return { ...base, status: "unreadable", reason: parsed.reason };
  if (parsed.document.change.commit !== selection.message.commit) {
    return { ...base, status: "unreadable", reason: "the record names a different commit than its message" };
  }
  const attachments = selection.message.attachments;
  return {
    ...base,
    status: "ready",
    freshness: visualReviewFreshness(selection, parsed.document, diffIdentity),
    document: parsed.document,
    shots: parsed.document.shots.map((shot) => ({
      ...shot,
      beforeMedia: resolveFrame(attachments, shot.before),
      afterMedia: resolveFrame(attachments, shot.after)
    }))
  };
}
export function frameDecisions<C extends FrameComment>(comments: readonly C[] | null | undefined, { actors, commit, initialCommit = null, diffIdentity = null }: Readonly<{
  actors: ReadonlySet<string>;
  commit: string;
  initialCommit?: string | null;
  diffIdentity?: DiffIdentity | null;
}>): FrameDecisionMap<C> {
  const byFrame: FrameDecisionMap<C> = new Map();
  for (const comment of comments ?? []) {
    const frame = comment.anchor?.frame;
    if (!frame || comment.frameDecision === null || !FRAME_DECISIONS.includes(comment.frameDecision) || comment.replyTo || comment.action) continue;
    const author = String(comment.author ?? "").toLowerCase();
    if (!actors.has(author)) continue;
    const at = comment.commit ?? initialCommit;
    const carried = at !== commit && Boolean(diffIdentity?.diffHash && !diffIdentity.opaqueBinary && firstTag(comment.event, "diff-epoch") === diffIdentity.diffHash);
    if (at !== commit && !carried) continue;
    const key = frameKey(frame);
    const reviewers = byFrame.get(key) ?? new Map();
    const previous = reviewers.get(author);
    if (!previous || later(comment, previous)) reviewers.set(author, { ...comment, carried });
    byFrame.set(key, reviewers);
  }
  return byFrame;
}
export function frameRollup(shots: readonly Readonly<{ frame: Frame }>[] | null | undefined, decisions: FrameDecisionMap | null | undefined, viewer: string | null | undefined): FrameRollup {
  const me = String(viewer ?? "").toLowerCase();
  const byFrame = new Map<string, FrameStatus>();
  const totals: Record<"frames" | FrameState, number> & { mine: { accepted: number; rejected: number } } =
    { frames: 0, accepted: 0, rejected: 0, pending: 0, mine: { accepted: 0, rejected: 0 } };
  for (const shot of shots ?? []) {
    const key = frameKey(shot.frame);
    if (byFrame.has(key)) continue;
    const reviewers = [...decisions?.get(key)?.values() ?? []];
    const accepted = reviewers.filter((entry) => entry.frameDecision === "accept").length;
    const rejected = reviewers.length - accepted;
    const mine = decisions?.get(key)?.get(me)?.frameDecision ?? null;
    const state = rejected ? "rejected" : accepted ? "accepted" : "pending";
    byFrame.set(key, { state, accepted, rejected, mine });
    totals.frames += 1;
    totals[state] += 1;
    if (mine === "accept") totals.mine.accepted += 1;
    if (mine === "reject") totals.mine.rejected += 1;
  }
  return { ...totals, byFrame };
}
export function frameRejectionNotice(rollup: FrameRollup | null | undefined) {
  const count = rollup?.mine?.rejected ?? 0;
  if (!count) return null;
  return count === 1 ? "You rejected 1 frame. Request changes, or accept the frame to withdraw the rejection." : `You rejected ${count} frames. Request changes, or accept the frames to withdraw the rejections.`;
}
