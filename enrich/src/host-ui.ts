// What Buzz gives plugins that the vendored @buzz/author does not type yet, as Buzz declares it at v1.0.12-preview.5,
// only the parts Enrich Layer uses: the plugin ui controls (src/features/plugin-ui/contract.ts), the notices service
// (src/features/notices/service.ts), the panels' ui, tab title and link menu (src/features/panels/service.ts,
// PanelWorkspace.tsx, usePanelSplit.tsx), a link renderer's props and a message's fields
// (src/features/conversation/contracts.ts, src/features/relay/contracts.ts). Older hosts may lack any of them, so
// each is read as unknown or optional and checked before use.
import type { Agents, Host, MessageRenderer, Navigation, OpenTarget, Panel, Panels } from "@buzz/author";
import type { ComponentType, ReactElement, ReactNode, RefObject } from "react";
import { fieldOf } from "./json";

export type PluginButtonProps = Readonly<{
  children?: ReactNode;
  variant?: "prominent" | "subtle" | "ghost" | "destructive" | undefined;
  size?: "sm" | "md" | undefined;
  loading?: boolean | undefined;
  disabled?: boolean | undefined;
  type?: "button" | "submit" | "reset" | undefined;
  form?: string | undefined;
  onClick?: (() => void) | undefined;
  title?: string | undefined;
  "aria-label"?: string | undefined;
}>;
export type PluginInputProps = Readonly<{
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  type?: "text" | "password" | undefined;
  placeholder?: string | undefined;
  name?: string | undefined;
  id?: string | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
  maxLength?: number | undefined;
  "aria-label"?: string | undefined;
}>;
export type PluginFieldProps = Readonly<{
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  optional?: boolean | undefined;
  children?: ReactNode;
}>;
export type PluginSwitchProps = Readonly<
  {
    checked?: boolean | undefined;
    defaultChecked?: boolean | undefined;
    onCheckedChange?: ((checked: boolean) => void) | undefined;
    disabled?: boolean | undefined;
    name?: string | undefined;
    id?: string | undefined;
  } & ({ label: string; "aria-label"?: undefined } | { label?: undefined; "aria-label": string })
>;
export type PluginDialogProps = Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  size?: "compact" | "default" | undefined;
  dismissOnOutsideClick?: boolean | undefined;
  preventClose?: boolean | undefined;
}>;
export type PluginMenuItem = Readonly<{
  label: string;
  onSelect: () => void;
  tone?: "default" | "destructive" | undefined;
  disabled?: boolean | undefined;
}>;
export type PluginMenuProps = Readonly<
  {
    items: readonly PluginMenuItem[];
    icon?: ReactElement | undefined;
    disabled?: boolean | undefined;
    align?: "start" | "end" | undefined;
  } & ({ label: string; "aria-label"?: string | undefined } | { label?: undefined; "aria-label": string })
>;
/** Buzz's own controls (ctx.reflect.get("ui")); Menu is absent on hosts from before it was added. */
export type PluginUi = Readonly<{
  Button: ComponentType<PluginButtonProps>;
  Input: ComponentType<PluginInputProps>;
  Field: ComponentType<PluginFieldProps>;
  Switch: ComponentType<PluginSwitchProps>;
  Dialog: ComponentType<PluginDialogProps>;
  Menu?: ComponentType<PluginMenuProps> | undefined;
}>;

/** Buzz's notices (ctx.reflect.get("notices")): show resolves to the id of the action picked, else undefined. */
export type NoticeAction = Readonly<{ id: string; label: string; prominent?: boolean }>;
export type NoticeContent = Readonly<{ title: string; description?: string; actions?: readonly NoticeAction[] }>;
export type Notices = Readonly<{
  show(content: NoticeContent, options?: Readonly<{ signal?: AbortSignal | undefined }>): Promise<string | undefined>;
}>;

/** One tab of Buzz's panel workspace. */
export type PanelWorkspaceItem = { id: string; label: string; content: ReactNode; close?: (() => boolean | void) | undefined };
export type PanelWorkspaceProps = { items: PanelWorkspaceItem[]; value: string; select(id: string): void; label?: string };
/** A page's resizable split beside Buzz's panel workspace: its container's ref and the resize handle. */
export type PanelSplit = { ref: RefObject<HTMLDivElement | null>; handle: ReactNode };
export type PanelsUi = Readonly<{
  Workspace: ComponentType<PanelWorkspaceProps>;
  useSplit(scope: string | undefined, name: string, defaultWidth?: number, min?: number): PanelSplit;
}>;
/** ctx.panels with its ui and tab title hook, each absent on hosts that predate it. */
export type HostPanels = Panels & Readonly<{ ui?: PanelsUi | undefined; useTabTitle?: ((label: string) => void) | undefined }>;
/** A panel with the link menu action Buzz offers for links to it. */
export type HostPanel = Panel & Readonly<{ linkMenu?: Readonly<{ label: string; icon?: ComponentType }> }>;

/** A link renderer's props: `interactive` is false in a composer or a preview (absent on older hosts). */
export type LinkProps = Readonly<{ url: string; interactive?: boolean | undefined }>;
/** A message with the fields Buzz sends that the vendored SDK does not list: a forward's note, a plugin request. */
/** One message Buzz hands a message renderer or accessory. */
type ChannelMessage = Parameters<MessageRenderer["matches"]>[0];
export type HostMessage = ChannelMessage & Readonly<{ forward?: Readonly<{ note: string }>; pluginRequest?: Readonly<{ id: string }> }>;

/** ctx.host with writeClipboardText (src/features/host/service.ts): copies plain text as Buzz does, natively on macOS. */
export type HostClipboard = Host & Readonly<{ writeClipboardText?: ((text: string) => Promise<void>) | undefined }>;

/** ctx.agents with addInstructions (src/features/agents/service.ts), absent on hosts that predate it. */
export type HostAgents = Agents & Readonly<{ addInstructions?: ((instructions: Readonly<{ id: string; text: string }>) => void) | undefined }>;
/** An agent tool call's client, with its lifetime signal (src/buzz-mcp/client.ts), which the vendored SDK does not list. */
export type ToolClient = Parameters<Parameters<Agents["addTool"]>[0]["call"]>[0] & Readonly<{ signal?: AbortSignal | undefined }>;

/** Whether a value from ctx.reflect.get("notices") has show: its signature is Buzz's, unchecked beyond that. */
export const isNotices = (value: unknown): value is Notices => typeof fieldOf(value, "show") === "function";
/** Whether a value from ctx.reflect.get("ui") has the five controls Enrich uses: their props are Buzz's, unchecked. */
export const isPluginUi = (value: unknown): value is PluginUi =>
  ["Button", "Input", "Field", "Switch", "Dialog"].every((name) => typeof fieldOf(value, name) === "function");

/**
 * A target that opens a plugin's page with string route data (src/features/navigation/targets.ts), which the vendored
 * SDK's OpenTarget lacks; Buzz's navigation takes it as it takes the others.
 */
export type PluginTarget = Readonly<{ version: 1; kind: "plugin"; pluginId: string; pageId?: string; params?: Readonly<Record<string, string>> }>;
export type HostNavigation = Omit<Navigation, "open"> & Readonly<{ open(target: OpenTarget | PluginTarget): Promise<unknown> }>;
