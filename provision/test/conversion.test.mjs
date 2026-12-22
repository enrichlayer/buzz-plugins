// Characterisation of Provision as shipped in plain JavaScript (e5699b6), kept unchanged when plugin.js became the
// build of provision/src: what apply() registers and touches, every exported helper (table-driven), and the page's
// markup in each state (signed out, no agent type, ready to check, checked, created, failed, repaired, errors), and its
// actions (check, create, repair, Configure agents) against a fake native store and a fake Buzz navigation.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const dom = new JSDOM("<!doctype html><main></main>", { url: "https://buzz.example.invalid/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// announceVersion writes to globalThis.localStorage; jsdom's storage stands in for the app's.
Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true });
// react-dom decides at load whether a DOM (and its input events) exists, so it loads after jsdom is in place.
const { createRoot } = await import("react-dom/client");

const plugin = await import("../plugin.js");
const {
  TEAM_SPEC, apply, inject, normalizeName, nativeInvoke, planProvisioning, provisionTeam, repairType,
  resolveAgentType, targetFromSnapshot, VERSION,
} = plugin;

// Provision's own copy of the shared component styles, scoped to its page ([data-el-provision], src/standard.json).
const SHARED_CSS = readFileSync(new URL("../src/standard/buzz-components.css", import.meta.url), "utf8");
const PAGE_RULES_CSS = "\n:root:root:root:root [data-el-page-stack]:where([data-el-provision], [data-el-provision] *) { gap: var(--space-4, 1rem); }\n";
const VIEWER = "a".repeat(64);
const OTHER = "b".repeat(64);
const RELAY = "https://community.example.invalid";
const TYPE = "buzz.claude-code/claude-code";
// Markup recorded from the JavaScript plugin at e5699b6 (<style> emptied; its text is checked by hash).
const GOLDEN = {
  signedOut:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Select your Buzz community to check its team agents.</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input type=\"url\" placeholder=\"https://community.example\" value=\"\"/></label></details><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  styleSha256:
    // 1.0.3: the component styles scoped to the page's root (was 3205d0484bc91a7cb5d5f483c5d928cbd9e19cb8ed3fe99d178495461dff5bf9);
    // then the page-stack gap Linear's page rules gave it, carried after them (was 76f6b2e4621c34b6bc8f0dee9bedfbf4cf3c4c377c408f461557d84c4cbe6497).
    "e4531452429adaa4b9923cdffd7df458b0577abec34b9575f830040b5d56249d",
  aliasCommunity:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · Choose a relay</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input type=\"url\" placeholder=\"https://community.example\" value=\"\"/></label></details><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  noAgentType:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">No agent type is registered for this harness. Enable its plugin before creating agents.</p><details><summary>Use a different relay</summary><label>Relay address<input type=\"url\" placeholder=\"https://community.example\" value=\"\"/></label></details><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\" disabled=\"\">Repair type to registered type</button></div></details></section>",
  ready:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input type=\"url\" placeholder=\"https://community.example\" value=\"\"/></label></details><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  requestedRole:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input type=\"url\" placeholder=\"https://community.example\" value=\"\"/></label></details><p>Check team agents to inspect Tools Sales in this community.</p><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr tabindex=\"-1\" aria-label=\"Tools Sales\"><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  readyLive:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  checked:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">2 present · 2 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 2 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">Choose personal names below. Factory and Orchestrator are reserved for automation.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>claude-code<button type=\"button\" class=\"type-repair\" aria-label=\"Fix type for Tools Engineering to buzz.claude-code/claude-code\" data-testid=\"fix-type-engineering\">Fix type</button></td></tr><tr><td>marketing</td><td><input aria-label=\"Personal name for marketing\" type=\"text\" value=\"Tools Marketing\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td><input aria-label=\"Personal name for sales\" type=\"text\" value=\"Tools Sales\"></td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  created:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">1 agent created · 2 already present</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 1 missing agent</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">Choose personal names below. Factory and Orchestrator are reserved for automation.</p><p role=\"alert\">1 of 4 roles were refused: relay refused</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>claude-code<button type=\"button\" class=\"type-repair\" aria-label=\"Fix type for Tools Engineering to buzz.claude-code/claude-code\" data-testid=\"fix-type-engineering\">Fix type</button></td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>created</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>sales</td><td><input aria-label=\"Personal name for sales\" type=\"text\" value=\"Tools Sales\"></td><td>failed</td><td>—</td><td>—<p role=\"alert\">relay refused</p></td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  repaired:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">1 agent created · 2 already present</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 1 missing agent</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">Choose personal names below. Factory and Orchestrator are reserved for automation.</p><p role=\"alert\">1 of 4 roles were refused: relay refused</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>buzz.claude-code/claude-code<span role=\"status\">Type fixed</span></td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>created</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>sales</td><td><input aria-label=\"Personal name for sales\" type=\"text\" value=\"Tools Sales\"></td><td>failed</td><td>—</td><td>—<p role=\"alert\">relay refused</p></td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  present:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">All 4 agents already present</h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check again</button><button type=\"button\">Configure agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>present</td><td><details><summary>33333333…</summary><code>3333333333333333333333333333333333333333333333333333333333333333</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>sales</td><td>Tools Sales</td><td>present</td><td><details><summary>44444444…</summary><code>4444444444444444444444444444444444444444444444444444444444444444</code></details></td><td>buzz.claude-code/claude-code</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  unavailable:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check again</button></div><p role=\"alert\">This plugin needs the Buzz desktop app. The browser build has no native agent store, so nothing can be minted here.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  listFailed:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><p role=\"alert\">store locked</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  typedRelay:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://typed.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"https://typed.example.invalid\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\" data-primary=\"true\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  signedOutClick:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Select your Buzz community to check its team agents.</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><p role=\"alert\">Sign in to Buzz first: provisioning mints an agent for the signed-in owner.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  matched:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">1 present · 3 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 3 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">Choose personal names below. Factory and Orchestrator are reserved for automation.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>claude-code<button type=\"button\" class=\"type-repair\" aria-label=\"Fix type for Tools Assistant to buzz.claude-code/claude-code\" data-testid=\"fix-type-orchestrator\">Fix type</button></td></tr><tr><td>engineering</td><td><input aria-label=\"Personal name for engineering\" type=\"text\" value=\"Tools Engineering\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td><input aria-label=\"Personal name for marketing\" type=\"text\" value=\"Tools Marketing\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td><input aria-label=\"Personal name for sales\" type=\"text\" value=\"Tools Sales\"></td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><p>Tools Assistant · claude-code</p><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  fixed:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">1 present · 3 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 3 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">Choose personal names below. Factory and Orchestrator are reserved for automation.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code<span role=\"status\">Type fixed</span></td></tr><tr><td>engineering</td><td><input aria-label=\"Personal name for engineering\" type=\"text\" value=\"Tools Engineering\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td><input aria-label=\"Personal name for marketing\" type=\"text\" value=\"Tools Marketing\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td><input aria-label=\"Personal name for sales\" type=\"text\" value=\"Tools Sales\"></td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><p>Tools Assistant · claude-code</p><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button><span role=\"status\">Type fixed</span></div></details></section>",
  failed:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">1 present · 3 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 3 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">Choose personal names below. Factory and Orchestrator are reserved for automation.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code<span role=\"status\">Type fixed</span></td></tr><tr><td>engineering</td><td><input aria-label=\"Personal name for engineering\" type=\"text\" value=\"Tools Engineering\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td><input aria-label=\"Personal name for marketing\" type=\"text\" value=\"Tools Marketing\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td><input aria-label=\"Personal name for sales\" type=\"text\" value=\"Tools Sales\"></td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button><span role=\"alert\">no such agent</span></div></details></section>",
  checking:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\" disabled=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">Checking team…</h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\" disabled=\"\" aria-busy=\"true\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Assistant</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  creating:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><details><summary>Use a different relay</summary><label>Relay address<input placeholder=\"https://community.example\" type=\"url\" value=\"\" disabled=\"\"></label></details><h2 role=\"status\" style=\"min-height: 1.5em;\">Creating agents…</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\" disabled=\"\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\" disabled=\"\" aria-busy=\"true\">Create 4 missing agents</button></div><p class=\"meta\">Choose personal names below. Factory and Orchestrator are reserved for automation.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td><input aria-label=\"Personal name for orchestrator\" type=\"text\" value=\"Tools Assistant\" disabled=\"\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td><input aria-label=\"Personal name for engineering\" type=\"text\" value=\"Tools Engineering\" disabled=\"\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td><input aria-label=\"Personal name for marketing\" type=\"text\" value=\"Tools Marketing\" disabled=\"\"></td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td><input aria-label=\"Personal name for sales\" type=\"text\" value=\"Tools Sales\" disabled=\"\"></td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
};

