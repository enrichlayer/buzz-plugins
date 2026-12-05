// The plugin's own types, and the Buzz types it reads that @buzz/author names only through other types.
import type { MessageRenderer, RelaySnapshot } from "@buzz/author";
import type { JsonObject } from "./json";

/** The app-owned relay session a snapshot carries. */
export type RelaySession = RelaySnapshot["session"];
/** One message Buzz hands a message renderer. */
export type ChannelMessage = Parameters<MessageRenderer["matches"]>[0];
/** One event a finite relay read returns. */
export type VisibleEvent = Awaited<ReturnType<RelaySession["read"]>>[number];

/** A prose selection to annotate: its message, the exact text and the prose on each side of it. */
export type ProseAnchor = Readonly<{
  messageId: string;
  kind?: "prose";
  selected: string;
  before?: string;
  after?: string;
}>;

/** A selection inside one fenced code block: the block's text, its length and the selected lines. */
export type CodeAnchor = Readonly<{
  messageId: string;
  kind: "code";
  selected: string;
  language?: string;
  /** The fence body, or "" when it is longer than MAX_CODE (codeLength still says how long). */
  code?: string;
  codeLength?: number;
  startLine: number;
  endLine: number;
  /** SHA-256 (hex) of the signed message content the anchor was checked against. */
  revision?: string;
}>;

/** What annotationContent writes and the source checks read. */
export type Anchor = ProseAnchor | CodeAnchor;

/** The fields every captured selection has. `row` is the message row, where focus returns. */
type CapturedFields = Readonly<{
  messageId: string;
  channelId: string;
  row: HTMLElement;
  selected: string;
  before: string;
  after: string;
  rect: DOMRect;
}>;

/** A selection in a message's prose, as captureSelection reads it. */
export type ProseSelection = CapturedFields;

/** A selection inside one rendered code block, as captureSelection reads it (before and after are ""). */
export type CodeSelection = CapturedFields &
  Readonly<{
    kind: "code";
    language: string;
    code: string;
    codeLength: number;
    startLine: number;
    endLine: number;
  }>;

export type CapturedSelection = ProseSelection | CodeSelection;

/** One fenced block of a message's Markdown. */
export type CodeBlock = { language: string; body: string };

/**
 * A message id as parseAnnotation accepts it: any JSON value whose string form is 64 lowercase hex digits, so a hex
 * string or, as the check has always read it, an array holding one (["<id>"]).
 */
export type HexId = string | readonly unknown[];

/** The fields of every parsed annotation; the marker's other keys are kept as written. */
type ParsedFields = JsonObject &
  Readonly<{
    messageId: HexId;
    selected: string;
    comment: string;
    /** The visible text before the marker. */
    body: string;
  }>;

export type ParsedProseAnnotation = ParsedFields & Readonly<{ kind: "prose"; before: string; after: string }>;

/** A parsed code annotation. `language` and `code` are absent, null or a string; `codeLength` absent, null or an integer. */
export type ParsedCodeAnnotation = ParsedFields &
  Readonly<{
    kind: "code";
    language?: string | null;
    code?: string | null;
    codeLength?: number | null;
    startLine: number;
    endLine: number;
    revision?: HexId;
  }>;

/** What parseAnnotation returns for a well-formed marker. */
export type ParsedAnnotation = ParsedProseAnnotation | ParsedCodeAnnotation;

/** An element focus can return to: an HTML or SVG element (`hidden` is HTML's; undefined on SVG). */
export type FocusTarget = Element & HTMLOrSVGElement & Readonly<{ hidden?: boolean }>;
