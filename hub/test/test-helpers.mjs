// Test helpers for EL Hub views: a tiny stand-in for React (every component runs once with default hook
// values) and apply() with fake Buzz services. Not the Buzz host: a live check is still needed.
import { LATEST_VERSIONS, LEGACY_VERSIONS, STATUS_CHANNEL_NAME, VERSION_KEY_PREFIX, apply, statusMessageJson } from "../plugin.js";

/** Storage entries as current plugins write them at activation: every catalog plugin at its latest version. */
export function announced(store = new Map()) {
  for (const [id, v] of Object.entries(LATEST_VERSIONS)) if (!store.has(VERSION_KEY_PREFIX + id)) store.set(VERSION_KEY_PREFIX + id, JSON.stringify({ v: LEGACY_VERSIONS[id], semver: v, at: 1 }));
  return store;
}
/** A localStorage stand-in over a Map. */
export const mapStorage = (store = announced()) => ({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), store });

export const Fragment = Symbol("Fragment");
export const fakeReact = {
  Fragment,
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat(Infinity) }),
  useState: (v) => [typeof v === "function" ? v() : v, () => {}],
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  useRef: (v = null) => ({ current: v }),
  useSyncExternalStore: (_s, get) => get(),
};

/**
 * A React stand-in that keeps hook state between renders (slots by call order) and runs effects after
 * each render, so a view can load and render again. stop() runs every effect cleanup.
 */
export function statefulReact() {
  const slots = [];
  const cleanups = [];
  let i = 0;
  let pending = [];
  const react = {
    ...fakeReact,
    useState(init) {
      const k = i++;
      if (!(k in slots)) slots[k] = typeof init === "function" ? init() : init;
      return [slots[k], (v) => { slots[k] = typeof v === "function" ? v(slots[k]) : v; }];
    },
    useEffect(fn, deps) {
      const k = i++;
      const prev = slots[k];
      if (!prev || !deps || deps.length !== prev.length || deps.some((d, j) => d !== prev[j])) {
        slots[k] = deps ?? [];
        pending.push(fn);
      }
    },
  };
  return {
    react,
    render(node) {
      i = 0;
      pending = [];
      const tree = render(node);
      for (const fn of pending) { const c = fn(); if (typeof c === "function") cleanups.push(c); }
      return tree;
    },
    stop: () => cleanups.splice(0).forEach((c) => c()),
  };
}

/** Expands function components; returns the host tree. */
export function render(node) {
  if (node == null || node === false || node === true) return null;
  if (typeof node !== "object") return node;
  if (Array.isArray(node)) return node.map(render);
  if (typeof node.type === "function") return render(node.type({ ...node.props, children: node.children }));
  return { ...node, children: node.children.map(render) };
}

export function text(node) {
  if (node == null) return "";
  if (typeof node !== "object") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return node.children.map(text).join("");
}

export function find(node, pred, out = []) {
  if (node && typeof node === "object") {
    if (Array.isArray(node)) node.forEach((n) => find(n, pred, out));
    else {
      if (pred(node)) out.push(node);
      node.children?.forEach((n) => find(n, pred, out));
    }
  }
  return out;
}

/** apply() with fake services; returns the registered pages and the services. */
export function mount({ statuses = {}, services: extra = {}, session: sessionExtra = {}, react = fakeReact } = {}) {
  const viewer = "1".padStart(64, "0");
  const session = { viewer, relayAuthor: "f".repeat(64), outbox: { supports: () => false, send: () => "" }, read: async () => [], ...sessionExtra };
  const pages = [];
  const services = {
    pluginInstaller: {
      getInstallationStatus: (id) => statuses[id] ?? "absent",
      subscribeInstallationStatus: () => () => {},
      requestInstall: async () => "cancelled",
    },
    relay: { snapshot: () => ({ status: "ready", scope: `wss://relay.example.test:${viewer}`, session }), subscribe: () => () => {} },
    navigation: { open: async () => ({ status: "opened" }) },
    ...extra,
  };
  const cleanups = [];
  if (!globalThis.localStorage) globalThis.localStorage = mapStorage();
  apply({ react, agents: services.agents, reflect: { get: (n) => services[n] }, pages: { register: (p) => pages.push(p) }, effect: (fn) => { cleanups.push(fn()); } });
  return { pages, services, session, stop: () => cleanups.splice(0).forEach((c) => c?.()) };
}

/** The status channel's id in reporter harnesses. */
export const STATUS_CHANNEL_ID = "5".repeat(64);

/**
 * A relay session for a reporter harness with the status channel (status-channel.ts): #el-hub-status in its channel
 * list (joined unless joined is false; channels replaces the list), and Buzz's messages.send over the session's outbox,
 * which queues kind 9 with one `h` tag the way block/buzz-app src/features/relay/messages.ts does.
 */
export function withStatusChannel(session, { joined = true, channels } = {}) {
  const list = { status: "ready", channels: channels ?? [{ id: STATUS_CHANNEL_ID, name: STATUS_CHANNEL_NAME, channelType: "stream", viewerMembership: { pubkey: session.viewer, joined } }] };
  return Object.assign(session, {
    channels: { list: () => list, subscribeList: () => () => {}, ensureList: () => {} },
    messages: { send: (channelId, content) => session.outbox.send({ kind: 9, content, tags: [["h", channelId]] }) },
  });
}

/** The report a sent status message carries (its json block). */
export const sentReport = (sent) => JSON.parse(statusMessageJson(sent.content));