const key = (n) => String(n).repeat(64).slice(0, 64);

// ---------------------------------------------------------------------------------------------------------------
// Exports and registration

test("exported names", () => {
  assert.deepEqual(Object.keys(plugin).sort(), [
    "TEAM_SPEC", "VERSION", "apply", "inject", "nativeInvoke", "normalizeName", "planProvisioning", "provisionTeam",
    "repairType", "resolveAgentType", "targetFromSnapshot",
  ]);
  assert.deepEqual(inject, ["react", "pages", "navigation"]);
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(TEAM_SPEC, [
    { role: "orchestrator", name: "Tools Assistant", harness: "claude-code" },
    { role: "engineering", name: "Tools Engineering", harness: "claude-code" },
    { role: "marketing", name: "Tools Marketing", harness: "claude-code" },
    { role: "sales", name: "Tools Sales", harness: "claude-code" },
  ]);
});

/**
 * A Buzz ctx that records every property read on it and every page registered. `agents` is the agent service (types
 * only; `null` for none), offered as ctx.agents or only through ctx.reflect.get("agents"); `community` is the
 * communityReader.
 */
function fakeCtx({ types = [{ key: TYPE }], agentsOn = "ctx", community, open } = {}) {
  const accessed = [];
  const pages = [];
  const reflected = [];
  const opened = [];
  const agents = types === null ? undefined : { types: () => types };
  const base = {
    react: React,
    pages: { register: (page) => pages.push(page) },
    navigation: open === null ? undefined : {
      open: async (target) => {
        opened.push(target);
        return open ? open(target) : { status: "opened" };
      },
    },
    reflect: {
      get: (name) => {
        reflected.push(name);
        if (name === "communityReader") return community;
        if (name === "agents") return agentsOn === "reflect" ? agents : undefined;
        return undefined;
      },
    },
  };
  if (agentsOn === "ctx") base.agents = agents;
  const ctx = new Proxy(base, {
    get(target, prop) {
      accessed.push(prop);
      return target[prop];
    },
  });
  return { ctx, accessed, pages, reflected, opened };
}

const signedIn = (overrides = {}) => ({
  snapshot: () => ({ viewer: VIEWER, selected: RELAY, memberships: [{ id: RELAY }], ...overrides }),
});

test("apply announces its version, reads react and pages, and registers one page", () => {
  localStorage.clear();
  const { ctx, accessed, pages, reflected } = fakeCtx();
  const before = Date.now();
  assert.equal(apply(ctx), undefined);
  const announced = JSON.parse(localStorage.getItem("enrichlayer.plugin-version:enrichlayer.provision"));
  assert.deepEqual(Object.keys(announced), ["v", "semver", "at"]);
  assert.equal(announced.v, 3);
  assert.equal(announced.semver, VERSION);
  assert.ok(announced.at >= before && announced.at <= Date.now());
  assert.deepEqual(accessed, ["react", "pages"]);
  assert.deepEqual(reflected, []);
  assert.equal(pages.length, 1);
  const [page] = pages;
  assert.deepEqual(Object.keys(page), ["id", "title", "primary", "layout", "route", "component"]);
  assert.equal(page.id, "provision");
  assert.equal(page.title, "Provision");
  assert.equal(page.primary, true);
  assert.equal(page.layout, "workspace");
  assert.deepEqual(Object.keys(page.route), ["version", "validate"]);
  assert.equal(page.route.version, 1);
  assert.equal(typeof page.component, "function");
  assert.equal(page.component.name, "ProvisionPage");
});

test("route.validate accepts exactly the team's role names", () => {
  const { ctx, pages } = fakeCtx();
  apply(ctx);
  const { validate } = pages[0].route;
  const cases = [
    [{ role: "orchestrator" }, true],
    [{ role: "engineering" }, true],
    [{ role: "marketing" }, true],
    [{ role: "sales" }, true],
    [{ role: "Sales" }, false],
    [{ role: "design" }, false],
    [{}, false],
    [null, false],
    [undefined, false],
    ["sales", false],
    [["sales"], false],
    [42, false],
  ];
  for (const [params, expected] of cases) assert.equal(validate(params), expected, JSON.stringify(params));
});

test("apply never throws when localStorage refuses writes", () => {
  const storage = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", {
    value: { setItem() { throw new Error("quota"); } },
    configurable: true,
  });
  try {
    const { ctx, pages } = fakeCtx();
    apply(ctx);
    assert.equal(pages.length, 1);
  } finally {
    Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  }
});

// ---------------------------------------------------------------------------------------------------------------
// Pure helpers

test("normalizeName", () => {
  const cases = [
    ["Tools Sales", "tools sales"],
    ["  Tools SALES \n", "tools sales"],
    ["", ""],
    [null, ""],
    [undefined, ""],
    [42, "42"],
    [false, "false"],
  ];
  for (const [input, expected] of cases) assert.equal(normalizeName(input), expected, String(input));
});

