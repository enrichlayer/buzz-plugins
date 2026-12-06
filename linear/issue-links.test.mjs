// Issue links drawn as their keys (src/issue-links.ts): a link to a Linear issue in a message reads as GRO-1476 through
// Buzz's ctx.conversation.registerLink, and Buzz keeps the anchor. The host below draws a registered link as Buzz does
// (block/buzz-app v1.0.12-preview.5 src/features/conversation/MessageLink.tsx:361-400, resolveMatch in
// src/plugins/contributions.ts:15-46): the lowest order among matching renderers wins, ties by key; the winner's
// component is drawn inside Buzz's own <a href title=url class=renderer.className>, which keeps the click, keyboard,
// focus and link menu.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import * as plugin from "./plugin.js";
import { webLinkKey } from "../enrich/plugin.js";

const h = React.createElement;
const ISSUE = "https://linear.app/el/issue/GRO-1476/fix-the-sitemap";

/** Activates the plugin on a fake Buzz; `conversation` replaces the conversation service's registrations. */
function harness(t, { key = "", conversation } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (key) localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  const registered = { links: [], linkPreviews: [], accessories: [], panels: [] };
  const requests = [];
  const disposers = [];
  const ctx = {
    react: React,
    pages: { register() {} },
    panels: { register: (value) => { registered.panels.push(value); } },
    host: { request: async (input) => {
      requests.push(input);
      // Linear answers an issue preview with the issue; anything else with nothing.
      const { query, variables } = JSON.parse(input.body);
      const issue = /query IssuePreview/.test(query)
        ? { identifier: variables.id, title: `Preview of ${variables.id}`, url: `https://linear.app/el/issue/${variables.id}/x`, state: { name: "Todo", type: "unstarted" } } : null;
      return { status: 200, body: JSON.stringify({ data: { issue } }) };
    } },
    agents: { addTool() {}, addInstructions() {} },
    conversation: conversation ?? {
      registerLink: (value) => { registered.links.push(value); },
      registerLinkPreview: (value) => { registered.linkPreviews.push(value); },
      registerAccessory: (value) => { registered.accessories.push(value); },
    },
    navigation: { open: async () => ({ status: "opened" }) },
    reflect: { get: () => undefined },
    effect: (setup) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
  };
  plugin.apply(ctx);
  const root = createRoot(document.querySelector("main"));
  t.after(async () => {
    await React.act(() => root.unmount());
    for (const dispose of disposers.splice(0).reverse()) dispose();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) delete globalThis[name];
  });
  return { ctx, registered, requests, render: (element) => React.act(async () => root.render(element)) };
}

