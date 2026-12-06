// Reading the reader's text selection in a rendered message: which message, which text, and its anchor.
import { CONTEXT, HEX_64, MAX_CODE, MAX_CODE_LINES, MAX_LANGUAGE, MAX_SELECTION } from "./constants";
import { newlines } from "./source";
import type { CapturedSelection, CodeSelection } from "./types";

/** Whether a node is an element (nodeType 1), as the selection's containers are checked. */
function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

/** The node when it is an element, else its parent element: where a selection's container is looked up from. */
function elementOf(node: Node): Element | null {
  return isElement(node) ? node : node.parentElement;
}

/** Whether both ends of the range are inside `node`. */
function holds(node: Node, range: Range): boolean {
  return node.contains(range.startContainer) && node.contains(range.endContainer);
}

/** The text of `container` before the range starts. */
function textBefore(range: Range, container: Node): string {
  const preceding = range.cloneRange();
  preceding.selectNodeContents(container);
  preceding.setEnd(range.startContainer, range.startOffset);
  return preceding.toString();
}

function editable(node: Node): boolean {
  const element = elementOf(node);
  return Boolean(
    element?.closest("input, textarea, [contenteditable='true'], [role='textbox']"),
  );
}

// Buzz renders each highlighted (and loading-state) line as a data-line
// span. CSS supplies the line breaks; textContent and Range.toString() do not.
// Rebuild the text and map DOM endpoints into that same representation.
function renderedCodeSelection(
  code: Element,
  range: Range,
): { source: string; start: number; text: string } | null {
  if (!holds(code, range)) return null;
  const lines = [...code.querySelectorAll(":scope > [data-line]")];
  if (!lines.length) {
    return { source: code.textContent ?? "", start: textBefore(range, code).length, text: range.toString() };
  }
  const source = lines.map((line) => line.textContent ?? "").join("\n");
  const offset = (node: Node, position: number) => {
    let count = 0;
    for (const line of lines) {
      const within = range.cloneRange();
      within.selectNodeContents(line);
      const relation = within.comparePoint(node, position);
      if (relation < 0) return count;
      if (relation === 0) {
        within.setEnd(node, position);
        return count + within.toString().length;
      }
      count += (line.textContent ?? "").length + 1;
    }
    return source.length;
  };
  const start = offset(range.startContainer, range.startOffset);
  const end = offset(range.endContainer, range.endOffset);
  return { source, start, text: source.slice(start, end) };
}

/**
 * el-buzz-theme's code element. With the theme on, it replaces Buzz's <pre> with its own code element marked this
 * way, so a selection in it is still read as code (inline code, which has no such marker, is not); with the theme
 * off, Buzz's <pre> is read. The marker is read only if present and never required.
 */
const THEME_CODE = "code[data-el-buzz-syntax]";

/**
 * The code anchor for a selection inside one rendered code block (Buzz's <pre>, or el-buzz-theme's code element),
 * or null when the selection is not wholly inside one block of this row or does not resolve to lines.
 */
function codeSelection(
  block: Element | null | undefined,
  range: Range,
  { messageId, channelId, row }: Readonly<{ messageId: string; channelId: string; row: HTMLElement }>,
): CodeSelection | null {
  if (!block || !row.contains(block) || !holds(block, range)) return null;
  const codeElement = block.matches("code") ? block : block.querySelector("code") ?? block;
  const captured = renderedCodeSelection(codeElement, range);
  const source = captured?.source ?? "";
  const selectionText = captured?.text.replace(/\n+$/, "") ?? "";
  if (captured && source && selectionText && selectionText.trim().length <= MAX_SELECTION) {
    const startLine = 1 + newlines(source.slice(0, captured.start));
    const endLine = startLine + newlines(selectionText);
    if (startLine >= 1 && endLine - startLine + 1 <= MAX_CODE_LINES) {
      const language = (
        codeElement.className.match(/language-(\S+)/)?.[1] ??
        codeElement.getAttribute("data-el-buzz-syntax") ??
        block.getAttribute("data-language") ??
        ""
      ).slice(0, MAX_LANGUAGE);
      return {
        messageId,
        channelId,
        row,
        kind: "code",
        language,
        code: source.length <= MAX_CODE ? source : "",
        codeLength: source.length,
        startLine,
        endLine,
        selected: selectionText.trim(),
        before: "",
        after: "",
        rect: range.getBoundingClientRect(),
      };
    }
  }
  return null;
}

export function captureSelection(): CapturedSelection | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
  const range = selection.getRangeAt(0);
  if (editable(range.startContainer) || editable(range.endContainer)) return null;
  const selected = range.toString().trim();
  if (!selected || selected.length > MAX_SELECTION) return null;
  const element = elementOf(range.commonAncestorContainer);
  // Buzz's message rows are HTML elements: focus returns to one when the editor closes.
  const row = element?.closest<HTMLElement>("[data-message-id]");
  const timeline = row?.closest("[data-channel-timeline]");
  const messageId = row?.getAttribute("data-message-id") ?? "";
  const channelId = timeline?.getAttribute("data-channel-timeline") ?? "";
  if (!element || !row || !timeline || !HEX_64.test(messageId) || !channelId) return null;
  if (!holds(row, range)) return null;

  // Stock Buzz's row also contains author, timestamp and action text. Those
  // are not part of the signed message and must never become quote context.
  const body = element.closest("[data-message-action-anchor]") ?? row;
  if (!holds(body, range)) return null;

  // Code blocks carry their own canonical text: anchor to the fence body and
  // line numbers instead of prose context, which cannot distinguish repeated
  // snippets and is sensitive to renderer whitespace.
  const startElement = elementOf(range.startContainer);
  const fields = { messageId, channelId, row };
  let code: CodeSelection | null;
  try {
    code = codeSelection(startElement?.closest(`pre, ${THEME_CODE}`), range, fields);
  } catch {
    // el-buzz-theme's element in a shape this code does not read (or one that throws): Buzz's own <pre>, if the
    // selection is in one, else the selection is read as prose. Nothing here depends on the theme.
    try {
      code = codeSelection(startElement?.closest("pre"), range, fields);
    } catch {
      code = null;
    }
  }
  if (code) return code;

  const following = range.cloneRange();
  following.selectNodeContents(body);
  following.setStart(range.endContainer, range.endOffset);
  return {
    messageId,
    channelId,
    row,
    selected,
    before: textBefore(range, body).slice(-CONTEXT),
    after: following.toString().slice(0, CONTEXT),
    rect: range.getBoundingClientRect(),
  };
}
