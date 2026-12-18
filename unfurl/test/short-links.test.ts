// Short link names (src/short-links.ts): Linear issue, Intercom conversation and gitlab.com merge request and issue
// links read as short names through Buzz's ctx.conversation.registerLink, and Buzz keeps the anchor. The host below draws a registered link as Buzz does
// (block/buzz-app v1.0.12-preview.5 src/features/conversation/MessageLink.tsx:361-400, resolveMatch in
// src/plugins/contributions.ts:15-46): the lowest order among matching renderers wins, ties to the lower key
// (`<plugin id>/<renderer id>`); the winner's component is drawn inside Buzz's own <a href title=url class=className>.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, LINK_MARKS, shortLinkName } from "./plugin.ts";
import type { ComponentType } from "react";
import { host as context, present, type CardProps, type Renderer } from "./fakes.ts";

// Enrich Layer's built plugin.js: this test declares only the function it calls (a contract between the two plugins).
const { webLinkKey }: { webLinkKey: (url: string) => string | null } = await import(new URL("../../enrich/plugin.js", import.meta.url).href);

/** el-unfurl's link renderer as registered: its order is one per URL. */
type Registered = Omit<Renderer, "order"> & { order: (url: string) => number };
/** A link renderer as Buzz's resolveMatch sees it: keyed by plugin and id. */
type Entry = {
  key: string;
  matches(url: string): boolean;
  order?: number | ((url: string) => number) | undefined;
  className?: string | undefined;
  component: ComponentType<CardProps>;
};

const h = React.createElement;
const ISSUE = "https://linear.app/el/issue/GRO-1476/fix-the-sitemap";
const INTERCOM = "https://app.intercom.com/a/inbox/abc123/inbox/shared/all/conversation/215467";
const MERGE_REQUEST = "https://gitlab.com/vertical-int/plausible/-/merge_requests/12";
const GITLAB_ISSUE = "https://gitlab.com/vertical-int/infrastructure/-/issues/7";

