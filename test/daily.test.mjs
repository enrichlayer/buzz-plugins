// Drives the shipped plugin.js through a fake host, the way Buzz loads it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><div id=root></div>", { url: "https://app.test/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
// The fixture models a macOS WebView unless a test selects another host.
Object.defineProperty(dom.window.navigator, "platform", { configurable: true, value: "MacIntel" });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const linear = await import("../linear/plugin.js");
const plugin = await import("../standups/plugin.js");

const ISSUE = {identifier:"DEV-1", title:"Fix the relay", url:"https://linear.app/acme/issue/DEV-1"};
function activate(respond, services, instance = plugin) {
  const cleanups = [];
  instance.apply({
    effect: fn => cleanups.push(fn()),
    react: React, host: {request: async () => respond()},
    pages: {register() {}}, panels: {register() {}},
    agents: {addTool() {}, addInstructions() {}}, ...services,
  });
  return () => cleanups.reverse().forEach(fn => fn?.());
}

async function render(component, props) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(React.createElement(component, props)));
  return {
    container,
    unmount: () => act(async () => root.unmount()),
  };
}

const ok = (data) => ({ status: 200, headers: {}, body: JSON.stringify({ data }) });
test("team-daily renders standups once and leaves discussion and replies alone", async () => {
  const channelId = "sample-daily";
  const contributions = {};
  const register = c => contributions[c.id] = c;
  localStorage.setItem("enrichlayer.linear.api-key.v1", "preview-key");
  activate(() => ok({ issue: ISSUE }), { relay:{snapshot:()=>({session:{channels:{list:()=>({channels:[{id:channelId,name:"team-daily",viewerMembership:{joined:true}}]})}}})}, conversation: { registerMessage: register, registerAccessory: register } });
  const card = contributions["daily-card"];
  const form = contributions["daily-form"];
  const message = { channelId, content: "**Today**\nDEV-1 " + ISSUE.url + "\n\n**Blockers**\nNeed review" };
  assert.ok(card.matches(message));
  for (const title of ["**_Today_**", "_*Today*_"]) {
    const imported = {channelId,content:"**Sample** · Slack\n\n"+title+"\n• Write the guide"};
    assert.ok(card.matches(imported));
    const plain = await render(card.component,{message:imported});
    assert.equal(plain.container.querySelector("aside"),null);
    assert.match(plain.container.textContent,/Write the guide/);
    await plain.unmount();
  }
  for (const override of [{threadRootId:"root"}, {channelId:"other"}, {forward:{}}, {content:"Hello"}])
    assert.equal(card.matches({...message, ...override}), false);
  assert.equal(form.component({channelId, threadRootId:"root"}), null);
  assert.equal(form.component({channelId:"other"}), null);
  const view = await render(card.component, {message});
  assert.equal(view.container.querySelectorAll(".el-ticket").length, 1);
  assert.equal(view.container.querySelector("aside a").href, "https://linear.app/acme/issue/DEV-1");
  assert.doesNotMatch(view.container.textContent, /Fix the relay/);
  let disable;
  // Standups shares nothing with Linear: with Linear active, the card is unchanged (its own key link, no preview).
  await act(() => { disable = activate(() => ok({issue:ISSUE}), {conversation:{}}, linear); });
  assert.equal(view.container.querySelector("aside").textContent, "Linear issuesLinear issues ▾DEV-1");
  assert.doesNotMatch(view.container.textContent, /Fix the relay/);
  await act(disable);
  assert.doesNotMatch(view.container.textContent, /Fix the relay/);
  const plain = await render(card.component, {message:{channelId,content:"Today\nWrite the guide"}});
  assert.equal(plain.container.querySelector("aside"), null);
  await plain.unmount();
  assert.match(view.container.querySelector(".el-blocked").textContent, /Need review/);
  await view.unmount();
  // Buzz's own "no preview": a link written <url> (what removing a link's preview writes) lists no issue.
  const hidden = await render(card.component, {message:{...message,content:"**Today**\n<" + ISSUE.url + ">\n\n**Blockers**\nNeed review"}});
  assert.equal(hidden.container.querySelector("aside"), null);
  await hidden.unmount();
  localStorage.clear();
});

