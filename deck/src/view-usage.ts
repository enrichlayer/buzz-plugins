// The Usage & limits view: the canonical capacity contract (accounts, upcoming resets, the reset calendar), or the
// legacy usage projection with its provider sessions.
import type { ReactElement } from "react";
import type { FieldInputEvent } from "./elements";
import type { DeckParts } from "./parts";
import { stateLabel } from "./parts";
import type { DeckRuntime } from "./runtime";
import { calendarDays, dayKey, formatTime, parseTime, relativeTime, resetCountdown, shiftDay } from "./time";
import type { CapacityContract, UsageSnapshot, UsageWindowView } from "./types";
import type { CapacityAccount, CapacityWindow, UsageAccount } from "./usage";
import { capacityProjection, usageAccounts } from "./usage";
import { isFiniteNumber } from "./standard/json";
import { formatNumber, number, truthy } from "./values";
import type { Feedback, Operation } from "./view-types";

// Only fresh, account-wide measurements can establish usable account capacity.
/** Which group a capacity account is counted in. */
type CapacityBucket = "capacity" | "limit" | "other";
/** A capacity account with its limiting window and where it is counted. */
type CapacityReading = ReturnType<typeof capacityReading>;
/** The Usage view's capacity section: the contract, who may see which accounts, and the sign-in operation. */
type CapacityProps = {
  value: CapacityContract | null | undefined;
  access: { mode?: string; canSignIn?: boolean } | null | undefined;
  operation: Operation | null;
  onSignIn: () => void;
  feedback: Feedback;
};
function capacityReading(account: CapacityAccount, now: number) {
  const lastRead = parseTime(account.lastSuccessAt);
  const hasReading = Number.isFinite(lastRead);
  const stale = account.stale || account.status === "stale" || (hasReading && now - lastRead > 7200000);
  const accountWindows = account.windows.filter((window) => window.scope === "account" && !window.model);
  const ended = (window: CapacityWindow) => window.resetsAt && Date.parse(window.resetsAt) <= now;
  const current = accountWindows.filter((window): window is CapacityWindow & { usedPercent: number } => window.usedPercent !== null && !ended(window));
  const limiting = current.reduce<(CapacityWindow & { usedPercent: number }) | null>((highest, next) => !highest || next.usedPercent > highest.usedPercent ? next : highest, null);
  const reporting = ["reporting", "available", "ok", "ready"].includes(account.status);
  const providerLimit = ["quota-exhausted", "credits-exhausted", "rate-limited"].includes(account.status);
  const elapsed = accountWindows.some(ended);
  let bucket: CapacityBucket = "other";
  if (!stale) {
    if (providerLimit || (reporting && hasReading && limiting?.usedPercent === 100)) bucket = "limit";
    else if (reporting && hasReading && current.length && current.length === accountWindows.length) bucket = "capacity";
  }
  return { account, limiting, bucket, stale, elapsed, providerLimit, hasReading, reporting };
}

const capacityBuckets: readonly { key: CapacityBucket; label: string; action: string }[] = [
  { key: "capacity", label: "With capacity", action: "Filter to accounts with capacity" },
  { key: "limit", label: "At limit", action: "Filter to accounts at limit" },
  { key: "other", label: "Other readings", action: "Filter to other account readings" },
];
const remainingLabel = (window: { usedPercent: number }) => `${Number((100 - window.usedPercent).toFixed(1))}% left`;

/** The Usage view's props: the usage topic, the connect and sign-in operations. */
type UsageProps = { data: UsageSnapshot; operation: Operation | null; onConnect: (account: UsageAccount) => void; onSignIn: () => void; feedback: Feedback };

