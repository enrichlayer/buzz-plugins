// Short link names in a standup card (src/short-links.ts), driven through the built plugin.js: Linear issue links read
// as their key, Intercom conversation links as "Intercom #<id>", gitlab.com merge request and issue links as
// group/project!n and group/project#n, and github.com repository, pull request, issue and commit links as owner/repo,
// owner/repo#n and owner/repo@<sha>, written as labelled links to the same URL in the Markdown the card hands Buzz's
// renderer, and the card's stylesheet draws each site's mark before them. The message, the Linear issues list and the check-in dialog are unchanged.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";
import type { Root } from "react-dom/client";
import { host, present } from "./helpers.ts";
import type { Registered } from "./helpers.ts";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };
// Nothing may be fetched: a card only rewrites text.
const fetched: unknown[][] = [];
Object.assign(globalThis, { fetch: async (...args: unknown[]) => { fetched.push(args); throw new Error("no network in a card"); } });

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");

const DAILY = "chan-daily";
const SCOPE = "https://community.test:" + "a".repeat(64);
const nothing = () => () => {};
const mounted = new Set<Root>();
const cleanups: unknown[] = [];
after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const fn of cleanups) if (typeof fn === "function") fn();
  assert.deepEqual(fetched, []);
});

const channels = { channels: [{ id: DAILY, name: "team-daily", members: ["a".repeat(64)], viewerMembership: { joined: true } }] };
const sent: string[][] = [];
const session = { viewer: "a".repeat(64), channels: { list: () => channels, subscribeList: nothing }, messages: { send: (channelId: string, content: string) => { sent.push([channelId, content]); return "id"; } } };
const connection = { status: "ready", scope: SCOPE, session };
const registered: Record<string, Registered> = {};
/** Buzz's Markdown renderer as the card sees it: it shows the Markdown it is handed. */
const Markdown = ({ content }: { content: string }) => h("div", { "data-md": "" }, content);
plugin.apply(host({
  react: React, effect: (fn: () => unknown) => cleanups.push(fn()),
  conversation: { registerMessage: (c: Registered) => { registered[c.id] = c; }, registerAccessory: (c: Registered) => { registered[c.id] = c; }, ui: { Markdown, Workspace: () => null } },
  pages: { register() {} }, relay: { subscribe: nothing, snapshot: () => connection }, navigation: { open() {} }, host: {},
}));
const Card = present(registered["daily-card"]).component;
const Form = present(registered["daily-form"]).component;

async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return { container, unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); } };
}
/** The Markdown a card hands Buzz for a standup whose Today section is today, and the card itself. */
async function card(today: string) {
  const message = Object.freeze({ id: "m", channelId: DAILY, content: "**Today**\n" + today + "\n\n**Blockers**\nNone" });
  const view = await render(h(Card, { message }));
  const markdown = present(view.container.querySelector("[data-md]")).textContent;
  const issues = [...view.container.querySelectorAll(".el-ticket a")].map((a) => a.textContent);
  await view.unmount();
  return { markdown, issues, message };
}
const shows = async (today: string, expected: string) => assert.equal((await card(today)).markdown, expected, today);

const ISSUE = "https://linear.app/acme/issue/GRO-2993/fix-the-export";

test("a Linear issue link reads as its key, and opens the same URL", async () => {
  await shows("Ship " + ISSUE, "Ship [GRO-2993](" + ISSUE + ")");
  await shows("Ship https://linear.app/acme/issue/gro-2993", "Ship [GRO-2993](https://linear.app/acme/issue/gro-2993)");
  await shows("Ship " + ISSUE + "?comment=1#c", "Ship [GRO-2993](" + ISSUE + "?comment=1#c)");
});

test("an Intercom conversation link reads as Intercom #<id>, on each app host and conversation path", async () => {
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
  for (const url of shapes) await shows("Answer " + url, "Answer [Intercom #215467](" + url + ")");
});

test("a gitlab.com merge request reads as group/project!n and an issue as group/project#n, as in messages", async () => {
  const mr = "https://gitlab.com/vertical-int/enrich-layer/el-lander/-/merge_requests/2771";
  await shows("Fix the conflicts: " + mr, "Fix the conflicts: [vertical-int/el-lander!2771](" + mr + ")");
  await shows("See " + mr + "#note_99.", "See [vertical-int/el-lander!2771](" + mr + "#note_99).");
  const issue = "https://gitlab.com/vertical-int/infrastructure/-/issues/7";
  await shows("Then <" + issue + ">", "Then [vertical-int/infrastructure#7](" + issue + ")");
});

