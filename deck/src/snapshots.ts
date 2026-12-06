// Reading el-deck's observations: a CLI snapshot envelope, a daemon topic through the Operator bridge (waiting out a cold
// bridge, keeping a delivered observation when only the acknowledgement timed out), and the daemon's runtime status.
import type { Host } from "@buzz/author";
import type { DeckController } from "./controller";
import { TOPICS } from "./topics";
import type { Observation } from "./types";
import { fieldOf } from "./values";

/** A topic's observation and, when the refresh was not acknowledged, the warning shown with it. */
export type TopicSnapshot = { data: Observation; warning: string | null };
/** A failed read that names the runtime problem behind it (the daemon disconnected, or its handshake timed out). */
export type RuntimeError = Error & { runtimeProblem?: string };
/** The runtime problem a failed read names (readTopicSnapshot's RuntimeError); any other failure names none. */
export function runtimeProblemOf(error: unknown): string | undefined {
  const problem = fieldOf(error, "runtimeProblem");
  return typeof problem === "string" ? problem : undefined;
}
/** el-deckd's status: whether it runs, its live connection's readiness or error, and its self-update. */
type DaemonStatus = {
  running?: boolean;
  live?: { ready?: boolean; selfUpdate?: { phase?: string; installedSha?: string; targetSha?: string } | null } | null;
  liveError?: { name?: string; message?: string } | null;
};
/** The daemon's service state and self-update, for the runtime health notice. */
export type RuntimeStatus = { service: string; phase: string | null | undefined; installed: string | null; target: string | null };


/** The snapshot an el-deck CLI read wraps in { data }, or null when it reports none. */
export function parseDeckEnvelope(output: unknown): Observation | null {
  if (typeof output !== "string" || !output.trim()) {
    throw new Error("el-deck is unavailable. No snapshot was returned. Check the connection and try Refresh.");
  }
  let envelope;
  // el-deck's snapshot envelope: its shape is checked below, as it always was.
  try { envelope = JSON.parse(output) as { data?: Observation | null } | null; } catch { throw new Error("el-deck returned an unreadable snapshot."); }
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
    throw new Error("el-deck returned an invalid snapshot envelope.");
  }
  // A successful CLI read can explicitly report that no snapshot is available.
  if (envelope.data === null) return null;
  if (typeof envelope.data !== "object" || Array.isArray(envelope.data)) {
    throw new Error("el-deck returned an invalid snapshot envelope.");
  }
  return envelope.data;
}

/** Read a daemon observation through the long-lived Operator bridge. */
export async function readTopicSnapshot(controller: DeckController, topic: string, isCurrent = () => true): Promise<TopicSnapshot | null> {
  const title = TOPICS.find((item) => item.topic === topic)?.title ?? topic;
  let warning = null;
  try {
    let result;
    try { result = await controller.read("refreshTopic", { topic }, isCurrent); }
    catch (error) {
      if (fieldOf(error, "message") !== "not connected" || !isCurrent()) throw error;
      // A cold bridge can accept stdin before its daemon connection is ready.
      await new Promise<void>((resolve, reject) => {
        let unsubscribe = () => {};
        const timer = setTimeout(() => { unsubscribe(); reject(error); }, 10000);
        const check = () => {
          const state = controller.snapshot();
          if (state.daemonStartupFailed) {
            clearTimeout(timer); unsubscribe(); reject(error);
          } else if (state.aggregate?.connected === true || !isCurrent()) {
            clearTimeout(timer); unsubscribe(); resolve();
          }
        };
        unsubscribe = controller.subscribe(check);
        check();
      });
      if (!isCurrent()) return null;
      result = await controller.read("refreshTopic", { topic }, isCurrent);
    }
    if (!result || !isCurrent()) return null;
  } catch (error) {
    if (!isCurrent()) return null;
    if (fieldOf(error, "message") === "not connected") {
      const timeout = controller.snapshot().daemonHandshakeTimedOut;
      const failure: RuntimeError = new Error(timeout ? "The Operator bridge timed out during the daemon handshake. Refresh to retry."
        : "The Operator runtime could not connect to the local el-deck daemon. Check the runtime status, then refresh.");
      failure.runtimeProblem = timeout ? "handshake-timeout" : "disconnected";
      throw failure;
    }
    const delivered = controller.snapshot().aggregate?.topics?.[topic];
    const generatedAt = delivered?.generatedAt == null ? NaN : new Date(delivered.generatedAt).getTime();
    if (!/^request refresh timed out after \d+ms$/.test(String(fieldOf(error, "message") ?? "")) || !delivered ||
      !Number.isFinite(generatedAt) || (topic === "fleet" && generatedAt < Date.now() - 60000) || generatedAt > Date.now() + 5000) throw error;
    warning = `The refresh acknowledgement timed out. Showing the latest ${title} observation. Check the source time before acting.`;
  }
  const data = controller.snapshot().aggregate?.topics?.[topic];
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`The Operator runtime has no ${title.toLowerCase()} observation. Refresh to check again.`);
  return { data, warning };
}

export function readFleetSnapshot(controller: DeckController, isCurrent?: () => boolean): Promise<TopicSnapshot | null> {
  return readTopicSnapshot(controller, "fleet", isCurrent);
}

export const LAST_DAEMON_READ_KEY = "enrichlayer.operator.last-daemon-read";
export const UPDATE_PHASES: Readonly<Record<string, string>> = {
  current: "Up to date", pending: "Update queued", probing: "Checking release", applying: "Installing update",
  "verification-pending": "Verifying update", "remote-unverified": "Remote release unverified",
  failed: "Update blocked", "rolled-back": "Update rolled back", pinned: "Automatic updates paused",
};
export const BLOCKED_UPDATES = new Set(["failed", "rolled-back", "remote-unverified"]);

export async function readRuntimeStatus(host: Host): Promise<RuntimeStatus | null> {
  // Stock Buzz returns null for missing grants, missing commands, and its host deadline.
  // Only a successful status response can establish that the daemon is stopped.
  try {
    // el-deckd status --json: checked field by field below, as it always was.
    const output = await host.runCommand("daemon-status");
    const status = output === null ? null : JSON.parse(output) as DaemonStatus | null;
    if (typeof status?.running !== "boolean") return null;
    let service = "stopped";
    if (status.running) {
      if (status.live?.ready === true) service = "ready";
      else if (status.liveError?.name === "ConnectTimeoutError" || /handshake timed out/i.test(status.liveError?.message ?? "")) service = "handshake-timeout";
      else service = "unready";
    }
    const update = status.live?.selfUpdate;
    const revision = (value: unknown): string | null => typeof value === "string" && /^[a-f0-9]{40}$/i.test(value) ? value.slice(0, 12) : null;
    const phase = update?.phase;
    return { service, phase: phase !== undefined && Object.hasOwn(UPDATE_PHASES, phase) ? phase : null,
      installed: revision(update?.installedSha), target: revision(update?.targetSha) };
  } catch { return null; }
}

