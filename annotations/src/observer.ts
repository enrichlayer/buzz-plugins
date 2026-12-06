// The selection observer (ctx.effect): a launcher beside the selected text, the editor, and sending the reply.
import type { Context } from "@buzz/author";
import { HEX_64, MAX_COMMENT } from "./constants";
import { annotationContent } from "./marker";
import { captureSelection } from "./selection";
import { annotationSourceMatches, isCode } from "./source";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import type { VisibleEvent } from "./standard/host";
import { list } from "./standard/json";
import { ANNOTATION_CSS } from "./styles";
import type { CapturedSelection, FocusTarget } from "./types";

/** The launcher's pencil icon: its SVG attributes, set in this order. */
const LAUNCHER_ICON_ATTRIBUTES: Readonly<Record<string, string>> = {
  viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "2",
  "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false",
};

async function sha256Hex(text: string): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** HEX_64.test of a tag's value, as a type guard: a missing value ("undefined" to the test) never matches. */
function isHex64(value: string | undefined): value is string {
  return value !== undefined && HEX_64.test(value);
}

function rootId(event: Pick<VisibleEvent, "tags">, fallback: string): string {
  const tags = list(event?.tags);
  const root = tags.find((tag) => tag[0] === "e" && tag[3] === "root")?.[1];
  const first = tags.find((tag) => tag[0] === "e")?.[1];
  return isHex64(root) ? root : isHex64(first) ? first : fallback;
}

function element<K extends keyof HTMLElementTagNameMap>(
  document: Document,
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]> = {},
  children: readonly Node[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, properties);
  for (const child of children) node.append(child);
  return node;
}

function place(node: HTMLElement, rect: DOMRect, preferAbove = false): void {
  const margin = 12;
  const gap = 8;
  const width = node.offsetWidth || 320;
  const height = node.offsetHeight || 48;
  const left = Math.max(
    margin,
    Math.min(rect.left, window.innerWidth - width - margin),
  );
  const below = rect.bottom + gap;
  const above = rect.top - height - gap;
  const top = preferAbove && above >= margin
    ? above
    : below + height <= window.innerHeight - margin ? below : Math.max(margin, above);
  node.style.left = `${Math.round(left)}px`;
  node.style.top = `${Math.round(top)}px`;
}

