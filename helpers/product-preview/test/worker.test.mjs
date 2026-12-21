import test from "node:test";
import assert from "node:assert/strict";
import { target, metadata } from "../worker.mjs";

test("the service constructs a fixed storefront URL from a handle and numeric variant only", () => {
  const request = path => new Request("https://preview.example/v1/" + path);
  assert.equal(target(request("kodak/example-camera/123")), "https://www.kodak.retopro.co/products/example-camera?variant=123");
  for (const path of ["other/example/123", "kodak/example/123?url=elsewhere", "kodak/a%2Fb/123", "kodak/example/xyz", "kodak/https://example.com/123"]) {
    assert.equal(target(request(path)), null);
  }
  assert.equal(target(new Request(request("kodak/a/1"), { method: "POST" })), null);
});

test("metadata emits only escaped title and same-store HTTPS image", () => {
  const html = metadata('Camera"><script>', "/cdn/shop/files/p.jpg?v=3&amp;width=160");
  assert.match(html, /Camera&quot;&gt;&lt;script&gt;/);
  assert.match(html, /p.jpg\?v=3&amp;width=160/);
  for (const image of ["https://example.com/cdn/shop/x", "http://www.kodak.retopro.co/cdn/shop/x", "/admin", "javascript:alert(1)"]) {
    assert.equal(metadata("Camera", image), null);
  }
});