/** The Usage view, drawn with the runtime's React and the shared parts. */
export function createUsageView(rt: DeckRuntime, ui: DeckParts) {
  const { React, h } = rt;
  const { Distribution, ProgressBar } = rt.charts;
  const { useEffect, useMemo, useRef, useState } = React;
  const { Status, Notice, Filter } = ui;
  function Window({ window }: { window: UsageWindowView }): ReactElement {
    const percent = number(window.usedPercent);
    return h("div", { className: "el-deck-window" },
      h("span", null, window.label),
      percent === null ? h("span", { className: "el-deck-meta" }, "No measurement") : h("progress", { max: 100, value: Math.max(0, Math.min(100, percent)), "data-risk": percent >= 80 ? "high" : "normal", "aria-label": `${window.label} used` }),
      h("span", { className: "el-deck-meta" }, percent === null ? "—" : `${percent.toFixed(percent % 1 ? 1 : 0)}%${window.resetsAt ? ` · resets ${formatTime(window.resetsAt)}` : ""}`));
  }

  function Account({ account, operation, onConnect }: { account: UsageAccount; operation: Operation | null; onConnect: (account: UsageAccount) => void }): ReactElement {
    const connectable = account.state === "auth-required" || account.state === "auth-expired";
    return h("article", { className: "el-deck-account", "data-state": account.state },
      h("div", { className: "el-deck-account-head" },
        h("div", null, h("strong", null, account.label), h("div", { className: "el-deck-meta" }, `${account.provider}${account.plan ? ` · ${account.plan}` : ""}`)),
        h(Status, { label: account.state.replaceAll("-", " "), tone: account.state === "available" ? "positive" : "warning" })),
      account.detail ? h("p", { className: "el-deck-meta" }, account.detail) : null,
      account.windows.map((window) => h(Window, { key: window.id, window })),
      account.creditBalances.map((balance) => h("p", { key: balance.currency },
        h("strong", null, `${balance.total} ${balance.currency}`),
        h("span", { className: "el-deck-meta" }, ` credit balance${balance.granted ? ` · ${balance.granted} granted` : ""}${balance.purchased ? ` · ${balance.purchased} purchased` : ""}`))),
      account.resetCredits ? h("div", null, h("p", null, `${formatNumber(account.resetCredits.available)} reset credits`),
        account.resetCredits.history.map((event) => h("div", { key: event.id, className: "el-deck-meta" }, `${event.summary}${event.usedAt ? ` · ${formatTime(event.usedAt)}` : ""}`))) : null,
      account.ledger ? h("div", null,
        h("strong", null, "Pi ledger"),
        h("p", { className: "el-deck-meta" }, `Today: ${formatNumber(account.ledger.today.calls)} calls · ${formatNumber(account.ledger.today.ctx)} context · ${formatNumber(account.ledger.today.output)} output tokens`),
        h("p", { className: "el-deck-meta" }, `7 days: ${formatNumber(account.ledger.d7.calls)} calls · ${formatNumber(account.ledger.d7.ctx)} context · ${formatNumber(account.ledger.d7.output)} output tokens`),
        account.ledger.exhausted ? h("p", { role: "alert" }, `Quota exhausted ${formatTime(account.ledger.exhausted.at)} · ${account.ledger.exhausted.trigger ?? "provider refusal"}`) : null,
        account.ledger.lastAt ? h("p", { className: "el-deck-meta" }, `Last activity ${formatTime(account.ledger.lastAt)}`) : null) : null,
      !account.windows.length && !account.creditBalances.length && !account.ledger ? h("p", { className: "el-deck-meta" }, "No usage measurement is available for this account.") : null,
      connectable ? h("div", { className: "el-deck-row-actions" }, h("button", {
        type: "button", disabled: operation?.busy,
        onClick: () => onConnect(account),
      }, operation?.busy && operation.id === account.id ? "Connecting…" : "Connect account")) : null,
      null);
  }

  function capacityArrow(disclosure = false) {
    return h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
      strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
      className: disclosure ? "el-cap-chevron" : "el-cap-link-arrow" },
      h("path", { d: disclosure ? "m9 5 7 7-7 7" : "M4 12h16m-7-7 7 7-7 7" }));
  }

  function CapacityAccount({ reading, now }: { reading: CapacityReading; now: number }): ReactElement {
    const { account, limiting, bucket, stale, elapsed, providerLimit, hasReading, reporting } = reading;
    const showMeasurement = limiting && bucket !== "other" && !providerLimit;
    const reason = stale ? "Stale reading" : !reporting ? stateLabel(account.status)
      : elapsed ? "Awaiting reading" : account.creditBalances.length ? "Credit balance"
      : !hasReading ? "No reading" : limiting ? "Partial reading" : "Quota unknown";
    const provider = stateLabel(account.provider);
    const identity = [!account.label.toLowerCase().includes(account.provider.toLowerCase()) ? provider : null, account.email || "Email unavailable"].filter(Boolean).join(" · ");
    return h("details", { className: "el-cap-account", "data-capacity": bucket },
      h("summary", null,
        h("span", { className: "el-cap-identity" }, h("strong", null, account.label), h("small", null, identity)),
        h("span", { className: "el-cap-reading" },
          h("strong", null, showMeasurement ? remainingLabel(limiting) : reason),
          showMeasurement ? h("span", { className: "el-cap-row-bar", "aria-hidden": true },
            h(ProgressBar, { value: 100 - limiting.usedPercent, label: null, className: "el-chart-progress" })) : null,
          h("small", null, showMeasurement ? limiting.label : bucket === "limit" ? "Provider limit" : "Account reading")),
        h("span", { className: "el-cap-reset", title: limiting?.resetsAt ? formatTime(limiting.resetsAt) : undefined },
          limiting?.resetsAt ? resetCountdown(limiting.resetsAt, now) : "Reset time unknown"),
        capacityArrow(true)),
      h("div", { className: "el-cap-detail" },
        h("p", { className: "el-deck-meta" }, [provider, account.plan, stateLabel(account.status),
          account.lastSuccessAt ? `${stale ? "Stale · last known reading" : "Last reading"} ${relativeTime(account.lastSuccessAt, now)}` : "No usage reading yet"].filter(Boolean).join(" · ")),
        account.windows.map((window) => h("div", { key: window.id, className: "el-cap-window" },
          h("span", null, window.label, h("small", null, window.model || (window.scope === "account" ? "Shared account quota" : "Scope unknown"))),
          window.usedPercent === null ? h("span", { className: "el-deck-meta" }, "Remaining unknown") : h("div", { className: "el-cap-measure" },
            h("progress", { max: 100, value: 100 - window.usedPercent, "aria-label": `${account.label} ${window.label} remaining` }), h("span", null, remainingLabel(window))),
          h("span", { className: "el-deck-meta", title: window.resetsAt ? formatTime(window.resetsAt) : undefined }, resetCountdown(window.resetsAt, now)))),
        account.creditBalances.map((balance) => h("p", { key: balance.currency },
          h("strong", null, balance.total === null ? `Unknown ${balance.currency} credit balance` : `${balance.total} ${balance.currency} credit balance`),
          h("span", { className: "el-deck-meta" }, `${balance.granted !== null ? ` · ${balance.granted} granted` : ""}${balance.purchased !== null ? ` · ${balance.purchased} purchased` : ""}`))),
        account.resetCredits ? h("div", null,
          h("p", null, account.resetCredits.available === null ? "Reset credits unknown" : `${account.resetCredits.available} reset credits`),
          account.resetCredits.history.map((event) => h("p", { key: event.id, className: "el-deck-meta" }, event.summary, event.usedAt ? ` · ${formatTime(event.usedAt)}` : ""))) : null));
  }

  function Capacity({ value, access, operation, onSignIn, feedback }: CapacityProps): ReactElement {
    const capacity = useMemo(() => access?.mode === "unavailable" ? null : capacityProjection(value), [value, access?.mode]);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(() => new Date());
    const [filterBucket, setFilterBucket] = useState<CapacityBucket | null>(null);
    const [now, setNow] = useState(Date.now);
    const calendarHeading = useRef<HTMLHeadingElement>(null);
    const accountsId = React.useId();
    useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
    const interactive = access?.mode === "interactive" && capacity !== null;
    const scopeLabel = interactive ? "Your private and shared accounts" : access?.mode === "shared" && capacity ? "Shared accounts" : capacity ? "Account scope not reported" : "Account access unavailable";
    const signIn = access?.canSignIn === true ? h("button", { type: "button", disabled: operation?.busy, onClick: onSignIn },
      operation?.busy && operation.id === "capacity-login" ? "Signing in…" : interactive ? "Sign in again" : "Sign in to view your accounts") : null;
    if (!capacity) return h(React.Fragment, null,
      h(Notice, { title: scopeLabel, tone: "warning" },
        h("p", null, access?.canSignIn === true
          ? "Model capacity is unavailable. Sign in to restore access, or refresh to retry the read."
          : "Model capacity is unavailable. Refresh to retry the Control Panel connection."),
        signIn),
      feedback?.("capacity-login"));

    const readings = capacity.accounts.map((account) => capacityReading(account, now));
    const counts = Object.fromEntries(capacityBuckets.map(({ key }) => [key, readings.filter((row) => row.bucket === key).length]));
    const queryText = query.trim().toLowerCase();
    const bucketOrder = { capacity: 0, limit: 1, other: 2 };
    const nextReset = (row: CapacityReading) => parseTime(row.limiting?.resetsAt) || Number.MAX_SAFE_INTEGER;
    const accounts = readings.filter(({ account, bucket }) => (!filterBucket || filterBucket === bucket) &&
      `${account.label} ${account.email || ""} ${account.provider} ${account.plan || ""} ${account.status}`.toLowerCase().includes(queryText))
      .sort((a, b) => {
        if (a.bucket !== b.bucket) return bucketOrder[a.bucket] - bucketOrder[b.bucket];
        if (a.bucket === "capacity") return (a.limiting?.usedPercent ?? 0) - (b.limiting?.usedPercent ?? 0);
        return a.bucket === "limit" ? nextReset(a) - nextReset(b) : 0;
      });
    const averages = queryText || filterBucket ? [] : capacity.averages.filter((row) => Date.parse(row.validUntil) > now);
    const accountById = new Map(accounts.map((row) => [row.account.id, row]));
    const events = capacity.resetEvents.filter((event) => accountById.has(event.accountId));
    const upcoming = events.filter((event) => Date.parse(event.resetsAt) > now && !event.stale && !accountById.get(event.accountId)?.stale)
      .sort((a, b) => Date.parse(a.resetsAt) - Date.parse(b.resetsAt)).slice(0, 3);
    const days = calendarDays(selected);
    const weekKeys = new Set(days.week.map(dayKey));
    const weekEvents = events.filter((event) => weekKeys.has(dayKey(new Date(event.resetsAt))));
    const choose = (date: Date) => setSelected(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12));
    const dateButton = (date: Date, prefix: string) => {
      const key = dayKey(date), count = events.filter((event) => dayKey(new Date(event.resetsAt)) === key).length;
      const resets = `${count} ${count === 1 ? "reset" : "resets"}`;
      return h("button", { key, type: "button", "data-date": `${prefix}-${key}`, "data-outside": date.getMonth() !== selected.getMonth(),
        "aria-label": `${date.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}, ${count ? resets : "no known resets"}`,
        "aria-pressed": key === dayKey(selected), tabIndex: key === dayKey(selected) ? 0 : -1, onClick: () => choose(date),
        onKeyDown: (event) => {
          const offsets: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
          if (!(event.key in offsets)) return;
          event.preventDefault(); const next = shiftDay(date, offsets[event.key]); choose(next);
          const section = event.currentTarget.closest("section");
          setTimeout(() => section?.querySelector<HTMLElement>(`[data-date="${prefix}-${dayKey(next)}"]`)?.focus(), 0);
        },
      }, date.getDate(), count ? h("small", { "aria-hidden": true }, resets) : null);
    };
    return h("div", { className: "el-capacity" },
      capacity.rolloutPending ? h(Notice, { title: "Account monitoring is being prepared" }, "Control Panel has not published readings yet.") : null,
      capacity.accounts.length ? h("div", { className: "el-cap-overview" },
        h("section", { "aria-label": "Account capacity" },
          h("h2", { "data-el-section-title": "" }, "Account capacity"),
          h("div", { className: "el-cap-counts" }, capacityBuckets.filter(({ key }) => key !== "other" || counts.other || filterBucket === key).map(({ key, label, action }) =>
            h("button", { key, type: "button", "data-capacity": key, "aria-label": action, "aria-controls": accountsId, "aria-description": `${counts[key]} ${counts[key] === 1 ? "account" : "accounts"}`, "aria-pressed": filterBucket === key,
              onClick: () => setFilterBucket((current) => current === key ? null : key) },
              h("strong", null, counts[key]), h("span", null, label)))),
          h(Distribution, { compact: true, title: "Account capacity", entries: capacityBuckets.map(({ key, label }) => ({
            label, value: counts[key], tone: { capacity: "primary", limit: "danger", other: "neutral" }[key],
          })) })),
        h("section", { className: "el-cap-upcoming", "aria-label": "Upcoming resets" }, h("h2", { "data-el-section-title": "" }, "Upcoming resets"),
          upcoming.length ? h("ol", null, upcoming.map((event) => {
            const name = accountById.get(event.accountId)?.account.label;
            return h("li", { key: event.id }, h("button", { type: "button", title: formatTime(event.resetsAt),
              "aria-label": `Show ${name} ${event.label} reset in calendar`,
              onClick: () => { choose(new Date(event.resetsAt)); calendarHeading.current?.focus(); } },
              h("span", { className: "el-cap-event-time" }, resetCountdown(event.resetsAt, now).replace(/^Resets in /, "")),
              h("span", { className: "el-cap-event-name" }, name, h("small", null, event.label)),
              capacityArrow()));
          })) : h("p", { className: "el-deck-meta" }, "No upcoming resets reported for these accounts."))) : null,
      h("section", { id: accountsId, className: "el-cap-inventory", "aria-label": "Accounts" },
        h("div", { className: "el-cap-list-head" },
          h("div", null, h("h2", { "data-el-section-title": "" }, "Accounts"), h("span", { className: "el-cap-total", role: "status" },
            filterBucket || queryText ? `${accounts.length} of ${capacity.accounts.length}` : capacity.accounts.length),
            filterBucket || queryText ? h("button", { className: "el-cap-clear", type: "button", onClick: () => { setFilterBucket(null); setQuery(""); } }, "Clear filters") : null),
          h(Filter, { value: query, onChange: setQuery, label: "Filter usage accounts", placeholder: "Name, email, provider or status" })),
        accounts.length ? h("div", { className: "el-cap-columns", "aria-hidden": true }, h("span", null, "Account"), h("span", null, "Remaining quota"), h("span", null, "Window reset")) : null,
        accounts.map((reading) => h(CapacityAccount, { key: reading.account.id, reading, now })),
        accounts.length ? null : h("p", { role: "status" }, capacity.accounts.length ? "No accounts match this filter." : "No accounts are available.")),
      h("details", { className: "el-cap-scope" }, h("summary", null, scopeLabel),
        !interactive ? h("p", { className: "el-deck-meta" }, access?.canSignIn === true
          ? "Private accounts require your browser sign-in." : "Private accounts require your browser sign-in in Control Panel.") : null,
        h("div", { className: "el-deck-row-actions" }, signIn, h("a", { href: "https://cp.enrichlayer.com/model-capacity", target: "_blank", rel: "noreferrer" }, "Manage registration in Control Panel"))),
      feedback?.("capacity-login"),
      averages.length ? h("section", { className: "el-deck-section", "aria-label": "Comparable account averages" },
        h("h2", { "data-el-section-title": "" }, "Comparable account averages"),
        h("p", { className: "el-deck-meta" }, "Average remaining quota across comparable accounts, as reported by Control Panel. Limits are per account."),
        averages.map((row) => h("div", { key: row.id, className: "el-deck-window" },
          h("span", null, `${row.provider} · ${row.plan} · ${row.label}`),
          h("progress", { max: 100, value: row.remainingPercent, "aria-label": `${row.provider} ${row.plan} ${row.label} average remaining` }),
          h("span", { className: "el-deck-meta" }, `${Number(row.remainingPercent.toFixed(1))}% left · ${row.sampleSize} accounts`)))) : null,
      !events.length ? h("section", { className: "el-deck-section", "aria-label": "Reset calendar" },
        h("h2", { "data-el-section-title": "" }, "Reset calendar"), h("p", { className: "el-deck-meta" }, "No reset times are available for these accounts."))
      : h("section", { className: "el-deck-section", "aria-label": "Reset calendar" }, h("h2", { ref: calendarHeading, tabIndex: -1, "data-el-section-title": "" }, "Reset calendar"),
        h("p", { className: "el-deck-meta", "aria-live": "polite" }, `${days.week[0].toLocaleDateString()} – ${days.week[6].toLocaleDateString()} · ${Intl.DateTimeFormat().resolvedOptions().timeZone} · Selected ${selected.toLocaleDateString()}`),
        h("div", { className: "el-deck-toolbar" }, h("button", { onClick: () => choose(shiftDay(selected, -7)) }, "Previous week"), h("button", { onClick: () => choose(new Date()) }, "Today"), h("button", { onClick: () => choose(shiftDay(selected, 7)) }, "Next week")),
        h("div", { className: "el-capacity-calendar" }, h("div", null,
          h("div", { className: "el-deck-toolbar" }, h("button", { "aria-label": "Previous month", onClick: () => choose(new Date(selected.getFullYear(), selected.getMonth() - 1, 1, 12)) }, "Previous"),
            h("strong", { "aria-live": "polite" }, selected.toLocaleDateString(undefined, { month: "long", year: "numeric" })),
            h("button", { "aria-label": "Next month", onClick: () => choose(new Date(selected.getFullYear(), selected.getMonth() + 1, 1, 12)) }, "Next")),
          h("div", { className: "el-capacity-weekdays", "aria-hidden": true }, ["M", "T", "W", "T", "F", "S", "S"].map((day, index) => h("span", { key: index }, day))),
          h("div", { className: "el-capacity-days", "aria-label": "Monthly minimap" }, days.month.map((date) => dateButton(date, "month"))),
          h("h3", null, "Selected week"), h("div", { className: "el-capacity-days", "aria-label": "Weekly minimap" }, days.week.map((date) => dateButton(date, "week")))),
          h("div", { "aria-live": "polite" }, h("h3", null, `${days.week[0].toLocaleDateString()} – ${days.week[6].toLocaleDateString()}`),
            weekEvents.length ? h("ol", { className: "el-capacity-events" }, weekEvents.map((event) => {
              const reading = accountById.get(event.accountId);
              if (!reading) return null;
              const { account, stale } = reading;
              return h("li", { key: event.id, "data-selected": dayKey(new Date(event.resetsAt)) === dayKey(selected) },
                h("strong", null, `${account.label} · ${event.label}`),
                h("div", null, h("time", { dateTime: event.resetsAt, title: event.resetsAt }, formatTime(event.resetsAt))),
                h("div", { className: "el-deck-meta" }, account.email || "Email unavailable"),
                h("div", { className: "el-deck-meta" }, `${account.provider} · ${event.model || (event.scope === "account" ? "Shared account quota" : "Scope unknown")}`),
                h("div", { className: "el-deck-meta" }, resetCountdown(event.resetsAt, now), event.stale || stale ? " · Stale observation" : ""));
            })) : h("p", { role: "status" }, "No known resets in this week. Unknown reset times are not predicted.")))));
  }
  function Usage(props: UsageProps): ReactElement {
    return Object.prototype.hasOwnProperty.call(props.data, "capacity") ? h(Capacity, { value: props.data.capacity, access: props.data.capacityAccess, operation: props.operation, onSignIn: props.onSignIn, feedback: props.feedback }) : h(LegacyUsage, props);
  }

  function LegacyUsage({ data, operation, onConnect, feedback }: UsageProps): ReactElement {
    const [filter, setFilter] = useState("");
    const accounts = useMemo(() => usageAccounts(data), [data]);
    const peakUse = (account: UsageAccount) => Math.max(-1, ...account.windows.map((window) => window.usedPercent ?? -1));
    const visible = accounts.filter((account) => `${account.label} ${account.id} ${account.provider} ${account.state}`.toLowerCase().includes(filter.trim().toLowerCase()))
      .sort((a, b) => Number(a.state === "available") - Number(b.state === "available") || peakUse(b) - peakUse(a));
    const registry = data.accountRegistry;
    const claude = data.claude;
    const codex = data.codex?.usage;
    const pi = data.pi?.usage;
    return h(React.Fragment, null,
      registry?.state && registry.state !== "available" ? h("p", { role: "alert", className: "el-deck-error" }, `Account registry: ${registry.state}${registry.detail ? ` · ${registry.detail}` : ""}`) : null,
      data.usageAuthority === "control-panel" ? h("p", { className: "el-deck-meta", role: "status" }, "Canonical Control Panel observations · no provider scan is triggered by this view.") : null,
      h("div", { className: "el-deck-summary" },
        h("div", { className: "el-deck-metric" }, h("span", null, "Accounts"), h("strong", null, accounts.length)),
        h("div", { className: "el-deck-metric" }, h("span", null, "Available"), h("strong", null, accounts.filter((account) => account.state === "available").length)),
        h("div", { className: "el-deck-metric" }, h("span", null, "Needs attention"), h("strong", null, accounts.filter((account) => account.state !== "available").length))),
      h("div", { className: "el-deck-toolbar" }, h("input", { type: "search", "aria-label": "Filter usage accounts", placeholder: "Filter accounts, providers or states…", value: filter, onInput: (event: FieldInputEvent<HTMLInputElement>) => setFilter(event.target.value) })),
      h("h2", null, "Accounts and limits"),
      visible.length ? h("div", { className: "el-deck-accounts" }, visible.map((account) => h(Account, { key: account.id, account, operation, onConnect }))) : h("p", { role: "status" }, accounts.length ? "No accounts match this filter." : "No account usage is available."),
      feedback?.("*"),
      h("details", null, h("summary", null, "Provider session totals"),
      claude ? h("section", { "aria-label": "Claude subscription limits" }, h("h2", null, `Claude subscription${claude.plan ? ` · ${claude.plan}` : ""}`),
        claude.available ? [claude.fiveHour, claude.weekly, claude.weeklyOpus, claude.weeklySonnet].filter(truthy).map((window, index) => h(Window, { key: index, window: { ...window, id: String(index), label: window.label ?? ["Five hours", "Weekly", "Weekly Opus", "Weekly Sonnet"][index] } })) : h("p", { className: "el-deck-meta" }, "Claude subscription usage is unavailable; this is not zero usage.")) : null,
      codex ? h("section", { "aria-label": "Codex session usage" }, h("h2", null, `Codex session${codex.planType ? ` · ${codex.planType}` : ""}`),
        h("p", null, `${formatNumber(codex.total?.totalTokens)} total tokens · ${formatNumber(codex.total?.outputTokens)} output`),
        codex.primary ? h(Window, { window: { ...codex.primary, label: "Primary rate limit" } }) : null,
        codex.secondary ? h(Window, { window: { ...codex.secondary, label: "Secondary rate limit" } }) : null) : null,
      pi ? h("section", { "aria-label": "Pi session usage" }, h("h2", null, "Pi sessions"),
        h("p", null, `${formatNumber(pi.totalTokens)} tokens · ${formatNumber(pi.input)} input · ${formatNumber(pi.output)} output`),
        h("p", { className: "el-deck-meta" }, `${!isFiniteNumber(pi.estimatedCost) ? "—" : new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(pi.estimatedCost)} estimated provider cost · not subscription quota · ${formatNumber(pi.sessionCount)} sessions`)) : null));
  }

  return { Usage };
}
