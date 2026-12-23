// Linear on its own (AGENTS.md, One repository, independent plugins): it draws no written link (an issue link's short
// name and mark are el-unfurl's), its window slot and Standups' claim cannot break either side, it styles only its own elements and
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
const PREVIEW_SLOT = Symbol.for("enrichlayer.linear.preview.v1");

/** What the test registers and draws. */
type Drawn = Readonly<{ component: ComponentType<Readonly<Record<string, unknown>>> }>;
type LinkRenderer = Drawn & Readonly<{ id: string; title: string; order?: number; className: string; matches(url: string): boolean }>;
type Registered = { links: LinkRenderer[]; accessories: Drawn[]; panels: Drawn[] };

/** Activates Linear alone on a fake Buzz; `conversation` and `navigation` replace those services when given. */
function harness(t: TestContext, { conversation, navigation, relay, description = "", body = "" }: { description?: string; body?: string; conversation?: object; navigation?: object; relay?: object } = {}) {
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
      const data = /query ProjectPreview/.test(query)
        ? { project: { slugId: variables.id, name: "Example project", url: "https://linear.app/el/project/example-abcdef123456",
          progress: 0.63, status: { name: "Started" }, health: "atRisk", lead: { displayName: "Lead" }, targetDate: "2027-01-01" } }
        : /query IssuePreview/.test(query)
        ? { issue: { identifier: variables.id, title: `Preview of ${variables.id}`, url: `https://linear.app/el/issue/${variables.id}/x`, state: { name: "Todo", type: "unstarted" } } }
        : /query Issue\(/.test(query)
          ? { issue: { id: "id-1", identifier: "GRO-1", title: "One", url: "https://linear.app/el/issue/GRO-1/one", priorityLabel: "No priority", updatedAt: "2026-12-01T00:00:00.000Z",
            sortOrder: 1, state: { id: "s", name: "Todo", type: "unstarted", position: 0 }, team: { id: "t", key: "GRO", name: "Growth" }, project: null, assignee: null,
            labels: { nodes: [] }, description, comments: { nodes: body ? [{ id: "c1", createdAt: "2026-12-01T00:00:00.000Z", body }] : [], pageInfo: { hasNextPage: false, endCursor: null } }, relations: { nodes: [] }, inverseRelations: { nodes: [] },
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

test("a written issue link is el-unfurl's to draw: Linear registers no link renderer", (t) => {
  const p = harness(t);
  assert.deepEqual(p.registered.links, []);
});

test("Buzz without registerLink: activation does not throw", (t) => {
  const accessories: string[] = [];
  assert.doesNotThrow(() => harness(t, { conversation: { registerAccessory: (value: { id: string }) => accessories.push(value.id) } }));
  assert.deepEqual(accessories, [], "Linear draws no card under a message");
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
  assert.deepEqual(matched, []);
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

test("Linear renders wide Markdown tables in descriptions and comments without interpreting HTML", async (t) => {
  const description = [
    "Sources",
    "| Source | What it holds | Size | Newest data | Usable for v3? |",
    "|---|---|---:|:---:|---|",
    "| `public.linkedin_job` | Open \\| closed | 42 | **Today** | [Yes](https://linear.app) |",
    "| `a|b` | <img src=x> | 0 | | [bad](javascript:alert) |",
    "## Next",
    "A | B", "---|---|---", "", "```", "A | B", "---|---", "```",
  ].join("\r\n");
  const body = "A | B\n---|---\n*one* | ~~two~~\n\n> **Note**\n\n---\n- [x] Done\n- [ ] Pending";
  const p = harness(t, { description, body });
  await p.render(h(present(p.registered.panels[0]).component, { target: "https://linear.app/el/issue/GRO-1/one" }));
  const detail = present(document.querySelector(".el-description"));
  assert.equal(detail.querySelectorAll("table").length, 1);
  const table = present(detail.querySelector("table"));
  assert.equal(table.querySelectorAll("th[scope=col]").length, 5);
  assert.equal(table.rows.length, 3);
  assert.equal(table.rows[1].cells[1].textContent, "Open | closed");
  assert.equal(table.rows[1].cells[2].style.textAlign, "right");
  assert.equal(table.querySelector("strong")?.textContent, "Today");
  assert.equal(table.querySelectorAll("a").length, 1);
  assert.equal(table.rows[2].cells[0].querySelector("code")?.textContent, "a|b");
  assert.equal(table.querySelector("img"), null);
  assert.equal(detail.querySelector("h3")?.textContent, "Next");
  assert.equal(detail.querySelector("pre")?.textContent, "A | B\n---|---");
  const comments = present(document.querySelector(".el-comments"));
  assert.equal(comments.querySelector("td em")?.textContent, "one");
  assert.equal(comments.querySelector("td del")?.textContent, "two");
  assert.equal(comments.querySelector("blockquote strong")?.textContent, "Note");
  assert.ok(comments.querySelector("hr"));
  assert.deepEqual([...comments.querySelectorAll('li [role="img"]')].map(marker => marker.getAttribute("aria-label")), ["Completed", "Incomplete"]);
});

test("issue links keep Buzz's small rail slot from the first frame through lookup and workspace mismatch", async t => {
  type Renderer = Drawn & { order: number; rail: boolean; sizes(): object; matches(url: string): boolean };
  const previews: Renderer[] = [];
  const frames: { loading: boolean; title: string; caption: string; open(): boolean; dismiss(): Promise<void> }[] = [];
  const p = harness(t, { conversation: {
    ui: { SmallCard(props: typeof frames[number]) {
      frames.push(props);
      return h("article", null, props.title, props.caption);
    } },
    registerLinkPreview(value: Renderer) { previews.push(value); },
  } });
  const renderer = present(previews[0]);
  const url = "https://linear.app/el/issue/FE-2451/example";
  assert.ok(renderer.order < 0 && renderer.rail && renderer.matches(url));
  assert.deepEqual(renderer.sizes(), { small: true, prefer: "small" });
  assert.equal(renderer.matches("https://linear.app/el/project/FE-2451"), false);
  const dismiss = async () => {};
  const props = { url, open: () => true, dismiss };
  await p.render(h(renderer.component, props));
  assert.equal(frames.length, 0, "no draft lookup");
  await p.render(h(renderer.component, { ...props, messageId: "m1" }));
  assert.equal(present(frames[0]).loading, true);
  const loaded = present(frames.at(-1));
  assert.equal(loaded.loading, false);
  assert.equal(loaded.title, "Preview of FE-2451");
  assert.equal(loaded.caption, "FE-2451 · Todo");
  assert.equal(loaded.dismiss, dismiss);
  assert.equal(loaded.open(), true);
  const card = present(document.querySelector("article"));
  await p.render(h(renderer.component, { ...props, messageId: "m2", url: url.replace("/el/", "/other/") }));
  assert.equal(document.querySelector("article"), card);
  assert.equal(card.textContent, "FE-2451Linear");
});

test("project overview and short links share the native rail and require a matching workspace", async t => {
  const previews: (Drawn & { matches(url: string): boolean })[] = [];
  const p = harness(t, { conversation: {
    ui: { SmallCard({ title, caption }: { title: string; caption: string }) { return h("article", null, title, caption); } },
    registerLinkPreview(value: typeof previews[number]) { previews.push(value); },
  } });
  const card = present(previews[0]);
  for (const slug of ["example-abcdef123456/overview", "abcdef123456"]) {
    const url = "https://linear.app/el/project/" + slug;
    assert.ok(card.matches(url));
    await p.render(h(card.component, { url, messageId: "m1" }));
    assert.equal(present(document.querySelector("article")).textContent, "Example project 63% · Started · At risk · Lead · Due 2027-01-01");
  }
  assert.ok(!card.matches("https://linear.app/el/project/not-a-slug"));
  await p.render(h(card.component, { url: "https://linear.app/other/project/abcdef123456", messageId: "m1" }));
  assert.equal(present(document.querySelector("article")).textContent, "Linear projectother");
});
