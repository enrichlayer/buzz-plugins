// The annotation reply: a visible Markdown body, then an HTML comment marker carrying the anchor as JSON.
import { CONTEXT, HEX_64, MAX_CODE, MAX_CODE_LINES, MAX_COMMENT, MAX_LANGUAGE, MAX_LINE, MAX_SELECTION } from "./constants";
import { isOptionalInteger, isOptionalString } from "./json";
import { isInteger, isObject } from "./standard/json";
import { isCode } from "./source";
import type { Anchor, HexId, ParsedAnnotation } from "./types";

const MARKER = "enrichlayer.annotation.v1";
const MARKER_RE = /(?:^|\n)<!-- enrichlayer\.annotation\.v1 (\S+) -->\s*$/;

/** Whether `value`'s string form is 64 lowercase hex digits, as `HEX_64.test(value)` reads any value. */
function isHexId(value: unknown): value is HexId {
  return HEX_64.test(String(value));
}

function encoded(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value));
}

export function annotationContent(anchor: Anchor, comment: string): string {
  const selected = anchor.selected.trim();
  const note = comment.trim();
  const fence = "`".repeat(Math.max(3, ...(selected.match(/`+/g) ?? []).map((run) => run.length + 1)));
  const body = isCode(anchor)
    ? `Selection · ${anchor.language || "code"} lines ${anchor.startLine}–${anchor.endLine}\n\n${fence}\n${selected}\n${fence}\n\n${note}`
    : `Selection · “${selected}”\n\n${note}`;
  const metadata = encoded(
    isCode(anchor)
      ? {
          messageId: anchor.messageId,
          kind: "code",
          selected,
          language: anchor.language ?? "",
          code: anchor.code ?? "",
          codeLength: anchor.codeLength ?? (anchor.code ?? "").length,
          startLine: anchor.startLine,
          endLine: anchor.endLine,
          ...(anchor.revision ? { revision: anchor.revision } : {}),
          comment: note,
        }
      : {
          messageId: anchor.messageId,
          kind: "prose",
          selected,
          before: anchor.before,
          after: anchor.after,
          comment: note,
        },
  );
  return `${body}\n\n<!-- ${MARKER} ${metadata} -->`;
}

export function parseAnnotation(content: unknown): ParsedAnnotation | null {
  if (typeof content !== "string") return null;
  const match = MARKER_RE.exec(content);
  if (!match) return null;
  try {
    const value = JSON.parse(decodeURIComponent(match[1]));
    if (!isObject(value)) return null;
    const kind = value.kind ?? "prose";
    if (kind !== "prose" && kind !== "code") return null;
    const { messageId, selected, comment } = value;
    if (
      !isHexId(messageId) ||
      typeof selected !== "string" ||
      !selected ||
      selected.length > MAX_SELECTION ||
      typeof comment !== "string" ||
      !comment.trim() ||
      comment.length > MAX_COMMENT
    ) {
      return null;
    }
    const body = content.slice(0, match.index).trimEnd();
    // Each result is the marker's object as written, with its kind and body. The checked fields are written back
    // (each already a key of it, so its place is kept) only so that their checked types reach the result.
    if (kind === "code") {
      const { code: written, codeLength, language, startLine, endLine, revision } = value;
      if (!isOptionalString(written) || !isOptionalInteger(codeLength)) return null;
      const code = written ?? "";
      const length = codeLength ?? code.length;
      if (
        code.length > MAX_CODE ||
        (code && length !== code.length) ||
        length < 1 ||
        length > MAX_LINE * MAX_CODE_LINES ||
        !isOptionalString(language) ||
        (language ?? "").length > MAX_LANGUAGE ||
        !isInteger(startLine) ||
        !isInteger(endLine) ||
        startLine < 1 ||
        endLine < startLine ||
        endLine > MAX_LINE ||
        (revision !== undefined && !isHexId(revision))
      ) {
        return null;
      }
      return {
        ...value,
        messageId,
        selected,
        comment,
        ...(written === undefined ? {} : { code: written }),
        ...(codeLength === undefined ? {} : { codeLength }),
        ...(language === undefined ? {} : { language }),
        startLine,
        endLine,
        ...(revision === undefined ? {} : { revision }),
        kind,
        body,
      };
    }
    const { before, after } = value;
    if (typeof before !== "string" || before.length > CONTEXT || typeof after !== "string" || after.length > CONTEXT) {
      return null;
    }
    return { ...value, messageId, selected, comment, before, after, kind, body };
  } catch {
    return null;
  }
}
