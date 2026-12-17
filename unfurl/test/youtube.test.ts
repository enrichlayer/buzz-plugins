// YouTube videos (src/youtube.ts, src/cards.ts VideoCard): Buzz labels a YouTube link inline and draws it no card, so
// el-unfurl draws one, in Buzz's preview rail (contracts.ts LinkPreviewRenderer.rail, Buzz 1.0.16 and later). The card
// has one size from its first frame: nothing it loads may move the conversation.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, fetchVideoTitle, videoThumbnail, youtubeId } from "./plugin.ts";
import { host, present, type CardProps, type PageReply, type Renderer } from "./fakes.ts";

const h = React.createElement;
const ID = "dQw4w9WgXcQ";
const LINK = "https://www.youtube.com/watch?v=" + ID;
const PAGE = "https://music.youtube.com/watch?v=" + ID;

test("a watch, short, Shorts, live or embed link names its video; anything else does not", () => {
  for (const url of [LINK, "https://youtu.be/" + ID, "https://m.youtube.com/watch?v=" + ID + "&t=4", "https://www.youtube.com/shorts/" + ID,
    "https://www.youtube.com/live/" + ID, "https://www.youtube-nocookie.com/embed/" + ID, "https://music.youtube.com/watch?v=" + ID]) {
    assert.equal(youtubeId(url), ID, url);
  }
  for (const url of ["https://www.youtube.com/", "https://www.youtube.com/watch?v=short", "https://www.youtube.com/@channel", "https://youtube.com.evil.test/watch?v=" + ID,
    "http://www.youtube.com/watch?v=" + ID, "https://example.com/watch?v=" + ID, 7]) {
    assert.equal(youtubeId(url), null, String(url));
  }
  assert.equal(videoThumbnail(LINK, ID), "https://i.ytimg.com/vi/" + ID + "/hqdefault.jpg");
});

test("the title comes from the video's music.youtube.com page, following only redirects that stay on YouTube", async () => {
  const asked: string[] = [];
  const reader = (replies: Record<string, PageReply>) => host({
    async readPage(url: string) { asked.push(url); return replies[url] ?? { status: 404 }; },
  }) as never;
  assert.equal(await fetchVideoTitle(reader({ [PAGE]: { status: 200, preview: { title: "  Never Gonna\nGive You Up  " } } }), LINK, ID), "Never Gonna Give You Up");
  assert.deepEqual(asked, [PAGE]);
  const moved = "https://www.youtube.com/watch?v=" + ID + "&x=1";
  assert.equal(await fetchVideoTitle(reader({ [PAGE]: { status: 302, location: moved }, [moved]: { status: 200, preview: { title: "Moved" } } }), LINK, ID), "Moved");
  assert.equal(await fetchVideoTitle(reader({ [PAGE]: { status: 302, location: "https://consent.youtube.com/m?continue=x" } }), LINK, ID), null, "a consent notice is not the video");
  assert.equal(await fetchVideoTitle(reader({ [PAGE]: { status: 200, preview: {} } }), LINK, ID), null);
  assert.equal(await fetchVideoTitle(reader({}), LINK, ID), null, "a video that is gone");
  await assert.rejects(fetchVideoTitle(reader({ [PAGE]: { status: 503 } }), LINK, ID), /answered 503/);
  await assert.rejects(fetchVideoTitle(host({}) as never, LINK, ID), /readPage is not a function/);
});

function harness(t: TestContext, page: PageReply | "never" = { status: 200, preview: { title: "Never Gonna Give You Up" } }) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const renderers: Record<string, Renderer & { rail?: true; sizes?: (url: string) => unknown }> = {};
  const reads: string[] = [];
  apply(host({
    react: React,
    host: {
      async request() { return { status: 404, body: "" }; },
      readPage(url: string) { reads.push(url); return page === "never" ? new Promise(() => {}) : Promise.resolve(page); },
      async requestBytes() { return { status: 404, headers: {}, body: new Uint8Array() }; },
    },
    conversation: { registerLinkPreview(value: Renderer) { renderers[value.id] = value; } },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const render = (props: Partial<CardProps> & { size?: "small" | "large" }) =>
    React.act(async () => root.render(h(renderers.youtube.component, { url: LINK, open: () => false, ...props })));
  return { render, renderers, reads };
}
const card = () => present(document.querySelector<HTMLElement>("a.el-unfurl-video"));
/** The card's parts that take room: its frame and its one caption line, whatever they hold. */
const shape = () => [...card().children].map((part) => part.className);

test("YouTube links get el-unfurl's card, in Buzz's preview rail at Buzz's small size; other links are left to Buzz", (t) => {
  const { renderers } = harness(t);
  const youtube = renderers.youtube;
  assert.equal(youtube.matches(LINK), true);
  assert.equal(youtube.matches("https://example.com/watch?v=" + ID), false);
  assert.equal(youtube.rail, true);
  assert.deepEqual(present(youtube.sizes)(LINK), { small: true, prefer: "small" });
  assert.deepEqual(Object.keys(renderers).sort(), ["authenticated-broker", "linear-no-card", "twitter", "youtube"], "no card for any other page unless a user configures an authenticated broker");
});

test("the card is its final shape in the first frame: the title replaces a placeholder line, nothing is added or removed", async (t) => {
  const { render, reads } = harness(t);
  await React.act(async () => { present(document.querySelector("main")); });
  await render({ size: "large", messageId: "m1", dismiss: async () => {} });
  const first = shape();
  assert.deepEqual(first, ["el-unfurl-frame el-unfurl-video-frame", "el-unfurl-video-caption"]);
  assert.equal(card().getAttribute("data-rail"), "", "it fills the slot Buzz reserved");
  assert.equal(document.querySelector(".el-unfurl-close"), null, "in the rail the remove control is Buzz's");
  await React.act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  assert.deepEqual(shape(), first);
  assert.equal(card().querySelector(".el-unfurl-video-caption")?.textContent, "Never Gonna Give You Up");
  assert.deepEqual(reads, [PAGE]);
  assert.equal(card().getAttribute("href"), LINK);
});

test("while the title is still loading, and when the video has none, the card keeps the same shape", async (t) => {
  const loading = harness(t, "never");
  await loading.render({ size: "large" });
  assert.deepEqual(shape(), ["el-unfurl-frame el-unfurl-video-frame", "el-unfurl-video-caption"]);
  assert.equal(card().getAttribute("aria-busy"), "true");
  assert.ok(card().querySelector(".el-unfurl-video-caption .el-unfurl-line"), "a placeholder line where the title goes");
});

test("a video whose page names no title still has its card, named plainly", async (t) => {
  const { render } = harness(t, { status: 404 });
  await render({ size: "large" });
  await React.act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  assert.deepEqual(shape(), ["el-unfurl-frame el-unfurl-video-frame", "el-unfurl-video-caption"]);
  assert.equal(card().querySelector(".el-unfurl-video-caption")?.textContent, "YouTube video");
});

test("on a Buzz before the rail (no size), the card keeps its own fixed 16:9 frame and el-unfurl's X", async (t) => {
  const { render } = harness(t);
  await render({ messageId: "m1" });
  assert.equal(card().getAttribute("data-rail"), null);
  assert.equal(present(document.querySelector<HTMLElement>(".el-unfurl-close button")).getAttribute("aria-label"), "Hide preview");
});