/** Buzz's resolveMatch: the lowest order among the renderers that match, ties to the lower key. */
function resolveMatch(renderers, url) {
  let winner, best = 0;
  for (const entry of renderers) {
    if (!entry.matches(url)) continue;
    const order = typeof entry.order === "function" ? entry.order(url) : Number.isFinite(entry.order) ? entry.order : 0;
    if (!winner || order < best || (order === best && entry.key < winner.key)) { winner = entry; best = order; }
  }
  return winner;
}
/** Buzz's own Links renderer (bundled/links/index.tsx): every web link, at 100, drawn as its address. */
const buzzLinks = { key: "links/links", matches: (url) => /^https?:\/\//.test(url), order: () => 100, className: "buzz-link", component: ({ url }) => url };
/** Enrich Layer's (enrich/src/message-links.ts): profiles and company websites, linear.app included, at 50. */
const enrichLinks = { key: "enrichlayer.enrich/enrich-links", matches: (url) => webLinkKey(url) !== null, order: 50, className: "el-enrich-link", component: ({ url }) => `${url} [Enrich]` };

/** A link as Buzz's MessageLink draws it: its anchor around the winning renderer's drawing. */
function HostLink({ url, renderers, written = "bare", interactive = true, onOpenLink = () => true }) {
  const entry = resolveMatch(renderers, url);
  const Content = entry?.component;
  const content = Content ? h(Content, { url, written, interactive, messageId: "m1" }) : url;
  if (!interactive) return h("span", { className: entry?.className }, content);
  return h("a", { href: url, title: url, target: "_blank", rel: "noopener noreferrer", className: entry?.className,
    onClick: (event) => { if (onOpenLink(url)) event.preventDefault(); } }, content);
}
const withKeys = (links) => links.map((link) => ({ ...link, key: `enrichlayer.linear/${link.id}` }));

test("registers one link renderer, at the default band, without a Linear key", (t) => {
  const { registered, requests } = harness(t);
  assert.equal(registered.links.length, 1);
  const [link] = registered.links;
  assert.deepEqual({ id: link.id, title: link.title, order: link.order, className: link.className },
    { id: "linear-issue-links", title: "Linear issue links", order: undefined, className: "el-linear-link" });
  // Registered and drawn with nothing read: no Linear key, no request.
  assert.deepEqual(requests, []);
  // The previews, the accessory and the panel are registered as before.
  assert.deepEqual([registered.linkPreviews.map((p) => p.id), registered.accessories.map((a) => a.id), registered.panels.map((p) => p.id)],
    [["linear-issue"], ["linear-mentions"], ["issue"]]);
});

test("only links to a Linear issue match: not projects, documents, views or other sites", (t) => {
  const [link] = harness(t).registered.links;
  const matching = [ISSUE, "https://linear.app/el/issue/GRO-1476", "https://linear.app/el/issue/gro-1476/x?y=1#comment-1",
    // Buzz hands a renderer the link without the sentence's trailing punctuation (GFM autolinks); a slug may end in it.
    "https://linear.app/el/issue/GRO-1476/fix-it."];
  const other = ["https://linear.app/el/project/sitemap-abc", "https://linear.app/el/document/notes-123", "https://linear.app/el/view/mine-1",
    "https://linear.app/el/team/GRO/active", "https://linear.app/el/settings", "https://linear.app/el/issue/GRO-1476.",
    "http://linear.app/el/issue/GRO-1476", "https://example.com/el/issue/GRO-1476", "https://github.com/a/b/issues/1476"];
  assert.deepEqual(matching.map(link.matches), matching.map(() => true));
  assert.deepEqual(other.map(link.matches), other.map(() => false));
});

test("an issue link reads as its key, with Buzz's link icon, kept inside Buzz's anchor", async (t) => {
  const { registered, render } = harness(t);
  const renderers = withKeys(registered.links);
  await render(h("p", null, "See ", h(HostLink, { url: ISSUE, renderers }), "."));
  const anchor = document.querySelector("a");
  assert.equal(document.querySelector("p").textContent, "See GRO-1476.");
  assert.deepEqual([anchor.getAttribute("href"), anchor.title, anchor.className], [ISSUE, ISSUE, "el-linear-link"]);
  assert.equal(anchor.innerHTML, '<span><span class="el-linear-link-lead"><svg class="el-linear-link-icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
    + '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"></path><path d="M3.6 9h16.8"></path><path d="M3.6 15h16.8"></path><path d="M11.5 3a17 17 0 0 0 0 18"></path><path d="M12.5 3a17 17 0 0 1 0 18"></path></svg>G</span>RO-1476</span>');
  // Nothing inside takes focus or a click of its own: the anchor is the link, as Buzz draws it.
  assert.equal(anchor.querySelectorAll("a, button, input, [tabindex], [role]").length, 0);
});

test("bare, <url>, labelled and composer links all read as the key, and the same link twice reads twice", async (t) => {
  const { registered, render } = harness(t);
  const renderers = withKeys(registered.links);
  await render(h("p", null,
    h(HostLink, { url: ISSUE, renderers, written: "bare" }), " ",
    h(HostLink, { url: ISSUE, renderers, written: "angle" }), " ",
    // Buzz gives a renderer no label (only `written`), so a labelled link reads as the key too.
    h(HostLink, { url: ISSUE, renderers, written: "labeled" }), " ",
    // A composer's link chip (interactive false) is a span, as Buzz draws it.
    h(HostLink, { url: "https://linear.app/el/issue/gro-7/x", renderers, written: "bare", interactive: false }), " ",
    h(HostLink, { url: ISSUE, renderers, written: "bare" })));
  assert.deepEqual([...document.querySelectorAll("p > *")].map((node) => [node.tagName, node.textContent]),
    [["A", "GRO-1476"], ["A", "GRO-1476"], ["A", "GRO-1476"], ["SPAN", "GRO-7"], ["A", "GRO-1476"]]);
});

test("the click and the link menu stay Buzz's: the full URL opens, beside the conversation through the issue panel", async (t) => {
  const { registered, render } = harness(t);
  const renderers = withKeys(registered.links);
  const opened = [];
  await render(h(HostLink, { url: ISSUE, renderers, onOpenLink: (url) => { opened.push(url); return true; } }));
  const anchor = document.querySelector("a");
  const menus = [];
  anchor.addEventListener("contextmenu", (event) => menus.push(event.defaultPrevented));
  // A click on the key's text, and on its icon, reaches Buzz's anchor with the URL; a right click reaches Buzz's menu.
  for (const target of [anchor.querySelector(".el-linear-link-lead"), anchor.querySelector("svg"), anchor.firstChild]) {
    await React.act(async () => { target.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); });
  }
  anchor.querySelector("svg").dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  assert.deepEqual(opened, [ISSUE, ISSUE, ISSUE]);
  assert.deepEqual(menus, [false]);
  // Buzz opens a link whose panel matches beside the conversation, and offers that panel in the link menu: Linear's.
  assert.equal(registered.panels[0].matches(ISSUE), true);
});

