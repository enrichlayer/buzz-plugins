// @-mentions in the check-in dialog (src/mentions.ts, src/mention-field.ts): "@" lists the daily channel's people, a
// pick reads as "@Name" in the field, and the post writes Buzz's own mention link and names the person as a mention,
// so Buzz notifies them. Opening a posted check-in to edit it reads the links back as "@Name".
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
Object.assign(globalThis, { requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0) });
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");
const { npubEncode, npubDecode, mentionLink, mentionsToText, textToMentions, mentionQuery, matchPeople } = await import("../src/mentions.ts");

const ME = "a".repeat(64);
const ANN = "3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d";
const ANN_NPUB = "npub180cvv07tjdrrgpa0j7j7tmnyl2yr6yr7l8j4s3evf6u64th6gkwsyjh6w6";
const BOT = "b".repeat(64);

test("npub encoding is NIP-19's, and round-trips", () => {
  assert.equal(npubEncode(ANN), ANN_NPUB);
  assert.equal(npubDecode(ANN_NPUB), ANN);
  assert.equal(npubEncode("xyz"), null);
  assert.equal(npubDecode(ANN_NPUB.slice(0, -1) + "q"), null, "a bad checksum");
});

test("@Name becomes Buzz's mention link, only for picked people and only as a whole name", () => {
  const people = [{ pubkey: ANN, name: "Ann Lee" }, { pubkey: ME, name: "Ann" }];
  const written = textToMentions("thanks @Ann Lee, and @Ann. mail@Ann stays, @Annie too", people);
  assert.equal(written.content, `thanks [@Ann Lee](nostr:${ANN_NPUB}), and [@Ann](nostr:${npubEncode(ME)}). mail@Ann stays, @Annie too`);
  assert.deepEqual(written.mentions, [ANN, ME]);
  assert.equal(mentionLink("a*b [x]", ANN), `[@a\\*b \\[x\\]](nostr:${ANN_NPUB})`, "a name never authors Markdown");
  assert.deepEqual(mentionsToText(written.content), { text: "thanks @Ann Lee, and @Ann. mail@Ann stays, @Annie too", people });
});

test("a typed @name of someone in the channel is a mention too, ignoring case; a picked person wins a shared name", () => {
  const channel = [{ pubkey: ANN, name: "Nico" }, { pubkey: ME, name: "Yury" }];
  const written = textToMentions("needs a decision from @nico and @YURY, not @nicolas", channel);
  assert.equal(written.content, `needs a decision from [@Nico](nostr:${ANN_NPUB}) and [@Yury](nostr:${npubEncode(ME)}), not @nicolas`);
  assert.deepEqual(written.mentions, [ANN, ME]);
  assert.deepEqual(textToMentions("@Nico", [{ pubkey: ME, name: "Nico" }, ...channel]).mentions, [ME]);
});

test("the query is the @word before the caret; names that start with it come first", () => {
  assert.deepEqual(mentionQuery("hi @an", 6), { start: 3, query: "an" });
  assert.equal(mentionQuery("mail@an", 7), null);
  assert.equal(mentionQuery("@an done", 8), null);
  const people = [{ pubkey: "1", name: "Joanne" }, { pubkey: "2", name: "Ann" }, { pubkey: "3", name: "Bob" }];
  assert.deepEqual(matchPeople(people, "an").map((p) => p.name), ["Ann", "Joanne"]);
});

const DAILY = "chan-daily";
const SCOPE = "https://community.test:" + ME;
const nothing = () => () => {};
const mounted = new Set<Root>();
const cleanups: unknown[] = [];
after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const fn of cleanups) if (typeof fn === "function") fn();
});
const channels = { channels: [{ id: DAILY, name: "team-daily", members: [ME, ANN, BOT], viewerMembership: { joined: true } }] };
const sent: unknown[][] = [];
const profiles = new Map([[ME, { name: "Me" }], [ANN, { name: "Ann Lee" }], [BOT, { name: "Annbot", isAgent: true }]]);
const session = {
  viewer: ME,
  channels: { list: () => channels, subscribeList: nothing },
  profiles: { subscribe: nothing, snapshot: () => profiles, ensure: async () => {} },
  messages: { send: (...args: unknown[]) => { sent.push(args); return "id"; } },
};
const connection = { status: "ready", scope: SCOPE, session };
const registered: Record<string, Registered> = {};
plugin.apply(host({
  react: React, effect: (fn: () => unknown) => cleanups.push(fn()),
  conversation: { registerMessage: (c: Registered) => { registered[c.id] = c; }, registerAccessory: (c: Registered) => { registered[c.id] = c; }, ui: { Workspace: () => null } },
  pages: { register() {} }, relay: { subscribe: nothing, snapshot: () => connection }, navigation: { open() {} }, host: {},
}));
const Form = present(registered["daily-form"]).component;

async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return container;
}
const setValue = (element: HTMLTextAreaElement, value: string) => {
  present(present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")).set).call(element, value);
  element.setSelectionRange(value.length, value.length);
  element.dispatchEvent(new window.Event("input", { bubbles: true }));
};
const key = (element: HTMLElement, name: string) => element.dispatchEvent(new window.KeyboardEvent("keydown", { key: name, bubbles: true }));

test("typing @ lists the channel's people (not agents, not yourself); Enter picks, and the post mentions them", async () => {
  const container = await render(h(Form, { session, scope: SCOPE, channelId: DAILY }));
  await act(async () => present(container.querySelector(".el-daily-tools > button")).dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  const [today, , blockers] = [...container.querySelectorAll("textarea")];
  await act(async () => setValue(present(today), "Pairing with @An"));
  assert.deepEqual([...container.querySelectorAll(".el-mention-list li")].map((li) => li.textContent), ["@Ann Lee"]);
  await act(async () => key(present(today), "Enter"));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
  assert.equal(present(today).value, "Pairing with @Ann Lee ");
  assert.equal(container.querySelector(".el-mention-list"), null, "the list closes after a pick");
  await act(async () => setValue(present(blockers), "None"));
  const post = [...container.querySelectorAll("footer button")].at(-1);
  await act(async () => present(post).dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  assert.deepEqual(sent, [[DAILY, `**Today**\nPairing with [@Ann Lee](nostr:${ANN_NPUB})\n\n**Blockers**\nNone`, [ANN]]]);
});

test("typed without the list, \"@ann lee\" still mentions Ann Lee", async () => {
  sent.length = 0;
  // Another community, so this is a first check-in there and not an edit of the one above.
  const container = await render(h(Form, { session, scope: SCOPE + "-other", channelId: DAILY }));
  await act(async () => present(container.querySelector(".el-daily-tools > button")).dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  const [today, , blockers] = [...container.querySelectorAll("textarea")];
  await act(async () => setValue(present(today), "Waiting on @ann lee"));
  await act(async () => setValue(present(blockers), "None"));
  const post = [...container.querySelectorAll("footer button")].at(-1);
  await act(async () => present(post).dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  assert.deepEqual(sent, [[DAILY, `**Today**\nWaiting on [@Ann Lee](nostr:${ANN_NPUB})\n\n**Blockers**\nNone`, [ANN]]]);
});

test("the dialog is wider and its Today field taller, to fit the screen", async () => {
  const css = [...document.head.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  assert.match(css, /dialog\.el-checkin \{[^}]*width:min\(44rem,94vw\)/);
});
