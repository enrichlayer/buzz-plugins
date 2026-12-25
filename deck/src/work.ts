// Work threads: the agent work the relay reports per thread, readiness routes and the machine readiness record, and the
// Workbench thread links (which channels and messages a session can bind to).
import type { ActivitySnapshot, ChannelDirectory, RelaySession, RouteParams } from "./host";
import type { HostChannel, HostEvent } from "./standard/host";
import type { SetupHealthSnapshot, WorkbenchSnapshot } from "./types";
import { isOneOf, list } from "./standard/json";
import { isEventId, number, text } from "./values";

/** The latest state of one agent's work in one thread. */
export type WorkConversation = { key: string; channelId: string; threadId: string; agent: string; state: string; at: number; tool: string | null };

export const WORK_DETAILS_TARGET = "enrichlayer.coding:work-details";
// The activity service already scopes work to the viewer and accessible channels.
// Keep the exact source root. A flat chat and a synthetic wake have no thread.
export function workConversations(snapshot: ActivitySnapshot | null | undefined): WorkConversation[] {
  const byThread = new Map<string, WorkConversation>();
  const localRequests = new Set<string>();
  function add(channelId: string | null, threadId: string | null | undefined, agent: string, state: string, at: number, tool: string | null): void {
    if (!channelId || !isEventId(threadId) || !agent || !Number.isFinite(at)) return;
    const key = JSON.stringify([channelId, threadId, agent]);
    if (byThread.has(key) && (byThread.get(key)?.at ?? NaN) >= at) return;
    byThread.set(key, { key, channelId, threadId, agent, state, at, tool });
  }
  for (const work of list(snapshot?.local)) {
    const root = work.sourceRootId === undefined && work.thread && !work.syntheticMessage ? work.threadRootId : work.sourceRootId;
    if (root) localRequests.add(JSON.stringify([work.channelId, work.agent, work.messageId, root]));
    add(work.channelId, root, work.agent, work.state, work.startedAt, work.state === "working" ? text(work.step?.tool, 80) : null);
  }
  for (const turn of list(snapshot?.turns)) {
    if (turn.ambiguous || !turn.channelId) continue;
    for (const request of list(turn.requests)) {
      // The local runner knows the outcome of its own request in more detail.
      if (localRequests.has(JSON.stringify([turn.channelId, turn.agent, request.messageId, request.threadRootId]))) continue;
      const state = turn.state === "working" && snapshot?.status !== "listening" ? "unknown" : turn.state;
      add(turn.channelId, request.threadRootId, turn.agent, state, turn.timestamp, null);
    }
  }
  return [...byThread.values()].sort((a, b) => b.at - a.at);
}
/** The views a link can open. */
const LINKED_TOPICS = ["setup-health", "setup-wizard", "task-dashboards", "decision-inbox", "fleet", "factory-workspaces"];
/** Whether route data opens one of those views: Setup health with a finding, or Task dashboards with a dashboard. */
export function operatorRoute(params: RouteParams | null | undefined): params is RouteParams {
  if (!params || !isOneOf(LINKED_TOPICS, params.topic)) return false;
  return Object.keys(params).every(key => key === "topic" || key === "finding" || key === "dashboard") &&
    (params.dashboard === undefined || (params.topic === "task-dashboards" && typeof params.dashboard === "string" && /^[a-z0-9][a-z0-9-]{0,127}$/.test(params.dashboard))) &&
    (params.finding === undefined || (params.topic === "setup-health" && typeof params.finding === "string" && /^[\w.-]{1,200}$/.test(params.finding)));
}

/** Records this machine's setup readiness, from a Setup health observation, for EL Hub's readiness view. */
export function rememberMachineReadiness(data: SetupHealthSnapshot | null | undefined, scope: string | undefined): void {
  if (!scope || !data?.generatedAt) return;
  const checkedAt = new Date(data.generatedAt).getTime();
  if (!Number.isFinite(checkedAt) || checkedAt <= 0 || checkedAt > Date.now() + 5000) return;
  const findings = list(data.findings);
  const blocking = findings.find(item => item?.severity === "broken") ?? findings.find(item => item?.severity === "degraded");
  const complete = data.available === true && findings.length > 0 && findings.every(item => item?.severity === "ok");
  const state = blocking ? "attention" : complete ? "ready" : "unavailable";
  const checkId = typeof blocking?.id === "string" && /^[\w.-]{1,200}$/.test(blocking.id) ? blocking.id : undefined;
  const affected = findings.filter(item => ["broken", "degraded"].includes(item?.severity)).length;
  const summary = blocking ? `${checkId ? checkId.replaceAll("-", " ") + " · " : ""}${affected} setup ${affected === 1 ? "check needs" : "checks need"} attention` :
    complete ? "All observed setup checks passed" : "Machine checks are incomplete";
  try {
    window.sessionStorage.setItem(`el.readiness.v1:machine:${scope}`, JSON.stringify({ state, summary, checkedAt, checkId }));
    window.dispatchEvent(new window.Event("el-readiness-changed"));
  } catch { /* The source check remains usable when storage is unavailable. */ }
}

