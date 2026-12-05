function readKey() {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

function writeKey(value) {
  if (value) localStorage.setItem(KEY_STORAGE, value);
  else localStorage.removeItem(KEY_STORAGE);
}

/** Serialize native requests so each response is bound to its originating call. */
function createNativeClient(host, processId, label) {
  let process = null;
  let closed = false;
  let buffered = "";
  let sequence = 0;
  let queue = Promise.resolve();
  const pending = new Map();

  function fail(error, kill = false) {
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

  async function start() {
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
          let message;
          try {
            message = JSON.parse(line);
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

  function call(operation, value = {}) {
    const run = async () => {
      const active = await start();
      const id = `linear-${++sequence}`;
      const result = new Promise((resolve, reject) => {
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

export function createKeychainClient(host) {
  const client = createNativeClient(host, "linear-credentials", "Keychain helper");
  return {
    status: () => client.call("status"),
    save: (token) => client.call("set", { token }),
    remove: () => client.call("delete"),
    graphql: (body) => client.call("graphql", body),
    close: client.close,
  };
}

/** One GraphQL read. Resolves to `data`, or throws an Error a person can read. */
export async function linearQuery(host, key, query, variables) {
  if (!key) throw new Error("Add your Linear API key first.");
  let response;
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
  let payload;
  try {
    payload = JSON.parse(response.body);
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