test("ahead of Buzz's own web link and Enrich Layer's company link, only for issue links", async (t) => {
  const { registered, render } = harness(t);
  const renderers = [buzzLinks, enrichLinks, ...withKeys(registered.links)];
  const project = "https://linear.app/el/project/sitemap-abc";
  await render(h("p", null, h(HostLink, { url: ISSUE, renderers }), " ", h(HostLink, { url: project, renderers }), " ",
    h(HostLink, { url: "https://example.com/el/issue/GRO-1476", renderers })));
  assert.deepEqual([...document.querySelectorAll("a")].map((a) => [a.className, a.textContent]), [
    ["el-linear-link", "GRO-1476"],
    ["el-enrich-link", `${project} [Enrich]`],
    ["el-enrich-link", "https://example.com/el/issue/GRO-1476 [Enrich]"],
  ]);
  // Without Enrich Layer, every other link is Buzz's own.
  assert.equal(resolveMatch([buzzLinks, ...withKeys(registered.links)], project), buzzLinks);
});

test("Buzz without registerLink: nothing changes and activation does not throw", (t) => {
  const registered = [];
  const register = (kind) => (value) => registered.push([kind, value.id]);
  // Older Buzz: previews and the accessory only.
  assert.doesNotThrow(() => harness(t, { conversation: { registerLinkPreview: register("preview"), registerAccessory: register("accessory") } }));
  assert.deepEqual(registered, [["preview", "linear-issue"], ["accessory", "linear-mentions"]]);
});

test("Buzz 1.0.11, whose link renderers get only { url }, draws the key", async (t) => {
  const links = [];
  const { render } = harness(t, { conversation: { registerLink: (value) => links.push(value), registerAccessory() {} } });
  const Content = links[0].component;
  await render(h("a", { href: ISSUE }, h(Content, { url: ISSUE })));
  assert.equal(document.querySelector("a").textContent, "GRO-1476");
});

test("the message accessory previews no issue linked as <url>, Buzz's opt-out from a preview", async (t) => {
  // Buzz hands an accessory no tags (block/buzz-app src/features/relay/contracts.ts ChannelMessage, v1.0.11 to
  // v1.0.12-preview.5), so <url> is the only opt-out; on a Buzz without its own link cards the accessory previews links.
  const accessories = [];
  const { render } = harness(t, { key: "lin_api_test", conversation: { registerAccessory: (value) => accessories.push(value) } });
  const Accessory = accessories[0].component;
  const issue = "https://linear.app/el/issue/GRO-16/x";
  await render(h(React.Fragment, null,
    h("div", { id: "angle" }, h(Accessory, { message: { id: "m1", channelId: "c", content: `see <${issue}>` }, open: () => true })),
    h("div", { id: "bare" }, h(Accessory, { message: { id: "m2", channelId: "c", content: `see ${issue}` }, open: () => true }))));
  for (let i = 0; i < 10; i++) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.equal(document.querySelector("#angle").childElementCount, 0);
  assert.equal(document.querySelector("#bare a[data-el-linear-preview]")?.textContent, "GRO-16TodoPreview of GRO-16");
});
