// The issue preview Standups borrows through its window slot (standard/shared-slots.ts: PREVIEW_KEY). Linear draws no
// card under a message itself: an issue link or key opens the issue panel beside the conversation.
import { QUERIES } from "./queries";
import type { LinearRuntime, PreviewEntry } from "./runtime";
import { readLinear } from "./runtime";
import { linearIssueReferenceFromUrl } from "./standard/linear-links";
import type { IssuePreviewProps } from "./standard/shared-slots";
import { INTEGRATION_CHANGED, PREVIEW_KEY } from "./standard/shared-slots";
import type { IssuePreviewData } from "./types";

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

/** Shares IssuePreview with Standups while this activation runs. */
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
    return card;
  }

  // Share only the React renderer, never a credential (standard/shared-slots.ts: PREVIEW_KEY).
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
}