test("resolveAgentType prefers the namespaced key, then a suffix, a bare key, a path segment, else null", () => {
  const cases = [
    [undefined, undefined, null],
    [null, undefined, null],
    [[], undefined, null],
    [["buzz.claude-code/claude-code"], undefined, "buzz.claude-code/claude-code"],
    [[{ key: "other/claude-code" }, { key: "buzz.claude-code/claude-code" }], undefined, "buzz.claude-code/claude-code"],
    [[{ key: "claude-code" }, { key: "vendor/claude-code" }], undefined, "vendor/claude-code"],
    [[{ key: "claude-code/x" }, { key: "claude-code" }], undefined, "claude-code"],
    [[{ key: "a/claude-code/b" }], undefined, "a/claude-code/b"],
    [[{ key: "claude-code-plus" }], undefined, null],
    [[null, undefined, 3, { key: 5 }, { key: "" }, "", { id: "claude-code" }], undefined, null],
    [[null, { key: "buzz.codex/codex" }], "codex", "buzz.codex/codex"],
    [["codex", "buzz.claude-code/claude-code"], "codex", "codex"],
  ];
  for (const [types, harness, expected] of cases) {
    assert.equal(resolveAgentType(types, harness), expected, JSON.stringify([types, harness]));
  }
});

const agent = (over = {}) => ({
  pubkey: key(1), relay: "wss://community.example.invalid", owner: VIEWER, type: TYPE, name: "Tools Assistant",
  deleted: false, ...over,
});

test("planProvisioning: owner, relay, deletion, pubkey and name matching, type mismatch", () => {
  const spec = [
    { role: "a", name: "Tools A" },
    { role: "b", name: "Tools B" },
    { role: "c", name: "Tools C", pubkey: key(3) },
    { role: "d", name: "Tools D" },
  ];
  const cases = [
    {
      name: "nothing exists",
      args: { spec, existing: [], owner: VIEWER, relay: RELAY, agentType: TYPE },
      ready: [], create: ["a", "b", "c", "d"],
    },
    {
      name: "null spec and existing",
      args: { spec: null, existing: null, owner: VIEWER, relay: RELAY, agentType: TYPE },
      ready: [], create: [],
    },
    {
      name: "name match ignores case and space; pubkey match ignores name",
      args: {
        spec, owner: VIEWER, relay: RELAY, agentType: TYPE,
        existing: [agent({ name: "  tools a ", pubkey: key(1) }), agent({ name: "Renamed", pubkey: key(3) })],
      },
      ready: [["a", key(1), false], ["c", key(3), false]], create: ["b", "d"],
    },
    {
      name: "a pubkey role is not matched by name",
      args: { spec, owner: VIEWER, relay: RELAY, agentType: TYPE, existing: [agent({ name: "Tools C", pubkey: key(9) })] },
      ready: [], create: ["a", "b", "c", "d"],
    },
    {
      name: "deleted agents never count",
      args: { spec, owner: VIEWER, relay: RELAY, agentType: TYPE, existing: [agent({ name: "Tools A", deleted: true })] },
      ready: [], create: ["a", "b", "c", "d"],
    },
    {
      name: "another owner's agent does not count; an agent without an owner does",
      args: {
        spec, owner: VIEWER, relay: RELAY, agentType: TYPE,
        existing: [agent({ name: "Tools A", owner: OTHER }), agent({ name: "Tools B", owner: undefined, pubkey: key(2) })],
      },
      ready: [["b", key(2), false]], create: ["a", "c", "d"],
    },
    {
      name: "no owner given: every owner counts",
      args: { spec, relay: RELAY, agentType: TYPE, existing: [agent({ name: "Tools A", owner: OTHER })] },
      ready: [["a", key(1), false]], create: ["b", "c", "d"],
    },
    {
      name: "relays compare as wss origins: https, trailing dot, port",
      args: {
        spec, owner: VIEWER, relay: "https://community.example.invalid.", agentType: TYPE,
        existing: [
          agent({ name: "Tools A", relay: "wss://community.example.invalid/" }),
          agent({ name: "Tools B", relay: "wss://community.example.invalid:444", pubkey: key(2) }),
          agent({ name: "Tools D", relay: "https://COMMUNITY.example.invalid", pubkey: key(4) }),
        ],
      },
      ready: [["a", key(1), false], ["d", key(4), false]], create: ["b", "c"],
    },
    {
      name: "a relay with a path, query or credentials compares as written",
      args: {
        spec, owner: VIEWER, relay: "https://community.example.invalid/x", agentType: TYPE,
        existing: [
          agent({ name: "Tools A", relay: "wss://community.example.invalid/x" }),
          agent({ name: "Tools B", relay: "https://community.example.invalid/x", pubkey: key(2) }),
          agent({ name: "Tools D", relay: "not a url", pubkey: key(4) }),
        ],
      },
      ready: [["b", key(2), false]], create: ["a", "c", "d"],
    },
    {
      name: "http and ws relays are not rewritten",
      args: {
        spec, owner: VIEWER, relay: "http://community.example.invalid", agentType: TYPE,
        existing: [
          agent({ name: "Tools A", relay: "ws://community.example.invalid" }),
          agent({ name: "Tools B", relay: "http://community.example.invalid", pubkey: key(2) }),
        ],
      },
      ready: [["b", key(2), false]], create: ["a", "c", "d"],
    },
    {
      name: "no relay given, or an agent without one: relay is not compared",
      args: {
        spec, owner: VIEWER, agentType: TYPE,
        existing: [agent({ name: "Tools A", relay: "wss://elsewhere.invalid" }), agent({ name: "Tools B", relay: "", pubkey: key(2) })],
      },
      ready: [["a", key(1), false], ["b", key(2), false]], create: ["c", "d"],
    },
    {
      name: "a stored type other than the resolved one is a mismatch",
      args: {
        spec, owner: VIEWER, relay: RELAY, agentType: TYPE,
        existing: [agent({ name: "Tools A", type: "claude-code" }), agent({ name: "Tools B", type: undefined, pubkey: key(2) })],
      },
      ready: [["a", key(1), true], ["b", key(2), true]], create: ["c", "d"],
    },
    {
      name: "no resolved type: never a mismatch",
      args: {
        spec, owner: VIEWER, relay: RELAY,
        existing: [agent({ name: "Tools A", type: "claude-code" }), agent({ name: "Tools B", type: "x", pubkey: key(2) })],
      },
      ready: [["a", key(1), false], ["b", key(2), false]], create: ["c", "d"],
    },
    {
      name: "an empty resolved type: never a mismatch",
      args: { spec, owner: VIEWER, relay: RELAY, agentType: "", existing: [agent({ name: "Tools A", type: "claude-code" })] },
      ready: [["a", key(1), false]], create: ["b", "c", "d"],
    },
    {
      name: "the last agent with a name wins",
      args: {
        spec, owner: VIEWER, relay: RELAY, agentType: TYPE,
        existing: [agent({ name: "Tools A", pubkey: key(5) }), agent({ name: "TOOLS A", pubkey: key(6) })],
      },
      ready: [["a", key(6), false]], create: ["b", "c", "d"],
    },
  ];
  for (const { name, args, ready, create } of cases) {
    const plan = planProvisioning(args);
    assert.deepEqual(Object.keys(plan), ["ready", "create"], name);
    assert.deepEqual(plan.ready.map((r) => [r.role.role, r.agent.pubkey, r.mismatch]), ready, name);
    assert.deepEqual(plan.create.map((r) => r.role), create, name);
    for (const r of plan.ready) {
      assert.deepEqual(Object.keys(r), ["role", "agent", "mismatch"], name);
      assert.ok(args.spec.includes(r.role) && args.existing.includes(r.agent), `${name}: same objects`);
    }
    for (const r of plan.create) assert.ok(args.spec.includes(r), `${name}: same role objects`);
  }
});

