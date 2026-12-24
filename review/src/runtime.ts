// What every Reviews surface shares, created once by `apply`: the plugin's context, the host's React, the one
// stylesheet, the relay connection, the visual review components, and the small helpers each surface draws with.
import type { Context } from "@buzz/author";
import type { ComponentType, ReactNode } from "react";
import type { PluginButtonProps } from "./standard/host";
import { createChoiceList } from "./standard/choice-list";
import { fieldOf } from "./standard/json";
import { errorText } from "./standard/errors";
import { CHANGE_CSS } from "./change-styles";
import { createGitLabAccess } from "./gitlab-access";
import { createHostControls } from "./host-controls";
import { BUZZ_COMPONENT_CSS, PAGE_RULES_CSS, REVIEW_CSS, styles } from "./styles";
import type { ReviewThread } from "./types";
import * as VisualReview from "./visual-review";

export type ReviewRuntime = ReturnType<typeof createReviewRuntime>;

export function createReviewRuntime(ctx: Context) {
  const React = ctx.react;
  const h = React.createElement;
  const { useEffect, useState } = React;

  const nativeLoading = fieldOf(ctx.reflect?.get?.("ui"), "LoadingRegion");
  type LoadingProps = { pending: boolean; label: string };
  const LoadingRegion: ComponentType<LoadingProps> = typeof nativeLoading === "function"
    ? nativeLoading as ComponentType<LoadingProps>
    : ({ label }) => h("p", { role: "status" }, label);

  const nativeButton = fieldOf(ctx.reflect?.get?.("ui"), "Button");
  const ReviewButton: ComponentType<PluginButtonProps> = typeof nativeButton === "function"
    ? nativeButton as ComponentType<PluginButtonProps>
    : ({ variant, size, loading, ...props }) => h("button", { type: "button", className: "el-review-action", "data-tone": variant, "aria-busy": loading, ...props });

  const controls = createHostControls(ctx);
  const ChoiceList = createChoiceList(ctx);

  // One stylesheet for every surface, in the document while any of them is mounted (Buzz's component styles in it
  // reach beyond the plugin's own markup, so it is not left behind once the last surface closes).
  let stylesheet: HTMLStyleElement | null = null;
  let mountedSurfaces = 0;
  function useReviewStyles() {
    useEffect(() => {
      if (!stylesheet) {
        stylesheet = document.createElement("style");
        stylesheet.textContent = REVIEW_CSS + VisualReview.visualReviewStyles + BUZZ_COMPONENT_CSS + PAGE_RULES_CSS + CHANGE_CSS;
      }
      const style = stylesheet;
      if (mountedSurfaces++ === 0) document.head.appendChild(style);
      return () => { if (--mountedSurfaces === 0) style.remove(); };
    }, []);
  }

  const { useVisualReviewDocument, VisualReviewTab } = VisualReview.createVisualReview<ReviewThread>(React, ChoiceList);

  /** The relay connection, and its session once it is ready. */
  function useConnection() {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    return { connection, session: connection.status === "ready" ? connection.session : null };
  }

  /**
   * A form's queued action: whether it is running and why it last failed. `run` clears the error, runs the task and
   * shows the error's message if it fails (with a fallback, anything thrown that is not an Error shows the fallback).
   */
  function useQueuedAction() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    async function run(task: () => Promise<void>, fallback?: string) {
      setBusy(true);
      setError("");
      try {
        await task();
      } catch (cause) {
        setError(fallback !== undefined && !(cause instanceof Error) ? fallback : errorText(cause));
      } finally {
        setBusy(false);
      }
    }
    return { busy, error, setError, run };
  }

  const plus = () => h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true }, h("path", { d: "M8 3v10M3 8h10", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" }));
  const decisionIcon = (d: string) => h("svg", { width:16, height:16, viewBox:"0 0 16 16", fill:"none", "aria-hidden":true }, h("path", {d, stroke:"currentColor", strokeWidth:1.6, strokeLinecap:"round", strokeLinejoin:"round"}));

  /** A page of the plugin's own, drawn with the plugin's page styles (a loading or error state, or a whole page). */
  const pageSection = (...children: ReactNode[]) => h("section", { "data-el-review": "", style: styles.page }, ...children);

  /** Where Reviews can read GitLab on this device, shared by every surface (gitlab-access.ts). */
  const gitlab = createGitLabAccess(() => ctx.host);

  /** The refresh count of the Buzz workspace a review thread is shown in; null outside one. */
  const WorkspaceRefresh = React.createContext<number | null>(null);

  return {
    ctx, React, h, controls, ChoiceList, ReviewButton, LoadingRegion, useReviewStyles, useConnection, useQueuedAction, useVisualReviewDocument, VisualReviewTab, plus, decisionIcon,
    pageSection, WorkspaceRefresh, gitlab,
  };
}
