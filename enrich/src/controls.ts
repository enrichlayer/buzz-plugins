// ---------------------------------------------------------------------------------------------------------------
// The controls and pieces every view draws: Buzz's own controls where the host has them, else the plugin's markup.

import type { ReactNode } from "react";
import type { ErrorState, LookupError, ProfileSection, SeriesPoint } from "./types";
import type { HostServices, PluginButtonProps } from "./standard/host";
import type { HostView } from "./host-view";
import type { Runtime } from "./runtime";
import { ACCOUNT_PROBLEMS, errorState } from "./api";
import { PRIVACY_URL, TERMS_URL } from "./constants";
import { LOCK_PATHS, LOGOMARK_COLOUR_LAYERS, LOGOMARK_COLOUR_PATHS } from "./icons";
import { isFiniteNumber } from "./standard/json";
import { creditText, formatDate, initials } from "./profile";
import { readTeamSharing } from "./settings";

/** A data-* attribute hook a test or a stylesheet finds an element by. */
export type DataHook = Readonly<Record<`data-${string}`, string | undefined>>;
/** Button's props: Buzz's Button's, with a label (its accessible name), our class and a data-* hook. */
type ButtonProps = Pick<PluginButtonProps, "variant" | "size" | "disabled" | "onClick" | "title" | "form" | "children"> & {
  type?: "button" | "submit";
  label?: string;
  className?: string;
  hook?: DataHook;
};
/** One drawing's shapes: [tag, attributes]. */
type Shapes = ReadonlyArray<readonly [string, object]>;

/** A link that opens in the browser: no opener, no referrer. */
export const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as const;
/** The space under a note between a panel's links and its sections. */
export const NOTE_GAP = { margin: "0 0 var(--space-3, .75rem)" } as const;
/** Posts cut to fit the history's size cap (fitHistory) say so where they were. */
export const TRIMMED_POSTS_NOTE = "Older posts were not kept on this computer to save space; Refresh to fetch them.";
/** A control's title, or why it is off without a key: "Add your Enrich Layer API key to <verb>". */
export const keyTitle = (apiKey: string, title: string, verb: string) => (apiKey ? title : `Add your Enrich Layer API key to ${verb}`);

