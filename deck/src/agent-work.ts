// What Operator knows of Factory workspaces and agent sessions, read and changed through the enrichlayer-agent-work
// helper (helpers/agent-work): one store for the Factory workspaces view and Fleet. Lists take up to a minute or two,
// so they are read in the background and kept, with the time they were read, while the plugin runs; the last own list
// and the last known Enrich Layer folders are also kept on this device for the next start.
import { runDeckProcess } from "./controller";
import type { DeckRuntime } from "./runtime";
import { errorText } from "./standard/errors";
import { isObject, list } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";
import { number, text } from "./values";

export const FACTORY_CHECKOUTS = ["tools", "el-lander", "customer-support"] as const;
export type Workspace = Readonly<{
  id: string;
  alias: string;
  issue: string | null;
  branch: string | null;
  owner: string | null;
  state: string | null;
  live: boolean;
  repository: string | null;
  updatedAt: string | null;
}>;
/** One reading of a checkout's workspaces: the rows it handed over, of how many, and who "you" are as a holder (known
 * from the reading of your own). */
export type WorkspaceList = Readonly<{ observedAt: string; total: number; live: number; rows: readonly Workspace[]; you: string | null }>;
/** An agent session's open Rex tab. */
export type SessionTab = Readonly<{ sessionId: string; tab: string; harness: string | null }>;
export type SessionReading = Readonly<{
  observedAt: string;
  tabs: readonly SessionTab[];
  /** The folders checked: whether each is in an Enrich Layer repository. */
  folders: Readonly<Record<string, boolean>>;
  repositories: readonly string[];
  profiles: readonly string[];
  /** Why the open tabs are not known, when Rex did not answer. */
  unavailable: string | null;
}>;
/** A reading as a view shows it: the last one, whether a new one is under way, and why the last try failed. */
export type Reading<T> = Readonly<{ value: T | null; loading: boolean; error: string | null }>;
/** Something a person asked for: while it runs, its progress; then its result or the exact reason it did not happen. */
export type ActionState = Readonly<{ busy: boolean; progress: string; error: string | null; result: ActionResult | null }>;
export type ActionResult = Readonly<{ message: string; url?: string | undefined; tab?: string | undefined; notReady?: boolean; apps?: readonly string[] }>;

/** The agents el-git can run in a workspace. */
export type AttachAgent = "claude" | "codex";
/** The helper's operations, as helpers/agent-work/agent-work.mjs accepts them. */
type HelperRequest =
  | { op: "workspaces"; checkout: string; everyone: boolean }
  | { op: "preview" | "serve"; checkout: string; workspace: string; app?: string }
  | { op: "attach"; checkout: string; workspace: string; agent: AttachAgent }
  | { op: "start"; checkout: string; issue: string }
  | { op: "sessions"; folders: readonly string[] }
  | { op: "focus"; tab: string }
  | { op: "open"; repository: string; label: string; profile: string | null; brief: string };

const EMPTY: Reading<never> = Object.freeze({ value: null, loading: false, error: null });
const LISTS_KEY = "enrichlayer.deck.workspaces.v1.";
const FOLDERS_KEY = "enrichlayer.deck.fleet-folders.v1";
const SAVED_ROWS = 60;
const SAVED_FOLDERS = 200;
/** The helper's limit on the folders of one request. */
const MAX_FOLDERS = 200;
const LIST_TIMEOUT_MS = 10 * 60_000;
const ACTION_TIMEOUT_MS = 60 * 60_000;

function workspace(value: unknown): Workspace | null {
  if (!isObject(value) || typeof value.id !== "string" || !/^[0-9a-f]{64}$/.test(value.id)) return null;
  return { id: value.id, alias: text(value.alias, 40) ?? value.id.slice(0, 12), issue: text(value.issue, 20), branch: text(value.branch, 200),
    owner: text(value.owner, 80), state: text(value.state, 40), live: value.live === true, repository: text(value.repository, 200), updatedAt: text(value.updatedAt, 40) };
}
/** A workspace list from the helper or this device's storage, or null when it is not one. */
function workspaceList(value: unknown): WorkspaceList | null {
  if (!isObject(value) || typeof value.observedAt !== "string" || !Array.isArray(value.rows)) return null;
  const rows = list(value.rows).map(workspace).filter((row): row is Workspace => row !== null);
  return { observedAt: value.observedAt, total: number(value.total) ?? rows.length, live: number(value.live) ?? 0, rows, you: text(value.you, 80) };
}
const strings = (value: unknown): string[] => list(value).filter((item): item is string => typeof item === "string");
function sessionReading(value: unknown): SessionReading | null {
  if (!isObject(value) || typeof value.observedAt !== "string" || !isObject(value.folders)) return null;
  const tabs = list(value.tabs).flatMap((row) => isObject(row) && typeof row.sessionId === "string" && typeof row.tab === "string"
    ? [{ sessionId: row.sessionId, tab: row.tab, harness: text(row.harness, 20) }] : []);
  return { observedAt: value.observedAt, tabs, folders: Object.fromEntries(Object.entries(value.folders).map(([folder, inside]) => [folder, inside === true])),
    repositories: strings(value.repositories), profiles: strings(value.profiles), unavailable: text(value.unavailable, 500) };
}