test("daily roster uses signed roots, local days and edits, never replies or imported display names", async () => {
  const channelId = "sample-daily";
  const members = ["a","b","c"];
  const channels = {channels:[{id:channelId,name:"team-daily",members}]};
  const profiles = new Map([["a",{name:"A",tz:"Pacific/Kiritimati"}],["b",{name:"B"}]]);
  const subscribe = () => () => {};
  const now = Math.floor(Date.now()/1000);
  const event = (id,pubkey,content,kind=9,extra=[],created_at=now) =>
    ({id,pubkey,content,kind,created_at,tags:[["h",channelId],...extra]});
  const session = {viewer:"a", channels:{subscribeList:subscribe,list:()=>channels},
    profiles:{subscribe,snapshot:()=>profiles,ensure:()=>{}}, read:async()=>[
      event("1","a","**Today**\nBuild"),event("2","a","**Checked out**"),
      event("3","b","Today\nReply",9,[["e","1","","root"]]),
      event("4","c","Today\nOld",9,[],now-26*3600),
      event("5","b","Today\nDraft"),event("6","b","Ordinary chat",40003,[["e","5"]]),
      event("7","c","B\nToday\nImported"),
    ]};
  const connection = {status:"ready",scope:"test",session};
  const pages = {};
  activate(()=>{}, {relay:{subscribe,snapshot:()=>connection},
    conversation:{ui:{Workspace:()=>null}},pages:{register:p=>pages[p.id]=p}});
  const view = await render(pages.daily.component);
  try {
    assert.equal(view.container.querySelectorAll("article").length,0);
    await act(()=>view.container.querySelector("button").click());
    assert.equal(view.container.querySelectorAll("article").length,3);
    assert.equal(view.container.querySelectorAll("time").length,2);
    assert.match(view.container.textContent,/Zone unknown/);
    assert.match(view.container.textContent,/Pacific\/Kiritimati/);
    assert.match(view.container.textContent,/for you/);
  } finally { await view.unmount(); }
});

