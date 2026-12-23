// The controls a version 2 question adds to today's card: Buzz's own Button and Input (its ui service) where the host
// has them, else plain elements in the card's own look. Buzz has no control for a date or for several lines of text.
import type { ChangeEvent, CSSProperties, ReactNode } from "react";
import type { HostContext } from "./host";
import type { PluginUi } from "./standard/host";
import { fieldOf } from "./standard/json";

export type TextControlProps = Readonly<{
  kind: "line" | "lines" | "date";
  label: string;
  value: string;
  disabled: boolean;
  describedBy?: string | undefined;
  onChange(value: string): void;
}>;
export type ActionButtonProps = Readonly<{ children?: ReactNode; primary?: boolean; disabled?: boolean; onClick(): void }>;

/** Whether a value from ctx.reflect.get("ui") has the controls this card uses: their props are Buzz's, unchecked. */
const hasControls = (value: unknown): value is Pick<PluginUi, "Button" | "Input"> =>
  ["Button", "Input"].every((name) => typeof fieldOf(value, name) === "function");

const FIELD_STYLE: CSSProperties = {
  boxSizing: "border-box", width: "100%", minHeight: 36, padding: "5px 12px", border: "1px solid var(--border-standard)",
  borderRadius: "var(--radius-control)", background: "var(--surface-inset)", color: "var(--text-standard)", font: "inherit",
};

export function createQuestionControls(ctx: Pick<HostContext, "react" | "reflect">) {
  const h = ctx.react.createElement;
  /** Buzz's controls, read when a card is drawn: the service may start after this plugin does. */
  function hostControls(): Pick<PluginUi, "Button" | "Input"> | null {
    try {
      const ui: unknown = ctx.reflect?.get?.("ui");
      return hasControls(ui) ? ui : null;
    } catch {
      return null;
    }
  }

  function TextControl({ kind, label, value, disabled, describedBy, onChange }: TextControlProps) {
    const ui = hostControls();
    if (kind === "line" && ui) return h(ui.Input, { "aria-label": label, value, disabled, onValueChange: onChange });
    const shared = { "aria-label": label, "aria-describedby": describedBy, value, disabled,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.currentTarget.value) };
    if (kind === "lines") {
      return h("textarea", { ...shared, rows: 3, style: { marginTop: 0 } });
    }
    return h("input", { ...shared, type: kind === "date" ? "date" : "text", style: FIELD_STYLE });
  }

  function ActionButton({ children, primary = false, disabled = false, onClick }: ActionButtonProps) {
    const ui = hostControls();
    if (ui) return h(ui.Button, { variant: primary ? "prominent" : "subtle", disabled, onClick }, children);
    // The card's own button look applies inside [data-el-choice].
    return h("span", { "data-el-choice": "" }, h("button", { type: "button", "data-primary": primary ? "" : undefined, disabled, onClick }, children));
  }

  return { TextControl, ActionButton };
}
export type QuestionControls = ReturnType<typeof createQuestionControls>;
