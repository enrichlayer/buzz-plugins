// The visual review protocol: the signed message that publishes a capture run, its visual-review.json record,
// frame anchors and the per-frame accept/reject decisions reviewers sign beside their verdict.
import type {
  Attachment,
  BaselineReplanned,
  DeltaClass,
  DiffIdentity,
  Frame,
  FrameComment,
  FrameDecision,
  FrameDecisionEntry,
  FrameDecisionMap,
  FrameFile,
  FrameRollup,
  FrameState,
  FrameStatus,
  Freshness,
  LoadedDocument,
  ParsedDocument,
  ResolvedMedia,
  Severity,
  Shot,
  ShotFinding,
  SignedEvent,
  Supporting,
  Verdict,
  VisualReviewDocument,
  VisualReviewMessage,
  VisualReviewSelection,
  VisualReviewState,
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
const VERDICTS: ReadonlySet<string> = new Set<Verdict>(["APPROVE", "NEEDS_WORK", "BLOCKER"]);
const DELTA_CLASSES: ReadonlySet<string> = new Set<DeltaClass>(["exact-match", "noise-candidate", "changed", "unknown"]);
const SEVERITIES: ReadonlySet<string> = new Set<Severity>(["blocker", "nit", "question"]);
const VIEWPORT = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

/** The members of the record's closed vocabularies (sets of strings, so anything else is not a member). */
const isVerdict = (value: unknown): value is Verdict => typeof value === "string" && VERDICTS.has(value);
const isDeltaClass = (value: unknown): value is DeltaClass => typeof value === "string" && DELTA_CLASSES.has(value);
const isSeverity = (value: unknown): value is Severity => typeof value === "string" && SEVERITIES.has(value);
export const isFrameDecision = (value: unknown): value is FrameDecision => FRAME_DECISIONS.some((decision) => decision === value);

/** Array.isArray as a type guard to a list of unknown values (Array.isArray itself narrows to any[]). */
export const isList = (value: unknown): value is readonly unknown[] => Array.isArray(value);
/** A tagged event: its tags are string lists by the relay's contract, still checked before use. */
export type Tagged = Readonly<{ tags?: readonly (readonly string[])[] }> | null | undefined;
export const tagsNamed = (event: Tagged, name: string): (readonly string[])[] =>
  (isList(event?.tags) ? event.tags : []).filter((tag) => isList(tag) && tag[0] === name);
export const firstTag = (event: Tagged, name: string): string | null => tagsNamed(event, name)[0]?.[1] ?? null;
const labels = (event: Tagged) => tagsNamed(event, "t").map((tag) => tag[1]);
export const later = (a: Readonly<{ createdAt: number; id: string }>, b: Readonly<{ createdAt: number; id: string }>) =>
  a.createdAt > b.createdAt || a.createdAt === b.createdAt && a.id > b.id;
const Unreadable = class extends Error {
};
const fail: (message: string) => never = (message) => {
  throw new Unreadable(message);
};

/** A JSON object (not an array): the record's own objects, read field by field. */
export type JsonObject = Readonly<Record<string, unknown>>;
export const isObject = (value: unknown): value is JsonObject => Boolean(value) && typeof value === "object" && !Array.isArray(value);
/** `value?.[key]` for a JSON value: a field of an object, undefined for anything else. */
export const field = (value: unknown, key: string): unknown => isObject(value) ? value[key] : undefined;
/** Number.isSafeInteger and Number.isFinite, as type guards. */
const safeInteger = (value: unknown): value is number => Number.isSafeInteger(value);
const finite = (value: unknown): value is number => Number.isFinite(value);

function text(value: unknown, maximum: number, name: string, options?: { optional?: false; empty?: boolean }): string;
function text(value: unknown, maximum: number, name: string, options: { optional: true; empty?: boolean }): string | null;
function text(value: unknown, maximum: number, name: string, { optional = false, empty = false } = {}): string | null {
  if (value == null && optional) return null;
  if (typeof value !== "string" || value.length > maximum || !empty && !value.trim()) fail(`${name} is missing or too long`);
  return value;
}
function textList(value: unknown, maximum: number, name: string): string[] {
  if (value == null) return [];
  if (!isList(value) || value.length > maximum) fail(`${name} is not a bounded list`);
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
export const sameFrame = (a: Frame | null | undefined, b: Frame | null | undefined) => Boolean(a && b) && a?.route === b?.route && a?.viewport === b?.viewport && a?.sha256 === b?.sha256;
export function frameAnchorFromEvent(event: Tagged): Frame | null {
  const tag = tagsNamed(event, "frame")[0];
  return tag ? cleanFrame({ route: tag[1], viewport: tag[2], sha256: tag[3] }) : null;
}
export function frameAnchorTags(frame: Frame): string[][] {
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
  const sha256 = value.sha256 ?? "";
  if (typeof sha256 !== "string" || !HEX64.test(sha256)) fail(`${name} frame has no SHA-256`);
  const size = (n: unknown) => safeInteger(n) && n > 0 && n <= 1e5 ? n : null;
  return { file, sha256: sha256.toLowerCase(), width: size(value.width), height: size(value.height) };
}
/** The named fields that are short non-blank strings: of an object, and null for anything else. */
function shortStrings<K extends string>(value: JsonObject, keys: readonly K[]): Partial<Record<K, string>>;
function shortStrings<K extends string>(value: unknown, keys: readonly K[]): Partial<Record<K, string>> | null;
function shortStrings<K extends string>(value: unknown, keys: readonly K[]): Partial<Record<K, string>> | null {
  if (!isObject(value)) return null;
  const out: Partial<Record<K, string>> = {};
  for (const key of keys) {
    const entry = value[key];
    if (typeof entry === "string" && entry.trim() && entry.length <= 1e3) out[key] = entry;
  }
  return out;
}
function validFindingRegion(region: unknown, frame: FrameFile): region is Readonly<Record<"x" | "y" | "width" | "height", number>> {
  if (!isObject(region)) return false;
  const { x, y, width, height } = region;
  return Boolean(frame.width && frame.height && finite(x) && finite(y) && finite(width) && finite(height) && x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= frame.width && y + height <= frame.height);
}
function parseShot(value: unknown): Shot {
  if (!isObject(value)) fail("a shot is not an object");
  const route = text(value.route, 2048, "route");
  const viewport = text(value.viewport, 64, "viewport");
  const after = frameFile(value.after, "after");
  if (!cleanFrame({ route, viewport, sha256: after.sha256 })) fail("a shot has an invalid route or viewport");
  let baselineReplanned: BaselineReplanned | null = null;
  if (value.baselineReplanned != null) {
    if (!isObject(value.baselineReplanned)) fail("baselineReplanned is not an object");
    const replanned: BaselineReplanned = {
      ...shortStrings(value.baselineReplanned, ["label", "verdict", "reason", "shotId"]),
      decision: shortStrings(value.baselineReplanned.decision, ["decision", "mode", "reason"]),
    };
    if (!replanned.label) fail("baselineReplanned has no label");
    baselineReplanned = replanned;
  }
  const before = baselineReplanned || value.before == null ? null : frameFile(value.before, "before");
  const findings = value.findings == null ? [] : value.findings;
  if (!isList(findings) || findings.length > MAX_FINDINGS) fail("findings is not a bounded list");
  const ratio = value.deltaRatio;
  const shotId = value.shotId;
  return {
    route,
    viewport,
    before,
    after,
    ...typeof shotId === "string" && shotId.trim() && shotId.length <= 300 ? { shotId } : {},
    frame: { route, viewport, sha256: after.sha256 },
    deltaClass: isDeltaClass(value.deltaClass) ? value.deltaClass : "unknown",
    deltaRatio: typeof ratio === "number" && Number.isFinite(ratio) && ratio >= 0 && ratio <= 1 ? ratio : null,
    reviewVerdict: isVerdict(value.reviewVerdict) ? value.reviewVerdict : null,
    reasons: textList(value.reasons, MAX_LIST, "reasons"),
    findings: findings.map((finding): ShotFinding => {
      if (!isObject(finding) || !isSeverity(finding.severity)) fail("a finding has no known severity");
      const region = finding.region;
      return {
        description: text(finding.description, MAX_TEXT, "finding description"),
        dimension: text(finding.dimension, 200, "finding dimension", { optional: true }),
        severity: finding.severity,
        ...validFindingRegion(region, after) ? { region: {
          x: region.x,
          y: region.y,
          width: region.width,
          height: region.height
        } } : {}
      };
    }),
    baselineReplanned,
    baselineDecision: value.baselineDecision == null ? null : shortStrings(value.baselineDecision, ["label", "decision", "reason"])
  };
}
function parseSupporting(value: unknown): Supporting | null {
  if (!value || !isObject(value)) return null;
  const list = <T>(array: unknown, parse: (entry: JsonObject) => T): T[] => isList(array) ? array.slice(0, 200).flatMap((entry) => {
    try {
      return isObject(entry) ? [parse(entry)] : [];
    } catch (error) {
      if (error instanceof Unreadable) return [];
      throw error;
    }
  }) : [];
  // The non-negative integer fields among `keys`, in their order (Object.fromEntries over the filtered keys).
  const counts = <K extends string>(entry: JsonObject, keys: readonly K[]): Partial<Record<K, number>> => {
    const out: Partial<Record<K, number>> = {};
    for (const k of keys) {
      const n = entry[k];
      if (safeInteger(n) && n >= 0) out[k] = n;
    }
    return out;
  };
  const improveRun = value.improveRun;
  const diffScopeNotes = field(improveRun, "diffScopeNotes");
  const existingFeedback = value.existingFeedback;
  const result: Supporting = {
    composites: list(value.composites, (entry) => ({ title: text(entry.title, 500, "composite"), image: frameFile(entry.image, "composite") })),
    motion: list(value.motion, (entry) => ({
      title: text(entry.title, 500, "recording"),
      video: frameFile(entry.video, "video"),
      ...entry.poster ? { poster: frameFile(entry.poster, "poster") } : {},
      ...counts(entry, ["durationMs"])
    })),
    qa: { ...shortStrings(value.qa, ["status"]), actions: list(field(value.qa, "actions"), (entry) => shortStrings(entry, ["workflow", "viewport", "routePath", "state", "kind", "status", "error"])) },
    improveRun: {
      rounds: list(field(improveRun, "rounds"), (entry) => ({
        ...shortStrings(entry, ["agent", "overallVerdict"]),
        ...counts(entry, ["round", "shotCount", "actionableFindingCount", "waivedFindingCount", "qaActionCount"])
      })),
      diffScopeNotes: isList(diffScopeNotes) ? diffScopeNotes.filter((s): s is string => typeof s === "string" && s.length <= 4e3).slice(0, 200) : []
    },
    existingFeedback: isObject(existingFeedback) ? {
      ...shortStrings(existingFeedback, ["verdict", "summary"]),
      ...counts(existingFeedback, ["pinCount", "findingResponseCount"]),
      pins: list(existingFeedback.pins, (p) => {
        const x = field(p.region, "x"), y = field(p.region, "y");
        return {
          ...shortStrings(p, ["shotId", "route", "kind"]),
          comment: text(p.comment, MAX_TEXT, "pin comment"),
          ...finite(x) && finite(y) ? { region: { x, y } } : {}
        };
      }),
      findingResponses: list(existingFeedback.findingResponses, (f) => ({
        ...shortStrings(f, ["shotId", "disposition"]),
        ...counts(f, ["findingIndex"]),
        note: text(f.note, MAX_TEXT, "note", { optional: true }),
        question: text(f.question, MAX_TEXT, "question", { optional: true })
      }))
    } : null
  };
  return result;
}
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
    const captured = field(change, "commit") ?? "";
    if (!isObject(change) || typeof captured !== "string" || !COMMIT.test(captured)) fail("the record names no captured commit");
    const shotList = value.shots;
    if (!isList(shotList) || shotList.length > MAX_SHOTS) fail("the record has no bounded shot list");
    const mechanics = value.mechanics == null ? [] : value.mechanics;
    if (!isList(mechanics) || mechanics.length > MAX_MECHANICS) fail("mechanics is not a bounded list");
    let rejection: VisualReviewDocument["rejection"] = null;
    if (value.rejection != null) {
      const cause = field(value.rejection, "cause");
      if (!isObject(value.rejection) || (cause !== "source" && cause !== "tooling")) fail("the rejection has no known cause");
      rejection = { cause, line: text(value.rejection.line, MAX_TEXT, "rejection line") };
    }
    const shots: Shot[] = [];
    let skippedShots = 0;
    for (const shot of shotList) {
      try {
        shots.push(parseShot(shot));
      } catch (error) {
        if (!(error instanceof Unreadable)) throw error;
        skippedShots += 1;
      }
    }
    const diffIdentity = change.diffIdentity ?? "";
    const issue = change.issue;
    const mr = change.mr;
    const jjChange = change.jjChange;
    return {
      ok: true,
      document: {
        change: {
          commit: captured.toLowerCase(),
          diffIdentity: typeof diffIdentity === "string" && /^(?:[0-9a-f]{64}|empty)$/.test(diffIdentity) ? diffIdentity : null,
          issue: typeof issue === "string" && /^[A-Z][A-Z0-9]{0,15}-\d{1,9}$/.test(issue) ? issue : null,
          mr: safeInteger(mr) && mr > 0 ? mr : null,
          jjChange: typeof jjChange === "string" && /^[a-z0-9]{1,128}$/i.test(jjChange) ? jjChange : null
        },
        verdict: isVerdict(value.verdict) ? value.verdict : null,
        summary: value.summary == null ? "" : text(value.summary, MAX_SUMMARY, "summary", { empty: true }),
        rejection,
        blockedStages: textList(value.blockedStages, MAX_LIST, "blocked stages"),
        shots,
        skippedShots,
        ...value.supporting ? { supporting: parseSupporting(value.supporting) } : {},
        mechanics: mechanics.map((entry) => {
          const count = field(entry, "count");
          if (!isObject(entry) || !safeInteger(count) || count < 0) fail("a mechanics row is malformed");
          return { frame: text(entry.frame, 300, "mechanics frame"), code: text(entry.code, 200, "mechanics code"), count };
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
export function imetaAttachments(event: Tagged): Attachment[] {
  const entries = tagsNamed(event, "imeta").slice(0, MAX_ATTACHMENTS).map((tag) => {
    const fields: Partial<Record<string, string>> = {};
    for (const part of tag.slice(1)) {
      if (typeof part !== "string") continue;
      const space = part.indexOf(" ");
      if (space > 0 && !(part.slice(0, space) in fields)) fields[part.slice(0, space)] = part.slice(space + 1);
    }
    return fields;
  });
  return entries.filter((fields): fields is Partial<Record<string, string>> & { url: string } => typeof fields.url === "string" && Boolean(fields.url) && fields.url.length <= 16384).map((fields) => ({
    url: fields.url,
    name: fields.filename || basename(fields.url),
    mime: fields.m ?? null,
    sha256: fields.x !== undefined && HEX64.test(fields.x) ? fields.x.toLowerCase() : null,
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
export function visualReviewMessage(event: SignedEvent | null | undefined, review: VisualReviewTarget): VisualReviewMessage | null {
  if (event?.kind !== 9 || !HEX64.test(event.id ?? "") || !HEX64.test(event.pubkey ?? "") || !Number.isSafeInteger(event.created_at)) return null;
  const tags2 = labels(event);
  const channels = tagsNamed(event, "h");
  const commit = firstTag(event, "c");
  if (!tags2.includes(REVIEW_PROTOCOL) || !tags2.includes(VISUAL_REVIEW_LABEL) || channels.length !== 1 || channels[0][1] !== review.channelId || !tagsNamed(event, "e").some((tag) => tag[1] === review.id && tag[3] === "review") || commit === null || !COMMIT.test(commit)) return null;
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
export function visualReviewSigners(review: VisualReviewTarget, servicePubkeys: Iterable<string> = []) {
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
export function visualReviewFreshness(selection: VisualReviewSelection | null, document: VisualReviewDocument | null | undefined, diffIdentity: DiffIdentity | null | undefined): Freshness | null {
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
export function frameDecisions<C extends FrameComment>(comments: readonly C[] | null | undefined, { actors, commit, initialCommit = null, diffIdentity = null }: {
  actors: ReadonlySet<string>;
  commit: string;
  initialCommit?: string | null;
  diffIdentity?: DiffIdentity | null;
}): FrameDecisionMap<C> {
  const byFrame: FrameDecisionMap<C> = new Map();
  for (const comment of comments ?? []) {
    const frame = comment.anchor?.frame;
    if (!frame || !isFrameDecision(comment.frameDecision) || comment.replyTo || comment.action) continue;
    const author = String(comment.author ?? "").toLowerCase();
    if (!actors.has(author)) continue;
    const at = comment.commit ?? initialCommit;
    const carried = at !== commit && Boolean(diffIdentity?.diffHash && !diffIdentity.opaqueBinary && firstTag(comment.event, "diff-epoch") === diffIdentity.diffHash);
    if (at !== commit && !carried) continue;
    const key = frameKey(frame);
    const reviewers = byFrame.get(key) ?? new Map<string, FrameDecisionEntry<C>>();
    const previous = reviewers.get(author);
    if (!previous || later(comment, previous)) reviewers.set(author, { ...comment, carried });
    byFrame.set(key, reviewers);
  }
  return byFrame;
}
export function frameRollup(shots: readonly Pick<Shot, "frame">[] | null | undefined, decisions: FrameDecisionMap | null | undefined, viewer: string | null | undefined): FrameRollup {
  const me = String(viewer ?? "").toLowerCase();
  const byFrame = new Map<string, FrameStatus>();
  const totals = { frames: 0, accepted: 0, rejected: 0, pending: 0, mine: { accepted: 0, rejected: 0 } };
  for (const shot of shots ?? []) {
    const key = frameKey(shot.frame);
    if (byFrame.has(key)) continue;
    const reviewers = [...decisions?.get(key)?.values() ?? []];
    const accepted = reviewers.filter((entry) => entry.frameDecision === "accept").length;
    const rejected = reviewers.length - accepted;
    const mine = decisions?.get(key)?.get(me)?.frameDecision ?? null;
    const state: FrameState = rejected ? "rejected" : accepted ? "accepted" : "pending";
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