test("targetFromSnapshot", () => {
  const signIn = "Sign in to Buzz first: provisioning mints an agent for the signed-in owner.";
  const choose = "Choose a community whose address is a relay URL, or type the relay address.";
  const cases = [
    [undefined, undefined, { error: signIn }],
    [null, undefined, { error: signIn }],
    [{}, undefined, { error: signIn }],
    [{ viewer: VIEWER.toUpperCase(), selected: RELAY }, undefined, { error: signIn }],
    [{ viewer: VIEWER.slice(1), selected: RELAY }, undefined, { error: signIn }],
    [{ viewer: 7, selected: RELAY }, undefined, { error: signIn }],
    [{ viewer: VIEWER, selected: RELAY }, undefined, { owner: VIEWER, relay: RELAY }],
    [{ viewer: VIEWER, selected: "HTTP://Community.example.invalid/path" }, undefined, { owner: VIEWER, relay: "HTTP://Community.example.invalid/path" }],
    [{ viewer: VIEWER, selected: null, memberships: [{ id: RELAY }] }, undefined, { owner: VIEWER, relay: RELAY }],
    [{ viewer: VIEWER, memberships: [{ id: "local-alias" }] }, undefined, { owner: VIEWER, error: choose }],
    [{ viewer: VIEWER, selected: "local-alias", memberships: [{ id: RELAY }] }, undefined, { owner: VIEWER, error: choose }],
    [{ viewer: VIEWER, selected: "wss://community.example.invalid" }, undefined, { owner: VIEWER, error: choose }],
    [{ viewer: VIEWER, selected: "https://has space.invalid" }, undefined, { owner: VIEWER, error: choose }],
    [{ viewer: VIEWER }, undefined, { owner: VIEWER, error: choose }],
    [{ viewer: VIEWER, memberships: [] }, undefined, { owner: VIEWER, error: choose }],
    [{ viewer: VIEWER, selected: "local-alias" }, "https://typed.example.invalid", { owner: VIEWER, relay: "https://typed.example.invalid" }],
    [{ viewer: VIEWER, selected: RELAY }, "https://typed.example.invalid", { owner: VIEWER, relay: "https://typed.example.invalid" }],
    [{ viewer: VIEWER, selected: RELAY }, "", { owner: VIEWER, relay: RELAY }],
    [{ viewer: VIEWER, selected: RELAY }, "typed.example.invalid", { owner: VIEWER, relay: RELAY }],
    [{ viewer: VIEWER, selected: "local-alias" }, "ftp://typed.example.invalid", { owner: VIEWER, error: choose }],
  ];
  for (const [snapshot, override, expected] of cases) {
    const result = targetFromSnapshot(snapshot, override);
    assert.deepEqual(result, expected, JSON.stringify([snapshot, override]));
    assert.deepEqual(Object.keys(result), Object.keys(expected), "key order");
  }
});

test("nativeInvoke: the Tauri internals' invoke, bound, or undefined", async () => {
  delete window.__TAURI_INTERNALS__;
  assert.equal(nativeInvoke(), undefined);
  window.__TAURI_INTERNALS__ = {};
  assert.equal(nativeInvoke(), undefined);
  window.__TAURI_INTERNALS__ = { invoke: "not a function" };
  assert.equal(nativeInvoke(), undefined);
  const internals = {
    calls: [],
    invoke(command, args) {
      this.calls.push([command, args]);
      return Promise.resolve("done");
    },
  };
  window.__TAURI_INTERNALS__ = internals;
  const invoke = nativeInvoke();
  assert.equal(typeof invoke, "function");
  assert.notEqual(invoke, internals.invoke);
  assert.equal(await invoke("app_agent_list", { a: 1 }), "done");
  assert.deepEqual(internals.calls, [["app_agent_list", { a: 1 }]]);
  delete window.__TAURI_INTERNALS__;
  const savedWindow = globalThis.window;
  delete globalThis.window;
  try {
    assert.equal(nativeInvoke(), undefined);
  } finally {
    globalThis.window = savedWindow;
  }
});

/** A native agent store: app_agent_list, app_agent_create, app_agent_set_type, with a call log and refusals. */
function fakeStore({ agents = [], refuse = {}, listError, created = (args, n) => ({ pubkey: key(n), name: args.name, type: args.agentType }) } = {}) {
  const calls = [];
  let n = 0;
  const invoke = async (command, args) => {
    calls.push(args === undefined ? [command] : [command, args]);
    if (command === "app_agent_list" || command === "custom_list") {
      if (listError) throw listError;
      return agents;
    }
    if (command === "app_agent_create" || command === "custom_create") {
      if (refuse[args.name]) throw refuse[args.name];
      n += 1;
      return created(args, n);
    }
    if (command === "app_agent_set_type" || command === "custom_set_type") {
      if (refuse[args.pubkey]) throw refuse[args.pubkey];
      return null;
    }
    throw new Error(`unexpected ${command}`);
  };
  return { invoke, calls };
}

test("provisionTeam: no desktop app, no agent type", async () => {
  assert.deepEqual(await provisionTeam({ spec: TEAM_SPEC, owner: VIEWER, relay: RELAY, agentType: TYPE }), {
    status: "unavailable",
    error: "This plugin needs the Buzz desktop app. The browser build has no native agent store, so nothing can be minted here.",
    rows: [],
  });
  const { invoke, calls } = fakeStore();
  const blocked = {
    status: "blocked",
    error: "The app registered no agent type for this harness, so a new agent could not run. Enable the plugin that provides it in Settings, then press again.",
    rows: [],
  };
  assert.deepEqual(await provisionTeam({ spec: TEAM_SPEC, invoke, owner: VIEWER, relay: RELAY, agentType: null }), blocked);
  assert.deepEqual(await provisionTeam({ spec: TEAM_SPEC, invoke, owner: VIEWER, relay: RELAY, agentType: "" }), blocked);
  assert.deepEqual(calls, []);
});

test("provisionTeam: inspect only reports present and missing rows, and creates nothing", async () => {
  const { invoke, calls } = fakeStore({
    agents: [agent({ name: "Tools Assistant" }), agent({ name: "Tools Engineering", pubkey: key(2), type: "claude-code" })],
  });
  const result = await provisionTeam({ spec: TEAM_SPEC, invoke, owner: VIEWER, relay: RELAY, agentType: TYPE, inspectOnly: true });
  assert.deepEqual(calls, [["app_agent_list"]]);
  assert.deepEqual(result, {
    status: "checked",
    rows: [
      { role: "orchestrator", name: "Tools Assistant", pubkey: key(1), type: TYPE, state: "present", mismatch: false },
      { role: "engineering", name: "Tools Engineering", pubkey: key(2), type: "claude-code", state: "present", mismatch: true },
      { role: "marketing", name: "Tools Marketing", harness: "claude-code", state: "missing" },
      { role: "sales", name: "Tools Sales", harness: "claude-code", state: "missing" },
    ],
  });
  const noType = await provisionTeam({ spec: TEAM_SPEC, invoke, owner: VIEWER, relay: RELAY, agentType: null, inspectOnly: true });
  assert.equal(noType.status, "checked");
  assert.deepEqual(noType.rows.map((r) => [r.role, r.state, r.mismatch]), [
    ["orchestrator", "present", false], ["engineering", "present", false], ["marketing", "missing", undefined], ["sales", "missing", undefined],
  ]);
});