export function selectionObserver(ctx: Context): () => void {
  const document = globalThis.document;
  const abort = new AbortController();
  const stylesheet = element(document, "style", { textContent: ANNOTATION_CSS + BUZZ_COMPONENT_CSS });
  document.head.append(stylesheet);
  let anchor: CapturedSelection | null = null;
  let previousFocus: FocusTarget | null = null;
  let sending = false;
  let disposed = false;

  const modifier = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? "") ? "Cmd" : "Ctrl";
  const launcher = element(document, "button", {
    type: "button",
    textContent: "Annotate selection",
    ariaLabel: "Annotate selection",
    title: `Annotate selection (${modifier}+Shift+M)`,
  });
  const launcherIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, value] of Object.entries(LAUNCHER_ICON_ATTRIBUTES)) launcherIcon.setAttribute(name, value);
  const launcherPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  launcherPath.setAttribute("d", "M4 4h12v5M4 4v14h5m4-1 6-6 3 3-6 6-4 1 1-4Z");
  launcherIcon.append(launcherPath);
  Object.assign(launcherIcon.style, { verticalAlign: "-.15em", marginInlineEnd: "8px" });
  launcher.prepend(launcherIcon);
  launcher.dataset.elAnnotation = "launcher";
  launcher.hidden = true;
  Object.assign(launcher.style, { position: "fixed", zIndex: "70" });

  const quote = element(document, "blockquote");
  Object.assign(quote.style, { maxHeight: "7rem", overflow: "auto" });
  const input = element(document, "textarea", {
    rows: 5,
    maxLength: MAX_COMMENT,
    id: "el-annotation-comment",
    ariaLabel: "Annotation comment",
    placeholder: "Ask a question or describe the change…",
  });

  const status = element(document, "p", { id: "el-annotation-status", role: "status" });
  const help = element(document, "small", {
    id: "el-annotation-help",
    textContent: `Posts a reply in this thread. ${modifier}+Enter to send · Esc to cancel.`,
  });
  input.setAttribute("aria-describedby", `${help.id} ${status.id}`);
  Object.assign(status.style, { margin: "0", fontSize: "12px" });
  const cancel = element(document, "button", { type: "button", textContent: "Cancel" });
  cancel.dataset.secondary = "";
  const submit = element(document, "button", {
    type: "button",
    textContent: "Send annotation",
    disabled: true,
  });
  submit.dataset.primary = "";
  const actions = element(document, "div", {}, [cancel, submit]);
  Object.assign(actions.style, {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: "0.5rem",
  });
  const editor = element(
    document,
    "section",
    { role: "dialog", ariaLabel: "Annotate selected text" },
    [element(document, "h2", { textContent: "Annotate selection" }), quote, element(document, "label", { textContent: "Comment", htmlFor: "el-annotation-comment" }), input, help, status, actions],
  );
  editor.dataset.elAnnotation = "editor";
  editor.hidden = true;
  Object.assign(editor.style, {
    position: "fixed",
    zIndex: "71",
    display: "none",
    gap: "12px",
    width: "min(24rem, calc(100vw - 24px))",
    boxSizing: "border-box",
    padding: "16px",
    border: "1px solid var(--border, var(--neutral-6))",
    borderRadius: "12px",
    background: "var(--neutral-raised)",
    color: "var(--neutral-12)",
  });
  document.body.append(launcher, editor);

  function hideLauncher() {
    launcher.hidden = true;
  }

  /** Marks a send in progress or over, and disables the editor's controls while one is. */
  function setSending(busy: boolean) {
    sending = busy;
    submit.disabled = busy;
    cancel.disabled = busy;
    input.disabled = busy;
  }

  /** Shows a message under the comment: "status" for progress, "alert" for a problem. */
  function showStatus(role: "status" | "alert", text: string) {
    status.setAttribute("role", role);
    status.textContent = text;
  }

  function clearStatus() {
    status.textContent = "";
    status.removeAttribute("role");
  }

  function close(restoreFocus = true) {
    editor.hidden = true;
    editor.style.display = "none";
    setSending(false);
    clearStatus();
    if (restoreFocus) {
      const target = previousFocus?.isConnected &&
        !previousFocus.hidden &&
        previousFocus !== document.body &&
        previousFocus !== input
        ? previousFocus
        : anchor?.row;
      if (target?.isConnected) {
        if (target === anchor?.row && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    }
    previousFocus = null;
  }

  function open() {
    if (!anchor) return;
    // The focused element is an HTML or SVG element (the DOM types it as any Element): both have focus().
    previousFocus = document.activeElement as FocusTarget | null;
    quote.replaceChildren(isCode(anchor)
      ? element(document, "code", { textContent: anchor.selected })
      : document.createTextNode(anchor.selected));
    input.value = "";
    submit.disabled = true;
    clearStatus();
    hideLauncher();
    editor.hidden = false;
    editor.style.display = "grid";
    place(editor, anchor.rect);
    input.focus();
  }

  async function send() {
    if (!anchor || sending) return;
    const comment = input.value.trim();
    if (!comment) {
      showStatus("alert", "Write a comment before sending.");
      input.focus();
      return;
    }
    const operation = anchor;
    setSending(true);
    showStatus("status", "Sending annotation…");
    try {
      const connection = ctx.relay.snapshot();
      if (connection.status !== "ready") throw new Error("Buzz is not connected.");
      const events = await connection.session.read(
        [
          {
            ids: [operation.messageId],
            kinds: [9, 40002],
            "#h": [operation.channelId],
            limit: 1,
          },
        ],
        { signal: abort.signal },
      );
      const event = events.find((item) => item.id === operation.messageId);
      if (!event) throw new Error("Buzz could not verify the selected message.");
      if (!annotationSourceMatches(event.content, operation)) {
        throw new Error("The source message changed or no longer contains this exact selection. Reselect the text before sending.");
      }
      const root = rootId(event, operation.messageId);
      // The digest is the signed content the anchor was proven against, so a
      // later reader can tell whether the quoted block has since changed.
      const revision = isCode(operation) ? await sha256Hex(event.content) : null;
      if (disposed || abort.signal.aborted) return;
      await connection.session.messages.reply(
        operation.channelId,
        root,
        annotationContent({ ...operation, ...(revision ? { revision } : {}) }, comment),
      );
      if (disposed || abort.signal.aborted) return;
      input.value = "";
      close();
    } catch (error) {
      if (disposed || abort.signal.aborted) return;
      setSending(false);
      showStatus("alert", error instanceof Error ? error.message : "The annotation could not be sent.");
    }
  }

  function inspect() {
    if (!editor.hidden) return;
    anchor = captureSelection();
    if (!anchor) {
      hideLauncher();
      return;
    }
    launcher.hidden = false;
    place(launcher, anchor.rect, true);
  }

  const schedule = () => void Promise.resolve().then(inspect);
  const keydown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !editor.hidden) {
      event.preventDefault();
      void send();
      return;
    }
    if (event.key === "Escape" && !editor.hidden && !sending) {
      event.preventDefault();
      close();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "m") {
      const captured = captureSelection();
      if (captured) {
        event.preventDefault();
        anchor = captured;
        open();
      }
    }
  };
  const updateSubmit = () => { submit.disabled = sending || !input.value.trim(); };
  input.addEventListener("input", updateSubmit);
  launcher.addEventListener("click", open);
  cancel.addEventListener("click", () => close());
  submit.addEventListener("click", send);
  document.addEventListener("pointerup", schedule);
  document.addEventListener("keyup", schedule);
  document.addEventListener("keydown", keydown);
  const resize = () => {
    if (!anchor) return;
    if (!launcher.hidden) place(launcher, anchor.rect, true);
    if (!editor.hidden) place(editor, anchor.rect);
  };
  window.addEventListener("resize", resize);

  return () => {
    disposed = true;
    abort.abort();
    input.removeEventListener("input", updateSubmit);
    launcher.removeEventListener("click", open);
    submit.removeEventListener("click", send);
    document.removeEventListener("pointerup", schedule);
    document.removeEventListener("keyup", schedule);
    document.removeEventListener("keydown", keydown);
    window.removeEventListener("resize", resize);
    launcher.remove();
    editor.remove();
    stylesheet.remove();
  };
}