const parse = (line: string): unknown => { try { return JSON.parse(line); } catch { return null; } };
/** Runs one operation of the helper; its result, or an Error with the helper's exact reason. */
async function askHelper(rt: DeckRuntime, request: HelperRequest, timeoutMs: number, signal: AbortSignal, onProgress: (line: string) => void = () => {}): Promise<unknown> {
  let rest = "";
  const run = () => runDeckProcess(rt.host, [], { processId: "agent-work", input: JSON.stringify(request) + "\n", timeoutMs, signal, maxOutputLength: 2_097_152,
    onOutput(chunk) {
      const lines = (rest + chunk).split("\n");
      rest = lines.pop() ?? "";
      for (const line of lines) {
        const frame = line.startsWith('{"progress"') ? parse(line) : null;
        const progress = isObject(frame) ? text(frame.progress, 200) : null;
        if (progress) onProgress(progress);
      }
    } });
  const output = await run().catch((error: unknown) => {
    const reason = errorText(error).replace(/^The el-deck command/, "The agent-work helper").replace(/^el-deck exited/, "The agent-work helper exited");
    // Buzz's words when a declared program is missing (host_process.rs).
    throw new Error(reason.startsWith("Could not start") ? `${reason}. Install the helper with helpers/agent-work/install.sh from the plugins’ repository.` : reason);
  });
  const last = parse(output.trim().split("\n").pop() ?? "");
  if (!isObject(last) || !isObject(last.result)) throw new Error("The agent-work helper gave an answer Operator does not understand. Install the helper from this version of Operator.");
  return last.result;
}