/** The Workbench session id of a link not yet bound to a thread, or null. */
export function unboundWorkbenchId(params: RouteParams | null | undefined): string | null {
  if (!params || Object.keys(params).length !== 1 || typeof params.sessionId !== "string") return null;
  return /^(?:[0-9a-f]{64}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.test(params.sessionId) ? params.sessionId : null;
}
/** Whether a channel can hold a Workbench thread: a joined, settled stream or forum. */
export function isWorkbenchChannel(row: HostChannel | null | undefined): boolean {
  return Boolean(row?.id && row.name && row.viewerMembership?.joined !== false &&
    !row.hidden && !row.cached && !row.archived && !row.pending && !row.metadataPending && !row.huddle &&
    ["stream", "forum"].includes(row.channelType ?? "stream"));
}
export function joinedWorkbenchChannels(directory: ChannelDirectory | null | undefined): HostChannel[] {
  if (!directory || (directory.status && directory.status !== "ready")) return [];
  return list(directory.channels).filter(isWorkbenchChannel);
}
/** Whether the viewer is in a Workbench channel: true or false once known, null while the roster is not. */
export function workbenchMembership(channels: RelaySession["channels"], id: string): boolean | null {
  const roster = channels?.list?.();
  if (!roster || (roster.status && roster.status !== "ready")) return null;
  const listed = list(roster.channels).find(row => row.id === id);
  if (listed) return isWorkbenchChannel(listed);
  if (roster.coverage !== "partial") return false;
  const exact: HostChannel | undefined = channels.get?.(id);
  if (!exact || exact.cached || exact.metadataPending || exact.pending) return null;
  return exact.id === id && exact.viewerMembership?.joined === true && isWorkbenchChannel(exact);
}
/** Whether an event is a top-level message of the channel that a Workbench thread can bind to. */
export function nativeWorkbenchRoot(event: HostEvent | null | undefined, channelId: string): boolean {
  if (!event || ![9, 40002, 40008].includes(event.kind) || !/^[0-9a-f]{64}$/.test(event.id) ||
    event.pending || (event.delivery && !["seen", "accepted"].includes(event.delivery)) || !Array.isArray(event.tags)) return false;
  const channels = event.tags.filter(t => t[0] === "h");
  return channels.length === 1 && channels[0][1] === channelId && !event.threadRootId && !event.replyParentId && event.audience !== "agents" &&
    !event.tags.some(t => (t[0] === "audience" && t[1] === "agents") || (t[0] === "e" && ["root", "reply"].includes(t[3])));
}
/** A work-thread link's channel, thread and message, or null when it is not one. */
export function workbenchRoute(params: RouteParams | null | undefined): { channelId: string; threadId?: string; messageId?: string } | null {
  if (!params || params.sessionId !== undefined || typeof params.channelId !== "string" || !params.channelId.trim() || params.channelId.length > 256 ||
    (params.threadId !== undefined && (typeof params.threadId !== "string" || !/^[a-f0-9]{64}$/i.test(params.threadId))) ||
    (params.messageId !== undefined && (!params.threadId || typeof params.messageId !== "string" || !/^[a-f0-9]{64}$/i.test(params.messageId)))) return null;
  if (params.communityOrigin !== undefined) {
    try {
      const origin = new URL(params.communityOrigin);
      if (origin.protocol !== "https:" || origin.origin !== params.communityOrigin || !params.threadId ||
        !/^[A-Za-z0-9._:-]{1,128}$/.test(params.channelId)) return null;
    } catch { return null; }
  }
  return { channelId: params.channelId, ...(params.threadId && { threadId: params.threadId.toLowerCase() }),
    ...(params.messageId && { messageId: params.messageId.toLowerCase() }) };
}
/** Whether the Workbench inventory lists every session it counts. */
export function completeWorkbenchList(data: WorkbenchSnapshot, count: number): boolean {
  return data.sessions.length === count && (number(data.total) === null || data.total === count);
}