/** Activates el-unfurl on a fake Buzz; `conversation` replaces the conversation service. */
function harness(t: TestContext, { conversation }: { conversation?: object } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const registered: { links: Registered[]; linkPreviews: Renderer[] } = { links: [], linkPreviews: [] };
  const requests: unknown[] = [];
  const host = {
    async request(input: unknown) { requests.push(input); throw new Error("nothing is fetched for a link"); },
    async readPage(url: string) { requests.push(url); return { status: 404 }; },
    async requestBytes({ url }: { url: string }) { requests.push(url); return { status: 404, headers: {}, body: new Uint8Array() }; },
  };
  apply(context({
    react: React,
    host,
    conversation: conversation ?? {
      registerLink: (value: Registered) => { registered.links.push(value); },
      registerLinkPreview: (value: Renderer) => { registered.linkPreviews.push(value); },
    },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  return { registered, requests, render: (element: React.ReactNode) => React.act(async () => root.render(element)) };
}

/** Buzz's resolveMatch: the lowest order among the renderers that match, ties to the lower key. */
function resolveMatch(renderers: readonly Entry[], url: string) {
  let winner: Entry | undefined, best = 0;
  for (const entry of renderers) {
    if (!entry.matches(url)) continue;
    const order = typeof entry.order === "function" ? entry.order(url) : typeof entry.order === "number" && Number.isFinite(entry.order) ? entry.order : 0;
    if (!winner || order < best || (order === best && entry.key < winner.key)) { winner = entry; best = order; }
  }
  return winner;
}
const SERVICES = /^(?:[\w-]+\.)*(?:github\.com|gitlab\.com|figma\.com|notion\.so|slack\.com)$/;
/** Buzz's own Links renderer (bundled/links/index.tsx, the same at v1.0.11): services at 0, other web links at 100. */
const buzzLinks: Entry = { key: "buzz.links/links", matches: (url: string) => /^https?:\/\//.test(url),
  order: (url: string) => SERVICES.test(new URL(url).hostname) ? 0 : 100, className: "buzz-link", component: ({ url }: CardProps) => url };
/** Buzz's bundled GitHub renderer (bundled/github/index.tsx, on by default): its references at -1. */
const buzzGitHub: Entry = { key: "buzz.github/pull", order: -1, className: "buzz-link",
  matches: (url: string) => /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\/(?:pull|issues)\/[1-9]\d*|\/commit\/[a-f0-9]{7,40})?\/?$/i.test(url),
  component: ({ url }: CardProps) => "GitHub " + new URL(url).pathname };
/** Enrich Layer's (enrich/src/message-links.ts): profiles and company websites, at 50. */
const enrichLinks: Entry = { key: "enrichlayer.enrich/enrich-links", matches: (url: string) => webLinkKey(url) !== null, order: 50,
  className: "el-enrich-link", component: ({ url }: CardProps) => `${url} [Enrich]` };
/** Linear 1.11's own issue links, at the default band: a teammate still on it keeps the same look, drawn by Linear. */
const oldLinearLinks: Entry = { key: "enrichlayer.linear/linear-issue-links", matches: (url: string) => /^https:\/\/linear\.app\/[^/]+\/issue\//.test(url),
  className: "el-linear-link", component: () => "GRO-1476" };

/** A link as Buzz's MessageLink draws it: its anchor around the winning renderer's drawing. */
function HostLink({ url, renderers, written = "bare", interactive = true }: { url: string; renderers: readonly Entry[]; written?: string; interactive?: boolean }) {
  const entry = resolveMatch(renderers, url);
  const Content = entry?.component;
  const content = Content ? h(Content, { url, written, interactive, messageId: "m1" }) : url;
  if (!interactive) return h("span", { className: entry?.className }, content);
  return h("a", { href: url, title: url, target: "_blank", rel: "noopener noreferrer", className: entry?.className }, content);
}
const withKeys = (links: readonly Registered[]): Entry[] => links.map((link) => ({ ...link, key: `enrichlayer.unfurl/${link.id}` }));

test("registers one link renderer: the default band for Linear and Intercom, -1 for GitLab", (t) => {
  const { registered } = harness(t);
  assert.equal(registered.links.length, 1);
  const [link] = registered.links;
  assert.deepEqual([link.id, link.className], ["short-links", "el-unfurl-link"]);
  assert.deepEqual([ISSUE, INTERCOM, MERGE_REQUEST, GITLAB_ISSUE].map(link.order), [0, 0, -1, -1]);
});

test("Intercom conversation links in the shapes Standups reads, and no other Intercom page", (t) => {
  const [link] = harness(t).registered.links;
  const shapes = [
    "https://app.intercom.com/a/inbox/abc123/inbox/conversation/215467",
    "https://app.intercom.com/a/inbox/abc123/inbox/shared/all/conversation/215467",
    "https://app.intercom.com/a/inbox/abc123/inbox/shared/unassigned/conversation/215467?view=List",
    "https://app.intercom.com/a/inbox/abc123/inbox/view/7012/conversation/215467#part_id=comment-215467-1",
    "https://app.intercom.com/a/inbox/abc123/inbox/admin/5541/conversation/215467",
    "https://app.intercom.com/a/apps/abc123/conversations/215467",
    "https://app.intercom.com/a/apps/abc123/inbox/inbox/all/conversations/215467",
    "https://app.eu.intercom.com/a/inbox/abc123/inbox/shared/all/conversation/215467",
    "https://app.au.intercom.com/a/apps/abc123/conversations/215467",
  ];
  for (const url of shapes) assert.equal(shortLinkName(url), "Intercom #215467", url);
  assert.deepEqual(shapes.map(link.matches), shapes.map(() => true));
  const other = [
    "https://app.intercom.com/a/apps/abc123/settings/channels/email",
    "https://app.intercom.com/a/inbox/abc123/inbox/search?query=export",
    "https://app.intercom.com/a/inbox/abc123/inbox/shared/all",
    "https://intercom.help/acme/articles/123-export",
    "https://app.intercom.io/a/apps/abc123/conversations/215467",
    "http://app.intercom.com/a/apps/abc123/conversations/215467",
    "https://app.intercom.com.evil.test/a/apps/abc123/conversations/215467",
  ];
  assert.deepEqual(other.map(link.matches), other.map(() => false));
});

test("Linear issue links read as the issue's key, with or without the Linear plugin; no other Linear page", (t) => {
  const [link] = harness(t).registered.links;
  const matching = [ISSUE, "https://linear.app/el/issue/GRO-1476", "https://linear.app/el/issue/gro-1476/x?y=1#comment-1",
    "https://linear.app/el/issue/GRO-1476/fix-it."];
  for (const url of matching) assert.equal(shortLinkName(url), "GRO-1476", url);
  assert.deepEqual(matching.map(link.matches), matching.map(() => true));
  const other = ["https://linear.app/el/project/sitemap-abc", "https://linear.app/el/document/notes-123", "https://linear.app/el/view/mine-1",
    "https://linear.app/el/team/GRO/active", "https://linear.app/el/settings", "https://linear.app/el/issue/GRO-1476.",
    "http://linear.app/el/issue/GRO-1476", "https://example.com/el/issue/GRO-1476"];
  for (const url of other) assert.equal(shortLinkName(url), null, url);
  assert.deepEqual(other.map(link.matches), other.map(() => false));
});

test("gitlab.com merge requests read as group/project!n and issues as group/project#n; nothing else on GitLab", (t) => {
  const [link] = harness(t).registered.links;
  assert.equal(shortLinkName(MERGE_REQUEST), "vertical-int/plausible!12");
  assert.equal(shortLinkName(GITLAB_ISSUE), "vertical-int/infrastructure#7");
  assert.equal(shortLinkName(MERGE_REQUEST + "/"), "vertical-int/plausible!12");
  assert.equal(shortLinkName(MERGE_REQUEST + "#note_99"), "vertical-int/plausible!12");
  // A project in subgroups reads as its top-level group and its own name.
  assert.equal(shortLinkName("https://gitlab.com/acme/platform/backend/api/-/merge_requests/301"), "acme/api!301");
  const other = [
    "https://gitlab.com/vertical-int/plausible",
    "https://gitlab.com/vertical-int/plausible/-/merge_requests",
    "https://gitlab.com/vertical-int/plausible/-/merge_requests/12/diffs",
    "https://gitlab.com/vertical-int/plausible/-/pipelines/12",
    "https://gitlab.com/vertical-int/plausible/-/commit/abc1234",
    "https://gitlab.com/vertical-int/-/issues/7",
    "http://gitlab.com/vertical-int/plausible/-/merge_requests/12",
    "https://gitlab.example.com/vertical-int/plausible/-/merge_requests/12",
    "https://gitlab.com:8443/vertical-int/plausible/-/merge_requests/12",
  ];
  assert.deepEqual(other.map(link.matches), other.map(() => false));
});

test("GitHub is left to Buzz, which already names repositories, pull requests, issues and commits", (t) => {
  const [link] = harness(t).registered.links;
  for (const url of ["https://github.com/acme/api", "https://github.com/acme/api/pull/12", "https://github.com/acme/api/issues/7",
    "https://github.com/acme/api/commit/abc1234def"]) {
    assert.equal(link.matches(url), false, url);
    // The standard names these for Standups' cards; el-unfurl draws none of them.
    assert.equal(shortLinkName(url), null, url);
  }
});

test("each short link reads as its name after its site's mark, in the link's colour, inside Buzz's anchor", async (t) => {
  const { registered, render, requests } = harness(t);
  const renderers = withKeys(registered.links);
  await render(h("p", null, "See ", h(HostLink, { url: INTERCOM, renderers }), "."));
  const anchor = present(document.querySelector<HTMLElement>("a"));
  assert.equal(present(document.querySelector<HTMLElement>("p")).textContent, "See Intercom #215467.");
  assert.deepEqual([anchor.getAttribute("href"), anchor.title, anchor.className], [INTERCOM, INTERCOM, "el-unfurl-link"]);
  assert.equal(anchor.innerHTML, '<span><span class="el-unfurl-link-lead"><svg class="el-unfurl-link-icon" viewBox="0 0 24 24" '
    + 'width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false"><path d="' + LINK_MARKS.intercom
    + '" fill-rule="evenodd"></path></svg>I</span>ntercom #215467</span>');
  assert.equal(anchor.querySelectorAll("a, button, input, [tabindex], [role]").length, 0);
  for (const [url, site, text] of [[ISSUE, "linear", "GRO-1476"], [MERGE_REQUEST, "gitlab", "vertical-int/plausible!12"]] as const) {
    await render(h("p", null, h(HostLink, { url, renderers })));
    assert.equal(present(document.querySelector<HTMLElement>("p")).textContent, text);
    assert.equal(present(document.querySelector<HTMLElement>("path")).getAttribute("d"), LINK_MARKS[site]);
  }
  assert.deepEqual(requests, [], "nothing is fetched for a short link");
});

test("bare, <url>, labelled and composer links all read as the short name", async (t) => {
  const { registered, render } = harness(t);
  const renderers = withKeys(registered.links);
  await render(h("p", null,
    h(HostLink, { url: INTERCOM, renderers, written: "bare" }), " ",
    h(HostLink, { url: INTERCOM, renderers, written: "angle" }), " ",
    // Buzz gives a renderer no label (only `written`), so a labelled link reads as the short name too.
    h(HostLink, { url: INTERCOM, renderers, written: "labeled" }), " ",
    h(HostLink, { url: GITLAB_ISSUE, renderers, written: "bare", interactive: false })));
  assert.deepEqual([...document.querySelectorAll("p > *")].map((node) => [node.tagName, node.textContent]),
    [["A", "Intercom #215467"], ["A", "Intercom #215467"], ["A", "Intercom #215467"], ["SPAN", "vertical-int/infrastructure#7"]]);
});

test("beside Buzz's Links and GitHub and Enrich Layer: each link goes to the renderer it should", (t) => {
  const { registered } = harness(t);
  const ours = withKeys(registered.links);
  const all = [buzzLinks, buzzGitHub, enrichLinks, ...ours];
  const winner = (renderers: readonly Entry[], url: string) => resolveMatch(renderers, url)?.key;
  // Intercom: a web link to Buzz (100) and a company website to Enrich Layer (50); ours at 0.
  assert.equal(winner(all, INTERCOM), "enrichlayer.unfurl/short-links");
  // GitLab: Buzz's Links claims gitlab.com at 0 and would win the tie by its key; ours at -1 wins the two shapes only.
  assert.equal(winner(all, MERGE_REQUEST), "enrichlayer.unfurl/short-links");
  assert.equal(winner(all, GITLAB_ISSUE), "enrichlayer.unfurl/short-links");
  assert.equal(winner(all, "https://gitlab.com/vertical-int/plausible/-/pipelines/12"), "buzz.links/links");
  // Linear: a web link to Buzz (100) and a company website to Enrich Layer (50); ours at 0, whether or not the Linear
  // plugin runs (it draws no written links). Beside Linear 1.11, which drew them itself at 0, Linear's key wins the
  // tie: the same key and mark, drawn once.
  assert.equal(winner(all, ISSUE), "enrichlayer.unfurl/short-links");
  assert.equal(winner([buzzLinks, ...ours], ISSUE), "enrichlayer.unfurl/short-links");
  assert.equal(winner([...all, oldLinearLinks], ISSUE), "enrichlayer.linear/linear-issue-links");
  // GitHub stays with Buzz's GitHub renderer, and any other page with Buzz or Enrich Layer.
  assert.equal(winner(all, "https://github.com/acme/api/pull/12"), "buzz.github/pull");
  assert.equal(winner(all, "https://news.example.org/story"), "enrichlayer.enrich/enrich-links");
  assert.equal(winner(all, "https://linear.app/el/project/sitemap-abc"), "enrichlayer.enrich/enrich-links");
});

test("Buzz without registerLink: nothing changes and activation does not throw; the cards stay", (t) => {
  const { registered } = harness(t, { conversation: { registerLinkPreview() {} } });
  assert.deepEqual(registered.links, []);
});

test("Buzz 1.0.11, whose link renderers get only { url }, draws the short name", async (t) => {
  const { registered, render } = harness(t);
  const [link] = registered.links;
  await render(h("a", { href: GITLAB_ISSUE }, h(link.component, { url: GITLAB_ISSUE })));
  assert.equal(present(document.querySelector<HTMLElement>("a")).textContent, "vertical-int/infrastructure#7");
});

test("a Linear issue link gets no card: el-unfurl claims it ahead of Buzz's web page card and draws nothing", async (t) => {
  const { registered, requests, render } = harness(t);
  const none = present(registered.linkPreviews.find((entry) => entry.id === "linear-no-card"));
  // Buzz's bundled Link previews (bundled/link-previews/index.tsx): every web page at 100, in messages and drafts.
  const buzzWeb: Entry = { key: "buzz.link-previews/web", order: 100, className: "", matches: (url: string) => /^https:\/\//.test(url), component: () => "Linear · linear.app" };
  const previews: Entry[] = [buzzWeb, ...registered.linkPreviews.map((entry) => ({ ...entry, className: "", key: `enrichlayer.unfurl/${entry.id}` }))];
  for (const url of [ISSUE, "https://linear.app/el/issue/GRO-1476", "https://linear.app/enrichlayer/issue/DEV-17416/how-ai-apps-use-the-v3-mcp-server"]) {
    assert.equal(resolveMatch(previews, url)?.key, "enrichlayer.unfurl/linear-no-card", url);
  }
  // Every other page keeps Buzz's card: Linear's other pages, and the sites whose links only read as short names.
  for (const url of ["https://linear.app/el/project/launch-1a2b", "https://linear.app/changelog", INTERCOM, MERGE_REQUEST, GITLAB_ISSUE, "https://example.com/"]) {
    assert.equal(resolveMatch(previews, url)?.key, "buzz.link-previews/web", url);
  }
  await render(h(none.component, { url: ISSUE, messageId: "m1", open: () => false }));
  assert.equal(present(document.querySelector("main")).innerHTML, "", "nothing drawn, so Buzz gives the link no slot");
  assert.deepEqual(requests, [], "and nothing is read for it");
});
