// Enrich Layer on Buzz's own controls: with the optional `ui` service (ctx.reflect.get("ui"), contract
// block/buzz-app src/features/plugin-ui/contract.ts) the page's buttons, search field, Settings menu, switches and
// confirmations are Buzz's; without it the plugin's own markup stays (the other tests).
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import type { ChangeEvent } from "react";
import { apply, ASK_AGENT_STORAGE, KEY_STORAGE } from "./plugin.ts";
import type { PluginButtonProps, PluginDialogProps, PluginFieldProps, PluginInputProps, PluginMenuItem, PluginMenuProps, PluginSwitchProps } from "../src/standard/host.ts";
import { formControl, host, htmlElement, inputElement, present } from "./support.ts";
import type { RegisteredPage } from "./support.ts";

{
  const boot = new JSDOM("<!doctype html><html><body></body></html>");
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  globalThis.navigator ??= boot.window.navigator;
}
const { createRoot } = await import("react-dom/client");
const h = React.createElement;

/** Stand-ins for Buzz's controls that mark what they are and record the props they were given. */
/** One render of a stand-in control: its name and the props it was given. */
type Call = [string, object];
type FakeUi = (calls: Call[]) => Readonly<Record<string, unknown>>;
function fakeUi(calls: Call[]) {
  const record = (name: string, props: object) => { calls.push([name, props]); };
  return {
    Button: (props: PluginButtonProps) => { record("Button", props); return h("button", { "data-ui": "Button", "data-variant": props.variant, type: props.type ?? "button", form: props.form, disabled: props.disabled, title: props.title, "aria-label": props["aria-label"], onClick: props.onClick && (() => present(props.onClick)()) }, props.children); },
    Input: (props: PluginInputProps) => { record("Input", props); return h("input", { "data-ui": "Input", type: props.type ?? "text", value: props.value, placeholder: props.placeholder, "aria-label": props["aria-label"], onChange: (event: ChangeEvent<HTMLInputElement>) => props.onValueChange?.(event.target.value) }); },
    Field: (props: PluginFieldProps) => { record("Field", props); return h("label", { "data-ui": "Field" }, props.label, props.children); },
    Switch: (props: PluginSwitchProps) => { record("Switch", props); return h("input", { "data-ui": "Switch", type: "checkbox", "aria-label": props.label, checked: props.checked, onChange: (event: ChangeEvent<HTMLInputElement>) => props.onCheckedChange?.(event.target.checked) }); },
    Dialog: (props: PluginDialogProps) => { record("Dialog", props); return props.open ? h("div", { "data-ui": "Dialog", role: "dialog", "aria-label": props.title }, props.description, props.children, props.actions) : null; },
    Menu: (props: PluginMenuProps) => { record("Menu", props); return h("div", { "data-ui": "Menu", "aria-label": props["aria-label"] }, props.icon, props.items.map((item: PluginMenuItem) => h("button", { key: item.label, "data-tone": item.tone, disabled: item.disabled, onClick: () => item.onSelect() }, item.label))); },
  };
}

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div></body></html>", { url: "https://buzz.test/" });
  const keys = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"] as const;
  const previous = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of keys) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  dom.window.localStorage.setItem(KEY_STORAGE, "sk_test");
  return { dom, restore() { for (const k of keys) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else Reflect.deleteProperty(globalThis, k); } dom.window.close(); } };
}

async function renderPage(ui?: FakeUi | null) {
  const { dom, restore } = installDom();
  const pages: RegisteredPage[] = [];
  const calls: Call[] = [];
  apply(host({
    react: React,
    effect: () => {},
    host: { request: async () => ({ status: 500, headers: {}, body: "{}" }) },
    relay: { subscribe: () => () => {}, snapshot: () => null },
    agents: { addTool: () => {}, addInstructions: () => {} },
    pages: { register: (page: RegisteredPage) => pages.push(page) },
    panels: { register: () => {} },
    conversation: { registerAccessory: () => {} },
    reflect: { get: (name: string) => (name === "ui" ? ui?.(calls) : undefined) },
  }));
  const root = createRoot(present(dom.window.document.getElementById("root")));
  await act(async () => root.render(h(present(pages[0]).component, {})));
  return { dom, doc: dom.window.document, calls, restore: () => { act(() => root.unmount()); restore(); } };
}

