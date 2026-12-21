import test from "node:test";
import assert from "node:assert/strict";
import { target, metadata, readPage, structured } from "../worker.mjs";

const request = path => new Request("https://preview.example/" + path);
const base = "https://news.example.com/section/story";
test("any public HTTPS page can be recovered, with the legacy product route kept for older builds", () => {
  assert.equal(target(request("v2/news.example.com/section/story?part=2")), base + "?part=2");
  assert.equal(target(request("v2/shop.example.org/products/item?variant=13")), "https://shop.example.org/products/item?variant=13");
  assert.equal(target(request("v1/kodak/example-camera/123")), "https://www.kodak.retopro.co/products/example-camera?variant=123");
  assert.equal(target(new Request(request("v2/my.site/"), { method: "POST" })), null);
});

test("no private, recursive, credential-bearing or signed targets", () => {
  for (const path of ["127.0.0.1/", "0x7f000001/", "[::1]/", "localhost/", "foo.local/", "test.ts.net/", "a.internal/",
    "a.com:3000/", "user@a.com/", "a.com/login", "a.com/secret?X-Amz-Signature=abc", "a.com/?%74oken=secret",
    "a.com/reset-password/secret", "a.com/%69nvite/link", "a.com/%252Flogin", "a.com/?next=https%3A%2F%2Fb.org",
    "buzz-product-preview.verticalint-cloudflare.workers.dev/v2/a.org/", "v2/other", "example.com./"]) {
    assert.equal(target(request("v2/" + path)), null, path);
  }
});

test("redirects are checked before each new read and no headers or bodies pass through", async () => {
  const calls = [];
  const result = await readPage(base, async (url, options) => {
    calls.push(url);
    assert.equal(options.redirect, "manual");
    assert.deepEqual(Object.keys(options.headers), ["Accept", "User-Agent"]);
    return Response.redirect(calls.length === 1 ? "https://public.example.net/" : "https://private.local/");
  });
  assert.equal(result, null);
  assert.deepEqual(calls, [base, "https://public.example.net/"]);
  assert.equal(await readPage(base, async () => new Response("private", { headers: { "content-type": "application/json" } })), null);
});

test("Open Graph, Twitter cards, relative images, separate CDNs and plain titles", () => {
  const html = metadata(new Map([["og:title", 'Camera"><script>'], ["og:image", "../p.jpg?v=3&amp;width=160"]]), base);
  assert.match(html, /Camera&quot;&gt;&lt;script&gt;/);
  assert.ok(html.includes('https://news.example.com/p.jpg?v=3&amp;width=160'));
  assert.match(metadata(new Map([["twitter:title", "Bird"], ["twitter:image", "//cdn.example.net/x.jpg"]]), base), /cdn.example.net/);
  assert.match(metadata(new Map([["title", "Article"]]), base), /Article/);
  assert.equal(metadata(new Map([["title", "Just a moment..."]]), base), null);
  for (const image of ["https://localhost/secret", "http://cdn.example.org/x", "javascript:alert(1)"]) {
    assert.doesNotMatch(metadata(new Map([["title", "Camera"], ["og:image", image]]), base), /og:image/);
  }
});

test("entities in title and image attributes survive exactly one round trip", () => {
  const html = metadata(new Map([["title", "A &amp; B &#8212; &#x26; &quot;C&quot;"]]), base);
  assert.ok(html.includes("A &amp; B — &amp; &quot;C&quot;"));
  assert.doesNotMatch(html, /&amp;amp;/);
});

test("structured articles and products supply missing fields without replacing social cards", () => {
  const fields = new Map([["title", "Welcome"]]);
  structured(fields, "broken");
  structured(fields, JSON.stringify({ "@type": "Product", name: "x".repeat(66000) }));
  assert.equal(fields.size, 1);
  structured(fields, JSON.stringify({ "@graph": [
    { "@type": "Organization", name: "Publisher" },
    { "@type": ["Article"], headline: "A story", image: [{ url: "/story.jpg" }] },
  ] }));
  assert.match(metadata(fields, base), /A story.*news.example.com\/story.jpg/);
  fields.set("og:title", "Preferred");
  fields.set("twitter:image", "/preferred.png");
  assert.match(metadata(fields, base), /Preferred.*preferred.png/);
  const product = new Map();
  structured(product, '[{"@type":"Product","name":"Camera","image":"https://localhost/private"}]');
  assert.match(metadata(product, base), /Camera/);
  assert.doesNotMatch(metadata(product, base), /og:image/);
});
