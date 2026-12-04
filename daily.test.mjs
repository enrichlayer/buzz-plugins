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
const linear = await import("./linear/plugin.js");
const plugin = await import("./standups/plugin.js");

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
  await act(() => { disable = activate(() => ok({issue:ISSUE}), {conversation:{}}, linear); });
  assert.match(view.container.querySelector("aside").textContent, /Fix the relay/);
  await act(disable);
  assert.doesNotMatch(view.container.textContent, /Fix the relay/);
  const plain = await render(card.component, {message:{channelId,content:"Today\nWrite the guide"}});
  assert.equal(plain.container.querySelector("aside"), null);
  await plain.unmount();
  assert.match(view.container.querySelector(".el-blocked").textContent, /Need review/);
  await view.unmount();
  const hidden = await render(card.component, {message:{...message,tags:[["link-preview","none"]]}});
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

test("standalone link extraction matches the shared Linear Markdown rules", async () => {
  const { readFile } = await import("node:fs/promises");
  const parser = async folder => {
    const source = await readFile(new URL("./"+folder+"/plugin.js",import.meta.url),"utf8");
    return source.slice(source.indexOf("/** The identifier in a linear.app"),source.indexOf("return [...references.values()];"));
  };
  assert.equal(await parser("standups"),await parser("linear"));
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

test("Control Panel selects required people, shows blockers before expansion and fails closed", async () => {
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
      assert.doesNotMatch(view.container.textContent,/Alias|agent/);
      if(channel==="d"){
        assert.match(view.container.textContent,/1 \/ 1 checked in/);
        assert.match(view.container.textContent,/Canonical · Need review/);
        await act(()=>view.container.querySelector("button").click());
        assert.equal(view.container.querySelectorAll("article").length,1);
      } else assert.match(view.container.textContent,/requirements unavailable/);
    } finally {await view.unmount();}
  }
  stop();
});
