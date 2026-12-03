// Smoke render of the EL Hub pages with a tiny stand-in for React: every component runs once with
// default hook values, so a typo or a missing name in a view fails here. Not the Buzz host.
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, apply } from "./plugin.js";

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
export function mount({ statuses = {}, services: extra = {}, session: sessionExtra = {} } = {}) {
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
  apply({ react: fakeReact, reflect: { get: (n) => services[n] }, pages: { register: (p) => pages.push(p) }, effect: (fn) => { cleanups.push(fn()); } });
  return { pages, services, session, stop: () => cleanups.forEach((c) => c?.()) };
}

test("Hub renders Plugins, Readiness, Team status, setup report and Diagnostics", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  const m = mount({ statuses });
  const main = m.pages.find((p) => p.id === "main");
  const tree = render(fakeReact.createElement(main.component, {}));
  const all = text(tree);
  assert.match(all, /EL Hub/);
  assert.match(all, /Readiness · /);
  assert.match(all, /Team status/);
  assert.match(all, /Share a setup report/);
  assert.match(all, /Diagnostics/);
  assert.match(all, /Manage plugins/);
  assert.ok(!/Vertical Int Setup|Setup · Readiness/.test(all));
  m.stop();
});

test("Browse channels page renders without a channel directory", () => {
  const m = mount();
  const page = m.pages.find((p) => p.id === "channels");
  assert.ok(page, "registered");
  assert.match(text(render(fakeReact.createElement(page.component, {}))), /does not let plugins list channels/);
  m.stop();
});
