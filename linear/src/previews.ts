// Issue previews in conversations: Buzz's link preview for a Linear issue URL, the message accessory that previews
// the issues a message names (right-aligned under the viewer's own sent bubbles, with an X to dismiss individual cards),
// and the preview component Standups borrows through its window slot.
import type { ComponentType, KeyboardEvent, ReactElement } from "react";
import { addToGroup } from "./collections";
import { HIDDEN_PREVIEWS_STORAGE } from "./for-you";
import type { AccessoryProps } from "./host-ui";
import { QUERIES } from "./queries";
import { createQuietChannels, type QuietChannels } from "./quiet-channels";
import type { LinearRuntime, PreviewEntry } from "./runtime";
import { readLinear } from "./runtime";
import type { HostMessage, LinkPreviewProps, PluginButtonProps } from "./standard/host";
import { fieldOf, list } from "./standard/json";
import { linearIssueReferenceFromUrl, linearMessageReferences } from "./standard/linear-links";
import type { IssuePreviewProps } from "./standard/shared-slots";
import { CLAIMS_KEY, INTEGRATION_CHANGED, PREVIEW_KEY } from "./standard/shared-slots";
import { readStoredJson, writeStored } from "./standard/storage";
import type { IssuePreviewData } from "./types";

/** A message accessory's props, its message with the fields Buzz sends that the SDK does not list. */
type MessagePreviewProps = Omit<AccessoryProps, "message"> & { message?: HostMessage };

/** A link preview's props with Buzz's optional `dismiss` action (LinkPreviewProps.dismiss in contracts.ts). */
type DismissableLinkPreviewProps = LinkPreviewProps & Readonly<{ dismiss?: (() => Promise<void>) | undefined }>;

type PreviewClose = Readonly<{
  label: "Remove preview for everyone" | "Hide preview";
  run(): void;
}>;

const MAX_HIDDEN_PREVIEWS = 500;
const MAX_HIDDEN_CHARS = 32_000;
const MAX_KEY_PART = 512;
const isKeyPart = (v: unknown): v is string => typeof v === "string" && v.length <= MAX_KEY_PART;
const hiddenKey = (scope: string, messageId: string, target: string) => JSON.stringify([scope, messageId, target]);

function readHiddenPreviewKeys(): Set<string> {
  const saved = readStoredJson(HIDDEN_PREVIEWS_STORAGE);
  const keys = new Set<string>();
  if (fieldOf(saved, "v") !== 1) return keys;
  for (const entry of list(fieldOf(saved, "cards"))) {
    if (!Array.isArray(entry) || entry.length !== 3 || !entry.every(isKeyPart) || !entry[1] || !entry[2]) continue;
    const k = hiddenKey(entry[0], entry[1], entry[2]);
    keys.delete(k);
    keys.add(k);
  }
  for (const oldest of keys) {
    if (keys.size <= MAX_HIDDEN_PREVIEWS) break;
    keys.delete(oldest);
  }
  return keys;
}

function writeHiddenPreviewKeys(keys: Set<string>): boolean {
  for (;;) {
    const raw = '{"v":1,"cards":[' + [...keys].join(",") + "]}";
    const oldest = keys.values().next();
    if (raw.length > MAX_HIDDEN_CHARS && !oldest.done) {
      keys.delete(oldest.value);
      continue;
    }
    return writeStored(HIDDEN_PREVIEWS_STORAGE, raw);
  }
}

