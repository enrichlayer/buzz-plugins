// The el-deck sidecars and processes: the long-lived Operator bridges (operator-agent for the headless daemon's reads and
// dispatch, deck-agent for the legacy actions), one action at a time over their line protocol, and bounded one-shot
// el-deck commands.
import type { Host } from "@buzz/author";
import type { DeckState, Observation } from "./types";
import { isOneOf } from "./standard/json";
import { text } from "./values";

/** A process host.spawn started (Buzz names it HostProcess; the SDK does not export the name). */
export type HostProcess = Awaited<ReturnType<NonNullable<Host["spawn"]>>>;
/** Whether this Buzz can start the processes the manifest declares (host.spawn, desktop only). */
const canSpawn = (host: Host): host is Host & Required<Pick<Host, "spawn">> => Boolean(host.spawn);
/** A frame of the sidecar's line protocol: a state update, an action's progress or result, readiness or a fatal error. */
export type SidecarFrame = Readonly<{
  t?: string;
  id?: string;
  ok?: boolean;
  error?: string;
  message?: string;
  /** A state frame's DeckState, a result's data, an onboarding progress line ({ message }). */
  data?: FrameData;
}>;
/** A frame's data: a JSON object read field by field where it is used (the standalone daemon answers catalogDetail
 * with the manual's Markdown text, which createDeckController turns into a manual). */
export type FrameData = DeckState & Observation;
/** An action's failure, with the frame that reported it. */
export type SidecarError = Error & { frame?: SidecarFrame };
/** An action's fields beside its name (a topic, an issue, a project...). */
export type ActionPayload = Readonly<{ topic?: string; [field: string]: unknown }>;
/** Receives an action's progress lines. */
export type LineListener = (line: string) => void;
/** The action that holds a sidecar: its request id, name and topic, where its progress goes, how it ends. */
type ActiveAction = {
  id: string;
  action: string;
  topic: string | undefined;
  onLine: LineListener;
  resolve: (frame: SidecarFrame) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};
/** One sidecar's controller (and, with the same calls, createDeckController's over both). */
export type SidecarController = {
  connect(accountId: string, onLine: LineListener): Promise<SidecarFrame>;
  accept(issue: string): Promise<SidecarFrame>;
  request(action: string, payload?: ActionPayload, onLine?: LineListener): Promise<SidecarFrame>;
  read(action: string, payload?: ActionPayload, isCurrent?: () => boolean): Promise<SidecarFrame | null>;
  start(): Promise<HostProcess>;
  snapshot(): DeckState;
  subscribe(listener: () => void): () => void;
  cancel(): void;
  close(): void;
};
export type DeckController = SidecarController;
/** runDeckProcess's bounds: stdin, time and output limits, the declared process, and a cancellation signal. */
export type DeckProcessOptions = Readonly<{
  input?: string;
  timeoutMs?: number;
  processId?: string;
  maxOutputLength?: number;
  signal?: AbortSignal | undefined;
  /** Given each part of the output as it comes, for a program that reports its progress there. */
  onOutput?: ((chunk: string) => void) | undefined;
}>;

/** The existing native sidecar owns account resolution, provider login and claim execution. */
const EMPTY_DECK_STATE: DeckState = Object.freeze({ connected: false, topics: Object.freeze({}), summary: null, skew: null });
const SIDECAR_ACTIONS = new Set([
  "refreshAll", "refreshTopic", "openFleet", "openVisualEvidence", "ingestVisualEvidence",
  "acceptDispatch", "healSetup", "readAutoClean", "toggleAutoClean", "wizardFlow",
  "runCredentialCeremony", "connectAccount", "onboardingPlan", "onboardingRun", "catalogDetail",
]);
const STANDALONE_ACTIONS = new Set([
  "refreshAll", "refreshTopic", "catalogDetail", "acceptDispatch", "mrs.snapshot", "pipelines.snapshot", "ci.snapshot",
  "dispatch.abort", "dispatch.resume", "dispatch.status", "capacity.login",
]);

/** A caught error, or the thrown value as an Error's message. */
const asError = (error: unknown): Error => error instanceof Error ? error : new Error(String(error));

