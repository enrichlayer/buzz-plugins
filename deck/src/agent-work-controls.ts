// Buzz's own controls that the Factory workspaces view and Fleet's session tools draw with (ctx.reflect.get("ui")),
// each with one plain stand-in for a Buzz without it. Types are the fields these views pass, from Buzz's
// src/features/plugin-ui/contract.ts (v1.0.21).
import type { ComponentType, ReactElement, ReactNode } from "react";
import type { FieldInputEvent } from "./elements";
import type { DeckRuntime } from "./runtime";
import { fieldOf } from "./standard/json";

type ButtonProps = Readonly<{ children?: ReactNode; variant?: "prominent" | "subtle"; size?: "sm" | "md"; type?: "button" | "submit";
  disabled?: boolean | undefined; onClick?: () => void; "aria-label"?: string }>;
type FieldProps = Readonly<{ label: string; error?: string | undefined; children?: ReactNode }>;
type InputProps = Readonly<{ value: string; onValueChange: (value: string) => void; placeholder: string; maxLength: number }>;
type TabsProps = Readonly<{ items: readonly Readonly<{ value: string; label: string }>[]; value: string; onValueChange: (value: string) => void; label: string }>;
type EntryProps = InputProps & Readonly<{ label: string; error?: string | undefined }>;

export function createAgentControls({ ctx, h, React }: DeckRuntime) {
  function control<Props>(name: string): ComponentType<Props> | undefined {
    const found = fieldOf(ctx.reflect?.get?.("ui"), name);
    // Buzz's component, checked only to be one: its props are the contract named above.
    return typeof found === "function" ? found as ComponentType<Props> : undefined;
  }
  /** Read at every draw: Buzz may lend its controls after the plugin loads. */
  const buzzUi = () => ({ Button: control<ButtonProps>("Button"), Field: control<FieldProps>("Field"), Input: control<InputProps>("Input"),
    Tabs: control<TabsProps & { variant: "segmented"; size: "sm" }>("Tabs") });

  function Button({ variant = "subtle", size = "sm", type = "button", ...props }: ButtonProps): ReactElement {
    const ui = buzzUi();
    return ui.Button ? h(ui.Button, { ...props, variant, size, type }) : h("button", { ...props, type, className: variant === "prominent" ? "el-deck-strong" : undefined });
  }
  const problem = (error: string | undefined) => error ? h("p", { className: "el-agent-problem", role: "alert" }, error) : null;
  /** One line of text, under its name. */
  function TextEntry({ label, error, ...props }: EntryProps): ReactElement {
    const ui = buzzUi();
    if (ui.Field && ui.Input) return h(ui.Field, { label, error }, h(ui.Input, props));
    const { onValueChange, ...rest } = props;
    return h("div", null, h("input", { ...rest, "aria-label": label, autoComplete: "off", spellCheck: false, onInput: (event: FieldInputEvent<HTMLInputElement>) => onValueChange(event.target.value) }), problem(error));
  }
  /** Longer text. Buzz lends plugins no text area, so this one is plain inside Buzz's field. */
  function LongEntry({ label, onValueChange, ...props }: EntryProps): ReactElement {
    const ui = buzzUi();
    const area = { ...props, rows: 4, onInput: (event: FieldInputEvent<HTMLTextAreaElement>) => onValueChange(event.target.value) };
    return ui.Field ? h(ui.Field, { label }, React.createElement("textarea", { ...area, "aria-label": label })) : h("textarea", { ...area, "aria-label": label });
  }
  function Tabs({ items, value, onValueChange, label }: TabsProps): ReactElement {
    const ui = buzzUi();
    return ui.Tabs ? h(ui.Tabs, { items, value, onValueChange, label, variant: "segmented", size: "sm" })
      : h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": label },
        items.map((item) => ui.Button ? h(Button, { key: item.value, onClick: () => onValueChange(item.value) }, item.label)
          : h("button", { key: item.value, type: "button", "aria-pressed": item.value === value, onClick: () => onValueChange(item.value) }, item.label)));
  }
  return { Button, TextEntry, LongEntry, Tabs };
}
export type AgentControls = ReturnType<typeof createAgentControls>;
