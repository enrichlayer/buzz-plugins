// The annotation card drawn in place of an annotation reply, and the selection observer.
import type { Context, TargetOpener } from "@buzz/author";
import { parseAnnotation } from "./marker";
import { selectionObserver } from "./observer";
import type { ChannelMessage } from "./standard/host";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

export function apply(ctx: Context): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  /** The prose around a quoted selection, drawn beside it. */
  const context = (text: string) => h("span", { className: "el-annotation-context" }, text);
  ctx.conversation.registerMessage({
    id: "selection-annotation",
    title: "Selection annotation",
    matches: (message) => parseAnnotation(message.content) !== null,
    component: function SelectionAnnotation({ message, open }: TargetOpener & { message: ChannelMessage }) {
      const annotation = parseAnnotation(message.content);
      if (!annotation) return null;
      return h(
        "article",
        { "data-el-annotation": "card", "aria-label": "Selection annotation" },
        annotation.kind === "code"
          ? h("small", null, `${annotation.language || "Code"} · ${annotation.startLine === annotation.endLine
            ? `line ${annotation.startLine}` : `lines ${annotation.startLine}–${annotation.endLine}`}`)
          : null,
        h("blockquote", null,
          annotation.kind === "prose" && annotation.before ? context(annotation.before.slice(-40)) : null,
          h(annotation.kind === "code" ? "code" : "strong", null, annotation.selected),
          annotation.kind === "prose" && annotation.after ? context(annotation.after.slice(0, 40)) : null,
        ),
        h("p", null, annotation.comment),
        h(
          "button",
          {
            type: "button",
            onClick: () =>
              open(
                `buzz://message?channel=${encodeURIComponent(message.channelId)}&id=${annotation.messageId}`,
              ),
          },
          "Open source message",
        ),
      );
    },
  });
  ctx.effect(() => selectionObserver(ctx));
}
