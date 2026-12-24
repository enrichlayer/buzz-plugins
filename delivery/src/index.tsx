// Delivery for Buzz: Tools changes from review to deploy, read from Control Panel. Read only: nothing here changes
// the queue, a change or a deploy.
import type { Context } from "@buzz/author";
import type { ComponentProps } from "react";
import { createSummaryStore } from "./client";
import type { ChangeState } from "./contract";
import { ago } from "./format";
import { createParts, type Go, type Runtime, type SummaryView, type View } from "./parts";
import { fieldOf } from "./standard/json";
import type { PageVisit, PluginUi } from "./standard/host";
import { CSS, ROOT } from "./styles";
import { createChangeView, CSS as CHANGE_CSS } from "./views/change";
import { createChangesView, CSS as CHANGES_CSS } from "./views/changes";
import { createCommitsView, CSS as COMMITS_CSS } from "./views/commits";
import { createDeploysView, CSS as DEPLOYS_CSS } from "./views/deploys";
import { createQueueView, CSS as QUEUE_CSS } from "./views/queue";

type PageProps = ComponentProps<Parameters<Context["pages"]["register"]>[0]["component"]>;

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

export const inject = ["react", "pages", "host"];

const VIEWS: readonly (readonly [View, string])[] = [["commits", "Commits"], ["changes", "Changes"], ["queue", "Queue"], ["deploys", "Deploys"]];
const isView = (value: unknown): value is View => VIEWS.some(([id]) => id === value);
/** A link into the page: { view } or { change }. */
function routeOf(params: unknown): { view?: View; change?: string } | null {
  const view = fieldOf(params, "view"), change = fieldOf(params, "change");
  if (typeof change === "string" && change) return { change };
  return isView(view) ? { view } : null;
}

function hostUi(ctx: Context): PluginUi | null {
  try {
    const ui: unknown = ctx.reflect?.get?.("ui");
    return typeof fieldOf(ui, "Button") === "function" ? (ui as PluginUi) : null;
  } catch { return null; }
}

export { createSummaryStore, readChanges } from "./client";
export { age, dayLabel, duration, issueAddress, pageAddress, returnReason } from "./format";

export function apply(ctx: Context) {
  announceVersion();
  const React = ctx.react;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const ui = hostUi(ctx);
  const store = createSummaryStore(ctx.host);
  const parts = createParts(React, ui);
  const rt: Runtime = { React, ui, host: ctx.host, store, parts };
  const views: Readonly<Record<View, SummaryView>> = {
    commits: createCommitsView(rt), changes: createChangesView(rt), queue: createQueueView(rt), deploys: createDeploysView(rt),
  };
  const ChangeView = createChangeView(rt);
  ctx.effect(() => {
    const sheet = document.createElement("style");
    sheet.textContent = CSS + COMMITS_CSS + DEPLOYS_CSS + QUEUE_CSS + CHANGES_CSS + CHANGE_CSS;
    document.head.append(sheet);
    return () => sheet.remove();
  });

  function Page({ navigation }: PageProps) {
    const state = useSyncExternalStore(store.subscribe, store.snapshot);
    const target: PageVisit["target"] = navigation?.target;
    const route = target?.kind === "plugin" ? routeOf(target.route?.params) : null;
    const [view, setView] = useState<View>(route?.view ?? "commits");
    const [asked, setAsked] = useState<ChangeState | undefined>();
    const [change, setChange] = useState<string | null>(route?.change ?? null);
    const [now, setNow] = useState(() => Date.now());
    const scroller = useRef<HTMLElement>(null);
    // Where the reader was in the list, which stays mounted (hidden) while a change is open.
    const opener = useRef<HTMLElement | null>(null);
    const place = useRef(0);
    /** Keeps where the reader was, unless a change is already open over it. */
    const leave = (from: Element | null) => {
      if (change !== null) return;
      place.current = scroller.current?.scrollTop ?? 0;
      opener.current = from instanceof HTMLElement ? from : null;
    };
    useEffect(() => {
      if (route?.change) { leave(null); setChange(route.change); }
      else if (route?.view) { setAsked(undefined); setView(route.view); setChange(null); }
    }, [target]);
    // Ages move even when nothing changes.
    useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 5_000); return () => clearInterval(timer); }, []);
    useEffect(() => { if (state.checkedAt) setNow(Date.now()); }, [state.checkedAt]);

    const go: Go = {
      change(id) { leave(document.activeElement); setChange(id); scroller.current?.scrollTo?.(0, 0); },
      view(next, state) { setChange(null); setAsked(state); setView(next); scroller.current?.scrollTo?.(0, 0); },
    };
    const back = () => { setChange(null); requestAnimationFrame(() => { (opener.current?.isConnected ? opener.current : scroller.current?.querySelector<HTMLElement>(`.${ROOT}-tab[aria-current]`))?.focus({ preventScroll: true }); scroller.current?.scrollTo?.(0, place.current); }); };
    const { data, error, checkedAt } = state;
    const Current = views[view];
    const count: Partial<Record<View, number>> = data?.sources.ledger.status === "ok" ? { queue: data.queue.batches.length + data.queue.waitingTotal } : {};

    return <section ref={scroller} className={ROOT} aria-label="Delivery">
      <div className={`${ROOT}-inner`}>
        <header className={`${ROOT}-head`}>
          <div><h1>Delivery</h1><p className={`${ROOT}-subtle`}>Tools changes from review to deploy</p></div>
          <div className={`${ROOT}-live`}>
            <span role="status">{checkedAt ? `${error ? "Last read" : "Updated"} ${ago(new Date(checkedAt).toISOString(), now)}` : error ? "Not connected" : "Connecting…"}</span>
            <parts.Button onClick={() => void store.refresh()}>Refresh</parts.Button>
          </div>
        </header>
        {error ? <div className={`${ROOT}-notice`} role="alert"><p>{error}</p>{data ? <p className={`${ROOT}-meta`}>What you see below is from the last successful read and may be out of date.</p> : null}</div> : null}
        {change !== null ? <ChangeView key={change} id={change} now={now} go={go} back={back} revision={data?.cursor ?? ""} /> : null}
        <div className={`${ROOT}-list`} hidden={change !== null}>
          <nav className={`${ROOT}-tabs`} aria-label="Delivery views">
            {VIEWS.map(([id, label]) => <parts.PageLink key={id} className={`${ROOT}-tab`} to={{ view: id }} open={() => { setAsked(undefined); setView(id); }} aria-current={id === view ? "page" : undefined}>
              {label}{count[id] === undefined ? null : <span className={`${ROOT}-count`}>{count[id]}</span>}</parts.PageLink>)}
          </nav>
          <div>
            {data ? <Current data={data} now={now} go={go} state={asked} /> : error ? null : <parts.Skeleton />}
          </div>
        </div>
      </div>
    </section>;
  }

  ctx.pages.register({ id: "main", title: "Delivery", primary: true, component: Page, layout: "workspace", route: { version: 1, validate: (params) => routeOf(params) !== null } });
}
