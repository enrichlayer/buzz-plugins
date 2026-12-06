// Factory notices in a conversation: a finished repair, a weekly calibration and a source-silence audit with its
// workspace timeline, drawn natively for messages parseFactoryNotice accepts.
import type { RelaySnapshot } from "@buzz/author";
import type { ReactElement, ToggleEvent } from "react";
import { runDeckProcess } from "./controller";
import type { FactoryNotice, FactoryTimelineEntry } from "./factory";
import { FACTORY_ISSUE_URL, FACTORY_WORKSPACE, factoryTimeline, inFactoryCommunity, parseFactoryNotice } from "./factory";
import type { ChannelMessage } from "./standard/host";
import type { DeckRuntime } from "./runtime";
import { noSnapshot, noSubscribe } from "./runtime";
import { parseTime } from "./time";

/** The message renderer of Factory notices. */
export function createFactoryNotice(rt: DeckRuntime) {
  const { ctx, host, React, h } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  function NoticeTime({ at }: { at: string }): ReactElement {
    return h("time", { dateTime: at }, new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }));
  }

  function WorkspaceTimeline({ notice, connection }: { notice: Extract<FactoryNotice, { kind: "audit" }>; connection: RelaySnapshot }): ReactElement {
    const [result, setResult] = useState<{ status: string; rows?: FactoryTimelineEntry[] }>({ status: "idle" });
    const reading = useRef<AbortController | null>(null);
    const mounted = useRef(false);
    useEffect(() => {
      mounted.current = true;
      return () => { mounted.current = false; reading.current?.abort(); };
    }, []);
    const current = () => {
      const now = ctx.relay?.snapshot?.();
      return mounted.current && inFactoryCommunity(now) && now.session === connection.session && now.generation === connection.generation;
    };
    async function load() {
      if (reading.current || !current()) return;
      const abort = new AbortController();
      reading.current = abort;
      setResult({ status: "loading" });
      try {
        // The authenticated read can outlast Buzz's five-second fixed-command deadline.
        const output = await runDeckProcess(host, [], {
          processId: "factory-workspace-timeline", input: notice.decision, maxOutputLength: 32768, signal: abort.signal,
        });
        const rows = factoryTimeline(output);
        if (current()) setResult({ status: "ready", rows });
      } catch {
        if (current()) setResult({ status: "error" });
      } finally {
        reading.current = null;
      }
    }
    const rows = result.rows ?? [];
    const decision = rows.find(row => row.kind === "decision" && row.id === notice.decision);
    const event = rows.find(row => row.kind === "event" && decision?.mailboxIds?.includes(row.id) &&
      row.thresholdMinutes !== undefined && Object.hasOwn(row, "lastReceiptAt"));
    const elapsedMinutes = event?.lastReceiptAt ? Math.floor((parseTime(decision?.at) - Date.parse(event.lastReceiptAt)) / 60_000) : null;
    const elapsed = elapsedMinutes === 0 ? "less than a minute" : elapsedMinutes === 1 ? "1 minute" : `${elapsedMinutes} minutes`;
    function history(items: FactoryTimelineEntry[]): ReactElement {
      return h("ol", { className: "factory-history" }, items.map(row => h("li", { key: row.kind + row.id },
        h(NoticeTime, { at: row.at }), row.summary)));
    }
    return h("article", { "data-factory-notice": "audit" },
      h("p", { className: "factory-label" }, "Needs investigation"),
      h("h3", null, "Factory workspace sync is overdue"),
      h("p", null, event
        ? h(React.Fragment, null, event.lastReceiptAt === null ? "No sync receipt had arrived." :
          (elapsedMinutes ?? 0) >= 0 ? `The last receipt arrived ${elapsed} before this alert.` : "The recorded receipt is later than this alert.",
          ` Alert threshold: ${event.thresholdMinutes} minute${event.thresholdMinutes === 1 ? "" : "s"}.`)
        : "The audit raised this alert after the expected sync receipt failed to arrive."),
      h("details", { onToggle: (e: ToggleEvent<HTMLDetailsElement>) => { if (e.currentTarget.open && result.status === "idle") void load(); } },
        h("summary", null, "Inspect timeline"),
        h("div", { className: "factory-detail" },
          h("p", null, "Alert raised ", h(NoticeTime, { at: notice.at })),
          event?.lastReceiptAt && h("p", null, "Last receipt ", h(NoticeTime, { at: event.lastReceiptAt })),
          result.status === "loading" && h("p", { role: "status" }, "Loading workspace sync history…"),
          result.status === "error" && h(React.Fragment, null,
            h("p", { role: "status" }, "Timeline unavailable. Check your Control Panel access and the installed Factory timeline helper."),
            h("button", { type: "button", onClick: load }, "Retry timeline")),
          result.status === "ready" && h(React.Fragment, null,
            !decision && h("p", null, rows.length ? "This decision is outside the returned history." : "No history was returned for this workspace sync."),
            decision && !event && h("p", null, "Receipt timing is unavailable for this decision."),
            rows.length > 0 && history(rows.slice(0, 4)),
            rows.length > 4 && h("details", null, h("summary", null, `Earlier entries (${rows.length - 4})`), history(rows.slice(4)))),
          h("details", null, h("summary", null, "Show recorded identifiers"),
            h("dl", { className: "factory-identifiers" },
              h("dt", null, "Decision"), h("dd", null, "#" + notice.decision),
              h("dt", null, "Entity"), h("dd", null, FACTORY_WORKSPACE),
              h("dt", null, "Audit event"), h("dd", null, "source.silent"))))));
  }

  function FactoryNotice({ message }: { message: ChannelMessage }): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    const notice = parseFactoryNotice(message);
    if (!notice || !inFactoryCommunity(connection)) return h("span", null, message.content);
    const issueLink = (label: string) => h("a", { href: FACTORY_ISSUE_URL + notice.issue, target: "_blank", rel: "noopener noreferrer" }, label);
    if (notice.kind === "audit") return h(WorkspaceTimeline, {
      key: JSON.stringify([connection.scope, connection.generation, message.id]), notice, connection });
    if (notice.kind === "complete") return h("article", { "data-factory-notice": "complete" },
      h("p", null, issueLink(notice.issue), " · Repair complete"),
      notice.reason && h("details", null, h("summary", null, "Details"), h("p", { className: "factory-detail" }, notice.reason)));
    const insufficient = notice.groups.get("insufficient references") ?? [];
    const label: Readonly<Record<string, string>> = { "insufficient references": "Insufficient references", "no floor earned": "No floor earned",
      "floor earned": "Floor earned", "accruing nothing": "Accruing nothing" };
    return h("article", { "data-factory-notice": "weekly" },
      h("h3", null, "Weekly calibration", notice.replay !== null && ` · ${notice.replay.toLocaleString()} decisions replayed`),
      insufficient.length > 0 && h("p", null, insufficient.length === 1 ? "Insufficient references for " + insufficient[0] + "." :
        `${insufficient.length} categories have insufficient references.`),
      !notice.groups.size && h("p", null, "No calibration category has a recorded decision."),
      notice.replayStatus === "orchestrator replay skipped (ledger unreadable)" && h("p", null, "Replay skipped because the decision ledger was unreadable."),
      notice.replayStatus === "no orchestrator decisions in window" && h("p", null, "No Orchestrator decisions in this period."),
      h("details", null, h("summary", null, "Show findings"),
        h("dl", null, Object.keys(label).filter(key => notice.groups.has(key)).map(key => h("div", { key, className: "factory-group" },
          h("dt", null, label[key]), h("dd", null, notice.groups.get(key)?.join(", "))))),
        issueLink("Open report issue " + notice.issue)));
  }

  return FactoryNotice;
}