test("provisionTeam: creates approved missing roles, reports refusals, keeps unapproved ones missing", async () => {
  const { invoke, calls } = fakeStore({
    agents: [agent({ name: "Tools Assistant" })],
    refuse: { "Tools Sales": "relay refused" },
  });
  const result = await provisionTeam({
    spec: TEAM_SPEC, invoke, owner: VIEWER, relay: RELAY, agentType: TYPE,
    approvedRoles: new Set(["engineering", "sales"]),
  });
  assert.deepEqual(calls, [
    ["app_agent_list"],
    ["app_agent_create", { destination: RELAY, owner: VIEWER, agentType: TYPE, name: "Tools Engineering" }],
    ["app_agent_create", { destination: RELAY, owner: VIEWER, agentType: TYPE, name: "Tools Sales" }],
  ]);
  assert.deepEqual(result, {
    status: "partial",
    rows: [
      { role: "orchestrator", name: "Tools Assistant", pubkey: key(1), type: TYPE, state: "present", mismatch: false },
      { role: "engineering", name: "Tools Engineering", pubkey: key(1), type: TYPE, state: "created" },
      { role: "marketing", name: "Tools Marketing", harness: "claude-code", state: "missing" },
      { role: "sales", name: "Tools Sales", state: "failed", error: "relay refused" },
    ],
    error: "1 of 4 roles were refused: relay refused",
  });
});

test("provisionTeam: every role created; fields the store leaves out fall back; custom command names", async () => {
  const { invoke, calls } = fakeStore({ created: (args, n) => (n === 1 ? null : n === 2 ? {} : { pubkey: key(n), name: `Named ${n}`, type: "t" }) });
  const result = await provisionTeam({
    spec: TEAM_SPEC, invoke, owner: VIEWER, relay: RELAY, agentType: TYPE, create: "custom_create", list: "custom_list",
  });
  assert.deepEqual(calls.map((c) => c[0]), ["custom_list", "custom_create", "custom_create", "custom_create", "custom_create"]);
  assert.deepEqual(result, {
    status: "ok",
    rows: [
      { role: "orchestrator", name: "Tools Assistant", pubkey: undefined, type: TYPE, state: "created" },
      { role: "engineering", name: "Tools Engineering", pubkey: undefined, type: TYPE, state: "created" },
      { role: "marketing", name: "Named 3", pubkey: key(3), type: "t", state: "created" },
      { role: "sales", name: "Named 4", pubkey: key(4), type: "t", state: "created" },
    ],
    error: undefined,
  });
  assert.ok("error" in result, "error key present when undefined");
});

test("provisionTeam: several refusals count against the spec and quote the first; a list failure rejects", async () => {
  const { invoke } = fakeStore({ refuse: { "Tools Assistant": new Error("no key"), "Tools Sales": "later" } });
  const result = await provisionTeam({ spec: TEAM_SPEC, invoke, owner: VIEWER, relay: RELAY, agentType: TYPE });
  assert.equal(result.status, "partial");
  assert.equal(result.error, "2 of 4 roles were refused: Error: no key");
  assert.deepEqual(result.rows.map((r) => [r.role, r.state]), [
    ["orchestrator", "failed"], ["engineering", "created"], ["marketing", "created"], ["sales", "failed"],
  ]);
  const failing = fakeStore({ listError: new Error("store locked") });
  await assert.rejects(provisionTeam({ spec: TEAM_SPEC, invoke: failing.invoke, owner: VIEWER, relay: RELAY, agentType: TYPE }), /store locked/);
  // A store that answers nothing is an empty store.
  const empty = await provisionTeam({ spec: TEAM_SPEC, invoke: async () => undefined, owner: VIEWER, relay: RELAY, agentType: TYPE, inspectOnly: true });
  assert.deepEqual(empty.rows.map((r) => r.state), ["missing", "missing", "missing", "missing"]);
});