function createSidecarController(host: Host, processId: string, allowedActions: ReadonlySet<string>): SidecarController {
  let child: HostProcess | null = null;
  let starting: Promise<HostProcess> | null = null;
  let lifecycle = 0;
  let buffer = "";
  let sequence = 0;
  let active: ActiveAction | null = null;
  let closed = false;
  let state = EMPTY_DECK_STATE;
  const listeners = new Set<() => void>();
  const idleWaiters = new Set<() => void>();
  function notifyIdle(): void { for (const resolve of idleWaiters) resolve(); idleWaiters.clear(); }

  function retireChild(process: HostProcess): void {
    child = null;
    lifecycle += 1;
    buffer = "";
    void process.kill();
  }
  function failActive(error: Error, expectedChild: HostProcess | null = child): void {
    if (expectedChild && child !== expectedChild) return;
    if (expectedChild) retireChild(expectedChild);
    if (!active) return;
    const current = active;
    active = null;
    notifyIdle();
    clearTimeout(current.timer);
    current.reject(error);
  }
  /** Gives up the running process (a timeout, cancel or close): its later output is ignored, and the action fails. */
  function abandon(message: string): void {
    const process = child;
    lifecycle += 1;
    starting = null;
    buffer = "";
    failActive(new Error(message), process);
  }
  function updateState(data: DeckState): void {
    state = { ...state, ...data,
      ...(data.aggregate && typeof data.aggregate === "object" ? { aggregate: {
        ...state.aggregate, ...data.aggregate,
        ...(data.aggregate.topics && typeof data.aggregate.topics === "object" ? {
          topics: { ...state.aggregate?.topics, ...data.aggregate.topics },
        } : {}),
      } } : {}),
    };
    for (const listener of listeners) listener();
  }
  function frame(value: SidecarFrame): void {
    if (processId === "operator-agent" && value.t === "ready" && value.ok === false) {
      // The bridge closes its store on a failed handshake but can still serve independent reads over stdin.
      updateState({ daemonStartupFailed: true, daemonHandshakeTimedOut: /handshake timed out/i.test(value.error ?? ""), aggregate: { connected: false } });
      return;
    }
    if (value.t === "state" && value.data && typeof value.data === "object") {
      updateState(value.data);
      return;
    }
    if (active && isOneOf(["connect", "heal", "ceremony"], value.t)) {
      active.onLine(text(value.message, 4000) ?? "");
      return;
    }
    if (active && value.t === "onboarding") {
      active.onLine(text(value.data?.message, 4000) ?? "");
      return;
    }
    if (value.t === "result" && active && value.id === active.id) {
      const current = active;
      active = null;
      notifyIdle();
      clearTimeout(current.timer);
      if (value.ok) {
        // A refresh can arrive before its subscription update. Usage always uses the projected state frame.
        if (current.action === "refreshTopic" && current.topic !== "usage" && current.topic && Object.hasOwn(value, "data")) {
          updateState({ aggregate: { topics: { [current.topic]: value.data } } });
        }
        current.resolve(value);
      } else {
        const error: SidecarError = new Error(text(value.error ?? value.message, 4000) ?? "The Operator action failed.");
        error.frame = value;
        current.reject(error);
      }
      return;
    }
    if (value.t === "fatal") failActive(new Error(text(value.error, 4000) ?? "The Operator sidecar stopped."));
  }
  function stdout(chunk: string): void {
    const epoch = lifecycle;
    buffer += chunk;
    if (buffer.length > 16 * 1_048_576) {
      const process = child;
      failActive(new Error("The Operator sidecar exceeded its output bound."), process);
      buffer = "";
      return;
    }
    for (;;) {
      if (lifecycle !== epoch) return;
      const newline = buffer.indexOf("\n");
      if (newline < 0) return;
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      // The sidecar's protocol: one frame per line, read field by field below as it always was.
      try { frame(JSON.parse(line) as SidecarFrame); }
      catch (error) { failActive(asError(error)); }
    }
  }
  async function ensure(): Promise<HostProcess> {
    if (closed) throw new Error("The Operator controller is closed.");
    if (child) return child;
    if (starting) return starting;
    if (!canSpawn(host)) throw new Error("This Buzz build cannot start the reviewed el-deck sidecar.");
    const epoch = lifecycle;
    const pending = (async () => {
      const started = await host.spawn(processId, {
        onStdout: (chunk) => { if (!closed && lifecycle === epoch) stdout(chunk); },
        onStderr: () => {},
      });
      if (closed || lifecycle !== epoch) {
        await started.kill();
        throw new Error("The Operator startup was cancelled.");
      }
      child = started;
      void started.exited.then((code) => {
        if (child !== started) return;
        failActive(new Error(`The Operator sidecar exited (${code ?? "signal"}).`), started);
      }, (error) => {
        if (child === started) failActive(asError(error), started);
      });
      return started;
    })();
    starting = pending;
    const clearStarting = () => { if (starting === pending) starting = null; };
    void pending.then(clearStarting, clearStarting);
    return pending;
  }
  async function call(action: string, payload: ActionPayload = {}, onLine: LineListener = () => {}): Promise<SidecarFrame> {
    if (!allowedActions.has(action)) throw new Error("That Operator sidecar action is not allowed.");
    if (active) throw new Error("Another Operator action is already running.");
    if (state.daemonStartupFailed) {
      // Start a fresh bridge for the new request. Never interrupt or replay the previous action.
      if (child) retireChild(child);
      updateState({ daemonStartupFailed: false, daemonHandshakeTimedOut: false });
    }
    const id = `buzz-${++sequence}`;
    return new Promise<SidecarFrame>((resolve, reject) => {
      const longRunning = new Set(["connectAccount", "healSetup", "runCredentialCeremony", "onboardingRun", "capacity.login"]);
      // Fleet scans and setup checks have a 90-second daemon request budget, plus bridge startup.
      const providerSweep = action === "refreshTopic" && isOneOf(["fleet", "setupHealth"], payload.topic);
      const timeoutMs = providerSweep ? 120_000 : longRunning.has(action) ? 15 * 60_000 : action === "catalogDetail" ? 60_000 : 30_000;
      const timer = setTimeout(() => {
        if (active?.id !== id) return;
        abandon("The Operator action timed out; inspect the current state before retrying.");
      }, timeoutMs);
      // Reserve the request before asynchronous startup so a second caller cannot overwrite it.
      active = { id, action, topic: payload.topic, onLine, resolve, reject, timer };
      void ensure().then(async (process) => {
        if (active?.id !== id) return;
        try { await process.write(`${JSON.stringify({ t: "action", id, action, ...payload })}\n`); }
        catch (error) { if (active?.id === id) failActive(asError(error), process); }
      }, (error) => {
        if (active?.id === id) failActive(asError(error));
      });
    });
  }
  return {
    connect: (accountId, onLine) => call("connectAccount", { accountId }, onLine),
    accept: (issue) => call("acceptDispatch", { issue }),
    request: call,
    async read(action, payload = {}, isCurrent = () => true) {
      if (!["refreshTopic", "wizardFlow", "mrs.snapshot", "pipelines.snapshot", "ci.snapshot"].includes(action)) throw new Error("That Operator action is not a view read.");
      // View navigation waits behind operations; it never cancels their process.
      while (active) await new Promise<void>((resolve) => idleWaiters.add(resolve));
      if (!isCurrent()) return null;
      return call(action, payload);
    },
    start: ensure,
    snapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    cancel() { abandon("The Operator action was cancelled."); },
    close() {
      closed = true;
      abandon("The Operator controller closed.");
    },
  };
}

