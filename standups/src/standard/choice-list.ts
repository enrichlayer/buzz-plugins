// Copied from shared/standard/choice-list.ts by `npm run sync`: edit it there, then run `npm run sync`.
// One choice from a list: Buzz's own Select (ctx.reflect.get("ui"), src/features/plugin-ui/contract.ts
// PluginSelectProps at v1.0.19) where the host has it, and a native select on an older Buzz.
import type { ComponentType, createElement, CSSProperties, ReactElement } from "react";
import { fieldOf } from "./json";

export type Choice = Readonly<{ value: string; label: string; disabled?: boolean }>;
export type ChoiceGroup = Readonly<{ label: string; options: readonly Choice[] }>;
export type ChoiceListProps = Readonly<{
  /** The list's accessible name. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly Choice[];
  /** Further options under headings, after `options`. */
  groups?: readonly ChoiceGroup[];
  disabled?: boolean;
  /** The caller draws the list inside a <label> whose text names it, so the native select needs no name of its own. */
  captioned?: boolean;
  /** The native select's style. */
  style?: CSSProperties;
}>;
type HostSelectProps = Readonly<{
  label: string; value: string; onValueChange: (value: string) => void; variant: "compact"; disabled: boolean;
  groups: readonly ChoiceGroup[];
}>;
type ChoiceHost = Readonly<{
  react: Readonly<{ createElement: typeof createElement }>;
  reflect?: Readonly<{ get?: ((name: string) => unknown) | undefined }> | undefined;
}>;

export function createChoiceList(ctx: ChoiceHost): (props: ChoiceListProps) => ReactElement {
  const h = ctx.react.createElement;
  function hostSelect(): ComponentType<HostSelectProps> | null {
    try {
      const found = fieldOf(ctx.reflect?.get?.("ui"), "Select");
      // Buzz's component, checked only to be one: its props are the contract named above.
      return typeof found === "function" ? found as ComponentType<HostSelectProps> : null;
    } catch { return null; }
  }
  return function ChoiceList({ label, value, onValueChange, options, groups = [], disabled = false, captioned = false, style }) {
    const Select = hostSelect();
    if (Select) {
      return h(Select, { label, value, onValueChange, disabled, variant: "compact",
        groups: options.length ? [{ label: "", options }, ...groups] : groups });
    }
    const option = (choice: Choice) => h("option", { key: choice.value, value: choice.value, disabled: choice.disabled }, choice.label);
    return h("select", { "aria-label": captioned ? undefined : label, value, disabled, style,
      onChange: (event: { currentTarget: HTMLSelectElement }) => onValueChange(event.currentTarget.value) },
      options.map(option),
      groups.map((group) => h("optgroup", { key: group.label, label: group.label }, group.options.map(option))));
  };
}