test("host ui: the search is Buzz's SearchField capsule drawn by the plugin (ui has none), Look up inside it; Settings is Buzz's Menu; the icon toggles stay ours", async () => {
  const { doc, restore } = await renderPage(fakeUi);
  try {
    const toolbar = present(doc.querySelector(".el-enrich-toolbar"));
    const search = present(toolbar.querySelector('form[role="search"] label.el-enrich-search input[type="search"]'));
    assert.equal(search.getAttribute("aria-label"), "Work email, profile URL or company website");
    assert.equal(toolbar.querySelector('form[role="search"] [data-ui="Input"]'), null, "not Buzz's flat Input");
    const lookUp = present(toolbar.querySelector('form[role="search"] label.el-enrich-search button[type="submit"]'));
    assert.equal(lookUp.textContent, "Look up");
    const menu = present(toolbar.querySelector('.el-enrich-tools [data-ui="Menu"]'));
    assert.equal(menu.getAttribute("aria-label"), "Settings");
    assert.ok(menu.querySelector("svg"), "a gear icon, no text label");
    assert.equal(toolbar.querySelector("details.el-enrich-menu"), null, "no menu of our own");
    assert.deepEqual([...menu.querySelectorAll("button")].map((b) => [b.textContent, htmlElement(b).dataset.tone ?? ""]),
      [["Replace API key…", ""], ["Agent and team…", ""], ["Skip these sites…", ""], ["Clear history…", "destructive"], ["Remove API key…", "destructive"]]);
    assert.deepEqual([...toolbar.querySelectorAll(".el-enrich-tools .el-enrich-segmented button")].map((b) => htmlElement(b).title), ["Your lookups and your team's", "Your lookups", "Team lookups"]);
  } finally { restore(); }
});

test("host ui: Agent and team opens a Dialog of Buzz Switches; Remove API key asks first", async () => {
  const { dom, doc, restore } = await renderPage(fakeUi);
  try {
    const item = (label: string) => [...doc.querySelectorAll('[data-ui="Menu"] button')].find((b) => b.textContent === label);
    await act(async () => htmlElement(item("Agent and team…")).click());
    const dialog = present(doc.querySelector('[data-ui="Dialog"][aria-label="Agent and team"]'));
    assert.ok(dialog);
    const switches = [...dialog.querySelectorAll('[data-ui="Switch"]')];
    assert.deepEqual(switches.map((s) => s.getAttribute("aria-label")), ["Ask before my agent looks someone up", "Share lookups with my community"]);
    await act(async () => htmlElement(switches[0]).click());
    assert.equal(dom.window.localStorage.getItem(ASK_AGENT_STORAGE), "off", "a switch applies at once");

    await act(async () => htmlElement(item("Remove API key…")).click());
    const confirm = present(doc.querySelector('[data-ui="Dialog"][aria-label="Remove your API key?"]'));
    assert.deepEqual([...confirm.querySelectorAll("button")].map((b) => [b.textContent, htmlElement(b).dataset.variant ?? ""]), [["Cancel", ""], ["Remove key", "destructive"]]);
    assert.equal(dom.window.localStorage.getItem(KEY_STORAGE), "sk_test", "nothing is removed before the confirmation");
    await act(async () => present([...confirm.querySelectorAll("button")].find((b) => b.textContent === "Remove key")).click());
    assert.equal(dom.window.localStorage.getItem(KEY_STORAGE), null);
  } finally { restore(); }
});

test("host ui: a host without Menu keeps the plugin's own Settings menu, with Buzz's other controls", async () => {
  const { doc, restore } = await renderPage((calls) => ({ ...fakeUi(calls), Menu: undefined }));
  try {
    assert.ok(doc.querySelector('.el-enrich-tools details.el-enrich-menu > summary[aria-label="Settings"]'));
    assert.ok(doc.querySelector('form[role="search"] label.el-enrich-search input[type="search"]'));
  } finally { restore(); }
});

test("search capsule: Look up is disabled until there is text; Clear appears with text, empties the field and keeps focus; Look up submits", async () => {
  for (const ui of [fakeUi, null]) {
    const { dom, doc, restore } = await renderPage(ui);
    try {
      const field = present(doc.querySelector('form[role="search"] label.el-enrich-search'));
      const input = inputElement(field.querySelector('input[type="search"]'));
      const submit = () => field.querySelector('button[type="submit"][data-search-submit]');
      assert.equal(input.placeholder, "Email, profile URL or company website");
      assert.equal(formControl(submit()).disabled, true, "nothing typed: Look up is disabled");
      assert.equal(field.querySelector("[data-search-clear]"), null, "no Clear without text");
      const type = async (text: string) => {
        const setter = present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set);
        await act(async () => { setter.call(input, text); input.dispatchEvent(new dom.window.Event("input", { bubbles: true })); });
      };
      await type("acme.com");
      assert.equal(formControl(submit()).disabled, false);
      const clear = present(field.querySelector("[data-search-clear]"));
      assert.equal(clear.getAttribute("aria-label"), "Clear search");
      await act(async () => clear.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
      assert.equal(input.value, "");
      assert.equal(doc.activeElement, input, "focus stays in the field");
      assert.equal(formControl(submit()).disabled, true);
      await type("acme.com");
      await act(async () => htmlElement(submit()).click());
      await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
      assert.equal(doc.querySelector('form[role="search"]'), null, "submitted: the website's panel opens in place of the page");
      assert.ok(doc.querySelector(".el-enrich-loader, [data-company-error]"), "the website opens at once, enriching (or failing without a network here)");
    } finally { restore(); }
  }
});