/**
 * Route standalone reads/dispatch through buzz-operator-agent while retaining
 * the legacy sidecar only for actions not yet promoted into the headless daemon.
 */
export function createDeckController(host: Host): DeckController {
  const standalone = createSidecarController(host, "operator-agent", STANDALONE_ACTIONS);
  const legacy = createSidecarController(host, "deck-agent", SIDECAR_ACTIONS);
  let activeController: SidecarController | null = null;
  let activeReadCurrent: (() => boolean) | null = null;
  const idleWaiters = new Set<() => void>();
  function notifyIdle(): void { for (const resolve of idleWaiters) resolve(); idleWaiters.clear(); }
  async function call(action: string, payload: ActionPayload = {}, onLine: LineListener = () => {}, readCurrent: (() => boolean) | null = null): Promise<SidecarFrame> {
    if (activeController) throw new Error("Another Operator action is already running.");
    const controller = STANDALONE_ACTIONS.has(action) ? standalone : legacy;
    activeController = controller;
    activeReadCurrent = readCurrent;
    try {
      const result = await controller.request(action, payload, onLine);
      // The standalone daemon returns the requested manual as Markdown text.
      if (action === "catalogDetail" && typeof result.data === "string") {
        return { ...result, data: { kind: payload.kind, name: payload.name, body: result.data } };
      }
      return result;
    }
    finally { activeController = null; activeReadCurrent = null; notifyIdle(); }
  }
  return {
    connect: (accountId, onLine) => call("connectAccount", { accountId }, onLine),
    accept: (issue) => call("acceptDispatch", { issue }),
    request: call,
    async read(action, payload = {}, isCurrent = () => true) {
      if (!["refreshTopic", "wizardFlow", "mrs.snapshot", "pipelines.snapshot", "ci.snapshot", "dispatch.status"].includes(action)) {
        throw new Error("That Operator action is not a view read.");
      }
      while (activeController && isCurrent()) {
        // The bridge accepts one request at a time. Retire only a superseded
        // read's bridge. Commands and their confirmation always run to completion.
        if (activeReadCurrent && !activeReadCurrent()) activeController.cancel();
        await new Promise<void>((resolve) => idleWaiters.add(resolve));
      }
      if (!isCurrent()) return null;
      return call(action, payload, undefined, isCurrent);
    },
    start: standalone.start,
    snapshot: standalone.snapshot,
    subscribe: standalone.subscribe,
    cancel() { (activeController ?? standalone).cancel(); },
    close() { standalone.close(); legacy.close(); },
  };
}