test("repairType", async () => {
  await assert.rejects(repairType({ pubkey: key(1), agentType: TYPE }), { message: "This plugin needs the Buzz desktop app." });
  const { invoke, calls } = fakeStore({ refuse: { [key(7)]: new Error("unknown agent") } });
  await assert.rejects(repairType({ invoke, pubkey: key(1), agentType: null }), { message: "No agent type was resolved, so nothing was changed." });
  await assert.rejects(repairType({ invoke, pubkey: key(1), agentType: "" }), { message: "No agent type was resolved, so nothing was changed." });
  for (const bad of [undefined, null, "", "abc", key(1).slice(1), `${key(1)}0`, "g".repeat(64)]) {
    await assert.rejects(repairType({ invoke, pubkey: bad, agentType: TYPE }), { message: "Enter the agent's full public key: 64 hex characters." }, String(bad));
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(await repairType({ invoke, pubkey: key(1), agentType: TYPE }), { pubkey: key(1), agentType: TYPE });
  assert.deepEqual(await repairType({ invoke, pubkey: "ABCDEF".padEnd(64, "0"), agentType: TYPE, setType: "custom_set_type" }), { pubkey: "ABCDEF".padEnd(64, "0"), agentType: TYPE });
  await assert.rejects(repairType({ invoke, pubkey: key(7), agentType: TYPE }), /unknown agent/);
  assert.deepEqual(calls, [
    ["app_agent_set_type", { pubkey: key(1), agentType: TYPE }],
    ["custom_set_type", { pubkey: "ABCDEF".padEnd(64, "0"), agentType: TYPE }],
    ["app_agent_set_type", { pubkey: key(7), agentType: TYPE }],
  ]);
});

// ---------------------------------------------------------------------------------------------------------------
// The page

/** The page's stylesheet: Provision's own rules, then the shared component styles, in one <style>. */
const PAGE_STYLE_SHA256 = GOLDEN.styleSha256;

function withoutStyle(html) {
  const match = html.match(/<style>([\s\S]*?)<\/style>/);
  assert.ok(match, "one style element");
  const css = match[1];
  return { css, html: html.replace(match[0], "<style></style>") };
}

function checkStyle(css) {
  // The shared component styles, then the declarations Linear's page rules gave the page (page-rules.test.mjs).
  assert.ok(css.endsWith(SHARED_CSS + PAGE_RULES_CSS), "the shared component styles come last, then the page rules");
  assert.equal(createHash("sha256").update(css).digest("hex"), PAGE_STYLE_SHA256);
}

function staticPage(options = {}, props) {
  const { ctx, pages, accessed, reflected } = fakeCtx(options);
  apply(ctx);
  accessed.length = 0;
  const html = renderToStaticMarkup(React.createElement(pages[0].component, props));
  return { ...withoutStyle(html), accessed: [...accessed], reflected: [...reflected] };
}

const unescapeCss = (css) => css.replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replaceAll("&lt;", "<");


test("static page: signed out (no community reader, then no viewer)", () => {
  const none = staticPage({ community: undefined });
  assert.equal(none.html, GOLDEN.signedOut);
  checkStyle(unescapeCss(none.css));
  assert.deepEqual(none.accessed, ["agents", "reflect", "reflect"], "navigation is read only once an agent is present or created");
  assert.deepEqual(none.reflected, ["communityReader", "ui"]);
  const noViewer = staticPage({ community: { snapshot: () => ({ selected: RELAY, memberships: [] }) } });
  assert.equal(noViewer.html, GOLDEN.signedOut);
  const noSnapshot = staticPage({ community: {} });
  assert.equal(noSnapshot.html, GOLDEN.signedOut);
});

test("static page: a community without a relay URL", () => {
  assert.equal(staticPage({ community: signedIn({ selected: "local-alias", memberships: [{ id: "local-alias" }] }) }).html, GOLDEN.aliasCommunity);
});

test("static page: no agent type registered (none, or no agent service at all)", () => {
  assert.equal(staticPage({ community: signedIn(), types: [] }).html, GOLDEN.noAgentType);
  const none = staticPage({ community: signedIn(), types: null });
  assert.equal(none.html, GOLDEN.noAgentType);
  assert.deepEqual(none.reflected, ["agents", "communityReader", "ui"]);
});

test("static page: ready to check; agents found through ctx.reflect when ctx.agents is absent", () => {
  const direct = staticPage({ community: signedIn() });
  assert.equal(direct.html, GOLDEN.ready);
  assert.deepEqual(direct.reflected, ["communityReader", "ui"]);
  const reflected = staticPage({ community: signedIn(), agentsOn: "reflect" });
  assert.equal(reflected.html, GOLDEN.ready);
  assert.deepEqual(reflected.reflected, ["agents", "communityReader", "ui"]);
  assert.equal(staticPage({ community: signedIn(), open: null }).html, GOLDEN.ready, "no navigation: same first frame");
});

test("static page: a deep link to a role", () => {
  const navigation = { target: { version: 1, kind: "page", pluginId: "enrichlayer.provision", pageId: "provision", route: { version: 1, params: { role: "sales" } } } };
  assert.equal(staticPage({ community: signedIn() }, { navigation }).html, GOLDEN.requestedRole);
  const unknownRole = { target: { ...navigation.target, route: { version: 1, params: { role: "design" } } } };
  assert.equal(staticPage({ community: signedIn() }, { navigation: unknownRole }).html, GOLDEN.ready);
  assert.equal(staticPage({ community: signedIn() }, { navigation: { target: { version: 1, kind: "home" } } }).html, GOLDEN.ready);
});

// Interactive: the page mounted in jsdom with React, driven by clicks and typing.

async function mountPage(options = {}, props = {}) {
  window.localStorage.clear();
  const fake = fakeCtx(options);
  apply(fake.ctx);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(React.createElement(fake.pages[0].component, props)));
  const flush = async () => {
    for (let i = 0; i < 5; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  };
  const markup = () => withoutStyle(container.innerHTML).html.replace(/Last checked [^<]*\./, "Last checked TIME.");
  const byTestId = (id) => container.querySelector(`[data-testid="${id}"]`);
  const button = (label) => [...container.querySelectorAll("button")].find((b) => b.textContent === label);
  const click = async (element) => {
    assert.ok(element, "element to click");
    await act(async () => element.click());
    await flush();
  };
  const type = async (input, value) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    await act(async () => {
      setter.call(input, value);
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
    await flush();
  };
  const unmount = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return { ...fake, container, markup, byTestId, button, click, type, flush, unmount };
}

function useStore(store) {
  window.__TAURI_INTERNALS__ = { invoke: store.invoke };
}

const READINESS_KEY = `el.readiness.v1:roles:https://community.example.invalid:${VIEWER}`;

function readinessEvents() {
  const seen = [];
  const listener = (event) => seen.push(event.type);
  window.addEventListener("el-readiness-changed", listener);
  return { seen, stop: () => window.removeEventListener("el-readiness-changed", listener) };
}


test("live page: check, create the missing roles, report a refusal, record readiness", async (t) => {
  t.mock.method(Date, "now", () => 1_700_000_000_000);
  window.sessionStorage.clear();
  const store = fakeStore({
    agents: [
      agent({ name: "Tools Assistant" }),
      agent({ name: "Tools Engineering", pubkey: key(2), type: "claude-code" }),
      agent({ name: "Tools Marketing", pubkey: key(3), deleted: true }),
    ],
    refuse: { "Tools Sales": "relay refused" },
  });
  useStore(store);
  const events = readinessEvents();
  const page = await mountPage({ community: signedIn() });
  assert.equal(page.markup(), GOLDEN.readyLive);
  await page.click(page.byTestId("provision-check"));
  assert.deepEqual(store.calls, [["app_agent_list"]]);
  assert.equal(page.markup(), GOLDEN.checked);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "attention", summary: "Tools Engineering and 2 more · type needs repair", checkedAt: 1_700_000_000_000, checkId: "engineering",
  });
  assert.deepEqual(events.seen, ["el-readiness-changed"]);

  await page.click(page.byTestId("provision-run"));
  assert.deepEqual(store.calls.slice(1), [
    ["app_agent_list"],
    ["app_agent_create", { destination: RELAY, owner: VIEWER, agentType: TYPE, name: "Tools Marketing" }],
    ["app_agent_create", { destination: RELAY, owner: VIEWER, agentType: TYPE, name: "Tools Sales" }],
  ]);
  assert.equal(page.markup(), GOLDEN.created);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "attention", summary: "Tools Engineering and 1 more · type needs repair", checkedAt: 1_700_000_000_000, checkId: "engineering",
  });
  assert.deepEqual(events.seen, ["el-readiness-changed", "el-readiness-changed"]);

  await page.click(page.byTestId("fix-type-engineering"));
  assert.deepEqual(store.calls.at(-1), ["app_agent_set_type", { pubkey: key(2), agentType: TYPE }]);
  assert.equal(page.markup(), GOLDEN.repaired);
  events.stop();
  await page.unmount();
});

