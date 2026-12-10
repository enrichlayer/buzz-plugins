// The provider review panel opens a link only when the message its target names shows that link, in the panel's
// channel and thread, and says why when it does not. Each case below is a message Buzz shows a "Review changes"
// card for (or the composer card above its thread), read through a fake relay as Buzz's session reads it.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import type { ComponentType } from "react";
import { host, hostPart, matches, present, type FakeEvent, type Filter } from "./fakes.ts";
import { apply, checkProviderTarget, messageLinks } from "./plugin.ts";
import type { Plugin } from "./plugin.ts";

/** A relay session as checkProviderTarget reads it. */
type Reader = Parameters<Plugin["checkProviderTarget"]>[0];
/** A panel apply registers, as the test draws it. */
type PanelProps = Readonly<{ target: string; context?: Readonly<{ channelId?: string; rootId?: string }>; close(): void }>;
type Registered = Readonly<{ id: string; component: ComponentType<PanelProps> }>;

const AUTHOR = "a".repeat(64);
const OTHER = "b".repeat(64);
const CHANNEL = "general";
const URL_ = "https://gitlab.com/vertical-int/enrich-layer/el-lander/-/merge_requests/2936";
const RELAY = "https://example.invalid";
const SCOPE = RELAY + ":" + AUTHOR;
let sequence = 1;
const nextId = () => (sequence++).toString(16).padStart(64, "0");
const message = (content: string, extra: Partial<FakeEvent> = {}): FakeEvent =>
  ({ id: nextId(), pubkey: AUTHOR, kind: 9, content, created_at: sequence, tags: [["h", CHANNEL]], ...extra });
const reply = (root: FakeEvent, content: string, extra: Partial<FakeEvent> = {}) =>
  message(content, { tags: [["h", CHANNEL], ["e", root.id, "", "reply"]], ...extra });
const edit = (of: FakeEvent, content: string, extra: Partial<FakeEvent> = {}) =>
  message(content, { kind: 40003, tags: [["h", CHANNEL], ["e", of.id]], ...extra });
const target = (url: string, messageId?: string) => "enrichlayer.review:provider:" + (messageId ? messageId + ":" : "") + url;
const reader = (events: readonly FakeEvent[]) => ({
  readRemote: async (filters: readonly Filter[]) => events.filter(e => matches(filters, e)),
});

