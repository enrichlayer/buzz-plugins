// The small rail cards (Buzz 1.0.16 and later): in Buzz's small slot, X post and YouTube cards are drawn with Buzz's own
// SmallCard (ctx.conversation.ui.SmallCard), so they look and size like Buzz's link cards.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, POST_STORE_KEY } from "./plugin.ts";
import { host, present, type CardProps, type Renderer } from "./fakes.ts";

const h = React.createElement;
type Drawn = { url: string; title: unknown; caption?: unknown; image?: string; loading?: boolean; dismiss?: unknown };

function harness(t: TestContext, overrides: object = {}, web?: Renderer, services: object = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem(POST_STORE_KEY, JSON.stringify({ v: 1, posts: [["20", { author: "Jack", handle: "@jack", text: "Hello world", media: [], checkedAt: Date.now() }]] }));
  const renderers: Record<string, Renderer> = {};
  const drawn: Drawn[] = [];
  function SmallCard(props: Drawn) { drawn.push(props); return h("a", { "data-small": "", href: props.url }, String(props.title)); }
  apply(host({
    ...services, react: React,
    host: { async request() { return { status: 404, body: "" }; }, readPage: () => new Promise(() => {}), async requestBytes() { return { status: 404, headers: {}, body: new Uint8Array() }; }, ...overrides },
    conversation: { ui: { SmallCard }, linkPreviews: { snapshot: () => web ? [web] : [] }, registerLinkPreview(value: Renderer) { renderers[value.id] = value; } },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const render = (id: string, props: Partial<CardProps> & { size?: "small" }) =>
    React.act(async () => root.render(h(present(renderers[id]).component, { open: () => false, url: "", ...props })));
  const renderTwice = (url: string) => React.act(async () => {
    const card = present(renderers["product-variant"]).component;
    root.render(h(React.Fragment, null, h(card, { url }), h(card, { url })));
  });
  return { render, drawn, renderers, renderTwice };
}

test("an X post in the small slot is Buzz's SmallCard: its text, then author and x.com, with Buzz's remove control", async (t) => {
  const { render, drawn } = harness(t);
  const dismiss = async () => {};
  await render("twitter", { url: "https://x.com/jack/status/20", size: "small", messageId: "m1", dismiss });
  const last = present(drawn.at(-1));
  assert.equal(last.title, "Hello world");
  assert.equal(last.caption, "Jack · @jack · x.com");
  assert.equal(last.loading, false);
  assert.equal(last.dismiss, dismiss);
  assert.equal(document.querySelector("a.el-unfurl-card"), null, "not el-unfurl's own large card");
});

test("a YouTube video in the small slot is Buzz's SmallCard, loading until its title is read", async (t) => {
  const { render, drawn } = harness(t);
  await render("youtube", { url: "https://youtu.be/dQw4w9WgXcQ", size: "small" });
  const last = present(drawn.at(-1));
  assert.equal(last.title, "YouTube video");
  assert.equal(last.caption, "YouTube");
  assert.equal(last.loading, true);
});

const product = "https://www.kodak.retopro.co/products/kodak-charmera-br-keychain-digital-camera-blind-box";
const variant = product + "?variant=51040726515876";

test("a failed variant read recovers the product title and thumbnail while opening the original variant", async t => {
  const reads: string[] = [];
  const image = "https://www.kodak.retopro.co/cdn/shop/files/photo.jpg";
  const { render, drawn, renderers } = harness(t, {
    async readPage(url: string) {
      reads.push(url);
      if (url === variant) throw new Error("timeout");
      return { status: 200, preview: { title: "KODAK CHARMERA", image } };
    },
    async requestBytes({ url }: { url: string }) {
      reads.push(url);
      return { status: 200, headers: { "content-type": "image/gif" },
        body: new Uint8Array(Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64")) };
    },
  });
  const renderer = present(renderers["product-variant"]);
  assert.ok(renderer.matches(variant));
  for (const url of [product, variant + "&key=1", variant.replace("www.kodak.retopro.co", "shop.local"), variant.replace("https:", "http:")]) {
    assert.equal(renderer.matches(url), false);
  }
  await render(renderer.id, { url: variant, size: "small" });
  const card = present(drawn.at(-1));
  assert.deepEqual(reads, [variant, product, image]);
  assert.equal(card.title, "KODAK CHARMERA");
  assert.equal(card.url, variant);
  assert.equal(card.caption, "kodak.retopro.co");
  assert.match(present(card.image), /^blob:/);
});

test("a variant with a title needs one read, missing metadata still leaves a readable name", async t => {
  let reads = 0;
  const { render, drawn } = harness(t, {
    async readPage() {
      return ++reads === 1 ? { status: 200, preview: { title: "Selected camera", image: "http://shop.local/image" } } : { status: 200 };
    },
  });
  await render("product-variant", { url: variant, size: "small" });
  assert.equal(present(drawn.at(-1)).title, "Selected camera");
  assert.equal(reads, 1);
  await render("product-variant", { url: variant + "1", size: "small" });
  assert.equal(present(drawn.at(-1)).title, "kodak charmera keychain digital camera blind box");
  assert.equal(reads, 4);
});

test("a rate-limited product leaves the store alone for a minute across channel and thread views", async t => {
  const variant = "https://store.example.com/products/camera?variant=123";
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  let reads = 0;
  const { render } = harness(t, {
    async readPage(url: string) { if (url.startsWith("https://store.example.com/")) reads++; return { status: 429 }; },
  });
  await render("product-variant", { url: variant, size: "small" });
  await render("product-variant", { url: variant + "1", size: "small" });
  assert.equal(reads, 1);
  t.mock.timers.tick(60_000);
  await render("product-variant", { url: variant, size: "small" });
  assert.equal(reads, 2);
});

test("simultaneous product cards share one page read", async t => {
  let reads = 0;
  const { renderTwice } = harness(t, {
    async readPage() { reads++; return { status: 200, preview: { title: "Camera" } }; },
  });
  await renderTwice(variant);
  assert.equal(reads, 1);
  assert.equal(document.querySelectorAll("a[data-small]").length, 2);
});

test("Kodak 429 uses only the public handle and variant and keeps the original link in both views", async t => {
  const reads: string[] = [];
  const service = "https://buzz-product-preview.verticalint-cloudflare.workers.dev/v2/" + variant.slice(8);
  const image = "https://www.kodak.retopro.co/cdn/shop/files/photo.jpg";
  const { render, drawn } = harness(t, {
    async readPage(url: string) {
      reads.push(url);
      if (url === variant) return { status: 429 };
      return { status: 200, preview: { title: "KODAK CHARMERA", image } };
    },
  });
  for (const hash of ["#one", "#two"]) {
    await render("product-variant", { url: variant + hash, size: "small" });
    assert.equal(present(drawn.at(-1)).title, "KODAK CHARMERA");
    assert.equal(present(drawn.at(-1)).url, variant + hash);
  }
  assert.deepEqual(reads, [variant, service]);
});

test("failed team reads keep the local product label without repeated calls", async t => {
  let reads = 0;
  const { render, drawn } = harness(t, {
    async readPage() {
      if (++reads === 1) return { status: 429 };
      throw new Error("unavailable");
    },
  });
  for (const hash of ["#one", "#two"]) {
    await render("product-variant", { url: variant + hash, size: "small" });
    assert.equal(present(drawn.at(-1)).title, "kodak charmera keychain digital camera blind box");
  }
  assert.equal(reads, 2);
});

function bundled(outcome: "empty" | "found"): Renderer {
  return {
    key: "buzz.web-previews/web", id: "web", title: "Web page preview",
    matches: url => !url.includes("github.com") && !url.endsWith(".pdf"),
    component({ report }: CardProps & { report?: (state: string) => void }) {
      React.useLayoutEffect(() => { report?.(outcome); }, [report]);
      return h("span", null, "Buzz original");
    },
  };
}

const story = "https://news.example.org/posts/a-story?page=2#comments";
test("an empty Buzz card for a non-product gets a native card with its original destination", async t => {
  const reads: string[] = [];
  const { render, drawn, renderers } = harness(t, {
    async readPage(url: string) {
      reads.push(url);
      return { status: 200, preview: { title: "News story", image: "https://images.example.com/photo.jpg" } };
    },
    async requestBytes({ url }: { url: string }) { reads.push(url); return { status: 404 }; },
  }, bundled("empty"));
  const renderer = present(renderers["web-recovery"]);
  assert.equal(renderer.matches(story), true);
  for (const link of ["https://example.com/internal/docs/topic", "https://example.org/%69nternal/notes", "https://news.local/post", "https://github.com/org/repo", "https://site.com/a.pdf", "https://site.com/?token=private"]) {
    assert.equal(renderer.matches(link), false);
  }
  const dismiss = async () => {};
  await render(renderer.id, { url: story, messageId: "message", dismiss });
  assert.deepEqual(reads, ["https://buzz-product-preview.verticalint-cloudflare.workers.dev/v2/news.example.org/posts/a-story?page=2", "https://images.example.com/photo.jpg"]);
  const card = present(drawn.at(-1));
  assert.equal(card.title, "News story");
  assert.equal(card.url, story);
  assert.equal(card.caption, "news.example.org");
  assert.equal(card.dismiss, dismiss);
});

for (const kind of ["draft", "found", "unavailable", "disabled"]) {
  test("preserves Buzz web preview behavior when " + kind, async t => {
    let reads = 0;
    const { render, renderers, drawn } = harness(t, {
      async readPage() { reads++; return { status: 503 }; },
    }, kind === "disabled" ? undefined : bundled(kind === "found" ? "found" : "empty"));
    const renderer = present(renderers["web-recovery"]);
    assert.equal(renderer.matches(story), kind !== "disabled");
    if (kind !== "disabled") {
      await render(renderer.id, { url: story, messageId: kind === "draft" ? undefined : "message" });
      assert.equal(document.querySelector("main")?.textContent, "Buzz original");
    }
    assert.equal(reads, kind === "unavailable" ? 1 : 0);
    assert.equal(drawn.length, 0);
  });
}

test("traffic checks expose only a same-store product path to recovery", async t => {
  const reads: string[] = [];
  const { render, renderers, drawn } = harness(t, {
    async readPage(url: string) { reads.push(url); return { status: 502 }; },
  }, bundled("empty"));
  const renderer = present(renderers["web-recovery"]);
  const prefix = "https://shopee.co.th/verify/traffic/error?tracking_id=private&next=";
  const item = "https://shopee.co.th/product/123/456";
  const url = prefix + encodeURIComponent(item + "?sig=private#more");
  assert.equal(renderer.matches(url), true);
  for (const bad of ["https://other.org/product/123/456", "https://shopee.co.th/login", item + "/extra", item + "&next=" + item]) {
    assert.equal(renderer.matches(prefix + bad), false);
  }
  await render(renderer.id, { url, messageId: "sent" });
  assert.deepEqual(reads, ["https://buzz-product-preview.verticalint-cloudflare.workers.dev/v2/shopee.co.th/product/123/456"]);
  assert.equal(present(drawn.at(-1)).title, "Shopee product #456");
  assert.equal(present(drawn.at(-1)).url, url);
});

test("discovery registers a protected card for an already open message without public recovery", async t => {
  let release: () => void = () => { throw new Error("Discovery has not started"); };
  const discovery = new Promise<void>(resolve => { release = resolve; });
  let reads = 0;
  const { render, renderers, drawn } = harness(t, {
    async readPage() { reads++; return { status: 502 }; },
    async spawn(_id: string, { args, onStdout }: { args: string[]; onStdout(data: string): void }) {
      if (args[0] === "hosts") await discovery;
      onStdout(JSON.stringify(args[0] === "hosts"
        ? { hostPatterns: ["docs.example.org"] }
        : { card: { title: "Team handbook" } }));
      return { exited: Promise.resolve(0), async kill() {} };
    },
  }, bundled("empty"));
  const props = { url: "https://docs.example.org/post", messageId: "sent", size: "small" as const };
  await render("web-recovery", props);
  await React.act(async () => { release(); });
  assert.ok(present(renderers["authenticated-broker"]).matches(props.url));
  assert.equal(renderers["authenticated-broker"]?.drafts, undefined);
  await render("authenticated-broker", props);
  assert.equal(present(drawn.at(-1)).title, "Team handbook");
  assert.equal(reads, 0);
});

test("a local opt-in draws protected cards in drafts only for configured hosts", async t => {
  const { render, renderers, drawn } = harness(t, {
    async spawn(_id: string, { args, onStdout }: { args: string[]; onStdout(data: string): void }) {
      onStdout(JSON.stringify(args[0] === "hosts"
        ? { hostPatterns: ["*.wip.example.org"], previewDrafts: true }
        : { card: { title: "Pricing experiment", badge: "Up" } }));
      return { exited: Promise.resolve(0), async kill() {} };
    },
  });
  await React.act(async () => {});
  const renderer = present(renderers["authenticated-broker"]);
  assert.equal(renderer.drafts, true);
  assert.equal(renderer.matches("https://other.example.org/"), false);
  const url = "https://dev.wip.example.org/pricing";
  assert.ok(renderer.matches(url));
  await render(renderer.id, { url, size: "small" });
  assert.equal(present(drawn.at(-1)).title, "Pricing experiment");
});

test("a shared preview refreshes on return after expiry and keeps the original page", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  let reads = 0;
  const { render, drawn } = harness(t, {
    async spawn(_id: string, { args, onStdout }: { args: string[]; onStdout(data: string): void }) {
      onStdout(JSON.stringify(args[0] === "hosts"
        ? { hostPatterns: ["*.wip.example.org"] }
        : { card: { title: ++reads === 1 ? "Offline" : "Pricing", badge: reads === 1 ? "Down" : "Up",
          provider: "Factory preview", url: "https://temporary.wip.example.org/" } }));
      return { exited: Promise.resolve(0), async kill() {} };
    },
  });
  await React.act(async () => {});
  const url = "https://change.wip.example.org/team/web/change/codex%2Ffe-2088-pricing/marketing/pricing?competitors=open#plans";
  await render("authenticated-broker", { url, size: "small", messageId: "sent" });
  assert.equal(present(drawn.at(-1)).caption, "Live preview · Down · FE-2088");
  Object.defineProperty(document, "visibilityState", { value: "visible" });
  const focus = () => React.act(async () => { window.dispatchEvent(new window.Event("focus")); });
  await focus();
  assert.equal(reads, 1);
  t.mock.timers.tick(60_001);
  await focus();
  assert.equal(reads, 2);
  const card = present(drawn.at(-1));
  assert.equal(card.title, "Pricing");
  assert.equal(card.caption, "Live preview · Up · FE-2088");
  assert.equal(card.url, url);
});

test("customer cards keep the original link and never read drafts, even with draft previews enabled", async t => {
  const calls: string[] = [];
  const { render, renderers, drawn } = harness(t, {
    async spawn(_id: string, { args, onStdout }: { args: string[]; onStdout(data: string): void }) {
      if (args[0] === "unfurl") calls.push(args[1]);
      onStdout(JSON.stringify(args[0] === "hosts"
        ? { customerHosts: ["app.intercom.com", "crm.example.org"], previewDrafts: true }
        : { card: { title: "Example · Support", badge: "Closed", provider: "Intercom", subtitle: "Alex", url: "https://elsewhere.example.org/" } }));
      return { exited: Promise.resolve(0), async kill() {} };
    },
  });
  await React.act(async () => {});
  const renderer = present(renderers["authenticated-broker"]);
  const url = "https://app.intercom.com/a/inbox/alpha/inbox/conversation/123#part_id=2";
  assert.ok(renderer.matches(url));
  assert.ok(!renderer.matches("https://crm.example.org.invalid/object/company/123"));
  await render(renderer.id, { url, size: "small" });
  assert.deepEqual(calls, []);
  await render(renderer.id, { url, messageId: "sent", size: "small" });
  assert.equal(present(drawn.at(-1)).url, url);
  assert.equal(present(drawn.at(-1)).title, "Example · Support");
  assert.equal(present(drawn.at(-1)).caption, "Intercom · Closed · Alex");
  assert.deepEqual(calls, [url]);
});

test("team previews need no helper and never share grants, queries, drafts or results between viewers", async t => {
  let viewer = "first";
  const calls: string[] = [];
  const {render,renderers,drawn} = harness(t,{
    async request(req: {url:string;body:string;headers:Record<string,string>}) {
      calls.push(req.body);
      assert.equal(req.headers.Authorization, "Bearer device-" + viewer);
      assert.match(req.url,/^https:\/\/buzz-private-preview\.verticalint-cloudflare\.workers\.dev\/card\/(intercom|twenty)$/);
      return viewer === "second" ? {status:403,body:"null"} : {status:200,body:JSON.stringify({card:{title:"Private "+(JSON.parse(req.body) as {kind:string}).kind,badge:"Open"}})};
    },
  },undefined,{relay:{
    snapshot:()=>({origin:"https://verticalint.communities.buzz.xyz",viewer}),
    subscribe:()=>()=>{},
  }});
  for (const name of ["twenty","intercom"]) for (const user of ["first","second"]) {
    localStorage.setItem("enrichlayer.unfurl.device."+user+"."+name,"device-"+user);
  }
  await React.act(async()=>{});
  const renderer=present(renderers["authenticated-broker"]);
  const crm="https://crm.verticalint.co/object/opportunity/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa?q=private";
  const chat="https://app.intercom.com/a/inbox/h902oct2/inbox/shared/all/conversation/123#comment";
  assert.ok(renderer.matches(chat) && renderer.matches(crm));
  assert.ok(!renderer.matches(chat.replace("h902oct2","another")));
  await render(renderer.id,{url:chat,size:"small"});
  assert.deepEqual(calls,[]);
  for (const url of [chat,crm]) {
    await render(renderer.id,{url,size:"small",messageId:"original"});
    assert.equal(present(drawn.at(-1)).url,url);
    assert.equal(present(drawn.at(-1)).title,url===chat?"Private conversation":"Private opportunity");
  }
  assert.deepEqual(calls.map(s=>JSON.parse(s)),[{kind:"conversation",id:"123"},{kind:"opportunity",id:"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"}]);
  viewer="second";
  await render(renderer.id,{url:crm,size:"small",messageId:"original"});
  assert.equal(document.querySelector("[data-small]"),null);
  assert.equal(calls.length,3);
});