// Links open outside Buzz: https in the browser (no opener, no referrer); mail and phone links in their own app.
export function linkProps(url: string): { href: string; target?: string; rel?: string } | null {
  if (/^https:\/\//i.test(url)) return { href: url, ...NEW_TAB };
  return /^(mailto|tel):/i.test(url) ? { href: url } : null;
}
// Enrich Layer's own text where it says more than our title (which identifier part is wrong; why the key was
// refused); elsewhere our advice alone. A rate limit says when the next lookup can go.
export function errorDetail(error: LookupError, state: ErrorState) {
  if (error.kind === "rate-limit" && isFiniteNumber(error.retryAt)) {
    return `${state.advice.replace(/ Wait and try again\.$/, "")} Try again after ${new Date(error.retryAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`;
  }
  // Account problems: Enrich Layer's own reason says what to do (top up, contact support), so it stands alone.
  if (ACCOUNT_PROBLEMS.includes(error.kind) && error.message) return error.message;
  const own = ["bad-input", "network"].includes(error.kind) && error.message && error.message !== state.title;
  return own ? `${error.message} ${state.advice}` : state.advice;
}

export type Controls = ReturnType<typeof createControls>;

export function createControls(rt: Runtime, view: HostView) {
  const { ctx, h, React, storage } = rt;
  const { useEffect, useState } = React;
  const { hostUi } = view;
  /** Each shape of a drawing as an element, keyed by its place. */
  const drawShapes = (shapes: Shapes) => shapes.map(([tag, attrs], i) => h(tag, { key: i, ...attrs }));
  /** A 16px line icon in currentColor, its stroke `width` wide. */
  const lineIcon = (width: number, ...children: ReactNode[]) => h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, ...children);

  /**
   * A text button: Buzz's Button (variant prominent, subtle, ghost or destructive), wrapped in a span when it needs our
   * class or a data-* hook, which the host's Button does not take; else our own capsule.
   */
  function Button({ variant = "subtle", size = "sm", type = "button", disabled = false, onClick, title, label, form, className, hook, children }: ButtonProps) {
    if (hostUi) {
      const button = h(hostUi.Button, { variant, size, type, disabled, form, title, "aria-label": label, onClick: onClick && (() => onClick()) }, children);
      return className || hook ? h("span", { className: `el-enrich-host-button${className ? ` ${className}` : ""}`, ...hook }, button) : button;
    }
    return h("button", { type, form, disabled, title, "aria-label": label, onClick, className: `el-enrich-button${className ? ` ${className}` : ""}`,
      "data-variant": variant === "destructive" ? "danger" : variant === "subtle" ? undefined : variant, ...hook }, children);
  }
  /** Retry: asks again for `what`, off without a key. */
  function RetryButton({ what, apiKey, className, title = "Ask Enrich Layer again", onRetry }: { what: string; apiKey: string; className?: string; title?: string; onRetry: () => void }) {
    return h(Button, { className, hook: { "data-retry": "" }, disabled: !apiKey, label: `Retry ${what}`, title: keyTitle(apiKey, title, "retry"), onClick: onRetry }, "Retry");
  }
  /** A panel's Refresh: asks Enrich Layer for a freshly fetched profile, off without a key. */
  function RefreshButton({ apiKey, disabled, title, onRefresh }: { apiKey: string; disabled: boolean; title: string; onRefresh: () => void }) {
    return h(Button, { hook: { "data-refresh": "" }, disabled, title: keyTitle(apiKey, title, "refresh"), onClick: onRefresh }, "Refresh");
  }
  /**
   * What a panel shows while it has nothing to show yet: the full-colour logomark, its layers working, and Enriching
   * with moving dots; `inline` under a company's free summary while its full profile is fetched. Its accessible name
   * is Enriching <identifier>.
   */
  function EnrichingLoader({ label, inline = false, hook }: { label: string; inline?: boolean; hook?: DataHook }) {
    return h("div", { className: "el-enrich-loader", role: "status", "aria-label": `Enriching ${label}`, "data-inline": inline ? "" : undefined, ...hook },
      h("svg", { className: "el-enrich-loader-mark", viewBox: "0 0 60 60", "aria-hidden": "true", focusable: "false" },
        LOGOMARK_COLOUR_LAYERS.map((layer, i) => h("g", { key: i, className: "el-enrich-loader-layer" }, drawShapes(layer)))),
      h("p", { "aria-hidden": "true" }, "Enriching", h("span", { className: "el-enrich-loader-static" }, "…"),
        h("span", { className: "el-enrich-loader-dots" }, h("span"), h("span"), h("span"), h("span"))));
  }
  /** One on/off setting in the Settings menu: a switch with its label and a short note under it. */
  function SettingSwitch({ label, note, checked, onChange, organizationDefault = false }: { label: string; note: string; checked: boolean; onChange: (on: boolean) => void; organizationDefault?: boolean }) {
    if (hostUi) {
      return h("div", { className: "el-enrich-setting", "data-host-switch": "" },
        h(hostUi.Switch, { label, checked, onCheckedChange: onChange }),
        h("p", { className: "el-enrich-note" }, note),
        organizationDefault ? h("p", { className: "el-enrich-note", "data-organization-default": "" }, "Set by your organization") : null);
    }
    return h("label", { className: "el-enrich-menu-switch" },
      h("input", { type: "checkbox", role: "switch", checked, onChange: (event) => onChange(event.target.checked) }),
      h("span", null, h("span", { className: "el-enrich-menu-switch-label" }, label), h("span", { className: "el-enrich-menu-note" }, note),
        organizationDefault ? h("span", { className: "el-enrich-menu-note", "data-organization-default": "" }, "Set by your organization") : null));
  }

  function LockIcon() {
    return lineIcon(1.5, drawShapes(LOCK_PATHS));
  }
  /** Incognito: a hat over a pair of glasses, in currentColor. */
  function IncognitoIcon() {
    return lineIcon(1.4,
      h("path", { d: "M4.6 2.4 3.7 6.2h8.6l-.9-3.8c-1 .5-2.3.6-3.4.1-1.1.5-2.4.4-3.4-.1Z", fill: "currentColor" }),
      h("path", { d: "M1.5 7.2h13" }),
      h("circle", { cx: 4.9, cy: 11.2, r: 2.1 }),
      h("circle", { cx: 11.1, cy: 11.2, r: 2.1 }),
      h("path", { d: "M7 11c.6-.5 1.4-.5 2 0" }));
  }
  /** Settings: a gear. */
  function GearIcon() {
    return lineIcon(1.5, h("circle", { cx: 8, cy: 8, r: 2 }),
      h("path", { d: "M8 1.75v1.5M8 12.75v1.5M14.25 8h-1.5M3.25 8h-1.5M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06M12.42 12.42l-1.06-1.06M4.64 4.64 3.58 3.58" }),
      h("circle", { cx: 8, cy: 8, r: 4.5 }));
  }

  function Avatar({ name, src, size }: { name: string; src?: string; size: "xs" | "sm" | "lg" }) {
    const [state, setState] = useState("loading");
    return h("span", { className: "el-enrich-avatar", "data-size": size, "aria-hidden": "true" },
      state === "loaded" ? null : initials(name),
      src && state !== "failed" ? h("img", { src, alt: "", referrerPolicy: "no-referrer", loading: "lazy", "data-loaded": state === "loaded" ? "" : undefined,
        onLoad: () => setState("loaded"), onError: () => setState("failed") }) : null);
  }

  /** The Terms of Use and Privacy Policy links, opened in the browser like profile links. */
  function TermsNote({ className, children }: { className: string; children?: ReactNode }) {
    return h("p", { className, "data-terms": "" }, children,
      h("a", linkProps(TERMS_URL), "Terms of Use"), " and ", h("a", linkProps(PRIVACY_URL), "Privacy Policy"), ".");
  }

  /** A failed lookup's notice (`state`'s title, the detail, what it cost), then `actions`. */
  function failureNotice(error: LookupError, state: ErrorState, hook?: DataHook, ...actions: ReactNode[]) {
    return h("div", { className: "el-enrich-state el-enrich-fade", role: "alert", "data-error": error.kind, ...hook },
      h("strong", null, state.title),
      h("p", null, errorDetail(error, state)),
      isFiniteNumber(error.creditCost) && error.creditCost > 0 ? h("p", { className: "el-enrich-note" }, creditText(error.creditCost)) : null,
      ...actions);
  }
  function StateNotice({ error }: { error: LookupError }) {
    return failureNotice(error, errorState(error.kind));
  }
  /** A failed Refresh with no fresher copy (409): the profile shown is kept. */
  const staleRefreshNotice = () => h("div", { className: "el-enrich-state el-enrich-fade", role: "status", "data-error": "stale-refresh" },
    h("strong", null, "No fresh copy available"),
    h("p", null, "Enrich Layer could not fetch a newer profile just now. The profile below is kept."));
  /** A private lookup's notice, with Share with team while team sharing is on. */
  const privateNotice = (share: () => void) => h("div", { className: "el-enrich-state", "data-private": "" },
    h("strong", null, h("span", { className: "el-enrich-private", "aria-hidden": "true" }, h(LockIcon)), "Private lookup"),
    h("p", null, "Kept in your history only; your team cannot see it. Refreshing keeps it private."),
    readTeamSharing(storage) ? h("div", { className: "el-enrich-row-actions" }, h(Button, { hook: { "data-share": "" }, onClick: share }, "Share with team")) : null);
  /** What a teammate's copy leaves out, under its links. */
  const sharedNote = (text: string) => h("p", { className: "el-enrich-note", "data-shared-note": "", style: NOTE_GAP }, text);

  /** A dated series as one line (oldest left), its first and last points under it. */
  function SeriesLine({ points }: { points: readonly SeriesPoint[] }) {
    const values = points.map((point) => point.value);
    const low = Math.min(...values);
    const span = Math.max(...values) - low || 1;
    const line = points.map((point, i) => `${((i / (points.length - 1)) * 100).toFixed(2)},${(22 - ((point.value - low) / span) * 20).toFixed(2)}`).join(" ");
    const first = points[0];
    const last = points[points.length - 1];
    const label = `${formatDate(first.date)}: ${first.value.toLocaleString("en-US")} to ${formatDate(last.date)}: ${last.value.toLocaleString("en-US")}`;
    return h(React.Fragment, null,
      h("svg", { className: "el-enrich-series", viewBox: "0 0 100 24", preserveAspectRatio: "none", role: "img", "aria-label": label, "data-series": points.length },
        h("polyline", { points: line, fill: "none", stroke: "currentColor", strokeWidth: 1.5, vectorEffect: "non-scaling-stroke", strokeLinejoin: "round" })),
      h("span", { className: "el-enrich-meta" }, label));
  }
  /**
   * One panel section; a long list shows its first `limit` items (none when `collapsed`), then Show all. An item with
   * `open` (a company key) opens that company's lookup with `onOpen`.
   */
  function Section({ section, note, onOpen }: { section: ProfileSection; note?: string; onOpen?: (key: string) => void }) {
    const [expanded, setExpanded] = useState(false);
    const items = section.items ?? [];
    const limit = section.collapsed ? 0 : section.limit;
    const shown = limit !== undefined && !expanded ? items.slice(0, limit) : items;
    return h("section", { className: "el-enrich-section", "data-section": section.title, "data-compact": section.compact ? "" : undefined },
      h("h2", null, section.title),
      section.text ? h("p", null, section.text) : null,
      section.series && section.series.length > 1 ? h(SeriesLine, { points: section.series }) : null,
      shown.map((item, i) => {
        const { open } = item;
        const link = item.url ? linkProps(item.url) : null;
        const title = link ? h("a", link, item.title)
          : open && onOpen ? h("button", { type: "button", className: "el-enrich-entry-open", "data-open-company": open, title: `Look up ${item.title}`, onClick: () => onOpen(open) }, item.title)
            : item.title;
        return h("div", { key: i, className: "el-enrich-entry" },
          h("span", { className: "el-enrich-entry-title" }, title),
          item.subtitle ? h("span", { className: "el-enrich-entry-subtitle" }, item.subtitle) : null,
          item.lines ? item.lines.map((line, j) => h("span", { key: `line-${j}`, className: "el-enrich-entry-subtitle" }, line)) : null,
          item.meta ? h("span", { className: "el-enrich-meta" }, item.meta) : null,
          item.extra ? h("span", { className: "el-enrich-meta" }, item.extra) : null,
          item.body ? h("span", { className: "el-enrich-entry-body" }, item.body) : null);
      }),
      section.chips ? h("ul", { className: "el-enrich-chips" }, section.chips.map((chip, i) => h("li", { key: i }, chip))) : null,
      shown.length < items.length ? h(Button, { variant: "ghost", className: "el-enrich-show-all", hook: { "data-show-all": "" }, onClick: () => setExpanded(true) },
        section.collapsed ? `Show ${items.length} ${section.title.toLowerCase()}` : `Show all ${items.length}`) : null,
      note ? h("p", { className: "el-enrich-note" }, note) : null);
  }
  /** The calm end of a panel with nothing more to show: the Enrich Layer logomark, muted, and one line. */
  function EmptyDetail({ text }: { text: string }) {
    return h("div", { className: "el-enrich-detail-empty", "data-empty-detail": "" },
      h("svg", { className: "el-enrich-detail-empty-mark", viewBox: "0 0 60 60", "aria-hidden": "true", focusable: "false" }, drawShapes(LOGOMARK_COLOUR_PATHS)),
      h("p", null, text));
  }
  /** A panel's header: the picture or logo, the name with the lines under it, then its `actions` (Refresh). */
  const detailHead = (name: string, src: string | undefined, lines: readonly ReactNode[], ...actions: ReactNode[]) => h("header", { className: "el-enrich-detail-head" },
    h(Avatar, { name, src, size: "lg" }),
    h("div", { style: { minWidth: 0 } }, h("h1", null, name), ...lines),
    ...actions);
  /**
   * A small Copy button that shows its own result in place (Copied, or Couldn't copy) for a moment, as Buzz's copy
   * buttons do.
   */
  function CopyButton({ text, what }: { text: string; what: string }) {
    const [result, setResult] = useState("");
    useEffect(() => {
      if (!result) return undefined;
      const timer = setTimeout(() => setResult(""), 1500);
      return () => clearTimeout(timer);
    }, [result]);
    const copy = () => {
      // Buzz's own copy where the host has it (WebKit often refuses navigator.clipboard on macOS), else the browser's.
      const host: HostServices = ctx.host;
      Promise.resolve().then(() => (host.writeClipboardText ? host.writeClipboardText(text) : globalThis.navigator.clipboard.writeText(text)))
        .then(() => setResult("copied"), () => setResult("failed"));
    };
    return h(Button, { variant: "ghost", hook: { "data-copy": what, "data-copy-result": result || undefined }, title: `Copy ${what}: ${text}`, label: `Copy ${what}`, onClick: copy },
      result === "copied" ? "Copied" : result === "failed" ? "Couldn't copy" : `Copy ${what}`);
  }

  return { drawShapes, Button, RetryButton, RefreshButton, EnrichingLoader, SettingSwitch, LockIcon, IncognitoIcon, GearIcon, Avatar, TermsNote, failureNotice,
    StateNotice, staleRefreshNotice, privateNotice, sharedNote, Section, EmptyDetail, detailHead, CopyButton };
}
