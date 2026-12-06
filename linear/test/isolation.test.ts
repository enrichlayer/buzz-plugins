// Linear on its own (AGENTS.md, One repository, independent plugins): it owns Linear links (an issue URL reads as its key
// with Linear's mark), its window slot and Standups' claim cannot break either side, it styles only its own elements and
// removes only its own stylesheet, and a link into another plugin's page (Reviews) fails with a sentence.
import test from "node:test";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import type { ComponentType, ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { graphqlRequest, host, present } from "./helpers.ts";
import { apply } from "./plugin.ts";

const h = React.createElement;
const ISSUE_URL = "https://linear.app/el/issue/GRO-1476/fix-the-sitemap";
const PREVIEW_SLOT = Symbol.for("enrichlayer.linear.preview.v1");
const CLAIMS_SLOT = Symbol.for("enrichlayer.standups.claims.v1");

/** What the test registers and draws. */
type Drawn = Readonly<{ component: ComponentType<Readonly<Record<string, unknown>>> }>;
type LinkRenderer = Drawn & Readonly<{ id: string; title: string; order?: number; className: string; matches(url: string): boolean }>;
type Registered = { links: LinkRenderer[]; accessories: Drawn[]; panels: Drawn[] };

/** Activates Linear alone on a fake Buzz; `conversation` and `navigation` replace those services when given. */
function harness(t: TestContext, { conversation, navigation, relay }: { conversation?: object; navigation?: object; relay?: object } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  const registered: Registered = { links: [], accessories: [], panels: [] };
  const disposers: (() => void)[] = [];
  apply(host({
    react: React,
    pages: { register() {} },
    panels: { register: (value: Drawn) => { registered.panels.push(value); } },
    relay,
    host: { request: async (input: { body: string }) => {
      const { query, variables } = graphqlRequest(input.body);
      const data = /query IssuePreview/.test(query)
        ? { issue: { identifier: variables.id, title: `Preview of ${variables.id}`, url: `https://linear.app/el/issue/${variables.id}/x`, state: { name: "Todo", type: "unstarted" } } }
        : /query Issue\(/.test(query)
          ? { issue: { id: "id-1", identifier: "GRO-1", title: "One", url: "https://linear.app/el/issue/GRO-1/one", priorityLabel: "No priority", updatedAt: "2026-12-01T00:00:00.000Z",
            sortOrder: 1, state: { id: "s", name: "Todo", type: "unstarted", position: 0 }, team: { id: "t", key: "GRO", name: "Growth" }, project: null, assignee: null,
            labels: { nodes: [] }, description: "", comments: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } }, relations: { nodes: [] }, inverseRelations: { nodes: [] },
            createdAt: "2026-12-01T00:00:00.000Z", teamStates: { states: { nodes: [] } }, history: { nodes: [] } } }
          : {};
      return { status: 200, body: JSON.stringify({ data }) };
    } },
    agents: { addTool() {}, addInstructions() {} },
    conversation: conversation ?? {
      registerLink: (value: LinkRenderer) => { registered.links.push(value); },
      registerAccessory: (value: Drawn) => { registered.accessories.push(value); },
    },
    navigation: navigation ?? { open: async () => ({ status: "opened" }) },
    reflect: { get: () => undefined },
    effect: (setup: () => void | (() => void)) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const settle = () => React.act(async () => { for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0)); });
  return {
    registered, settle,
    dispose: () => { for (const dispose of disposers.splice(0).reverse()) dispose(); },
    render: async (element: ReactElement) => { await React.act(async () => root.render(element)); await settle(); },
  };
}

test("an issue link reads as its key with Linear's mark, registered at Buzz's default band", async (t) => {
  const p = harness(t);
  const [link] = p.registered.links;
  assert.deepEqual({ id: present(link).id, title: present(link).title, order: present(link).order, className: present(link).className },
    { id: "linear-issue-links", title: "Linear issue links", order: undefined, className: "el-linear-key-link" });
  assert.deepEqual(["https://linear.app/el/issue/GRO-1476", "https://linear.app/el/project/sitemap-abc", "https://example.com/el/issue/GRO-1476"].map(present(link).matches),
    [true, false, false]);
  await p.render(h("a", { href: ISSUE_URL, className: present(link).className }, h(present(link).component, { url: ISSUE_URL })));
  const anchor = present(document.querySelector("a"));
  assert.equal(anchor.textContent, "GRO-1476");
  const mark = present(anchor.querySelector(".el-linear-key-lead > svg.el-linear-key-icon"));
  assert.deepEqual([mark.getAttribute("aria-hidden"), mark.getAttribute("fill")], ["true", "currentColor"]);
  assert.equal(present(anchor.querySelector(".el-linear-key-lead")).textContent, "G");
  // At Buzz's default band a tie goes to the lower contribution key (`<plugin id>/<id>`, plugins/contributions.ts:40):
  // Linear's wins over el-unfurl's short links, which register the same link at 0 until el-unfurl's release drops them.
  assert.ok("enrichlayer.linear/linear-issue-links" < "enrichlayer.unfurl/short-links");
});

test("Buzz without registerLink: no issue links, and activation does not throw", (t) => {
  const accessories: string[] = [];
  assert.doesNotThrow(() => harness(t, { conversation: { registerAccessory: (value: { id: string }) => accessories.push(value.id) } }));
  assert.deepEqual(accessories, ["linear-mentions"]);
});

test("the slot Standups reads: Linear's preview is there while Linear runs, and unexpected props draw nothing", async (t) => {
  const p = harness(t);
  const Shared: ComponentType<Readonly<Record<string, unknown>>> = present(Reflect.get(window, PREVIEW_SLOT));
  for (const props of [{}, { id: 7, workspaces: [null] }, { id: "GRO-11", workspaces: "el" }, { id: "GRO-11", workspaces: [3] }, { id: "GRO-11", workspaces: [null], open: "x" }]) {
    await p.render(h("div", { id: "slot" }, h(Shared, props)));
    assert.equal(present(document.querySelector("#slot")).childElementCount, 0, JSON.stringify(props));
  }
  await p.render(h("div", { id: "slot" }, h(Shared, { id: "GRO-11", workspaces: [null] })));
  assert.equal(present(document.querySelector("#slot a[data-el-linear-preview]")).textContent, "GRO-11TodoPreview of GRO-11");
  p.dispose();
  assert.equal(Reflect.get(window, PREVIEW_SLOT), undefined, "dispose empties the slot");
});

test("a Standups claim that throws leaves the message unclaimed: Linear's previews still draw", async (t) => {
  const p = harness(t);
  Reflect.set(window, CLAIMS_SLOT, () => { throw new Error("Standups failed"); });
  const Accessory = present(p.registered.accessories[0]).component;
  await p.render(h(Accessory, { message: { id: "m1", channelId: "c", content: "Working on GRO-11" }, open: () => true }));
  assert.equal(present(document.querySelector("a[data-el-linear-preview]")).textContent, "GRO-11TodoPreview of GRO-11");
});

test("Linear's stylesheet styles only Linear's elements, and dispose removes only it", (t) => {
  const p = harness(t);
  // Elements another plugin draws with the shared markers (a page header and stack, a badge, a button), and a stylesheet
  // of its own: once Standups no longer marks its card with Linear's attributes, no Linear rule may reach them.
  const other = document.createElement("section");
  other.setAttribute("data-el-page-stack", "");
  other.innerHTML = '<header data-el-page-header=""><h1 data-el-page-title="">Deck</h1></header><span data-el-badge="outline">Open</span><button data-el-button="">Go</button>';
  document.body.append(other);
  const foreign = document.createElement("style");
  foreign.textContent = ".el-other { color: red; }";
  document.head.append(foreign);
  const linearSheet = present([...document.head.querySelectorAll("style")].find((style) => style !== foreign));
  const matched: string[] = [];
  // A selector jsdom cannot read would match nothing here without saying so: there must be none.
  const unparsed: string[] = [];
  // Every rule, the shared component styles included (scoped to [data-el-linear] by buzzComponentsRoot).
  const walk = (rules: CSSRuleList) => {
    for (const cssRule of rules) {
      // A style rule has a selector; a group rule (@media) holds rules.
      const rule: Readonly<{ cssText: string; selectorText?: string; cssRules?: CSSRuleList }> = cssRule;
      if (rule.cssRules) { walk(rule.cssRules); continue; }
      if (!rule.selectorText) continue;
      // A rule for a pseudo-element (::marker) styles the element its selector matches without it.
      const selector = rule.selectorText.replace(/::[\w-]+$/, "");
      try {
        for (const element of [other, ...other.querySelectorAll("*")]) if (element.matches(selector)) matched.push(rule.selectorText);
      } catch {
        unparsed.push(rule.selectorText);
      }
    }
  };
  walk(present(linearSheet.sheet).cssRules);
  assert.deepEqual(unparsed, []);
  // Known leaks, kept as in Linear 1.10.0 because other plugins' pages depend on them while Linear is on (styles.ts):
  // the page stack's gap (deck, hub, provision), the page header's margin (deck, review) and the button's cursor (hub,
  // review). Nothing else may match.
  assert.deepEqual(matched, [":root:root:root:root [data-el-page-stack]", ":root:root:root:root [data-el-page-header]", ":root:root:root:root [data-el-button]"]);
  p.dispose();
  assert.deepEqual([...document.head.querySelectorAll("style")], [foreign], "Linear removes its own stylesheet, and only it");
});

test("a Buzz work link into Reviews that cannot open says so in a sentence, never Buzz's reason code", async (t) => {
  const session = {
    viewer: "me",
    channels: { list: () => ({ status: "ready", channels: [{ id: "ch-1", name: "general" }] }), ensureList() {}, subscribeList: () => () => {} },
    read: async (filters: readonly Readonly<{ kinds: readonly number[] }>[]) => (present(filters[0]).kinds.includes(1618)
      ? [{ id: "review-1", kind: 1618, content: "Review", created_at: 1, tags: [["r", "https://linear.app/el/issue/GRO-1/one"], ["h", "ch-1"], ["subject", "Sitemap review"]] }] : []),
  };
  const connection = { status: "ready", scope: "https://relay.test:me", generation: 1, session };
  const relay = { snapshot: () => connection, subscribe: () => () => {} };
  const opened: unknown[] = [];
  const p = harness(t, { relay, navigation: { open: async (target: unknown) => { opened.push(target); return { status: "failed", reason: "unavailable" }; } } });
  await p.render(h(present(p.registered.panels[0]).component, { target: "https://linear.app/el/issue/GRO-1/one" }));
  const button = present([...document.querySelectorAll("button")].find((item) => item.textContent === "Sitemap review"));
  await React.act(async () => { button.click(); });
  await p.settle();
  assert.equal(opened.length, 1);
  const alert = present([...document.querySelectorAll(".el-buzz-work [role=alert]")].at(-1));
  assert.equal(alert.textContent, "Buzz could not open this review.");
  assert.doesNotMatch(String(document.body.textContent), /unavailable/);
});