test("standalone link extraction matches the shared Linear Markdown rules", () => {
  // Standups carries its own copy of Linear's link rules (issueIdFromUrl, linearIssueReferenceFromUrl and
  // linearMessageReferences with the bundled Markdown parser), so it can preview Linear issues without Linear.
  // This compares what the two copies DO, not their text: linear/plugin.js is built output (linear/src through
  // Vite, which reprints the code), so the same rules no longer read the same. Every input below goes through both
  // plugins' three functions; their results, or the errors they throw, must be equal. The table covers each branch
  // of the rules, and the checks after it make sure the corpus really reaches them.
  const big = `GRO-1 ${"x".repeat(100_000)}`;
  const nested = `${"> ".repeat(102)}GRO-77 deep`;
  const untextable = { toString() { throw new TypeError("no text"); } }; // String(untextable) throws: the error must match too
  const urls = [
    undefined, null, 42, {}, untextable, ["https://linear.app/el/issue/GRO-1"], new URL("https://linear.app/el/issue/GRO-1"),
    "", "https://linear.app/el/issue/GRO-1", "https://linear.app/el/issue/gro-12/slug-of-title", "https://linear.app/el/issue/GRO-1/",
    "https://linear.app/el/issue/GRO-1?focus=1", "https://linear.app/el/issue/GRO-1#comment", "https://linear.app/el/issue/GRO-1x",
    "https://linear.app/el/issue/GRO", "https://linear.app/el/issue/1-2", "https://linear.app/el/issue/A1-2", "https://linear.app/el/issue/ENG2-7/x",
    "https://linear.app/El-Team_2/issue/GRO-3", "https://linear.app/e.l/issue/GRO-1", "https://linear.app/el/project/x-1",
    "https://linear.app//issue/GRO-1", "https://LINEAR.APP/el/issue/GRO-1", "http://linear.app/el/issue/GRO-1",
    "https://linear.app.evil.test/el/issue/GRO-1", "https://example.com/el/issue/GRO-1", "https://linear.app/el/issue/GRO-1 x",
    "https://linear.app/el/issue/GRO-1\\x", "https://linear.app/el/issue/GRO-1\nx", " https://linear.app/el/issue/GRO-1",
    "https://linear.app/%zz/issue/GRO-1", "https://linear.app/el%2Fx/issue/GRO-1", "https://linear.app/el/issue/GRO-1%20",
  ];
  const messages = [
    // Not text, too long, or without a key-shaped "-digit": nothing is parsed.
    undefined, null, 7, {}, untextable, "", "no keys here", "GRO-", "a-b c-d", big, `${"x".repeat(99_990)} GRO-9`,
    // Bare keys: case, digits in the team key, duplicates and order, word edges.
    "GRO-1", "gro-2 and Gro-3", "A1-2 ENG2-7 x9-1", "1A-2 _GRO-3 GRO-4_ GRO-5x", "GRO-2 then GRO-1 then GRO-2 again", "GRO-01 GRO-1",
    // Compound words: a lower-case suffix of a hyphenated word is not a key; an upper-case one is.
    "add-oauth-2", "fix-gro-12", "fix-GRO-12", "x-y-3", "re-run v2-3", "-gro-4", "a gro-5",
    // linear.app links in prose: with and without slugs, workspaces, punctuation after them, duplicates of bare keys.
    "See https://linear.app/el/issue/GRO-6/split-the-sitemap-gro-99.", "(https://linear.app/el/issue/GRO-7), https://linear.app/other/issue/GRO-7!",
    "GRO-8 https://linear.app/el/issue/GRO-8", "https://linear.app/el/issue/gro-9?x=1#y;", "https://linear.app/e.l/issue/GRO-10",
    // URL tokens that are not linear.app swallow the keys inside them.
    "https://github.com/acme/repo/pull/GRO-11", "http://linear.app/el/issue/GRO-12", "//linear.app/el/issue/GRO-13", "linear.app/el/issue/GRO-14",
    "ftp+x.y-z://host/GRO-15 GRO-16", "mailto:GRO-17@example.com", "example.com/GRO-18 and example.com GRO-19",
    // Markdown links: labelled, reference-style (full, collapsed, shortcut, undefined), images, autolinks.
    "[the sitemap](https://linear.app/el/issue/GRO-20) GRO-21", "[GRO-22](https://example.com/x)", "[label][ref]\n\n[ref]: https://linear.app/el/issue/GRO-23",
    "[ref][]\n\n[Ref]: https://linear.app/el/issue/GRO-24\n[ref]: https://linear.app/el/issue/GRO-25", "[ref]\n\n[ref]: <https://linear.app/el/issue/GRO-26>",
    "[missing][nowhere] GRO-27", "![shot](https://linear.app/el/issue/GRO-28) GRO-29", "<https://linear.app/el/issue/GRO-30> GRO-31",
    "<GRO-32> <b>GRO-33</b>", "[a](<https://linear.app/el/issue/GRO-34>)",
    // Code is not prose.
    "`GRO-35` and ``GRO-36 `x` `` GRO-37", "```\nGRO-38\n```\nGRO-39", "    GRO-40 indented code\n\nGRO-41", "~~~js\nhttps://linear.app/el/issue/GRO-42\n~~~",
    // Spoilers: paired delimiters hide what is between them, an unpaired one hides nothing, an escaped one is text.
    "||GRO-43|| GRO-44", "GRO-45 ||GRO-46", "||a GRO-47 [x](https://linear.app/el/issue/GRO-48) **GRO-49** b|| GRO-50",
    "\\||GRO-51|| GRO-52", "||GRO-53|| ||GRO-54|| GRO-55 ||GRO-56", "*||GRO-57||* GRO-58", "|| GRO-59 \\\\|| GRO-60",
    // Structure: headings, emphasis, lists, quotes, tables as text, HTML, and nesting past the depth limit.
    "# GRO-61\n\n- GRO-62\n- *GRO-63* **GRO-64**\n\n> GRO-65", "| GRO-66 | GRO-67 |\n|---|---|", "<div>GRO-68</div>\n\nGRO-69", nested,
    "line one GRO-70\r\nline two gro-71", "GRO-72\u00a0GRO-73 ＧＲＯ-74",
  ];
  const outcome = (fn, input) => {
    try { return { value: fn(input) }; } catch (error) { return { threw: error?.constructor?.name, message: error?.message }; }
  };
  const names = ["issueIdFromUrl", "linearIssueReferenceFromUrl", "linearMessageReferences"];
  const results = Object.fromEntries(names.map((name) => [name, []]));
  for (const name of names) {
    for (const input of name === "linearMessageReferences" ? messages : urls) {
      const standalone = outcome(plugin[name], input);
      assert.deepEqual(standalone, outcome(linear[name], input), `${name}(${JSON.stringify(input)?.slice(0, 80)})`);
      results[name].push(standalone);
    }
  }
  // The corpus reaches the rules: found keys and links, workspaces, and empty answers for each function.
  const refs = results.linearMessageReferences.flatMap((result) => result.value ?? []);
  assert.ok(refs.some((ref) => ref.workspace === null) && refs.some((ref) => ref.workspace === "el"), "bare keys and links found");
  assert.ok(results.linearMessageReferences.some((result) => Array.isArray(result.value) && !result.value.length), "messages without references");
  assert.ok(results.linearIssueReferenceFromUrl.some((result) => result.value === null) && results.linearIssueReferenceFromUrl.some((result) => result.value?.workspace === "el-team_2"));
  assert.ok(results.issueIdFromUrl.some((result) => result.value === "GRO-12") && results.issueIdFromUrl.some((result) => result.value === null));
  assert.ok(results.issueIdFromUrl.some((result) => result.threw === "TypeError"), "an input both throw on");
  assert.deepEqual(outcome(linear.linearMessageReferences, "GRO-2 then GRO-1 then GRO-2 again").value, [{ id: "GRO-2", workspace: null }, { id: "GRO-1", workspace: null }]);
});

