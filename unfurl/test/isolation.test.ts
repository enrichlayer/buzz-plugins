// el-unfurl's stylesheet styles only what el-unfurl draws, and leaving takes only its own stylesheet with it. el-unfurl
// does not carry the shared component styles (buzz-components), so its one stylesheet is its own: every selector starts
// with one of its el-unfurl- classes (on its cards, its Settings rows, its X, and the anchor Buzz gives its short links
// the el-unfurl-link class for), and the one keyframes name is its own.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { apply } from "./plugin.ts";
import { host, present } from "./fakes.ts";

function activate(t: test.TestContext) {
  const { window } = new JSDOM("<!doctype html><html><head><style id=other>.someone-else { color: red; }</style></head><body></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage });
  t.after(() => {
    window.close();
    for (const key of ["window", "document", "localStorage"]) Reflect.deleteProperty(globalThis, key);
  });
  const disposers: (() => void)[] = [];
  apply(host({
    react: React,
    host: { async request() { return { status: 404, body: "" }; } },
    conversation: { registerLinkPreview() {}, registerLink() {} },
    effect: (setup: () => unknown) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(() => { dispose(); }); },
  }));
  return { window, dispose: () => { for (const dispose of disposers.splice(0).reverse()) dispose(); } };
}

test("every selector in el-unfurl's stylesheet starts with an el-unfurl- class", (t) => {
  activate(t);
  const sheets = [...document.querySelectorAll("style")].filter((style) => style.id !== "other");
  assert.equal(sheets.length, 1, "one stylesheet, inserted once");
  // Each rule's selector list, read from the stylesheet's text: the comments dropped, @media unwrapped, keyframe steps
  // (from, to, n%) kept apart.
  const css = present(present(sheets[0]).textContent).replace(/\/\*[\s\S]*?\*\//g, "");
  const preludes = [...css.matchAll(/([^{}]+)\{/g)].map((match) => present(match[1]).trim()).filter(Boolean);
  const keyframes = preludes.filter((prelude) => prelude.startsWith("@keyframes ")).map((prelude) => prelude.slice("@keyframes ".length));
  const selectors = preludes.filter((prelude) => !prelude.startsWith("@") && !/^(?:from|to|\d+%)$/.test(prelude))
    .flatMap((prelude) => prelude.split(",").map((part) => part.trim()));
  assert.ok(selectors.length > 40);
  assert.deepEqual(selectors.filter((selector) => !/^\.el-unfurl-[\w-]+/.test(selector)), []);
  assert.deepEqual(keyframes, ["el-unfurl-pulse"]);
});

test("leaving removes el-unfurl's stylesheet and nothing else", (t) => {
  const { dispose } = activate(t);
  assert.equal(document.querySelectorAll("style").length, 2);
  dispose();
  assert.deepEqual([...document.querySelectorAll("style")].map((style) => style.id), ["other"]);
});