/** The store and its operations, created once per activation. */
export function createAgentWork(rt: DeckRuntime) {
  const { useSyncExternalStore } = rt.React;
  // Stops what the helper is doing when the plugin goes away.
  const closing = new AbortController();
  rt.ctx.effect?.(() => () => closing.abort());
  const listeners = new Set<() => void>();
  let version = 0;
  const lists = new Map<string, Reading<WorkspaceList>>();
  const actions = new Map<string, ActionState>();
  const savedFolders = strings(readStoredJson(FOLDERS_KEY));
  /** The folders whose repository was checked: Enrich Layer's from before, and every verdict since. */
  const folders = new Map<string, boolean>(savedFolders.map((folder) => [folder, true]));
  let sessions: Reading<SessionReading> = EMPTY;
  let sessionRead: Promise<void> | null = null;
  let showUnchecked = false;
  /** List readings run one after another: each keeps el-git busy for a while. */
  let queue: Promise<void> = Promise.resolve();

  function changed(): void { version += 1; for (const listener of listeners) listener(); }
  function subscribe(listener: () => void): () => void { listeners.add(listener); return () => { listeners.delete(listener); }; }
  const listKey = (checkout: string, everyone: boolean) => `${checkout}${everyone ? ".everyone" : ""}`;

  function workspaces(checkout: string, everyone: boolean): Reading<WorkspaceList> {
    const key = listKey(checkout, everyone);
    let reading = lists.get(key);
    if (!reading) {
      reading = { ...EMPTY, value: everyone ? null : workspaceList(readStoredJson(LISTS_KEY + key)) };
      lists.set(key, reading);
    }
    return reading;
  }
  function readWorkspaces(checkout: string, everyone: boolean): Promise<void> {
    const key = listKey(checkout, everyone);
    const last = workspaces(checkout, everyone);
    if (last.loading) return Promise.resolve();
    lists.set(key, { ...last, loading: true });
    changed();
    queue = queue.then(async () => {
      try {
        const value = workspaceList(await askHelper(rt, { op: "workspaces", checkout, everyone }, LIST_TIMEOUT_MS, closing.signal));
        if (!value) throw new Error("The agent-work helper gave no workspace list.");
        lists.set(key, { value, loading: false, error: null });
        if (!everyone) writeStored(LISTS_KEY + key, JSON.stringify({ ...value, rows: value.rows.slice(0, SAVED_ROWS) }));
      } catch (error) { lists.set(key, { value: workspaces(checkout, everyone).value, loading: false, error: errorText(error) }); }
      changed();
    });
    return queue;
  }

  /** Reads the open tabs, and checks the folders given (at most the helper's limit, the unchecked ones first). */
  function readSessions(wanted: readonly string[]): Promise<void> {
    if (sessionRead) return sessionRead;
    const unchecked = [...new Set(wanted)].sort((a, b) => Number(folders.has(a)) - Number(folders.has(b))).slice(0, MAX_FOLDERS);
    sessions = { ...sessions, loading: true };
    changed();
    sessionRead = (async () => {
      try {
        const value = sessionReading(await askHelper(rt, { op: "sessions", folders: unchecked }, LIST_TIMEOUT_MS, closing.signal));
        if (!value) throw new Error("The agent-work helper gave no session list.");
        for (const [folder, inside] of Object.entries(value.folders)) folders.set(folder, inside);
        sessions = { value, loading: false, error: null };
        writeStored(FOLDERS_KEY, JSON.stringify([...folders].filter(([, inside]) => inside).map(([folder]) => folder).slice(-SAVED_FOLDERS)));
      } catch (error) { sessions = { ...sessions, loading: false, error: errorText(error) }; }
      sessionRead = null;
      changed();
    })();
    return sessionRead;
  }

  /** Runs what a person pressed, once at a time per key; its state stays until it is dismissed or run again. */
  async function act(key: string, progress: string, request: HelperRequest, finish: (result: Readonly<Record<string, unknown>>) => ActionResult): Promise<ActionResult | null> {
    if (actions.get(key)?.busy) return null;
    const set = (state: Partial<ActionState>) => { actions.set(key, { busy: true, progress, error: null, result: null, ...actions.get(key), ...state }); changed(); };
    set({ busy: true, progress, error: null, result: null });
    try {
      const value = await askHelper(rt, request, ACTION_TIMEOUT_MS, closing.signal, (line) => set({ progress: line }));
      const result = finish(isObject(value) ? value : {});
      set({ busy: false, result });
      return result;
    } catch (error) {
      set({ busy: false, error: errorText(error) });
      return null;
    }
  }
  /** The app each workspace's preview was started with here; el-git remembers it only once the preview is verified. */
  const apps = new Map<string, string>();
  const previewOf = (op: "preview" | "serve", checkout: string, id: string): HelperRequest => {
    const app = apps.get(id);
    return { op, checkout, workspace: id, ...(app ? { app } : {}) };
  };
  const preview = (value: Readonly<Record<string, unknown>>): ActionResult => {
    const url = typeof value.url === "string" && value.url.startsWith("https://") ? value.url : undefined;
    if (value.ready === true && url) return { message: "The preview answered el-git’s check.", url };
    return { message: text(value.reason, 1000) ?? "The preview is not ready.", notReady: true, url, apps: strings(value.apps) };
  };

  return {
    /** Redraws the calling component when anything here changes. */
    useAgentWork(): void { useSyncExternalStore(subscribe, () => version, () => version); },
    workspaces, readWorkspaces, readSessions,
    sessions: () => sessions,
    /** Whether a folder is in an Enrich Layer repository: undefined until it was checked. */
    folder: (path: string): boolean | undefined => folders.get(path),
    /** Whether the person asked to see the sessions whose folders could not be checked. It lasts until Operator closes. */
    showsUnchecked: () => showUnchecked,
    setShowUnchecked(next: boolean): void { showUnchecked = next; changed(); },
    action: (key: string): ActionState | null => actions.get(key) ?? null,
    dismiss(key: string): void { if (!actions.get(key)?.busy && actions.delete(key)) changed(); },
    checkPreview: (checkout: string, row: Workspace) => act(`workspace:${row.id}`, "Checking the preview", previewOf("preview", checkout, row.id), preview),
    /** Starts a workspace's preview, of the app a person chose when its repository has several. */
    servePreview(checkout: string, row: Workspace, app?: string) {
      if (app) apps.set(row.id, app);
      return act(`workspace:${row.id}`, "Starting the preview", previewOf("serve", checkout, row.id), preview);
    },
    attach: (checkout: string, row: Workspace, agent: AttachAgent) => act(`workspace:${row.id}`, "Attaching", { op: "attach", checkout, workspace: row.id, agent },
      (value) => ({ message: `Opened in the Rex session ${text(value.session, 80) ?? ""}.` })),
    async start(checkout: string, issue: string): Promise<boolean> {
      const result = await act(`start:${checkout}`, "Starting", { op: "start", checkout, issue }, (value) => ({ message: `The workspace for ${issue} is ready. ${text(value.detail, 1000) ?? ""}`.trim() }));
      if (result) void readWorkspaces(checkout, false);
      return result !== null;
    },
    focus: (tab: string) => act(`focus:${tab}`, "Going to the session", { op: "focus", tab }, () => ({ message: "Shown in Rex." })),
    open: (repository: string, label: string, profile: string | null, brief: string) => act("open", "Opening", { op: "open", repository, label, profile, brief },
      (value) => ({ message: `Opened ${text(value.label, 80) ?? label} with profile ${text(value.profile, 80) ?? "unknown"}. ${value.started === true ? "It has started." : "It has not started yet: answer what it asks in its tab."}`, tab: text(value.tab, 64) ?? undefined })),
  };
}
export type AgentWork = ReturnType<typeof createAgentWork>;
