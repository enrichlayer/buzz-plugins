// Buzz's own controls that the task dashboard index draws with (ctx.reflect.get("ui")), each with one plain stand-in
// for a Buzz from before it had that control. Types are the fields the index passes, from Buzz's
// src/features/plugin-ui/contract.ts (v1.0.21).
import type { ComponentType, ReactNode } from "react";
import type { FieldChangeEvent } from "./elements";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { fieldOf } from "./standard/json";

type ButtonProps = Readonly<{ children?: ReactNode; variant?: "prominent" | "subtle" | "ghost"; size?: "xs" | "sm" | "md"; type?: "button";
  disabled?: boolean; loading?: boolean; onClick?: () => void; "aria-pressed"?: boolean }>;
type BadgeProps = Readonly<{ children?: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" }>;
type SearchFieldProps = Readonly<{ value: string; onValueChange: (value: string) => void; label: string; placeholder?: string | undefined }>;
type InputProps = Readonly<{ "aria-label": string; placeholder?: string | undefined; value: string; onValueChange: (value: string) => void }>;
type TabsProps = Readonly<{ items: readonly Readonly<{ value: string; label: string }>[]; value: string; onValueChange: (value: string) => void;
  label: string; variant?: "segmented"; size?: "sm" }>;
type RowProps = Readonly<{ title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; onClick: () => void }>;
type EmptyStateProps = Readonly<{ title: string; description?: ReactNode; action?: ReactNode }>;

export function createDashboardControls({ ctx, h }: DeckRuntime, { Status, Notice }: DeckParts) {
  function control<Props>(name: string): ComponentType<Props> | undefined {
    const found = fieldOf(ctx.reflect?.get?.("ui"), name);
    // Buzz's component, checked only to be one: its props are the contract named above.
    return typeof found === "function" ? found as ComponentType<Props> : undefined;
  }
  const ui = {
    Button: control<ButtonProps>("Button"), Badge: control<BadgeProps>("Badge"), SearchField: control<SearchFieldProps>("SearchField"),
    Input: control<InputProps>("Input"), Tabs: control<TabsProps>("Tabs"), PreferenceRow: control<RowProps>("PreferenceRow"),
    SettingsGroup: control<{ children?: ReactNode }>("SettingsGroup"), EmptyState: control<EmptyStateProps>("EmptyState"),
  };
  const Button = ({ variant, size, loading, ...props }: ButtonProps & { className?: string }) => ui.Button
    ? h(ui.Button, { type: "button", variant: variant ?? "subtle", size: size ?? "md", loading: loading ?? false, ...props })
    : h("button", { type: "button", ...props, disabled: props.disabled || loading });
  const Badge = ui.Badge ?? (({ children, tone }: BadgeProps) => h(Status, { label: children, tone: tone ?? "neutral" }));
  const SearchField = ({ value, onValueChange, label, placeholder }: SearchFieldProps) => {
    if (ui.SearchField) return h(ui.SearchField, { value, onValueChange, label, placeholder });
    if (ui.Input) return h(ui.Input, { value, onValueChange, "aria-label": label, placeholder });
    return h("input", { type: "search", "aria-label": label, placeholder, value, onChange: (event: FieldChangeEvent<HTMLInputElement>) => onValueChange(event.target.value) });
  };
  const TextField = ({ value, onValueChange, label, placeholder }: SearchFieldProps) => ui.Input
    ? h(ui.Input, { value, onValueChange, "aria-label": label, placeholder })
    : h("input", { type: "text", "aria-label": label, placeholder, value, onChange: (event: FieldChangeEvent<HTMLInputElement>) => onValueChange(event.target.value) });
  const Tabs = ({ items, value, onValueChange, label }: TabsProps) => ui.Tabs
    ? h(ui.Tabs, { items, value, onValueChange, label, variant: "segmented", size: "sm" })
    : h("div", { role: "group", "aria-label": label, className: "el-deck-tabs" }, items.map(item =>
      h(Button, { key: item.value, "aria-pressed": item.value === value, onClick: () => onValueChange(item.value) }, item.label)));
  const Row = ui.PreferenceRow ?? (({ title, subtitle, trailing, onClick }: RowProps) =>
    h(Button, { className: "el-dashboards-row", onClick }, h("span", null, title, h("span", { className: "el-deck-meta" }, subtitle)), trailing));
  const Rows = ui.SettingsGroup ?? (({ children }: { children?: ReactNode }) => h("div", { className: "el-dashboards-rows" }, children));
  const EmptyState = ui.EmptyState ?? (({ title, description, action }: EmptyStateProps) => h(Notice, { title }, h("p", null, description), action));
  return { Badge, Button, EmptyState, Row, Rows, SearchField, Tabs, TextField };
}
