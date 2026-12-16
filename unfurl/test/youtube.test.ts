// YouTube cards (src/pages.ts fetchVideoPage). Buzz reads at most 512 KB of a page's head (block/buzz-app
// v1.0.12-preview.5 src-tauri/src/host_request/public_page.rs MAX_HEAD_BYTES); www.youtube.com's watch page names its
// title about 860 KB in (2026-12-06), so the read came back with no title and the card folded away. A video is now read
// from its music.youtube.com watch page, whose head names the same title in its first few KB.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, fetchVideoPage, normalisePageUrl } from "./plugin.ts";
import { host, present, type PageReply, type Renderer } from "./fakes.ts";

const VIDEO = "https://www.youtube.com/watch?v=QMtY2ZVLyUY";
const READ = "https://music.youtube.com/watch?v=QMtY2ZVLyUY";
const THUMB = "https://i.ytimg.com/vi/QMtY2ZVLyUY/hqdefault.jpg";
const TITLE = "Agent Shapes: From Long-Horizon to Open-Ended — Yacine Mahdid, @deeplearningexplained";
/** music.youtube.com's head for that video, as Buzz's readPage gives it. */
const MUSIC_PAGE = { status: 200, preview: { title: TITLE, siteName: "YouTube Music", description: "Long tasks expose failures that a short agent demo can hide.",
  image: "https://i.ytimg.com/vi/QMtY2ZVLyUY/maxresdefault.jpg" } };

function jpeg(width: number, height: number) {
  const bytes = new Uint8Array(32);
  bytes.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08]);
  new DataView(bytes.buffer).setUint16(7, height);
  new DataView(bytes.buffer).setUint16(9, width);
  return bytes;
}

function setup(t: TestContext, pages: Record<string, PageReply>) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const key of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, key);
  });
  const reads: string[] = [];
  const bytes: string[] = [];
  let renderer: Renderer | undefined;
  apply(host({ react: React, conversation: { registerLinkPreview(value: Renderer) { if (value.id === "pages") renderer = value; } }, host: {
    async request() { throw new Error("no X request"); },
    async readPage(url: string) { reads.push(url); return pages[url] ?? { status: 404 }; },
    async requestBytes({ url }: { url: string }) {
      bytes.push(url);
      return url === THUMB ? { status: 200, headers: { "content-type": "image/jpeg" }, body: jpeg(480, 360) } : { status: 404, headers: {}, body: new Uint8Array() };
    },
  } }));
  const show = async (url: string) => {
    await React.act(() => root.render(React.createElement(present(renderer).component, { url, open: () => false })));
    for (let i = 0; i < 3; i++) await React.act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  };
  return { reads, bytes, show };
}

test("a YouTube video gets a card: its title, YouTube, the thumbnail full width with a play mark, opening the video", async (t) => {
  const { reads, bytes, show } = setup(t, { [READ]: MUSIC_PAGE, [VIDEO]: { status: 200, preview: {} } });
  await show(VIDEO);
  const card = present(document.querySelector<HTMLElement>("a.el-unfurl-card"));
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.getAttribute("href"), VIDEO);
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-title")).textContent, TITLE);
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-source")).textContent, "YouTube·youtube.com");
  assert.equal(card.dataset.layout, "large");
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-frame")).style.aspectRatio, "16 / 9");
  assert.equal(card.querySelectorAll(".el-unfurl-play[aria-hidden=true]").length, 1);
  assert.deepEqual(reads, [READ], "www.youtube.com's watch page is not read: its title is past what Buzz reads");
  assert.deepEqual(bytes, [THUMB], "the standard thumbnail, through host.requestBytes; YouTube's icon is built in");
});

test("youtu.be, Shorts and embed links read the same video's page", async (t) => {
  for (const url of ["https://youtu.be/QMtY2ZVLyUY", "https://www.youtube.com/shorts/QMtY2ZVLyUY", "https://www.youtube.com/embed/QMtY2ZVLyUY"]) {
    const fields = await fetchVideoPage({ async readPage(read: string) { assert.equal(read, READ, url); return MUSIC_PAGE; } }, present(normalisePageUrl(url)), "QMtY2ZVLyUY");
    assert.deepEqual(fields, { title: TITLE, description: "Long tasks expose failures that a short agent demo can hide.", siteName: "YouTube",
      image: THUMB, icon: null });
  }
});

test("a read that leads off YouTube (a consent notice) gives no card", async (t) => {
  const { reads, show } = setup(t, { [READ]: { status: 302, location: "https://consent.youtube.com/m?continue=" + encodeURIComponent(READ) } });
  await show(VIDEO);
  // The placeholder folds away (240 ms) once the read comes back with no page.
  await React.act(() => new Promise((resolve) => setTimeout(resolve, 300)));
  assert.equal(document.querySelector("a.el-unfurl-card"), null);
  assert.deepEqual(reads, [READ]);
});
