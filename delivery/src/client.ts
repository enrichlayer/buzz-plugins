// Reads Control Panel's delivery routes through the enrichlayer-delivery helper, which holds the sign-in: this plugin
// never sees a token. The summary is polled while someone is looking at the page and sends its last position, so an
// unchanged answer costs no body. A failed read keeps the last answer and says so; it never clears the page.
import type { ChangeDetail, ChangeList, ChangeState, DeliverySummary } from "./contract";
import { fieldOf, isPlainObject } from "./standard/json";

/** The host service this plugin calls. */
export type CommandHost = Readonly<{ runCommand(id: string, input?: string): Promise<string | null> }>;

const MESSAGES: Readonly<Record<string, string>> = {
  signin: "Your Control Panel sign-in has expired. Run “cloudflared access login cp.enrichlayer.com” in a terminal, then try again.",
  cloudflared: "The Delivery helper needs cloudflared, which isn't installed on this computer.",
  toolarge: "Control Panel sent more delivery data than Buzz can take.",
  forbidden: "Your account can't read delivery data. It is open to the engineering group in Control Panel.",
  missing: "Control Panel has no record of this.",
  version: "Control Panel sent a newer format. Update the Delivery plugin.",
  unreachable: "Couldn't reach Control Panel. Check your connection.",
  unavailable: "Control Panel couldn't read the delivery data.",
};
/** Buzz answers null, without a reason, for a program that is missing, fails or runs past its 5 seconds. */
const HELPER_SILENT = "The Delivery helper didn't answer. It may not be installed on this computer (the plugin's README says how), or it took too long.";

/** What a read answered: data, or nothing new since the position sent. */
type Reply<T> = Readonly<{ data: T } | { notModified: true }>;

async function read<T>(host: CommandHost, request: object): Promise<Reply<T>> {
  const raw = await host.runCommand("delivery", JSON.stringify(request)).catch(() => null);
  if (raw === null) throw new Error(HELPER_SILENT);
  let reply: unknown;
  try { reply = JSON.parse(raw); } catch { throw new Error(MESSAGES.unavailable); }
  if (fieldOf(reply, "ok") !== true) {
    const code = fieldOf(reply, "error");
    throw new Error((typeof code === "string" && MESSAGES[code]) || MESSAGES.unavailable);
  }
  if (fieldOf(reply, "notModified") === true) return { notModified: true };
  const data = fieldOf(reply, "data");
  if (!isPlainObject(data)) throw new Error(MESSAGES.unavailable);
  // The helper checked the contract's version, which fixes the shape (contract.ts).
  return { data: data as T };
}

async function readData<T>(host: CommandHost, request: object): Promise<T> {
  const reply = await read<T>(host, request);
  if (!("data" in reply)) throw new Error(MESSAGES.unavailable);
  return reply.data;
}

export const readChanges = (host: CommandHost, query: Readonly<{ state?: ChangeState; q?: string; before?: string }>) =>
  readData<ChangeList>(host, { op: "changes", ...query });
export const readChange = (host: CommandHost, id: string) => readData<ChangeDetail>(host, { op: "change", id });

/** The summary as the page shows it. `checkedAt`: the last time Control Panel answered, changed or not (ms). */
export type SummaryState = Readonly<{ data: DeliverySummary | null; checkedAt: number | null; error: string | null; reading: boolean }>;

/** How often an open, visible page asks. Each ask is one short read that usually answers "nothing new". */
export const POLL_MS = 10_000;

/** One summary for every open Delivery page: it polls while at least one is subscribed and the window is visible. */
export function createSummaryStore(host: CommandHost, now: () => number = Date.now) {
  let state: SummaryState = { data: null, checkedAt: null, error: null, reading: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const set = (next: Partial<SummaryState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  const visible = () => document.visibilityState !== "hidden";
  const schedule = () => {
    clearTimeout(timer);
    if (listeners.size && visible()) timer = setTimeout(() => void refresh(), POLL_MS);
  };
  async function refresh(): Promise<void> {
    if (state.reading) return;
    clearTimeout(timer);
    set({ reading: true });
    try {
      // After a failure ask for everything: the position itself may be what was refused.
      const reply = await read<DeliverySummary>(host, { op: "summary", ...(state.data && !state.error ? { cursor: state.data.cursor } : {}) });
      set({ reading: false, error: null, checkedAt: now(), ...("data" in reply ? { data: reply.data } : {}) });
    } catch (error) {
      set({ reading: false, error: error instanceof Error ? error.message : MESSAGES.unavailable });
    }
    schedule();
  }
  const onVisible = () => { if (visible()) void refresh(); else clearTimeout(timer); };
  return {
    snapshot: () => state,
    refresh,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        document.addEventListener("visibilitychange", onVisible);
        void refresh();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size) return;
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", onVisible);
      };
    },
  };
}
export type SummaryStore = ReturnType<typeof createSummaryStore>;