/** What the panel shows for `target` opened at `context`: the review, or its alert text. */
async function panelSays(events: readonly FakeEvent[], props: Omit<PanelProps, "close">, session: object = reader(events)) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: RELAY + "/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  const registered: Registered[] = [];
  const connection = { status: "ready", generation: 1, scope: SCOPE, session: { viewer: AUTHOR, scope: SCOPE, ...session } };
  apply(host({
    react: React,
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    pages: { register: () => {} },
    panels: { register: (panel: Registered) => registered.push(panel), requestOpen: () => false },
    navigation: { open: async () => ({ status: "opened" }) },
    conversation: { registerMessage: () => {}, registerAccessory: () => {} },
  }));
  const panel = present(registered.find(p => p.id === "provider-review"));
  const root = createRoot(present(document.querySelector("main")));
  try {
    await act(() => root.render(React.createElement(panel.component, { ...props, close: () => {} })));
    for (let i = 0; i < 6; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
    if (document.querySelector('section[aria-label="GitLab review"]')) return "opened";
    return present(document.querySelector('[role="alert"]')?.textContent);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
}

test("a bare link opens, as before", async () => {
  const m = message("@Yury @Charles please review " + URL_);
  assert.equal(await panelSays([m], { target: target(URL_, m.id), context: { channelId: CHANNEL, rootId: m.id } }), "opened");
  assert.equal(await panelSays([m], { target: target(URL_, m.id), context: { channelId: CHANNEL } }), "opened");
});

test("case 1: a link Buzz finds with punctuation after it, as a Markdown destination or as <url> opens", async () => {
  for (const content of [
    "@Yury @Charles please review " + URL_ + ".",
    "Ready (" + URL_ + "), thanks!",
    URL_ + "/diffs",
    "**" + URL_ + "**",
    "[el-lander!2936](" + URL_ + ")",
    "[see " + URL_ + " here](" + URL_ + ' "title")',
    "Review <" + URL_ + ">",
  ]) {
    const m = message(content);
    assert.equal(await panelSays([m], { target: target(URL_, m.id), context: { channelId: CHANNEL, rootId: m.id } }), "opened", content);
  }
});

test("case 1: only whole canonical links count, never one inside another link or code", () => {
  const links = (text: string) => messageLinks(text).map(l => l.url);
  assert.deepEqual(links(URL_ + "0"), [URL_ + "0"]);
  assert.deepEqual(links(URL_ + "#note_1"), []);
  assert.deepEqual(links(URL_ + "/diffs"), [URL_]);
  assert.deepEqual(links(URL_ + "/diffs#note_1"), []);
  assert.deepEqual(links("https://evil.example/?u=" + URL_), []);
  assert.deepEqual(links("https://evil.example/(" + URL_ + ")"), []);
  assert.deepEqual(links("x" + URL_), []);
  assert.deepEqual(links("`" + URL_ + "`"), []);
  assert.deepEqual(links("[" + URL_.replace("2936", "1") + "](" + URL_ + ")"), [URL_]);
  assert.deepEqual(links(URL_ + "). And " + URL_ + "!"), [URL_]);
});

test("case 2: a link in a reply opens in its own thread, from the thread or the channel", async () => {
  const root = message("@Yury @Charles thoughts?");
  const r = reply(root, "Here it is: " + URL_);
  const events = [root, r];
  assert.equal(await panelSays(events, { target: target(URL_, r.id), context: { channelId: CHANNEL, rootId: root.id } }), "opened");
  assert.equal(await panelSays(events, { target: target(URL_, r.id), context: { channelId: CHANNEL } }), "opened");
  // A nested reply names its root.
  const nested = message("Again " + URL_, { tags: [["h", CHANNEL], ["e", root.id, "", "root"], ["e", r.id, "", "reply"]] });
  assert.equal(await panelSays([...events, nested], { target: target(URL_, nested.id), context: { channelId: CHANNEL, rootId: root.id } }), "opened");
});

test("case 2: a reply is refused in another thread, or when its thread is not in the channel", async () => {
  const root = message("Thread");
  const elsewhere = message("Another thread");
  const r = reply(root, URL_);
  assert.match(await panelSays([root, elsewhere, r], { target: target(URL_, r.id), context: { channelId: CHANNEL, rootId: elsewhere.id } }),
    /not in the thread this review was opened from/);
  const foreignRoot = message("Thread elsewhere", { tags: [["h", "other"]] });
  const orphan = reply(foreignRoot, URL_);
  assert.match(await panelSays([foreignRoot, orphan], { target: target(URL_, orphan.id), context: { channelId: CHANNEL } }),
    /could not find the thread this reply belongs to/);
  // A composer target names its thread's root, never a reply.
  assert.match(await panelSays([root, r], { target: target(URL_), context: { channelId: CHANNEL, rootId: r.id } }),
    /not in the thread this review was opened from/);
});

test("case 3: an edit by the author that adds the link opens; one by anyone else, a deleted one or one that removed it does not", async () => {
  const m = message("@Yury @Charles review coming");
  const added = edit(m, "@Yury @Charles review " + URL_);
  const open = { target: target(URL_, m.id), context: { channelId: CHANNEL, rootId: m.id } };
  assert.equal(await panelSays([m, added], open), "opened");
  assert.match(await panelSays([m, edit(m, URL_, { pubkey: OTHER })], open), /does not link to vertical-int\/enrich-layer\/el-lander!2936/);
  const deletion = message("", { kind: 5, tags: [["e", added.id]] });
  assert.match(await panelSays([m, added, deletion], open), /does not link to/);
  const withLink = message("Review " + URL_);
  const removed = edit(withLink, "Never mind");
  assert.match(await panelSays([withLink, removed], { target: target(URL_, withLink.id), context: { channelId: CHANNEL } }),
    /If the message was edited, use the link it shows now/);
  // The composer card above the thread reads the same text.
  assert.equal(await panelSays([m, added], { target: target(URL_), context: { channelId: CHANNEL, rootId: m.id } }), "opened");
});

test("case 4: a message to agents only and a structured message show the link, so they open", async () => {
  const agents = message("Agents, review " + URL_, { tags: [["h", CHANNEL], ["audience", "agents"]] });
  assert.equal(await panelSays([agents], { target: target(URL_, agents.id), context: { channelId: CHANNEL } }), "opened");
  const structured = message(JSON.stringify({ content: "Review " + URL_ }), { kind: 40002 });
  assert.equal(await panelSays([structured], { target: target(URL_, structured.id), context: { channelId: CHANNEL } }), "opened");
});

test("case 4: kinds Buzz does not show as a message, and messages in another channel, are not opened", async () => {
  const diff = message(URL_, { kind: 40008 });
  assert.match(await panelSays([diff], { target: target(URL_, diff.id), context: { channelId: CHANNEL } }), /could not find this message in this conversation/);
  const elsewhere = message(URL_, { tags: [["h", "other"]] });
  assert.match(await panelSays([elsewhere], { target: target(URL_, elsewhere.id), context: { channelId: CHANNEL } }), /could not find this message in this conversation/);
});

test("case 5: a failed read is told apart from a link the message does not have", async () => {
  const m = message("Nothing linked");
  const failing = { readRemote: async () => { throw new Error("offline"); } };
  const props = { target: target(URL_, m.id), context: { channelId: CHANNEL, rootId: m.id } };
  assert.match(await panelSays([m], props, failing), /could not read this message from the relay/);
  assert.match(await panelSays([m], props), /does not link to vertical-int\/enrich-layer\/el-lander!2936, so Reviews will not open it/);
});

test("the target must name the link and the message; a link in one message never opens for another", async () => {
  const linked = message("Review " + URL_);
  const plain = message("Plain");
  const session = hostPart<Reader>(reader([linked, plain]));
  assert.deepEqual(await checkProviderTarget(session, target(URL_, plain.id), { channelId: CHANNEL }),
    { verified: false, refusal: "missing-link", link: messageLinks(URL_)[0] });
  assert.equal((await checkProviderTarget(session, target(URL_, linked.id), { channelId: CHANNEL })).verified, true);
  assert.equal((await checkProviderTarget(session, target(URL_ + ".", linked.id), { channelId: CHANNEL })).verified, false);
  assert.equal((await checkProviderTarget(session, target(URL_, linked.id), {})).verified, false);
  assert.equal(await panelSays([linked], { target: target(URL_, linked.id), context: {} }), "Open this review from its conversation or discussion thread.");
});

// Direct messages. Buzz keeps a DM or group DM as a conversation of its own (channelType "dm", block/buzz-app
// src/features/relay/discovery.ts) whose id the relay gives as a UUID (native.ts, openDirectMessage), and posts its
// messages exactly as a channel's: kind 9 with ["h", <conversation id>] (messages.ts). Its link previews and panels are
// the conversation page's (ChannelsPage.tsx, canOpenLink/openLink), with the DM as the panel's channelId.
const DM = "3f2c9a1e-7b4d-4e8a-9c1f-2a6b8d0e4f13";
const GROUP_DM = "9b1d6c2e-0a4f-4d7b-8e3c-5f2a1b9c7d60";
const inConversation = (conversation: string, content: string, extra: Partial<FakeEvent> = {}) => message(content, { tags: [["h", conversation]], ...extra });

test("a link in a DM or a group DM opens as one in a channel does, from the message or its thread", async () => {
  for (const conversation of [DM, GROUP_DM]) {
    const m = inConversation(conversation, "Could you review " + URL_ + "?");
    assert.equal(await panelSays([m], { target: target(URL_, m.id), context: { channelId: conversation } }), "opened");
    assert.equal(await panelSays([m], { target: target(URL_, m.id), context: { channelId: conversation, rootId: m.id } }), "opened");
    // The card above the thread's composer names no message: its root is read.
    assert.equal(await panelSays([m], { target: target(URL_), context: { channelId: conversation, rootId: m.id } }), "opened");
    const root = inConversation(conversation, "Thread");
    const r = inConversation(conversation, "Here " + URL_, { tags: [["h", conversation], ["e", root.id, "", "reply"]] });
    assert.equal(await panelSays([root, r], { target: target(URL_, r.id), context: { channelId: conversation, rootId: root.id } }), "opened");
    // An edit by the author in the DM counts, as in a channel.
    const plain = inConversation(conversation, "Later");
    const added = edit(plain, "Now " + URL_, { tags: [["h", conversation], ["e", plain.id]] });
    assert.equal(await panelSays([plain, added], { target: target(URL_, plain.id), context: { channelId: conversation } }), "opened");
  }
});

test("a DM's link opens only in that DM: never from another DM, a channel, or a message without it", async () => {
  const m = inConversation(DM, "Review " + URL_);
  const props = (channelId: string) => ({ target: target(URL_, m.id), context: { channelId } });
  assert.match(await panelSays([m], props(GROUP_DM)), /could not find this message in this conversation/);
  assert.match(await panelSays([m], props(CHANNEL)), /could not find this message in this conversation/);
  const channelMessage = message("Review " + URL_);
  assert.match(await panelSays([channelMessage], { target: target(URL_, channelMessage.id), context: { channelId: DM } }), /could not find this message in this conversation/);
  const other = inConversation(DM, "Nothing here");
  assert.match(await panelSays([m, other], { target: target(URL_, other.id), context: { channelId: DM } }), /does not link to/);
  // An edit sent to another conversation, or a reply whose thread is in another, does not count.
  const plain = inConversation(DM, "Later");
  const misplaced = edit(plain, "Now " + URL_, { tags: [["h", GROUP_DM], ["e", plain.id]] });
  assert.match(await panelSays([plain, misplaced], { target: target(URL_, plain.id), context: { channelId: DM } }), /does not link to/);
  const foreignRoot = inConversation(GROUP_DM, "Thread");
  const r = inConversation(DM, "Here " + URL_, { tags: [["h", DM], ["e", foreignRoot.id, "", "reply"]] });
  assert.match(await panelSays([foreignRoot, r], { target: target(URL_, r.id), context: { channelId: DM, rootId: foreignRoot.id } }), /could not find the thread this reply belongs to/);
});