test("live page: everything present is ready; configure agents opens Buzz's Agents page", async (t) => {
  t.mock.method(Date, "now", () => 1_700_000_000_000);
  window.sessionStorage.clear();
  const store = fakeStore({
    agents: TEAM_SPEC.map((role, i) => agent({ name: role.name, pubkey: key(i + 1) })),
  });
  useStore(store);
  const results = [{ status: "opened" }, { status: "failed", reason: "denied" }, { status: "cancelled" }, undefined];
  const page = await mountPage({ community: signedIn(), open: () => {
    const next = results.shift();
    if (next === "throw") throw new Error("navigation broke");
    return next;
  } });
  await page.click(page.byTestId("provision-check"));
  assert.equal(page.markup(), GOLDEN.present);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "ready", summary: "All 4 roles checked", checkedAt: 1_700_000_000_000,
  });
  await page.click(page.button("Configure agents"));
  assert.deepEqual(page.opened, [{ version: 1, kind: "page", pluginId: "buzz.agents", pageId: "agents" }]);
  assert.equal(page.markup(), GOLDEN.present, "opened: no error");
  await page.click(page.button("Configure agents"));
  assert.match(page.markup(), /<p role="alert">denied<\/p>/);
  await page.click(page.button("Configure agents"));
  assert.match(page.markup(), /<p role="alert">Buzz could not open Agents\.<\/p>/);
  await page.click(page.button("Configure agents"));
  assert.match(page.markup(), /<p role="alert">Buzz could not open Agents\.<\/p>/);
  results.push("throw");
  await page.click(page.button("Configure agents"));
  assert.match(page.markup(), /<p role="alert">navigation broke<\/p>/);
  assert.equal(page.opened.length, 5);
  await page.unmount();
});


test("live page: errors (no desktop app, list failure, create before check, signed out, relay override)", async (t) => {
  t.mock.method(Date, "now", () => 1_700_000_000_000);
  window.sessionStorage.clear();
  delete window.__TAURI_INTERNALS__;
  const page = await mountPage({ community: signedIn() });
  await page.click(page.byTestId("provision-check"));
  assert.equal(page.markup(), GOLDEN.unavailable);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "unavailable", summary: "Role check unavailable", checkedAt: 1_700_000_000_000,
  });

  const failing = fakeStore({ listError: new Error("store locked") });
  useStore(failing);
  await page.click(page.byTestId("provision-check"));
  assert.equal(page.markup(), GOLDEN.listFailed);

  const thrown = fakeStore({ listError: "plain refusal" });
  useStore(thrown);
  await page.click(page.byTestId("provision-check"));
  assert.match(page.markup(), /<p role="alert">plain refusal<\/p>/);

  // Typing a relay forgets the last report; creating then needs a fresh check of that relay.
  const store = fakeStore({ agents: [] });
  useStore(store);
  await page.click(page.byTestId("provision-check"));
  assert.equal(store.calls.length, 1);
  const input = page.container.querySelector('input[type="url"]');
  await page.type(input, "https://typed.example.invalid");
  assert.equal(page.markup(), GOLDEN.typedRelay);
  await page.click(page.byTestId("provision-check"));
  assert.deepEqual(store.calls.at(-1), ["app_agent_list"]);
  assert.match(page.markup(), /Owner aaaaaaaa… · https:\/\/typed\.example\.invalid/);
  assert.equal(window.sessionStorage.getItem(`el.readiness.v1:roles:https://typed.example.invalid:${VIEWER}`) !== null, true);
  await page.unmount();

  const signedOut = await mountPage({ community: undefined });
  await signedOut.click(signedOut.byTestId("provision-check"));
  assert.equal(signedOut.markup(), GOLDEN.signedOutClick);
  await signedOut.unmount();
});


test("live page: creating for another target than the last check is refused", async () => {
  const store = fakeStore({ agents: [] });
  useStore(store);
  let viewer = VIEWER;
  const community = { snapshot: () => ({ viewer, selected: RELAY, memberships: [] }) };
  const page = await mountPage({ community });
  await page.click(page.byTestId("provision-check"));
  viewer = OTHER;
  await page.click(page.byTestId("provision-run"));
  assert.match(page.markup(), /<p role="alert">Check team agents for this community before creating identities\.<\/p>/);
  assert.deepEqual(store.calls, [["app_agent_list"]]);
  await page.unmount();
});

test("live page: repair a stranded agent by public key", async () => {
  const store = fakeStore({
    agents: [agent({ name: "Tools Assistant", type: "claude-code" })],
    refuse: { [key(9)]: new Error("no such agent") },
  });
  useStore(store);
  const page = await mountPage({ community: signedIn() });
  await page.click(page.byTestId("provision-check"));
  const input = page.byTestId("repair-pubkey-input");
  await page.type(input, `  ${key(1).toUpperCase()} `);
  assert.equal(page.markup(), GOLDEN.matched);
  await page.click(page.byTestId("repair-pubkey-run"));
  assert.deepEqual(store.calls.at(-1), ["app_agent_set_type", { pubkey: key(1), agentType: TYPE }]);
  assert.equal(page.markup(), GOLDEN.fixed);
  await page.type(input, key(9));
  await page.click(page.byTestId("repair-pubkey-run"));
  assert.match(page.markup(), /<span role="alert">Error: no such agent<\/span>|<span role="alert">no such agent<\/span>/);
  assert.equal(page.markup(), GOLDEN.failed);
  await page.type(input, "short");
  await page.click(page.byTestId("repair-pubkey-run"));
  assert.match(page.markup(), /<span role="alert">Enter the agent's full public key: 64 hex characters\.<\/span>/);
  await page.unmount();
});


test("live page: a deep-linked role row takes focus once the check reports", async () => {
  const store = fakeStore({ agents: [] });
  useStore(store);
  const navigation = { target: { version: 1, kind: "page", pluginId: "enrichlayer.provision", pageId: "provision", route: { version: 1, params: { role: "marketing" } } } };
  const page = await mountPage({ community: signedIn() }, { navigation });
  assert.notEqual(document.activeElement?.getAttribute("aria-label"), "Tools Marketing");
  await page.click(page.byTestId("provision-check"));
  assert.equal(document.activeElement.tagName, "TR");
  assert.equal(document.activeElement.getAttribute("aria-label"), "Tools Marketing");
  assert.equal(document.activeElement.getAttribute("tabindex"), "-1");
  await page.unmount();
});

test("live page: while a check or a create runs, the caption says so and the buttons hold their labels", async () => {
  const pending = [];
  const calls = [];
  window.__TAURI_INTERNALS__ = {
    invoke: (command, args) => {
      calls.push(command);
      return new Promise((resolve) => pending.push(() => resolve(command === "app_agent_list" ? [] : { pubkey: key(5), name: args.name, type: TYPE })));
    },
  };
  const page = await mountPage({ community: signedIn() });
  await page.click(page.byTestId("provision-check"));
  assert.equal(page.markup(), GOLDEN.checking);
  await page.click(page.byTestId("provision-check"));
  assert.deepEqual(calls, ["app_agent_list"], "a disabled button starts nothing");
  await act(async () => pending.shift()());
  await page.flush();
  await page.click(page.byTestId("provision-run"));
  assert.equal(page.markup(), GOLDEN.creating);
  while (pending.length) {
    await act(async () => pending.shift()());
    await page.flush();
  }
  assert.deepEqual(calls, ["app_agent_list", "app_agent_list", "app_agent_create", "app_agent_create", "app_agent_create", "app_agent_create"]);
  assert.match(page.markup(), /<h2 role="status" style="min-height: 1.5em;">4 agents created<\/h2>/);
  await page.unmount();
});

test("live page: without Buzz navigation there is no Configure agents button", async () => {
  const store = fakeStore({ agents: TEAM_SPEC.map((role, i) => agent({ name: role.name, pubkey: key(i + 1) })) });
  useStore(store);
  const page = await mountPage({ community: signedIn(), open: null });
  await page.click(page.byTestId("provision-check"));
  assert.match(page.markup(), /All 4 agents already present/);
  assert.equal(page.button("Configure agents"), undefined);
  assert.ok(page.accessed.includes("navigation"), "read once agents are present, and found absent");
  await page.unmount();
});

test("live page: Configure agents reports what Buzz's navigation rejects with", async () => {
  const store = fakeStore({ agents: [agent({ name: "Tools Assistant" })] });
  useStore(store);
  const rejections = ["plain refusal", { message: "" }, { code: 7 }, null, Object.assign(() => {}, { message: "from a function" })];
  const page = await mountPage({ community: signedIn(), open: () => { throw rejections.shift(); } });
  await page.click(page.byTestId("provision-check"));
  const alerts = [];
  for (let i = 0; i < 5; i++) {
    await page.click(page.button("Configure agents"));
    alerts.push(page.container.querySelector("div.actions + p[role=alert]")?.textContent);
  }
  assert.deepEqual(alerts.slice(0, 4), ["plain refusal", "[object Object]", "[object Object]", "null"]);
  assert.equal(alerts[4], "from a function");
  await page.unmount();
});

test("live page: no agent type registered: a check reports roles, creating stays disabled, readiness is unavailable", async (t) => {
  t.mock.method(Date, "now", () => 1_700_000_000_000);
  window.sessionStorage.clear();
  const store = fakeStore({ agents: [agent({ name: "Tools Assistant", type: "claude-code" })] });
  useStore(store);
  const page = await mountPage({ community: signedIn(), types: [] });
  await page.click(page.byTestId("provision-check"));
  assert.deepEqual(store.calls, [["app_agent_list"]]);
  const run = page.byTestId("provision-run");
  assert.equal(run.disabled, true);
  assert.equal(run.textContent, "Create 3 missing agents");
  assert.equal(page.byTestId("fix-type-orchestrator"), null, "no resolved type: never a mismatch");
  assert.equal(page.byTestId("repair-pubkey-run").disabled, true);
  assert.equal(page.byTestId("repair-pubkey-run").textContent, "Repair type to registered type");
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "unavailable", summary: "Role check unavailable", checkedAt: 1_700_000_000_000, checkId: "engineering",
  });
  await page.unmount();
});

