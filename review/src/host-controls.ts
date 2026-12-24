// Buzz's own controls that the review views draw with, each with one plain stand-in for a Buzz from before it had that
// control. Types are the fields these views pass, from Buzz's src/features/plugin-ui/contract.ts (v1.0.19).
import type { Context } from "@buzz/author";
import type { ChangeEvent, ComponentType, ReactElement, ReactNode } from "react";
import { fieldOf } from "./standard/json";

type BadgeProps = Readonly<{ children?: ReactNode; tone?: "neutral" | "success" }>;
type IconButtonProps = Readonly<{ icon: ReactElement; "aria-label": string; title?: string; disabled?: boolean; onClick?: () => void }>;
type SearchFieldProps = Readonly<{ value: string; onValueChange(value: string): void; label: string; placeholder?: string; variant?: "default" | "capsule" | "compact" }>;
type SelectProps = Readonly<{ label: string; value: string; onValueChange(value: string): void; options: readonly Readonly<{ value: string; label: string }>[]; variant?: "field" | "compact" }>;
type PopoverProps = Readonly<{ children?: ReactNode; label: string; "aria-label"?: string; icon?: ReactElement; size?: "compact" | "default" | "wide" | "fit";
  open?: boolean; onOpenChange?(open: boolean): void }>;
/** `label` is the item's name where its title is more than plain text. */
export type AccordionItem = Readonly<{ value: string; title: ReactNode; label?: string; content?: ReactNode }>;
type AccordionProps = Readonly<{ items: readonly AccordionItem[]; variant?: "default" | "settings" | "form" | "section"; headingLevel?: 2 | 3; keepMounted?: boolean }>;

export function createHostControls(ctx: Context) {
  const h = ctx.react.createElement;
  const ui = ctx.reflect?.get?.("ui");
  function control<Props>(name: string): ComponentType<Props> | undefined {
    const found = fieldOf(ui, name);
    // Buzz's component, checked only to be one: its props are the contract named above.
    return typeof found === "function" ? found as ComponentType<Props> : undefined;
  }
  const Badge = control<BadgeProps>("Badge") ?? (({ children }) => h("span", { className: "el-review-badge" }, children));
  const IconButton = control<IconButtonProps>("IconButton") ?? (({ icon, ...props }) =>
    h("button", { type: "button", className: "el-review-action", "data-tone": "ghost", ...props }, icon));
  const SearchField = control<SearchFieldProps>("SearchField") ?? (({ value, onValueChange, label, placeholder }) =>
    h("input", { type: "search", className: "el-review-control", "aria-label": label, placeholder, value,
      onChange: (e: ChangeEvent<HTMLInputElement>) => onValueChange(e.target.value) }));
  const Select = control<SelectProps>("Select") ?? (({ label, value, onValueChange, options }) =>
    h("select", { className: "el-review-control", "aria-label": label, value, onChange: (e: ChangeEvent<HTMLSelectElement>) => onValueChange(e.target.value) },
      options.map(o => h("option", { key: o.value, value: o.value }, o.label))));
  const Accordion = control<AccordionProps>("Accordion") ?? (({ items }) =>
    h("div", null, items.map(item => h("details", { key: item.value, className: "el-review-disclosure" }, h("summary", null, item.title), item.content))));
  /** Undefined on a Buzz without it: its stand-in needs its own focus handling, which the caller has. */
  const Popover = control<PopoverProps>("Popover");
  return { Accordion, Badge, IconButton, Popover, SearchField, Select };
}
