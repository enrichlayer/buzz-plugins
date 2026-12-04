import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply } from "./plugin.js";

test("equivalent status links share a text-only preview and disclose only the ID", async t => {
  const manifest = JSON.parse(readFileSync(new URL("./manifest.json", import.meta.url)));
  assert.deepEqual(manifest.host, {
    networkOrigins: ["https://publish.x.com", "https://cdn.syndication.twimg.com", "https://pbs.twimg.com"],
  });
  const { window } = new JSDOM("<main></main>");
  Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.querySelector("main"));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  let renderer;
  const requests = [];
  apply({
    react: React,
    conversation: { registerLinkPreview(value) { renderer = value; } },
    host: { async request({ url }) {
      requests.push(url);
      return { status: 200, body: JSON.stringify({
        url: "https://x.com/jack/status/20", author_name: "Jack",
        html: '<blockquote class="twitter-tweet"><p>A &amp; B<br><a>link</a><img src=x><script>bad</script></p></blockquote>',
      }) };
    } },
  });
  for (const url of ["https://x.com.evil.test/jack/status/20", "https://x.com/jack",
    "https://user@x.com/i/status/20", "https://x.com/jack/status/20abc"]) {
    assert.equal(renderer.matches(url), false);
  }
  const urls = ["https://mobile.twitter.com/i/web/status/20?s=private", "https://x.com/jack/status/20/photo/1"];
  let opened;
  let handled = false;
  function card(url) {
    assert.ok(renderer.matches(url));
    return React.createElement(renderer.component, { key: url, url, open: () => { opened = url; return handled; } });
  }
  function click(element, init = {}) {
    const event = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
    element.dispatchEvent(event);
    return event;
  }
  await React.act(() => root.render(urls.map(card)));
  assert.deepEqual(requests, ["https://publish.x.com/oembed?url=https%3A%2F%2Fx.com%2Fi%2Fstatus%2F20&omit_script=true"]);
  const cards = document.querySelectorAll("main > a");
  assert.equal(cards.length, 2);
  assert.equal(document.querySelector("button"), null);
  for (const [index, link] of cards.entries()) {
    assert.equal(link.getAttribute("href"), urls[index]);
    assert.equal(link.getAttribute("target"), "_blank");
    assert.equal(link.getAttribute("rel"), "noopener noreferrer");
    assert.equal(link.title, "Open post on X");
    assert.equal(link.style.textDecoration, "none");
  }
  assert.equal(cards[0].textContent, "Jack @jack · XA & B\nlink");
  assert.equal(document.querySelector("img, script, a a, a button"), null);
  // The host declines (an external URL): the native link opens the browser.
  assert.equal(click(cards[1]).defaultPrevented, false);
  assert.equal(opened, urls[1]);
  // The host handles it in the app: no browser.
  handled = true;
  opened = undefined;
  assert.equal(click(cards[0]).defaultPrevented, true);
  assert.equal(opened, urls[0]);
  // A modifier click is left to the browser without asking the host.
  opened = undefined;
  assert.equal(click(cards[0], { metaKey: true }).defaultPrevented, false);
  assert.equal(opened, undefined);
  handled = false;
  await React.act(() => root.render(card("https://x.com/i/status/21")));
  assert.equal(document.querySelector("a"), null);

  const images = [];
  apply({
    react: React,
    conversation: { registerLinkPreview(value) { renderer = value; } },
    host: {
      async request({ url }) {
        const endpoint = new URL(url);
        const id = endpoint.searchParams.get("id");
        const data = id ? {
          id_str: id, possibly_sensitive: id === "22",
          mediaDetails: [
            { type: "photo", media_url_https: "https://pbs.twimg.com/media/test.jpg", ext_alt_text: "Photo" },
            { type: "video", media_url_https: "https://pbs.twimg.com/ext_tw_video_thumb/1/img/test.jpg" },
            { type: "photo", media_url_https: "https://other.test/media/test.jpg" },
          ],
        } : {
          url: endpoint.searchParams.get("url"), author_name: "Jack",
          html: '<blockquote class="twitter-tweet"><p>Post pic.twitter.com/abc</p></blockquote>',
        };
        return { status: 200, body: JSON.stringify(data) };
      },
      async requestBytes({ url }) {
        images.push(url);
        return { status: 200, headers: { "content-type": "image/jpeg" }, body: new Uint8Array() };
      },
    },
  });
  await React.act(() => root.render(card(urls[0])));
  assert.deepEqual(Array.from(document.images, img => img.alt), ["Photo", "Video thumbnail"]);
  assert.match(document.body.textContent, /Watch on X/);
  assert.equal(document.querySelectorAll("a").length, 1);
  assert.ok(document.querySelector("a img"));
  assert.equal(document.querySelector("a a, a button"), null);
  assert.doesNotMatch(document.body.textContent, /pic.twitter/);
  await React.act(() => root.render(card("https://x.com/i/status/22")));
  assert.equal(document.images.length, 0);
  assert.match(document.body.textContent, /pic.twitter/);
  assert.equal(images.length, 2);
});