test("live page: a row's Fix type is disabled while its repair runs, and a refusal shows in the row", async () => {
  let release;
  const calls = [];
  window.__TAURI_INTERNALS__ = {
    invoke: (command, args) => {
      calls.push(command);
      if (command === "app_agent_list") return Promise.resolve([agent({ name: "Tools Assistant", type: "claude-code" })]);
      return new Promise((resolve, reject) => { release = () => reject(new Error("store busy")); });
    },
  };
  const page = await mountPage({ community: signedIn() });
  await page.click(page.byTestId("provision-check"));
  await page.click(page.byTestId("fix-type-orchestrator"));
  assert.equal(page.byTestId("fix-type-orchestrator").disabled, true);
  assert.deepEqual(calls, ["app_agent_list", "app_agent_set_type"]);
  await act(async () => release());
  await page.flush();
  const cell = page.byTestId("fix-type-orchestrator").parentElement;
  assert.equal(page.byTestId("fix-type-orchestrator").disabled, false);
  assert.equal(cell.querySelector('span[role="alert"]').textContent, "store busy");
  await page.unmount();
});

test("live page: a repair typed as the key \"undefined\" shows its error on every row without a public key", async () => {
  useStore(fakeStore({ agents: [agent({ name: "Tools Assistant" })] }));
  const page = await mountPage({ community: signedIn() });
  await page.click(page.byTestId("provision-check"));
  await page.type(page.byTestId("repair-pubkey-input"), "undefined");
  await page.click(page.byTestId("repair-pubkey-run"));
  const rows = [...page.container.querySelectorAll("tbody tr")].map((tr) => [
    tr.firstElementChild.textContent,
    tr.lastElementChild.querySelector('span[role="alert"]')?.textContent ?? null,
  ]);
  const error = "Enter the agent's full public key: 64 hex characters.";
  assert.deepEqual(rows, [["orchestrator", null], ["engineering", error], ["marketing", error], ["sales", error]]);
  await page.unmount();
});

test("personal names cannot use official prefixes, and legacy roles are reused", async () => {
  const store = fakeStore({ agents: [agent({name: "Tools Orchestrator"})] });
  const base = { invoke: store.invoke, owner: VIEWER, relay: RELAY, agentType: TYPE };
  for (const nickname of ["Factory · Dispatch", " ORCHESTRATOR", "Ｆactory — Engineering", "🛠 Orches\u200btrator · Yury", "Tools Orchestrator"]) {
    const result = await provisionTeam({ ...base, spec: [TEAM_SPEC[0], { ...TEAM_SPEC[1], nickname }] });
    assert.equal(result.status, "blocked", nickname);
    assert.equal(result.rows[0].state, "present");
  }
  assert.ok(store.calls.every(([cmd]) => cmd === "app_agent_list"));
});

test("a nickname cannot claim a linked key or duplicate a role already filled by another client", async () => {
  const engineering = agent({name: "Tools Engineering"});
  const store = fakeStore({ agents: [engineering] });
  const base = { invoke: store.invoke, owner: VIEWER, relay: RELAY, agentType: TYPE };
  const spec = [{ ...TEAM_SPEC[0], pubkey: engineering.pubkey }, TEAM_SPEC[1]];
  assert.equal((await provisionTeam({ ...base, spec })).status, "blocked");
  const result = await provisionTeam({ ...base, spec: [{ ...TEAM_SPEC[1], nickname: "Kite" }] });
  assert.equal(result.rows[0].state, "present");
  const collision = await provisionTeam({ ...base, spec: [{ ...TEAM_SPEC[0], nickname: "tools engineering" }] });
  assert.equal(collision.status, "blocked");
  assert.ok(store.calls.every(([cmd]) => cmd === "app_agent_list"));
});

test("personal keys survive renames, stay scoped to the owner and prevent replacement when absent", async t => {
  const agents = [];
  const store = fakeStore({ agents, created(args, n) {
    const record = agent({ name: args.name, pubkey: key(n) });
    agents.push(record);
    return record;
  }});
  useStore(store);
  let viewer = VIEWER;
  const page = await mountPage({ community: {snapshot: () => ({viewer, selected: RELAY})} });
  t.after(page.unmount);
  const check = () => page.click(page.byTestId("provision-check"));
  await check();
  await page.type(page.container.querySelector('[aria-label="Personal name for orchestrator"]'), "Lord Buzzington III");
  await page.click(page.byTestId("provision-run"));
  assert.equal(agents[0].name, "Lord Buzzington III");
  agents[0].name = "Kite";
  await check();
  assert.match(page.markup(), /Kite/);
  agents.shift();
  await check();
  assert.equal(page.byTestId("provision-run"), null);
  assert.match(page.markup(), /Linked identity unavailable/);
  viewer = OTHER;
  await check();
  assert.equal(page.byTestId("provision-run").textContent, "Create 4 missing agents");
});
