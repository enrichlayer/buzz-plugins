// The Linear credential on this device and the requests made with it: Linear's GraphQL API, through Buzz's host or
// through the native helper that keeps the key in the system's credential store.
import type { Host, HostResponse } from "@buzz/author";
import type { Query } from "./queries";
import { API, KEY_STORAGE } from "./queries";
import { readStored } from "./standard/storage";

/** A process host.spawn started (Buzz names it HostProcess; the SDK does not export the name). */
type HostProcess = Awaited<ReturnType<NonNullable<Host["spawn"]>>>;
/** One reply line of the native helper's protocol: the request's id, and its result or error. */
interface NativeReply {
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}
/** A request waiting for its reply. */
interface PendingRequest {
  resolve(value: unknown): void;
  reject(error: unknown): void;
  timer: ReturnType<typeof setTimeout>;
}
/** The keychain helper's answer to "status": whether a key is saved in it. */
interface KeychainStatus {
  configured?: boolean;
}
/** The request linearQuery makes: always a POST with its key and a JSON body. */
export type LinearRequest = Readonly<{ url: string; method: "POST"; headers: Readonly<{ Authorization: string; "Content-Type": string }>; body: string }>;
/** Where linearQuery sends it: Buzz's host, or apply's host that hands keychain requests to the native helper. */
export type LinearHost = Readonly<{ request(input: LinearRequest): Promise<HostResponse> }>;
/** Linear's GraphQL answer: `data`, or `errors` (a RATELIMITED code when it rate limits). */
interface GraphQLPayload<T> {
  data?: T | null;
  errors?: { message: string; extensions?: { code?: string } | null }[];
}

export function readKey(): string {
  return readStored(KEY_STORAGE) ?? "";
}

// Unlike writeStored, a refused write throws here: setKey then stops before it takes the new key.
export function writeKey(value: string): void {
  if (value) localStorage.setItem(KEY_STORAGE, value);
  else localStorage.removeItem(KEY_STORAGE);
}

/** Serialize native requests so each response is bound to its originating call. */
function createNativeClient(host: Pick<Host, "spawn">, processId: string, label: string) {
  let process: HostProcess | null = null;
  let closed = false;
  let buffered = "";
  let sequence = 0;
  let queue: Promise<unknown> = Promise.resolve();
  const pending = new Map<string, PendingRequest>();

  function fail(error: Error, kill = false) {
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(error);
    }
    pending.clear();
    if (kill && process) {
      const old = process;
      process = null;
      void Promise.resolve(old.kill()).catch(() => {});
    }
  }

  async function start(): Promise<HostProcess> {
    if (closed) throw new Error(`${label} closed.`);
    if (process) return process;
    if (typeof host.spawn !== "function") throw new Error(`${label} is unavailable.`);
    buffered = "";
    const started = await host.spawn(processId, {
      onStdout(chunk) {
        buffered += chunk;
        if (buffered.length > 16 * 1024 * 1024) {
          fail(new Error(`${label} returned an oversized response.`), true);
          return;
        }
        let newline = buffered.indexOf("\n");
        while (newline >= 0) {
          const line = buffered.slice(0, newline);
          buffered = buffered.slice(newline + 1);
          newline = buffered.indexOf("\n");
          if (!line) continue;
          let message: NativeReply;
          try {
            // The helper's boundary: a reply line of its protocol, read without checks as it always was.
            message = JSON.parse(line) as NativeReply;
          } catch {
            fail(new Error(`${label} returned an invalid response.`), true);
            return;
          }
          const request = pending.get(message.id);
          if (!request) continue;
          pending.delete(message.id);
          clearTimeout(request.timer);
          if (message.ok) request.resolve(message.result);
          else request.reject(new Error(message.error || `${label} request failed.`));
        }
      },
      onStderr() {
        // The helper protocol carries actionable errors on stdout. Never log
        // stderr here: a native/library diagnostic must not enter chat logs.
      },
    });
    if (closed) {
      void started.kill().catch(() => {});
      throw new Error(`${label} closed.`);
    }
    process = started;
    void started.exited.then(
      () => {
        if (process !== started) return;
        process = null;
        fail(new Error(`${label} stopped. Start it again from the Linear page.`));
      },
      () => {
        if (process !== started) return;
        process = null;
        fail(new Error(`${label} stopped. Start it again from the Linear page.`));
      },
    );
    return started;
  }

  function call(operation: string, value: object = {}): Promise<unknown> {
    const run = async () => {
      const active = await start();
      const id = `linear-${++sequence}`;
      const result = new Promise<unknown>((resolve, reject) => {
        const timer = setTimeout(() => {
          fail(new Error(`${label} timed out.`), true);
        }, 35_000);
        pending.set(id, { resolve, reject, timer });
        try {
          Promise.resolve(active.write(`${JSON.stringify({ id, op: operation, ...value })}\n`)).catch(() => {
            fail(new Error(`${label} input failed.`), true);
          });
        } catch (error) {
          clearTimeout(timer);
          pending.delete(id);
          reject(error);
        }
      });
      return result;
    };
    const result = queue.then(run, run);
    queue = result.catch(() => {});
    return result;
  }

  return {
    call,
    close() {
      closed = true;
      fail(new Error(`${label} closed.`), true);
    },
  };
}

export function createKeychainClient(host: Pick<Host, "spawn">) {
  const client = createNativeClient(host, "linear-credentials", "Keychain helper");
  // The helper's boundary: "status" answers { configured }, and "graphql" answers as Buzz's host.request would
  // (status and body), per its protocol; unchecked as before.
  return {
    status: () => client.call("status") as Promise<KeychainStatus>,
    save: (token: string) => client.call("set", { token }),
    remove: () => client.call("delete"),
    graphql: (body: object) => client.call("graphql", body) as Promise<HostResponse>,
    close: client.close,
  };
}

/** One GraphQL read. Resolves to `data`, or throws an Error a person can read. */
export async function linearQuery<T>(host: LinearHost, key: string, query: Query<T>, variables?: unknown): Promise<T> {
  if (!key) throw new Error("Add your Linear API key first.");
  let response: HostResponse;
  try {
    response = await host.request({
      url: API,
      method: "POST",
      headers: { Authorization: key, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: variables ?? {} }),
    });
  } catch {
    throw new Error("Could not reach Linear. Check your connection and try again.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error("Linear refused this API key. Check it and save it again.");
  }
  let payload: GraphQLPayload<T> | null;
  try {
    // Linear's boundary: the answer to `query`, whose data has the query's type (QueryData); read without checks as
    // it always was (a malformed answer fails below, or where its data is used).
    payload = JSON.parse(response.body) as GraphQLPayload<T>;
  } catch {
    payload = null;
  }
  // Linear's rate limit: HTTP 429 or a RATELIMITED error; callers back off on error.rateLimited.
  if (response.status === 429 || payload?.errors?.some((error) => error?.extensions?.code === "RATELIMITED")) {
    throw Object.assign(new Error("Linear is rate limiting requests. Try again in a few minutes."), { rateLimited: true });
  }
  if (!payload) throw new Error(`Linear returned an unreadable response (HTTP ${response.status}).`);
  if (payload.errors?.length) {
    throw new Error(`Linear: ${payload.errors[0].message}`);
  }
  if (response.status < 200 || response.status >= 300 || !payload.data) {
    throw new Error(`Linear request failed (HTTP ${response.status}).`);
  }
  return payload.data;
}