function createHiddenPreviews() {
  let keys = readHiddenPreviewKeys();
  let version = 0;
  let stored = true;
  const listeners = new Set<() => void>();
  const notify = () => {
    version++;
    for (const fn of [...listeners]) fn();
  };
  const onStorage = (event: Event) => {
    const key = fieldOf(event, "key");
    if (key !== null && key !== HIDDEN_PREVIEWS_STORAGE) return;
    if (stored) keys = readHiddenPreviewKeys();
    notify();
  };
  return {
    version: () => version,
    has(scope: string, messageId: string, target: string): boolean {
      if (!listeners.size && stored) keys = readHiddenPreviewKeys();
      return keys.has(hiddenKey(scope, messageId, target));
    },
    hide(scope: string, messageId: string, target: string) {
      if (!isKeyPart(scope) || !isKeyPart(messageId) || !isKeyPart(target) || !messageId || !target) return;
      if (stored) keys = readHiddenPreviewKeys();
      const k = hiddenKey(scope, messageId, target);
      keys.delete(k);
      keys.add(k);
      for (const oldest of keys) {
        if (keys.size <= MAX_HIDDEN_PREVIEWS) break;
        keys.delete(oldest);
      }
      if (!writeHiddenPreviewKeys(keys)) stored = false;
      notify();
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      if (listeners.size === 1 && typeof window?.addEventListener === "function") {
        window.addEventListener("storage", onStorage);
      }
      return () => {
        listeners.delete(fn);
        if (!listeners.size && typeof window?.removeEventListener === "function") {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
  };
}

const hasButtonUi = (ui: unknown): ui is Readonly<{ Button: ComponentType<PluginButtonProps> }> =>
  typeof fieldOf(ui, "Button") === "function";

// Visible messages often repeat one issue. Keep these reads local to this plugin
// activation and credential, and avoid flooding Linear when a channel opens.
function acquirePreview(rt: LinearRuntime, id: string, revision: number) {
  const previews = rt.previews;
  const previewCache = previews.cache;
  let entry = previewCache.get(id);
  if (!entry || entry.until <= Date.now()) {
    // A const for the closures below, which TypeScript cannot narrow `entry` in; entry is never reassigned after.
    const created: PreviewEntry = { users: 0, until: Infinity };
    entry = created;
    previewCache.set(id, created);
    created.result = (async () => {
      if (previews.active >= 4) await new Promise<void>(resolve => previews.slots.push(resolve));
      else previews.active++;
      try {
        // Let React attach consumers before checking a queued read.
        await Promise.resolve();
        if (!created.users || revision !== rt.auth.revision) return null;
        const { issue } = await readLinear(rt, QUERIES.preview, { id });
        return issue ?? null;
      } catch {
        return null;
      } finally {
        const next = previews.slots.shift();
        if (next) next();
        else previews.active--;
      }
    })().then(issue => {
      created.until = Date.now() + (issue ? 300_000 : 30_000);
      if (!created.users && !issue && previewCache.get(id) === created) previewCache.delete(id);
      for (const [key, cached] of previewCache) {
        if (previewCache.size <= 128) break;
        if (cached.until !== Infinity) previewCache.delete(key);
      }
      return issue;
    });
  }
  entry.users++;
  return entry;
}

/** Registers the link preview and the message accessory, and shares IssuePreview with Standups while this activation runs. */
export function registerPreviews(rt: LinearRuntime, quiet: QuietChannels = createQuietChannels(rt)): void {
  const { ctx, React, h, auth } = rt;
  const { useEffect, useState } = React;
  const hidden = createHiddenPreviews();
  ctx.effect?.(() => hidden.subscribe(() => {}));

  const subscribePreviewKey = (listener: () => void) => {
    rt.keyListeners.add(listener);
    return () => rt.keyListeners.delete(listener);
  };

  function withClose(close: PreviewClose | undefined, card: ReactElement): ReactElement {
    if (!close) return card;
    let ui: unknown;
    try { ui = ctx.reflect?.get?.("ui"); } catch { ui = undefined; }
    const xIcon = h("svg", {
      viewBox: "0 0 24 24",
      width: "16",
      height: "16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      focusable: "false",
    }, h("path", { d: "M18 6l-12 12" }), h("path", { d: "M6 6l12 12" }));
    const run = () => close.run();
    return h("span", { className: "el-linear-preview-dismissable" },
      card,
      h("span", { className: "el-linear-preview-close" },
        hasButtonUi(ui)
          ? h(ui.Button, {
              variant: "ghost",
              size: "sm",
              "aria-label": close.label,
              title: close.label,
              onClick: run,
            }, xIcon)
          : h("span", {
              role: "button",
              tabIndex: 0,
              className: "el-linear-preview-close-btn",
              "aria-label": close.label,
              title: close.label,
              onClick: (event) => {
                event.preventDefault();
                event.stopPropagation();
                run();
              },
              onKeyDown: (event: KeyboardEvent<HTMLSpanElement>) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  run();
                }
              },
            }, xIcon)));
  }

  function IssuePreview({ id, workspaces, open, close }: IssuePreviewProps & { close?: PreviewClose | undefined }) {
    const revision = React.useSyncExternalStore(subscribePreviewKey, () => auth.revision);
    const [result, setResult] = useState<{ id: string; revision: number; issue: IssuePreviewData | null } | null>(null);
    useEffect(() => {
      if (!auth.key) return;
      let mounted = true;
      const entry = acquirePreview(rt, id, revision);
      entry.result?.then(issue => { if (mounted) setResult({ id, revision, issue }); }); // acquirePreview sets result: ?. only tells TypeScript so
      return () => { mounted = false; entry.users--; };
    }, [id, revision]);
    const issue = result?.id === id && result.revision === revision ? result.issue : null;
    const target = linearIssueReferenceFromUrl(issue?.url);
    // No issue has no target (its url is undefined): !issue only tells TypeScript so.
    if (!target || !issue || target.id !== id || issue.identifier?.toUpperCase() !== id || !issue.title ||
        !(workspaces.includes(null) || workspaces.includes(target.workspace))) return null;
    const card = h("a", {
      href: issue.url, target: "_blank", rel: "noopener noreferrer", "data-el-linear-preview": "",
      onClick: event => {
        event.stopPropagation();
        if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && open?.(issue.url)) event.preventDefault();
      },
    },
    h("span", { className: "el-preview-heading" }, h("small", null, id),
      issue.state?.name && h("span", { "data-el-badge": issue.state.type === "completed" ? "success" : "outline" }, issue.state.name)),
    h("strong", null, issue.title),
    issue.assignee?.displayName && h("small", null, issue.assignee.displayName));
    return withClose(close, card);
  }

  const conversation = ctx.conversation;

  // Share only the React renderer and ownership predicate, never a credential (standard/shared-slots.ts: PREVIEW_KEY, CLAIMS_KEY).
  const notify = () => window.dispatchEvent(new window.Event(INTEGRATION_CHANGED));
  const subscribe = (listener: () => void) => {
    window.addEventListener(INTEGRATION_CHANGED, listener);
    return () => window.removeEventListener(INTEGRATION_CHANGED, listener);
  };

  /**
   * The preview Standups draws through the slot, for a caller whose props Linear cannot vouch for: anything but an issue
   * key, a list of workspaces (each text or null) and an optional open function draws nothing instead of throwing.
   */
  function SharedIssuePreview(props: IssuePreviewProps) {
    const { id, workspaces, open }: Partial<Record<keyof IssuePreviewProps, unknown>> = props ?? {};
    if (typeof id !== "string" || !Array.isArray(workspaces) || !workspaces.every((item) => item === null || typeof item === "string") ||
        (open !== undefined && typeof open !== "function")) return null;
    return h(IssuePreview, props);
  }
  ctx.effect?.(() => {
    window[PREVIEW_KEY] = SharedIssuePreview;
    notify();
    return () => {
      if (window[PREVIEW_KEY] === SharedIssuePreview) delete window[PREVIEW_KEY];
      notify();
    };
  });

  const currentRelayScope = () => {
    try {
      const snap = ctx.relay?.snapshot?.();
      return typeof fieldOf(snap, "scope") === "string" ? String(fieldOf(snap, "scope")) : "";
    } catch {
      return "";
    }
  };

  // Quiet channels (quiet-channels.ts): no preview cards in team-default or personally muted channels.
  function LinearLinkPreview({ url, messageId, open, dismiss }: DismissableLinkPreviewProps) {
    // Buzz tells a link preview only its message id, so the conversation this window shows decides.
    const quietHere = React.useSyncExternalStore(quiet.subscribe, quiet.here);
    React.useSyncExternalStore(hidden.subscribe, hidden.version);
    const reference = linearIssueReferenceFromUrl(url);
    if (quietHere || !reference) return null;
    const scope = currentRelayScope();
    if (messageId !== undefined && hidden.has(scope, messageId, reference.id)) return null;
    const hide = () => { if (messageId !== undefined) hidden.hide(scope, messageId, reference.id); };
    const close: PreviewClose | undefined = messageId !== undefined
      ? (typeof dismiss === "function"
          ? { label: "Remove preview for everyone", run: () => { dismiss().catch(hide); } }
          : { label: "Hide preview", run: hide })
      : undefined;
    return h(IssuePreview, { id: reference.id, workspaces: [reference.workspace], open: () => Boolean(open?.()), close });
  }

  function LinearMessagePreview({ message, session, scope = "", open }: MessagePreviewProps) {
    const [expandedMessage, setExpandedMessage] = useState<string | null>(null);
    React.useSyncExternalStore(subscribePreviewKey, () => auth.revision);
    React.useSyncExternalStore(hidden.subscribe, hidden.version);
    // Standups' claim on the message, read safely: a claim that throws leaves the message unclaimed.
    const owned = React.useSyncExternalStore(subscribe, () => {
      try { return !!(message && window[CLAIMS_KEY]?.(message)); } catch { return false; }
    });
    // The message names its channel, so its own channel decides.
    const quietChannel = React.useSyncExternalStore(quiet.subscribe, () => quiet.channel(message?.channelId));
    // A link written <url> (no preview asked for) is skipped by linearMessageReferences; Buzz hands an accessory no tags.
    if (owned || quietChannel || !auth.key || !message || message.diff || message.agentEnvelope || message.audience === "agents" || message.pluginRequest) return null;
    const refs = linearMessageReferences(message.forward?.note ?? message.content);
    const groups = new Map<string, (string | null)[]>();
    for (const { id, workspace } of refs) addToGroup(groups, id, workspace);
    const msgId = typeof message.id === "string" ? message.id : "";
    const previews: ReactElement[] = [];
    for (const [id, workspaces] of groups) {
      // An explicit link disambiguates the workspace, even if its key is repeated
      // in prose. Current Buzz owns the URL card, including its fold and opt-outs.
      const explicit = workspaces.filter(Boolean);
      if (conversation.registerLinkPreview && explicit.length) continue;
      if (msgId && hidden.has(scope, msgId, id)) continue;
      const close: PreviewClose | undefined = msgId
        ? { label: "Hide preview", run: () => hidden.hide(scope, msgId, id) }
        : undefined;
      previews.push(h(IssuePreview, { key: id, id, workspaces: explicit.length ? explicit : [null], open, close }));
    }
    if (!previews.length) return null;
    const viewer = typeof fieldOf(session, "viewer") === "string" ? String(fieldOf(session, "viewer")) : "";
    const isOwn = Boolean(viewer && message.authorId === viewer && !message.workflowOwnerId);
    const identity = message.id ?? message.content;
    const expanded = expandedMessage === identity;
    const moreCount = previews.length - 3;
    return h("div", {
      className: "el-linear-message-previews",
      "data-el-own": isOwn ? "" : undefined,
    },
      ...(expanded ? previews : previews.slice(0, 3)),
      moreCount > 0 && h("button", { key: "toggle", type: "button", "data-el-button": "", "aria-expanded": expanded,
        onClick: () => setExpandedMessage(expanded ? null : identity) },
        expanded ? "Show fewer issues" : `Show ${moreCount} more ${moreCount === 1 ? "issue" : "issues"}`));
  }

  conversation?.registerLinkPreview?.({
    id: "linear-issue", title: "Linear issue", matches: url => Boolean(linearIssueReferenceFromUrl(url)),
    component: LinearLinkPreview,
  });
  conversation?.registerAccessory?.({
    id: "linear-mentions", title: "Linear issues", placement: "message", component: LinearMessagePreview,
  });
}