test("a github.com repository, pull request, issue and commit read as owner/repo, owner/repo#n and owner/repo@sha", async () => {
  const repo = "https://github.com/enrichlayer/skills";
  const commit = repo + "/commit/F35D345b005aaa42d79b2b58ab7e7206465b51a3";
  await shows("Published 48 skills " + repo, "Published 48 skills [enrichlayer/skills](" + repo + ")");
  await shows("Published 48 skills " + commit + ".", "Published 48 skills [enrichlayer/skills@f35d345](" + commit + ").");
  await shows("- Shipped " + repo + "/commit/f35d345", "- Shipped [enrichlayer/skills@f35d345](" + repo + "/commit/f35d345)");
  await shows("Review " + repo + "/pull/12#issuecomment-9", "Review [enrichlayer/skills#12](" + repo + "/pull/12#issuecomment-9)");
  await shows("Then <" + repo + "/issues/7/>", "Then [enrichlayer/skills#7](" + repo + "/issues/7/)");
  await shows("See [the skills](" + repo + ")", "See [the skills](" + repo + ")");
});

test("the card's stylesheet draws each site's mark before its links in the card's text, in the link's colour", () => {
  const sheet = present(document.head.querySelector("style")).textContent ?? "";
  for (const address of [
    '.el-daily section a[href^="https://linear.app/"][href*="/issue/"]::before',
    '.el-daily section a[href^="https://app.intercom.com/a/"][href*="/conversation"]::before',
    '.el-daily section a[href^="https://app.eu.intercom.com/a/"][href*="/conversation"]::before',
    '.el-daily section a[href^="https://app.au.intercom.com/a/"][href*="/conversation"]::before',
    '.el-daily section a[href^="https://gitlab.com/"][href*="/-/merge_requests/"]::before',
    '.el-daily section a[href^="https://gitlab.com/"][href*="/-/issues/"]::before',
    '.el-daily section a[href^="https://github.com/"]::before',
  ]) assert.ok(sheet.includes(address), address);
  assert.ok(!sheet.includes('[href*=""]'), "a selector for an empty part would match no link");
  // One mask per site, filled with the link's own colour; no image is fetched (the mark is in the sheet).
  assert.equal(sheet.match(/ mask-image:url\("data:image\/svg\+xml,/g)?.length, 4);
  assert.match(sheet, /::before \{ content:""; display:inline-block; width:1em; height:1em;[^}]*background:currentColor;/);
  assert.doesNotMatch(sheet, /\.el-daily (?:aside|\.el-ticket) a\[href\^=/, "the Linear issues list keeps its own look");
});

test("other Linear, Intercom, GitLab and GitHub links, and other sites, keep their text", async () => {
  for (const url of [
    "https://linear.app/acme/project/export-revamp-1a2b3c",
    "https://linear.app/acme/view/my-issues-9f8e",
    "https://linear.app/acme/document/release-notes-77aa",
    "https://app.intercom.com/a/apps/abc123/settings/channels/email",
    "https://app.intercom.com/a/inbox/abc123/inbox/search?query=export",
    "https://app.intercom.com/a/inbox/abc123/inbox/shared/all",
    "https://intercom.help/acme/articles/123-export",
    "https://app.intercom.io/a/apps/abc123/conversations/215467",
    "http://app.intercom.com/a/apps/abc123/conversations/215467",
    "https://example.com/linear.app/acme/issue/GRO-2993",
    "https://gitlab.com/vertical-int/plausible",
    "https://gitlab.com/vertical-int/plausible/-/pipelines/12",
    "https://gitlab.com/vertical-int/plausible/-/merge_requests/12/diffs",
    "https://gitlab.example.com/vertical-int/plausible/-/merge_requests/12",
    "https://github.com/enrichlayer",
    "https://github.com/orgs/enrichlayer",
    "https://github.com/settings/tokens",
    "https://github.com/enrichlayer/skills/pulls",
    "https://github.com/enrichlayer/skills/pull/12/files",
    "https://github.com/enrichlayer/skills/blob/main/README.md",
    "https://github.com/enrichlayer/skills/commit/f35d34",
    "https://github.com/enrichlayer/skills/commit/main",
    "http://github.com/enrichlayer/skills",
    "https://gist.github.com/enrichlayer/f35d345b005a",
    "https://github.example.com/enrichlayer/skills/pull/12",
  ]) await shows("See " + url, "See " + url);
});

test("a <url> link reads as its short name too, and still lists no issue (its preview stays off)", async () => {
  const { markdown, issues } = await card("Ship <" + ISSUE + ">");
  assert.equal(markdown, "Ship [GRO-2993](" + ISSUE + ")");
  assert.deepEqual(issues, [], "the Linear issues list reads the message as written");
  const bare = await card("Ship " + ISSUE);
  assert.deepEqual(bare.issues, ["GRO-2993"], "a bare link is listed as before");
  await shows("Reply <https://app.intercom.com/a/apps/abc123/conversations/215467>",
    "Reply [Intercom #215467](https://app.intercom.com/a/apps/abc123/conversations/215467)");
});

test("a link labelled with its own URL reads as its short name; a link labelled otherwise is kept", async () => {
  await shows("Ship [" + ISSUE + "](" + ISSUE + ")", "Ship [GRO-2993](" + ISSUE + ")");
  await shows("Ship [the export fix](" + ISSUE + ")", "Ship [the export fix](" + ISSUE + ")");
  await shows("Ship [GRO-1](" + ISSUE + ")", "Ship [GRO-1](" + ISSUE + ")");
  await shows("Ship [fix][1]\n\n[1]: " + ISSUE, "Ship [fix][1]\n\n[1]: " + ISSUE);
});

test("the same link twice reads as its short name both times", async () => {
  await shows(ISSUE + " and again " + ISSUE, "[GRO-2993](" + ISSUE + ") and again [GRO-2993](" + ISSUE + ")");
});

test("links in code spans and code blocks are kept, and a link outside them still reads short", async () => {
  await shows("Run `curl " + ISSUE + "` then " + ISSUE, "Run `curl " + ISSUE + "` then [GRO-2993](" + ISSUE + ")");
  await shows("```\n" + ISSUE + "\n```", "```\n" + ISSUE + "\n```");
  await shows("Plan:\n\n    " + ISSUE, "Plan:\n\n    " + ISSUE);
});

test("trailing punctuation stays outside the link, as Buzz's autolinks leave it", async () => {
  await shows("Shipped " + ISSUE + ".", "Shipped [GRO-2993](" + ISSUE + ").");
  await shows("Shipped " + ISSUE + ", then lunch", "Shipped [GRO-2993](" + ISSUE + "), then lunch");
  await shows("Shipped (" + ISSUE + ")", "Shipped ([GRO-2993](" + ISSUE + "))");
  await shows("Shipped " + ISSUE + "!?", "Shipped [GRO-2993](" + ISSUE + ")!?");
  await shows("Is it " + ISSUE + "?", "Is it [GRO-2993](" + ISSUE + ")?");
  await shows("**" + ISSUE + "**", "**[GRO-2993](" + ISSUE + ")**");
});

test("a URL with parentheses is written as <url> inside the labelled link, keeping the ) that closes its (", async () => {
  const url = "https://app.intercom.com/a/apps/abc(1)/conversations/215467";
  await shows("Answer " + url, "Answer [Intercom #215467](<" + url + ">)");
  await shows("Answer (" + url + ");", "Answer ([Intercom #215467](<" + url + ">));");
});

const TEAM_SLOT = Symbol.for("enrichlayer.linear.team-keys.v1");
/** Runs `run` with `value` in the slot the Linear plugin fills with its workspace and team keys. */
async function withTeamSlot(value: unknown, run: () => Promise<void>) {
  Reflect.set(window, TEAM_SLOT, value);
  try { await run(); } finally { Reflect.deleteProperty(window, TEAM_SLOT); }
}
const KEY_URL = (key: string) => "https://linear.app/acme/issue/" + key;

test("with Linear's workspace and team keys, an issue key typed in the card is a link to its issue", async () => {
  await withTeamSlot({ workspace: "acme", keys: ["DES", "GRO"] }, async () => {
    await shows("Following up about the API Playground GRO-1479", "Following up about the API Playground [GRO-1479](" + KEY_URL("GRO-1479") + ")");
    await shows("GRO-1, (DES-2) and GRO-3.", "[GRO-1](" + KEY_URL("GRO-1") + "), ([DES-2](" + KEY_URL("DES-2") + ")) and [GRO-3](" + KEY_URL("GRO-3") + ").");
    await shows("- Loops set up GRO-1449\n- **GRO-7** next", "- Loops set up [GRO-1449](" + KEY_URL("GRO-1449") + ")\n- **[GRO-7](" + KEY_URL("GRO-7") + ")** next");
    // Not a team key of the workspace, lower case, part of a longer word, a path or a number: Linear's rule in messages.
    for (const text of ["UTF-8, ISO-9001, ABC-12, gro-12, XGRO-12, GRO-12x, pre-GRO-12, a/GRO-12, GRO-12/b, GRO-12.5, #GRO-12"]) await shows(text, text);
    // In code, in a link's own text, or inside an address, a key is not one.
    for (const text of ["Run `GRO-12` now", "```\nGRO-12\n```", "See [GRO-12 notes](https://example.com/a)",
      "See https://example.com/?q=GRO-12 and http://example.com/x?y=GRO-13"]) await shows(text, text);
    // A key the message already links by address is not linked again; the link reads as its key as before.
    await shows("GRO-2993 is " + ISSUE + ", GRO-5 is not", "GRO-2993 is [GRO-2993](" + ISSUE + "), [GRO-5](" + KEY_URL("GRO-5") + ") is not");
  });
});

test("without Linear, or with anything unexpected in its slot, a typed key stays text and the card still draws", async () => {
  await shows("Ship GRO-1479", "Ship GRO-1479");
  for (const junk of [null, "acme", 7, {}, [], { workspace: "acme" }, { keys: ["GRO"] }, { workspace: "a/b", keys: ["GRO"] }, { workspace: "", keys: ["GRO"] },
    { workspace: "acme", keys: "GRO" }, { workspace: "acme", keys: [7, "gro", "G R", null] }, () => ({ workspace: "acme", keys: ["GRO"] })]) {
    await withTeamSlot(junk, () => shows("Ship GRO-1479 and " + ISSUE, "Ship GRO-1479 and [GRO-2993](" + ISSUE + ")"));
  }
});

test("the message itself is not changed", async () => {
  const { message } = await card("Ship " + ISSUE);
  assert.equal(message.content, "**Today**\nShip " + ISSUE + "\n\n**Blockers**\nNone");
});

test("the check-in dialog posts what the person typed, links as written", async () => {
  const view = await render(h(Form, { session, scope: SCOPE, channelId: DAILY }));
  await act(async () => present(view.container.querySelector(".el-daily-tools > button")).dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  const [today, , blockers] = view.container.querySelectorAll("textarea");
  const setValue = (element: HTMLTextAreaElement | undefined, value: string) => {
    present(present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")).set).call(element, value);
    present(element).dispatchEvent(new window.Event("input", { bubbles: true }));
  };
  const typed = "Answer https://app.intercom.com/a/apps/abc123/conversations/215467 and " + ISSUE;
  await act(async () => setValue(today, typed));
  await act(async () => setValue(blockers, "None"));
  assert.equal(present(today).value, typed);
  const post = [...view.container.querySelectorAll("footer button")].at(-1);
  await act(async () => present(post).dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  assert.deepEqual(sent, [[DAILY, "**Today**\n" + typed + "\n\n**Blockers**\nNone"]]);
  await view.unmount();
});

test("a mention in the card is a link to a message for that person, since the card's Markdown draws no mention", async () => {
  const ANN = "3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d";
  const ANN_NPUB = "npub180cvv07tjdrrgpa0j7j7tmnyl2yr6yr7l8j4s3evf6u64th6gkwsyjh6w6";
  const to = "(buzz://dm/new?to=" + ANN + ")";
  await shows("Working with [@Ann Lee](nostr:" + ANN_NPUB + ") today", "Working with [@Ann Lee]" + to + " today");
  // The label is kept as written (its escapes too), twice is twice, and it sits beside a shortened link.
  await shows("- [@A\\.Lee](nostr:" + ANN_NPUB + ") and [@Ann Lee](nostr:" + ANN_NPUB + ") on " + ISSUE,
    "- [@A\\.Lee]" + to + " and [@Ann Lee]" + to + " on [GRO-2993](" + ISSUE + ")");
  // Not a key Buzz could address, or not a mention link: left as written.
  for (const text of ["[@Ann](nostr:npub1" + "q".repeat(58) + ")", "@Ann Lee, no link", "[@Ann](https://example.com/ann)"]) await shows(text, text);
});
