// Buzz's fixed message rail and Standups share one authenticated issue read.
import type { ComponentType, ReactNode } from "react";
import type { LinkPreviewProps, LinkPreviewRenderer } from "./standard/host";
import { fieldOf } from "./standard/json";
import { LINK_MARKS } from "./standard/link-marks";
import { readStoredJson } from "./standard/storage";
import { useKey } from "./credentials";
import { useLinear } from "./reads";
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

// Buzz 1.0.21 features/messages/SmallCard.tsx and LinkPreviewProps.dismiss.
type RailProps = LinkPreviewProps & { dismiss?: (() => Promise<void>) | undefined };
type SmallCardProps = {
  url: string; open(): boolean; dismiss: RailProps["dismiss"]; title: string; caption: ReactNode;
  icon: ReactNode; loading: boolean;
};

// A project can be shared by slug alone, with its name, or on a particular tab.
function projectRef(url: string) {
  const match = /^https:\/\/linear\.app\/([\w-]+)\/project\/(?:[^/?#\s\\]+-)?([a-f0-9]{12})(?:[/?#]|$)/i.exec(url);
  return match && { workspace: match[1].toLowerCase(), id: match[2].toLowerCase() };
}

function quietHere({ ctx }: LinearRuntime): boolean {
  try {
    const target = ctx.navigation?.snapshot?.().entry.target;
    if (target?.kind !== "conversation") return false;
    const channels = ctx.relay?.snapshot?.()?.session.channels;
    const name = (channels?.get?.(target.channelId) ?? channels?.list?.().channels.find(c => c.id === target.channelId))?.name;
    const names = fieldOf(fieldOf(readStoredJson("enrichlayer.team-defaults.v1"), "linear"), "quietChannels");
    return !!name && Array.isArray(names) && names.includes(name);
  } catch {
    return false;
  }
}

export function registerPreviews(rt: LinearRuntime): void {
  const { ctx, React, h, auth } = rt;
  const { useEffect, useState } = React;

  const subscribePreviewKey = (listener: () => void) => {
    rt.keyListeners.add(listener);
    return () => rt.keyListeners.delete(listener);
  };

  function useIssue(id: string, workspaces: (string | null)[]) {
    const revision = React.useSyncExternalStore(subscribePreviewKey, () => auth.revision);
    const [result, setResult] = useState<{ id: string; revision: number; issue: IssuePreviewData | null } | null>(null);
    useEffect(() => {
      if (!auth.key) return;
      let mounted = true;
      const entry = acquirePreview(rt, id, revision);
      entry.result?.then(issue => { if (mounted) setResult({ id, revision, issue }); }); // acquirePreview sets result: ?. only tells TypeScript so
      return () => { mounted = false; entry.users--; };
    }, [id, revision]);
    const current = result?.id === id && result.revision === revision ? result : null;
    const issue = current?.issue;
    const target = linearIssueReferenceFromUrl(issue?.url);
    const valid = target && issue && target.id === id && issue.identifier?.toUpperCase() === id && issue.title &&
      (workspaces.includes(null) || workspaces.includes(target.workspace));
    return { issue: valid ? issue : null, loading: !!auth.key && !current };
  }

  // Win ahead of el-unfurl's order-0 sign-in-page suppressor. Reserve the same small
  // slot even on a failed read, a missing key or a link to a different workspace.
  const native = fieldOf(ctx.conversation?.ui, "SmallCard");
  if (typeof native === "function" && ctx.conversation?.registerLinkPreview) {
    const SmallCard = native as ComponentType<SmallCardProps>;
    const icon = h("svg", { viewBox: "0 0 24 24", width: 20, height: 20, fill: "currentColor", "aria-hidden": true },
      h("path", { d: LINK_MARKS.linear, fillRule: "evenodd" }));
    function CompactIssue({ id, workspace, url, open, dismiss }: RailProps & { id: string; workspace: string }) {
      const { issue, loading } = useIssue(id, [workspace]);
      const caption = issue ? [id, issue.state?.name, issue.assignee?.displayName].filter(Boolean).join(" · ") : "Linear";
      return h(SmallCard, { url, open: () => open?.() === true, dismiss, icon, loading, title: issue?.title ?? id, caption });
    }
    function CompactProject({ id, workspace, url, open, dismiss }: RailProps & { id: string; workspace: string }) {
      const key = useKey(rt);
      const [state] = useLinear(rt, key, QUERIES.projectPreview, { id }, !!key);
      const item = state.status === "ready" ? state.data.project : null;
      const ref = item && projectRef(item.url);
      const project = ref?.workspace === workspace && ref.id === id && item?.slugId === id ? item : null;
      const progress = project && Number.isFinite(project.progress) ? Math.round(project.progress * 100) + "%" : null;
      const health = project?.health === "onTrack" ? "On track" : project?.health === "atRisk" ? "At risk" :
        project?.health === "offTrack" ? "Off track" : null;
      const caption = project ? [progress, project.status?.name, health, project.lead?.displayName,
        project.targetDate && "Due " + project.targetDate].filter(Boolean).join(" · ") : workspace;
      return h(SmallCard, { url, open: () => open?.() === true, dismiss, icon, loading: state.status === "loading",
        title: project?.name || "Linear project", caption: progress && project ? h(React.Fragment, null,
          h("svg", { width: 32, height: 8, viewBox: "0 0 32 8", "aria-hidden": true, fill: "currentColor" },
            h("rect", { y: 2, width: 32, height: 4, rx: 2, opacity: 0.2 }),
            h("rect", { y: 2, width: 32 * Math.max(0, Math.min(1, project.progress)), height: 4, rx: 2 })), " ", caption) : caption });
    }
    const renderer: LinkPreviewRenderer & { rail: true; sizes(): { small: true; prefer: "small" } } = {
      id: "issue", title: "Linear issues and projects", order: -1, rail: true,
      sizes: () => ({ small: true, prefer: "small" }),
      matches: url => !!linearIssueReferenceFromUrl(url) || !!projectRef(url),
      component(props: RailProps) {
        if (!props.messageId || quietHere(rt)) return null;
        const project = projectRef(props.url);
        if (project) return h(CompactProject, { ...props, ...project });
        const ref = linearIssueReferenceFromUrl(props.url);
        if (!ref?.workspace) return null;
        return h(CompactIssue, { ...props, id: ref.id, workspace: ref.workspace });
      },
    };
    ctx.conversation.registerLinkPreview(renderer);
  }

  function IssuePreview({ id, workspaces, open }: IssuePreviewProps) {
    const { issue } = useIssue(id, workspaces);
    if (!issue) return null;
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
