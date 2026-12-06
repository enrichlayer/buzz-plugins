// Issue previews in conversations: Buzz's link preview for a Linear issue URL, the message accessory that previews
// the issues a message names, and the preview component Standups borrows through its window slot.
import type { ReactElement } from "react";
import { addToGroup } from "./collections";
import type { AccessoryProps } from "./host-ui";
import { QUERIES } from "./queries";
import { createQuietChannels } from "./quiet-channels";
import type { LinearRuntime, PreviewEntry } from "./runtime";
import { readLinear } from "./runtime";
import { linearIssueReferenceFromUrl, linearMessageReferences } from "./standard/linear-links";
import type { HostMessage, LinkPreviewProps } from "./standard/host";
import type { IssuePreviewProps } from "./standard/shared-slots";
import { CLAIMS_KEY, INTEGRATION_CHANGED, PREVIEW_KEY } from "./standard/shared-slots";
import type { IssuePreviewData } from "./types";

/** A message accessory's props, its message with the fields Buzz sends that the SDK does not list. */
type MessagePreviewProps = Omit<AccessoryProps, "message"> & { message?: HostMessage };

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
export function registerPreviews(rt: LinearRuntime): void {
  const { ctx, React, h, auth } = rt;
  const { useEffect, useState } = React;

  const subscribePreviewKey = (listener: () => void) => {
    rt.keyListeners.add(listener);
    return () => rt.keyListeners.delete(listener);
  };
  function IssuePreview({ id, workspaces, open }: IssuePreviewProps) {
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
    return h("a", {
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
  // The team's quiet channels (quiet-channels.ts): no preview cards there.
  const quiet = createQuietChannels(rt);
  function LinearLinkPreview({ url, open }: LinkPreviewProps) {
    // Buzz tells a link preview only its message id, so the conversation this window shows decides.
    const quietHere = React.useSyncExternalStore(quiet.subscribe, quiet.here);
    const reference = linearIssueReferenceFromUrl(url);
    return !quietHere && reference && h(IssuePreview, { id: reference.id, workspaces: [reference.workspace], open: () => Boolean(open?.()) });
  }
  function LinearMessagePreview({ message, open }: MessagePreviewProps) {
    const [expandedMessage, setExpandedMessage] = useState<string | null>(null);
    React.useSyncExternalStore(subscribePreviewKey, () => auth.revision);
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
    const previews: ReactElement[] = [];
    for (const [id, workspaces] of groups) {
      // An explicit link disambiguates the workspace, even if its key is repeated
      // in prose. Current Buzz owns the URL card, including its fold and opt-outs.
      const explicit = workspaces.filter(Boolean);
      if (conversation.registerLinkPreview && explicit.length) continue;
      previews.push(h(IssuePreview, { key: id, id, workspaces: explicit.length ? explicit : [null], open }));
    }
    if (!previews.length) return null;
    const identity = message.id ?? message.content;
    const expanded = expandedMessage === identity;
    const hidden = previews.length - 3;
    return h(React.Fragment, null, ...(expanded ? previews : previews.slice(0, 3)),
      hidden > 0 && h("button", { key: "toggle", type: "button", "data-el-button": "", "aria-expanded": expanded,
        onClick: () => setExpandedMessage(expanded ? null : identity) },
        expanded ? "Show fewer issues" : `Show ${hidden} more ${hidden === 1 ? "issue" : "issues"}`));
  }
  conversation?.registerLinkPreview?.({
    id: "linear-issue", title: "Linear issue", matches: url => Boolean(linearIssueReferenceFromUrl(url)),
    component: LinearLinkPreview,
  });
  conversation?.registerAccessory?.({
    id: "linear-mentions", title: "Linear issues", placement: "message", component: LinearMessagePreview,
  });
}