test("a viewer can select a joined channel without Linear, scoped to their community", async () => {
  const subscribe = () => () => {};
  const profiles = new Map();
  const list = {channels:[
    {id:"updates",name:"design",members:["viewer"]},
    {id:"dm",name:"Private",members:["viewer"],channelType:"dm"},
    {id:"other",name:"Other",viewerMembership:{joined:false}},
  ]};
  const session = {viewer:"viewer",channels:{list:()=>list,subscribeList:subscribe},
    profiles:{subscribe,snapshot:()=>profiles,ensure(){}},read:async()=>[]};
  const connection = {status:"ready",scope:"first:viewer",session};
  const entries = {};
  const register = entry => entries[entry.id] = entry;
  const stop = activate(()=>assert.fail("unexpected request"), {
    relay:{subscribe,snapshot:()=>connection},pages:{register},
    conversation:{registerMessage:register,ui:{Workspace:()=>null}},
  });
  const view = await render(entries.daily.component);
  const message = {channelId:"updates",content:"Today\nWrite the guide"};
  try {
    const select = view.container.querySelector("select");
    assert.deepEqual([...select.options].map(o=>o.value),["","updates"]);
    assert.equal(entries["daily-card"].matches(message),false);
    await act(async () => {
      select.value = "updates";
      select.dispatchEvent(new window.Event("change",{bubbles:true}));
    });
    assert.equal(entries["daily-card"].matches(message),true);
    connection.session = {...session};
    assert.equal(entries["daily-card"].matches(message),true);
    connection.scope = "second:viewer";
    assert.equal(entries["daily-card"].matches(message),false);
  } finally { await view.unmount(); stop(); localStorage.clear(); }
});

test("Control Panel selects required people, shows blockers before expansion and falls back to the channel's members", async () => {
  const subscribe=()=>()=>{};
  const profiles=new Map([["a",{name:"Alias"}]]);
  const list={channels:[{id:"d",name:"team-daily",members:["a","agent"]}]};
  const session={viewer:"a",channels:{subscribeList:subscribe,list:()=>list},
    profiles:{subscribe,snapshot:()=>profiles,ensure(){}},read:async()=>[]};
  const connection={status:"ready",scope:"https://verticalint.communities.buzz.xyz:"+"a".repeat(64),session};
  const pages={};
  let channel="d";
  const stop=activate(()=>{}, {relay:{subscribe,snapshot:()=>connection},
    pages:{register:p=>pages[p.id]=p},conversation:{ui:{Workspace:()=>null}},
    host:{runCommand:async()=>JSON.stringify({channel,date:new Date().toISOString().slice(0,10),
      rows:[{id:1,keys:["a"],name:"Canonical",first:Date.now()/1000,blocker:"Need review"}]})}});
  for (channel of ["d","other"]) {
    const view=await render(pages.daily.component);
    try {
      if(channel==="d"){
        assert.doesNotMatch(view.container.textContent,/Alias|agent/);
        assert.match(view.container.textContent,/1 \/ 1 checked in/);
        assert.match(view.container.textContent,/Canonical · Need review/);
        await act(()=>view.container.querySelector("button").click());
        assert.equal(view.container.querySelectorAll("article").length,1);
      } else {
        // A roster for another channel is no roster: the channel's members stand in, with a note.
        assert.match(view.container.textContent,/Channel members\. The required roster from Control Panel is unavailable\./);
        assert.match(view.container.textContent,/0 \/ 2 checked in/);
      }
    } finally {await view.unmount();}
  }
  stop();
});