/** Run a bounded one-shot el-deck command with arguments appended after the reviewed declaration. */
export async function runDeckProcess(host: Host, args: readonly string[], { input = "", timeoutMs = 30_000, processId = "deck-cli", maxOutputLength = 1_048_576, signal, onOutput }: DeckProcessOptions = {}): Promise<string> {
  if (!canSpawn(host)) throw new Error("This Buzz build cannot start the reviewed el-deck CLI process.");
  let stdout = "";
  let stderr = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let child: HostProcess | undefined;
  let stopped = false;
  let killed = false;
  const kill = () => {
    if (child && !killed) { killed = true; void Promise.resolve(child.kill()).catch(() => {}); }
  };
  let rejectStop: (error: Error) => void = () => {};
  const interruption = new Promise<never>((_, reject) => { rejectStop = reject; });
  const stop = (message: string): void => {
    if (stopped) return;
    stopped = true;
    kill();
    rejectStop(new Error(message));
  };
  const onAbort = () => stop("The el-deck command was cancelled; inspect current state before retrying.");
  if (signal?.aborted) throw new Error("The el-deck command was cancelled.");
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    timer = setTimeout(() => stop("The el-deck command timed out; inspect current state before retrying."), timeoutMs);
    const execution = (async () => {
      child = await host.spawn(processId, {
        args,
        onStdout(chunk: string) {
          if (stopped) return;
          if (stdout.length + chunk.length > maxOutputLength) { stop("The el-deck command exceeded its output bound."); return; }
          stdout += chunk;
          onOutput?.(chunk);
        },
        onStderr(chunk: string) { stderr = `${stderr}${chunk}`.slice(-65_536); },
      });
      if (stopped) { kill(); return; }
      try { await child.end(input); } catch (error) { kill(); throw error; }
      return child.exited;
    })();
    const code = await Promise.race([execution, interruption]);
    // A command that failed without output still says so: text("") is "", so the status takes its place.
    if (code !== 0) throw new Error(text(stderr.trim() || stdout.trim(), 4000) || `el-deck exited with status ${code ?? "unknown"}.`);
    return stdout;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

