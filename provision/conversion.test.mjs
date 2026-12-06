// Characterisation of Provision: what apply() registers and touches, every exported helper (table-driven), and the
// page's markup in each state (signed out, no community, no agent type, ready to check, checked, created, failed,
// repaired, errors), and its actions (check, create, repair, Configure agents) against a fake of Buzz's agents service
// (typed as src/features/agents/service.ts types it), a fake relay snapshot and a fake Buzz navigation. The markup was
// recorded from the JavaScript plugin at e5699b6; since 1.1.0 the page has no relay field (the agents service works
// only in the selected community) and says so in one line under the header.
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

const plugin = await import("./plugin.js");
const {
  TEAM_SPEC, apply, inject, normalizeName, planProvisioning, provisionTeam, repairType,
  resolveAgentType, targetFromSnapshot, VERSION,
} = plugin;
const PLUGIN_SOURCE = readFileSync(new URL("./plugin.js", import.meta.url), "utf8");

const SHARED_CSS = readFileSync(new URL("../shared/buzz-components.css", import.meta.url), "utf8");
const VIEWER = "a".repeat(64);
const OTHER = "b".repeat(64);
const RELAY = "https://community.example.invalid";
const TYPE = "buzz.claude-code/claude-code";
const NO_SERVICE = "Buzz's agents service is not available, so Provision cannot check or create agents.";
const CHANGED = "The selected community changed. Check again to create agents there.";
// Markup recorded from the JavaScript plugin at e5699b6, as changed in 1.1.0 (<style> emptied; its text is checked by hash).
const GOLDEN = {
  signedOut:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Select your Buzz community to check its team agents.</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  styleSha256:
    "3205d0484bc91a7cb5d5f483c5d928cbd9e19cb8ed3fe99d178495461dff5bf9",
  noCommunity:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · No community selected</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  noAgentType:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">No agent type is registered for this harness. Enable its plugin before creating agents.</p><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\" disabled=\"\">Repair type to registered type</button></div></details></section>",
  ready:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  requestedRole:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><p>Check team agents to inspect Tools Sales in this community.</p><h2 role=\"status\" style=\"min-height:1.5em\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr tabindex=\"-1\" aria-label=\"Tools Sales\"><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input type=\"text\" data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\"/></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  readyLive:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  checked:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">2 present · 2 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 2 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">To create · Tools Marketing, Tools Sales</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>claude-code<button type=\"button\" class=\"type-repair\" aria-label=\"Fix type for Tools Engineering to buzz.claude-code/claude-code\" data-testid=\"fix-type-engineering\">Fix type</button></td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  created:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">1 agent created · 2 already present</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 1 missing agent</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">To create · Tools Sales</p><p role=\"alert\">1 of 4 roles were refused: relay refused</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>claude-code<button type=\"button\" class=\"type-repair\" aria-label=\"Fix type for Tools Engineering to buzz.claude-code/claude-code\" data-testid=\"fix-type-engineering\">Fix type</button></td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>created</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>sales</td><td>Tools Sales</td><td>failed</td><td>—</td><td>—<p role=\"alert\">relay refused</p></td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  repaired:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">1 agent created · 2 already present</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 1 missing agent</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">To create · Tools Sales</p><p role=\"alert\">1 of 4 roles were refused: relay refused</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>buzz.claude-code/claude-code<span role=\"status\">Type fixed</span></td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>created</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>sales</td><td>Tools Sales</td><td>failed</td><td>—</td><td>—<p role=\"alert\">relay refused</p></td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  present:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">All 4 agents already present</h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check again</button><button type=\"button\">Configure agents</button></div><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>present</td><td><details><summary>22222222…</summary><code>2222222222222222222222222222222222222222222222222222222222222222</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>present</td><td><details><summary>33333333…</summary><code>3333333333333333333333333333333333333333333333333333333333333333</code></details></td><td>buzz.claude-code/claude-code</td></tr><tr><td>sales</td><td>Tools Sales</td><td>present</td><td><details><summary>44444444…</summary><code>4444444444444444444444444444444444444444444444444444444444444444</code></details></td><td>buzz.claude-code/claude-code</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  unavailable:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check again</button></div><p role=\"alert\">This plugin needs the Buzz desktop app. The browser build has no native agent store, so nothing can be minted here.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  listFailed:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><p role=\"alert\">store locked</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  signedOutClick:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Select your Buzz community to check its team agents.</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\"></h2><div class=\"actions\"><button type=\"button\" data-primary=\"true\" data-testid=\"provision-check\">Check team agents</button></div><p role=\"alert\">Sign in to Buzz first: provisioning mints an agent for the signed-in owner.</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>Not checked</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>Not checked</td><td>—</td><td>—</td></tr></tbody></table><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  matched:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">1 present · 3 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 3 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">To create · Tools Engineering, Tools Marketing, Tools Sales</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>claude-code<button type=\"button\" class=\"type-repair\" aria-label=\"Fix type for Tools Orchestrator to buzz.claude-code/claude-code\" data-testid=\"fix-type-orchestrator\">Fix type</button></td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><p>Tools Orchestrator · claude-code</p><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
  fixed:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">1 present · 3 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 3 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">To create · Tools Engineering, Tools Marketing, Tools Sales</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code<span role=\"status\">Type fixed</span></td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><p>Tools Orchestrator · claude-code</p><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button><span role=\"status\">Type fixed</span></div></details></section>",
  failed:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">1 present · 3 to create</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\">Create 3 missing agents</button><button type=\"button\">Configure agents</button></div><p class=\"meta\">To create · Tools Engineering, Tools Marketing, Tools Sales</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>present</td><td><details><summary>11111111…</summary><code>1111111111111111111111111111111111111111111111111111111111111111</code></details></td><td>buzz.claude-code/claude-code<span role=\"status\">Type fixed</span></td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button><span role=\"alert\">no such agent</span></div></details></section>",
  creating:
    "<section data-el-provision=\"\" data-el-page-stack=\"\" aria-label=\"Provision\"><style></style><header data-el-page-header=\"\"><div><h1 data-el-page-title=\"\">Provision</h1><p data-el-page-description=\"\">Owner aaaaaaaa… · https://community.example.invalid</p></div></header><p class=\"meta\">Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.</p><p class=\"meta\">Agent type: buzz.claude-code/claude-code</p><h2 role=\"status\" style=\"min-height: 1.5em;\">Creating agents…</h2><div class=\"actions\"><button type=\"button\" data-testid=\"provision-check\" disabled=\"\">Check again</button><button type=\"button\" data-primary=\"\" data-testid=\"provision-run\" disabled=\"\" aria-busy=\"true\">Create 4 missing agents</button></div><p class=\"meta\">To create · Tools Orchestrator, Tools Engineering, Tools Marketing, Tools Sales</p><table aria-label=\"Team roles\"><thead><tr><th scope=\"col\">Role</th><th scope=\"col\">Agent</th><th scope=\"col\">State</th><th scope=\"col\">Public key</th><th scope=\"col\">Agent type</th></tr></thead><tbody><tr><td>orchestrator</td><td>Tools Orchestrator</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>engineering</td><td>Tools Engineering</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>marketing</td><td>Tools Marketing</td><td>missing</td><td>—</td><td>—</td></tr><tr><td>sales</td><td>Tools Sales</td><td>missing</td><td>—</td><td>—</td></tr></tbody></table><small class=\"meta\">Last checked TIME.</small><details><summary>Repair a stranded agent</summary><div><label>Agent public key<input data-testid=\"repair-pubkey-input\" placeholder=\"64 hexadecimal characters\" type=\"text\"></label><button type=\"button\" data-testid=\"repair-pubkey-run\">Repair type to buzz.claude-code/claude-code</button></div></details></section>",
};

const key = (n) => String(n).repeat(64).slice(0, 64);

// ---------------------------------------------------------------------------------------------------------------
// Exports and registration

test("exported names", () => {
  assert.deepEqual(Object.keys(plugin).sort(), [
    "TEAM_SPEC", "VERSION", "apply", "inject", "normalizeName", "planProvisioning", "provisionTeam",
    "repairType", "resolveAgentType", "targetFromSnapshot",
  ]);
  assert.deepEqual(inject, ["react", "pages", "navigation", "agents", "relay"]);
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(TEAM_SPEC, [
    { role: "orchestrator", name: "Tools Orchestrator", harness: "claude-code" },
    { role: "engineering", name: "Tools Engineering", harness: "claude-code" },
    { role: "marketing", name: "Tools Marketing", harness: "claude-code" },
    { role: "sales", name: "Tools Sales", harness: "claude-code" },
  ]);
});

/**
 * Buzz's agents service (`Agents`, src/features/agents/service.ts), the part Provision uses: `types()`, `snapshot()`
 * (`{ status, agents, ... }`, the selected community's agents), `find(pubkey)`, `create({ type, name, community })`
 * resolving with the new `Agent`, and `retype(key, type)` resolving with the settings that stayed behind. Every call
 * is logged; `refuse` maps an agent name (create) or a membership key (retype) to what the call rejects with. A
 * created agent joins the list, as the service's refresh does.
 */
function fakeAgents({
  agents = [],
  types = [{ key: TYPE }],
  status = "ready",
  error,
  refuse = {},
  dropped = [],
  created = (input, n) => ({
    key: key(n), pubkey: key(n), name: input.name, type: input.type, owner: VIEWER,
    relay: "wss://community.example.invalid", place: "here",
  }),
} = {}) {
  const calls = [];
  let n = 0;
  const list = [...agents];
  const service = {
    calls,
    types: () => types,
    snapshot() {
      calls.push(["snapshot"]);
      return { status, agents: list, running: [], interrupted: [], teams: [], ...(error === undefined ? {} : { error }) };
    },
    find: (pubkey) => list.find((entry) => entry.pubkey === pubkey),
    async create(input) {
      calls.push(["create", input]);
      if (refuse[input.name]) throw refuse[input.name];
      n += 1;
      const agent = created(input, n);
      list.push(agent);
      return agent;
    },
    async retype(agentKey, type) {
      calls.push(["retype", agentKey, type]);
      if (refuse[agentKey]) throw refuse[agentKey];
      return dropped;
    },
  };
  return service;
}

/**
 * A Buzz ctx that records every property read on it and every page registered. `agents` is the agents service
 * (`null` for none), `relay` the relay service (`null` for none) and `open` Buzz navigation's open (`null` for no
 * navigation). `reflect` is offered so a test sees that the page never needs it.
 */
function fakeCtx({ agents = fakeAgents(), relay = signedIn(), open } = {}) {
  const accessed = [];
  const pages = [];
  const reflected = [];
  const opened = [];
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
        return undefined;
      },
    },
    agents: agents ?? undefined,
    relay: relay ?? undefined,
  };
  const ctx = new Proxy(base, {
    get(target, prop) {
      accessed.push(prop);
      return target[prop];
    },
  });
  return { ctx, accessed, pages, reflected, opened };
}

/** Buzz's relay service (`RelayData`), whose snapshot names the signed-in viewer and the selected community. */
const signedIn = (overrides = {}) => ({
  snapshot: () => ({ status: "ready", generation: 1, origin: RELAY, viewer: VIEWER, session: {}, ...overrides }),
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
  pubkey: key(1), relay: "wss://community.example.invalid", owner: VIEWER, type: TYPE, name: "Tools Orchestrator",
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
  const select = "Select a community in Buzz to check its team agents.";
  const connect = "Connect to this community in Buzz first.";
  const cases = [
    [undefined, { error: signIn }],
    [null, { error: signIn }],
    [{}, { error: signIn }],
    [{ status: "ready", viewer: VIEWER.toUpperCase(), origin: RELAY }, { error: signIn }],
    [{ status: "ready", viewer: VIEWER.slice(1), origin: RELAY }, { error: signIn }],
    [{ status: "ready", viewer: 7, origin: RELAY }, { error: signIn }],
    [{ status: "disconnected" }, { error: signIn }],
    [{ status: "ready", viewer: VIEWER, origin: RELAY }, { owner: VIEWER, relay: RELAY }],
    [{ status: "connecting", viewer: VIEWER, origin: RELAY }, { owner: VIEWER, relay: RELAY }],
    [{ status: "error", viewer: VIEWER, origin: RELAY }, { owner: VIEWER, relay: RELAY }],
    [{ viewer: VIEWER, origin: "HTTP://Community.example.invalid:8443" }, { owner: VIEWER, relay: "HTTP://Community.example.invalid:8443" }],
    [{ status: "disconnected", viewer: VIEWER, origin: RELAY }, { owner: VIEWER, relay: RELAY, error: connect }],
    [{ status: "ready", viewer: VIEWER }, { owner: VIEWER, error: select }],
    [{ status: "ready", viewer: VIEWER, origin: "" }, { owner: VIEWER, error: select }],
    [{ status: "ready", viewer: VIEWER, origin: "local-alias" }, { owner: VIEWER, error: select }],
    [{ status: "ready", viewer: VIEWER, origin: "wss://community.example.invalid" }, { owner: VIEWER, error: select }],
    [{ status: "ready", viewer: VIEWER, origin: "https://has space.invalid" }, { owner: VIEWER, error: select }],
  ];
  for (const [snapshot, expected] of cases) {
    const result = targetFromSnapshot(snapshot);
    assert.deepEqual(result, expected, JSON.stringify(snapshot));
    assert.deepEqual(Object.keys(result), Object.keys(expected), "key order");
  }
});

test("provisionTeam: no agents service, no desktop app, no agent type", async () => {
  assert.deepEqual(await provisionTeam({ spec: TEAM_SPEC, owner: VIEWER, relay: RELAY, agentType: TYPE }), {
    status: "unavailable",
    error: NO_SERVICE,
    rows: [],
  });
  const browser = fakeAgents({ status: "unavailable" });
  assert.deepEqual(await provisionTeam({ spec: TEAM_SPEC, agents: browser, owner: VIEWER, relay: RELAY, agentType: TYPE }), {
    status: "unavailable",
    error: "This plugin needs the Buzz desktop app. The browser build has no native agent store, so nothing can be minted here.",
    rows: [],
  });
  const agents = fakeAgents();
  const blocked = {
    status: "blocked",
    error: "The app registered no agent type for this harness, so a new agent could not run. Enable the plugin that provides it in Settings, then press again.",
    rows: [],
  };
  assert.deepEqual(await provisionTeam({ spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: null }), blocked);
  assert.deepEqual(await provisionTeam({ spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: "" }), blocked);
  assert.deepEqual(agents.calls, [["snapshot"], ["snapshot"]], "read, never written");
});

test("provisionTeam: inspect only reports present and missing rows, and creates nothing", async () => {
  const agents = fakeAgents({
    agents: [agent({ name: "Tools Orchestrator" }), agent({ name: "Tools Engineering", pubkey: key(2), type: "claude-code" })],
  });
  const result = await provisionTeam({ spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: TYPE, inspectOnly: true });
  assert.deepEqual(agents.calls, [["snapshot"]]);
  assert.deepEqual(result, {
    status: "checked",
    rows: [
      { role: "orchestrator", name: "Tools Orchestrator", pubkey: key(1), type: TYPE, state: "present", mismatch: false },
      { role: "engineering", name: "Tools Engineering", pubkey: key(2), type: "claude-code", state: "present", mismatch: true },
      { role: "marketing", name: "Tools Marketing", harness: "claude-code", state: "missing" },
      { role: "sales", name: "Tools Sales", harness: "claude-code", state: "missing" },
    ],
  });
  const noType = await provisionTeam({ spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: null, inspectOnly: true });
  assert.equal(noType.status, "checked");
  assert.deepEqual(noType.rows.map((r) => [r.role, r.state, r.mismatch]), [
    ["orchestrator", "present", false], ["engineering", "present", false], ["marketing", "missing", undefined], ["sales", "missing", undefined],
  ]);
});

test("provisionTeam: creates approved missing roles through agents.create, reports refusals, keeps unapproved ones missing", async () => {
  const agents = fakeAgents({
    agents: [agent({ name: "Tools Orchestrator" })],
    refuse: { "Tools Sales": "relay refused" },
  });
  const result = await provisionTeam({
    spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: TYPE,
    approvedRoles: new Set(["engineering", "sales"]),
  });
  assert.deepEqual(agents.calls, [
    ["snapshot"],
    ["create", { type: TYPE, name: "Tools Engineering", community: RELAY }],
    ["create", { type: TYPE, name: "Tools Sales", community: RELAY }],
  ]);
  assert.deepEqual(result, {
    status: "partial",
    rows: [
      { role: "orchestrator", name: "Tools Orchestrator", pubkey: key(1), type: TYPE, state: "present", mismatch: false },
      { role: "engineering", name: "Tools Engineering", pubkey: key(1), type: TYPE, state: "created" },
      { role: "marketing", name: "Tools Marketing", harness: "claude-code", state: "missing" },
      { role: "sales", name: "Tools Sales", state: "failed", error: "relay refused" },
    ],
    error: "1 of 4 roles were refused: relay refused",
  });
});

test("provisionTeam: every role created; the rows show what the service made", async () => {
  const agents = fakeAgents({ created: (input, n) => ({ key: key(n), pubkey: key(n), name: `Named ${n}`, type: "t", owner: VIEWER, relay: RELAY, place: "here" }) });
  const result = await provisionTeam({ spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: TYPE });
  assert.deepEqual(agents.calls.map((c) => c[0]), ["snapshot", "create", "create", "create", "create"]);
  assert.deepEqual(result, {
    status: "ok",
    rows: TEAM_SPEC.map((role, i) => ({ role: role.role, name: `Named ${i + 1}`, pubkey: key(i + 1), type: "t", state: "created" })),
    error: undefined,
  });
  assert.ok("error" in result, "error key present when undefined");
});

test("provisionTeam: a community switched mid-run refuses the remaining roles instead of creating them there", async () => {
  const agents = fakeAgents();
  let selected = 2;
  const result = await provisionTeam({
    spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: TYPE, stillSelected: () => selected-- > 0,
  });
  assert.deepEqual(agents.calls.map((c) => c[0]), ["snapshot", "create", "create"]);
  assert.deepEqual(result.rows.map((r) => [r.role, r.state, r.error]), [
    ["orchestrator", "created", undefined], ["engineering", "created", undefined],
    ["marketing", "failed", CHANGED], ["sales", "failed", CHANGED],
  ]);
  assert.equal(result.error, `2 of 4 roles were refused: ${CHANGED}`);
});

test("provisionTeam: several refusals count against the spec and quote the first; a list that is loading or failed rejects", async () => {
  const agents = fakeAgents({ refuse: { "Tools Orchestrator": new Error("no key"), "Tools Sales": "later" } });
  const result = await provisionTeam({ spec: TEAM_SPEC, agents, owner: VIEWER, relay: RELAY, agentType: TYPE });
  assert.equal(result.status, "partial");
  assert.equal(result.error, "2 of 4 roles were refused: Error: no key");
  assert.deepEqual(result.rows.map((r) => [r.role, r.state]), [
    ["orchestrator", "failed"], ["engineering", "created"], ["marketing", "created"], ["sales", "failed"],
  ]);
  const failing = fakeAgents({ status: "error", error: "store locked" });
  await assert.rejects(provisionTeam({ spec: TEAM_SPEC, agents: failing, owner: VIEWER, relay: RELAY, agentType: TYPE }), { message: "store locked" });
  const unexplained = fakeAgents({ status: "error" });
  await assert.rejects(provisionTeam({ spec: TEAM_SPEC, agents: unexplained, owner: VIEWER, relay: RELAY, agentType: TYPE, inspectOnly: true }), { message: "Buzz could not read its agent list." });
  const loading = fakeAgents({ status: "loading" });
  await assert.rejects(provisionTeam({ spec: TEAM_SPEC, agents: loading, owner: VIEWER, relay: RELAY, agentType: TYPE, inspectOnly: true }), { message: "Buzz is still loading its agents. Check again in a moment." });
  assert.deepEqual([...failing.calls, ...loading.calls].map((c) => c[0]), ["snapshot", "snapshot"], "nothing created");
});

test("repairType: through agents.retype, by the selected community's membership or the home key", async () => {
  await assert.rejects(repairType({ pubkey: key(1), agentType: TYPE }), { message: NO_SERVICE });
  const agents = fakeAgents({
    agents: [agent({ pubkey: key(1), key: `${key(1)}@community.example.invalid` })],
    refuse: { [key(7)]: new Error("Refused mid-turn") },
    dropped: ["instructions"],
  });
  await assert.rejects(repairType({ agents, pubkey: key(1), agentType: null }), { message: "No agent type was resolved, so nothing was changed." });
  await assert.rejects(repairType({ agents, pubkey: key(1), agentType: "" }), { message: "No agent type was resolved, so nothing was changed." });
  for (const bad of [undefined, null, "", "abc", key(1).slice(1), `${key(1)}0`, "g".repeat(64)]) {
    await assert.rejects(repairType({ agents, pubkey: bad, agentType: TYPE }), { message: "Enter the agent's full public key: 64 hex characters." }, String(bad));
  }
  assert.deepEqual(agents.calls, []);
  assert.deepEqual(await repairType({ agents, pubkey: key(1), agentType: TYPE }), { pubkey: key(1), agentType: TYPE, dropped: ["instructions"] });
  const upper = "ABCDEF".padEnd(64, "0");
  assert.deepEqual(await repairType({ agents, pubkey: upper, agentType: TYPE }), { pubkey: upper, agentType: TYPE, dropped: ["instructions"] });
  await assert.rejects(repairType({ agents, pubkey: key(7), agentType: TYPE }), /Refused mid-turn/);
  assert.deepEqual(agents.calls, [
    ["retype", `${key(1)}@community.example.invalid`, TYPE],
    ["retype", upper, TYPE],
    ["retype", key(7), TYPE],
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
  assert.ok(css.endsWith(SHARED_CSS), "the shared component styles come last");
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


test("static page: signed out (no relay service, then no viewer)", () => {
  const none = staticPage({ relay: null });
  assert.equal(none.html, GOLDEN.signedOut);
  checkStyle(unescapeCss(none.css));
  assert.deepEqual(none.accessed, ["agents", "relay"], "navigation is read only once an agent is present or created");
  assert.deepEqual(none.reflected, []);
  const noViewer = staticPage({ relay: signedIn({ viewer: undefined }) });
  assert.equal(noViewer.html, GOLDEN.signedOut);
  const disconnected = staticPage({ relay: { snapshot: () => ({ status: "disconnected", generation: 0, session: {} }) } });
  assert.equal(disconnected.html, GOLDEN.signedOut);
});

test("static page: signed in with no community selected", () => {
  assert.equal(staticPage({ relay: signedIn({ origin: undefined }) }).html, GOLDEN.noCommunity);
});

test("static page: no agent type registered (none, or no agents service at all)", () => {
  assert.equal(staticPage({ agents: fakeAgents({ types: [] }) }).html, GOLDEN.noAgentType);
  const none = staticPage({ agents: null });
  assert.equal(none.html, GOLDEN.noAgentType);
  assert.deepEqual(none.reflected, []);
});

test("static page: ready to check, from the injected agents and relay services only", () => {
  const direct = staticPage();
  assert.equal(direct.html, GOLDEN.ready);
  assert.deepEqual(direct.accessed, ["agents", "relay"]);
  assert.deepEqual(direct.reflected, []);
  assert.equal(staticPage({ open: null }).html, GOLDEN.ready, "no navigation: same first frame");
});

test("static page: a deep link to a role", () => {
  const navigation = { target: { version: 1, kind: "page", pluginId: "enrichlayer.provision", pageId: "provision", route: { version: 1, params: { role: "sales" } } } };
  assert.equal(staticPage({}, { navigation }).html, GOLDEN.requestedRole);
  const unknownRole = { target: { ...navigation.target, route: { version: 1, params: { role: "design" } } } };
  assert.equal(staticPage({}, { navigation: unknownRole }).html, GOLDEN.ready);
  assert.equal(staticPage({}, { navigation: { target: { version: 1, kind: "home" } } }).html, GOLDEN.ready);
});

// Interactive: the page mounted in jsdom with React, driven by clicks and typing.

async function mountPage(options = {}, props = {}) {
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

/** An agents service whose answers a test swaps between clicks, as Buzz's own changes with the app's state. */
function switchableAgents(first) {
  let current = first;
  const service = {
    types: () => current.types(),
    snapshot: () => current.snapshot(),
    find: (pubkey) => current.find(pubkey),
    create: (input) => current.create(input),
    retype: (agentKey, type) => current.retype(agentKey, type),
  };
  return { service, use: (next) => { current = next; } };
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
  const agents = fakeAgents({
    agents: [
      agent({ name: "Tools Orchestrator" }),
      agent({ name: "Tools Engineering", pubkey: key(2), type: "claude-code" }),
    ],
    refuse: { "Tools Sales": "relay refused" },
  });
  const events = readinessEvents();
  const page = await mountPage({ agents });
  assert.equal(page.markup(), GOLDEN.readyLive);
  await page.click(page.byTestId("provision-check"));
  assert.deepEqual(agents.calls, [["snapshot"]]);
  assert.equal(page.markup(), GOLDEN.checked);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "attention", summary: "Tools Engineering and 2 more · type needs repair", checkedAt: 1_700_000_000_000, checkId: "engineering",
  });
  assert.deepEqual(events.seen, ["el-readiness-changed"]);

  await page.click(page.byTestId("provision-run"));
  assert.deepEqual(agents.calls.slice(1), [
    ["snapshot"],
    ["create", { type: TYPE, name: "Tools Marketing", community: RELAY }],
    ["create", { type: TYPE, name: "Tools Sales", community: RELAY }],
  ]);
  assert.equal(page.markup(), GOLDEN.created);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "attention", summary: "Tools Engineering and 1 more · type needs repair", checkedAt: 1_700_000_000_000, checkId: "engineering",
  });
  assert.deepEqual(events.seen, ["el-readiness-changed", "el-readiness-changed"]);

  await page.click(page.byTestId("fix-type-engineering"));
  assert.deepEqual(agents.calls.at(-1), ["retype", key(2), TYPE]);
  assert.equal(page.markup(), GOLDEN.repaired);
  events.stop();
  await page.unmount();
});

test("live page: everything present is ready; configure agents opens Buzz's Agents page", async (t) => {
  t.mock.method(Date, "now", () => 1_700_000_000_000);
  window.sessionStorage.clear();
  const agents = fakeAgents({
    agents: TEAM_SPEC.map((role, i) => agent({ name: role.name, pubkey: key(i + 1) })),
  });
  const results = [{ status: "opened" }, { status: "failed", reason: "denied" }, { status: "cancelled" }, undefined];
  const page = await mountPage({ agents, open: () => {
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


test("live page: errors (no desktop app, list failure, list still loading, signed out)", async (t) => {
  t.mock.method(Date, "now", () => 1_700_000_000_000);
  window.sessionStorage.clear();
  const agents = switchableAgents(fakeAgents({ status: "unavailable" }));
  const page = await mountPage({ agents: agents.service });
  await page.click(page.byTestId("provision-check"));
  assert.equal(page.markup(), GOLDEN.unavailable);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "unavailable", summary: "Role check unavailable", checkedAt: 1_700_000_000_000,
  });

  agents.use(fakeAgents({ status: "error", error: "store locked" }));
  await page.click(page.byTestId("provision-check"));
  assert.equal(page.markup(), GOLDEN.listFailed);

  agents.use(fakeAgents({ status: "loading" }));
  await page.click(page.byTestId("provision-check"));
  assert.match(page.markup(), /<p role="alert">Buzz is still loading its agents\. Check again in a moment\.<\/p>/);

  agents.use(fakeAgents());
  await page.click(page.byTestId("provision-check"));
  assert.match(page.markup(), /0 present · 4 to create/);
  await page.unmount();

  const signedOut = await mountPage({ relay: null });
  await signedOut.click(signedOut.byTestId("provision-check"));
  assert.equal(signedOut.markup(), GOLDEN.signedOutClick);
  await signedOut.unmount();

  const disconnected = await mountPage({ relay: signedIn({ status: "disconnected" }) });
  await disconnected.click(disconnected.byTestId("provision-check"));
  assert.match(disconnected.markup(), /<p role="alert">Connect to this community in Buzz first\.<\/p>/);
  await disconnected.unmount();
});

test("live page: without Buzz's agents service, every action says so and nothing else runs", async (t) => {
  t.mock.method(Date, "now", () => 1_700_000_000_000);
  window.sessionStorage.clear();
  const page = await mountPage({ agents: null });
  assert.match(page.markup(), /No agent type is registered for this harness/);
  await page.click(page.byTestId("provision-check"));
  assert.equal(page.container.querySelector("div.actions ~ p[role=alert]")?.textContent, NO_SERVICE);
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)), {
    state: "unavailable", summary: "Role check unavailable", checkedAt: 1_700_000_000_000,
  });
  assert.equal(page.byTestId("provision-run"), null, "nothing to create");
  assert.equal(page.byTestId("repair-pubkey-run").disabled, true, "no type, so no repair");
  await page.unmount();
  await assert.rejects(repairType({ pubkey: key(1), agentType: TYPE }), { message: NO_SERVICE });
});

test("live page: creating for another owner or community than the last check is refused", async () => {
  const agents = fakeAgents();
  let snapshot = { status: "ready", generation: 1, origin: RELAY, viewer: VIEWER, session: {} };
  const page = await mountPage({ agents, relay: { snapshot: () => snapshot } });
  await page.click(page.byTestId("provision-check"));
  snapshot = { ...snapshot, viewer: OTHER };
  await page.click(page.byTestId("provision-run"));
  assert.match(page.markup(), /<p role="alert">Check team agents for this community before creating identities\.<\/p>/);
  snapshot = { ...snapshot, viewer: VIEWER };
  await page.click(page.byTestId("provision-check"));
  snapshot = { ...snapshot, origin: "https://other.example.invalid" };
  await page.click(page.byTestId("provision-run"));
  assert.match(page.markup(), /<p role="alert">Check team agents for this community before creating identities\.<\/p>/);
  assert.deepEqual(agents.calls, [["snapshot"], ["snapshot"]]);
  await page.unmount();
});

test("live page: switching community while agents are being created refuses the rest", async () => {
  const pending = [];
  const agents = fakeAgents();
  const create = agents.create;
  agents.create = (input) => {
    const made = create(input);
    return new Promise((resolve) => pending.push(() => resolve(made)));
  };
  let snapshot = { status: "ready", generation: 1, origin: RELAY, viewer: VIEWER, session: {} };
  const page = await mountPage({ agents, relay: { snapshot: () => snapshot } });
  await page.click(page.byTestId("provision-check"));
  await page.click(page.byTestId("provision-run"));
  snapshot = { ...snapshot, origin: "https://other.example.invalid" };
  await act(async () => pending.shift()());
  await page.flush();
  assert.equal(pending.length, 0, "no further create started");
  assert.deepEqual(agents.calls.filter((c) => c[0] === "create").map((c) => c[1].name), ["Tools Orchestrator"]);
  const states = [...page.container.querySelectorAll("tbody tr")].map((tr) => tr.children[2].textContent);
  assert.deepEqual(states, ["created", "failed", "failed", "failed"]);
  assert.match(page.markup(), new RegExp(`<p role="alert">3 of 4 roles were refused: ${CHANGED}</p>`));
  await page.unmount();
});

test("live page: repair a stranded agent by public key", async () => {
  const agents = fakeAgents({
    agents: [agent({ name: "Tools Orchestrator", type: "claude-code" })],
    refuse: { [key(9)]: new Error("no such agent") },
  });
  const page = await mountPage({ agents });
  await page.click(page.byTestId("provision-check"));
  const input = page.byTestId("repair-pubkey-input");
  await page.type(input, `  ${key(1).toUpperCase()} `);
  assert.equal(page.markup(), GOLDEN.matched);
  await page.click(page.byTestId("repair-pubkey-run"));
  assert.deepEqual(agents.calls.at(-1), ["retype", key(1), TYPE]);
  assert.equal(page.markup(), GOLDEN.fixed);
  await page.type(input, key(9));
  await page.click(page.byTestId("repair-pubkey-run"));
  assert.deepEqual(agents.calls.at(-1), ["retype", key(9), TYPE]);
  assert.equal(page.markup(), GOLDEN.failed);
  await page.type(input, "short");
  await page.click(page.byTestId("repair-pubkey-run"));
  assert.match(page.markup(), /<span role="alert">Enter the agent's full public key: 64 hex characters\.<\/span>/);
  await page.unmount();
});

test("live page: a fixed type names the settings its new type did not keep", async () => {
  const agents = fakeAgents({ agents: [agent({ name: "Tools Orchestrator", type: "buzz.codex/codex" })], dropped: ["instructions", "workspace"] });
  const page = await mountPage({ agents });
  await page.click(page.byTestId("provision-check"));
  await page.click(page.byTestId("fix-type-orchestrator"));
  const cell = page.container.querySelector("tbody tr td:last-child");
  assert.equal(cell.querySelector('span[role="status"]').textContent, "Type fixed · instructions, workspace not carried over");
  await page.unmount();
});


test("live page: a deep-linked role row takes focus once the check reports", async () => {
  const navigation = { target: { version: 1, kind: "page", pluginId: "enrichlayer.provision", pageId: "provision", route: { version: 1, params: { role: "marketing" } } } };
  const page = await mountPage({}, { navigation });
  assert.notEqual(document.activeElement?.getAttribute("aria-label"), "Tools Marketing");
  await page.click(page.byTestId("provision-check"));
  assert.equal(document.activeElement.tagName, "TR");
  assert.equal(document.activeElement.getAttribute("aria-label"), "Tools Marketing");
  assert.equal(document.activeElement.getAttribute("tabindex"), "-1");
  await page.unmount();
});

// The agents service answers a check from its snapshot at once, so only a create keeps the page busy long enough to see.
test("live page: while a create runs, the caption says so, the buttons hold their labels and start nothing", async () => {
  const pending = [];
  const agents = fakeAgents();
  const create = agents.create;
  agents.create = (input) => {
    const made = create(input);
    return new Promise((resolve) => pending.push(() => resolve(made)));
  };
  const page = await mountPage({ agents });
  await page.click(page.byTestId("provision-check"));
  await page.click(page.byTestId("provision-run"));
  assert.equal(page.markup(), GOLDEN.creating);
  await page.click(page.byTestId("provision-check"));
  await page.click(page.byTestId("provision-run"));
  assert.deepEqual(agents.calls.map((c) => c[0]), ["snapshot", "snapshot", "create"], "disabled buttons start nothing");
  while (pending.length) {
    await act(async () => pending.shift()());
    await page.flush();
  }
  assert.deepEqual(agents.calls.map((c) => c[0]), ["snapshot", "snapshot", "create", "create", "create", "create"]);
  assert.match(page.markup(), /<h2 role="status" style="min-height: 1.5em;">4 agents created<\/h2>/);
  await page.unmount();
});

test("live page: without Buzz navigation there is no Configure agents button", async () => {
  const agents = fakeAgents({ agents: TEAM_SPEC.map((role, i) => agent({ name: role.name, pubkey: key(i + 1) })) });
  const page = await mountPage({ agents, open: null });
  await page.click(page.byTestId("provision-check"));
  assert.match(page.markup(), /All 4 agents already present/);
  assert.equal(page.button("Configure agents"), undefined);
  assert.ok(page.accessed.includes("navigation"), "read once agents are present, and found absent");
  await page.unmount();
});

test("live page: Configure agents reports what Buzz's navigation rejects with", async () => {
  const agents = fakeAgents({ agents: [agent({ name: "Tools Orchestrator" })] });
  const rejections = ["plain refusal", { message: "" }, { code: 7 }, null, Object.assign(() => {}, { message: "from a function" })];
  const page = await mountPage({ agents, open: () => { throw rejections.shift(); } });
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
  const agents = fakeAgents({ agents: [agent({ name: "Tools Orchestrator", type: "claude-code" })], types: [] });
  const page = await mountPage({ agents });
  await page.click(page.byTestId("provision-check"));
  assert.deepEqual(agents.calls, [["snapshot"]]);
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
  const agents = fakeAgents({ agents: [agent({ name: "Tools Orchestrator", type: "claude-code" })] });
  agents.retype = (agentKey, type) => {
    agents.calls.push(["retype", agentKey, type]);
    return new Promise((resolve, reject) => { release = () => reject(new Error("Refused mid-turn")); });
  };
  const page = await mountPage({ agents });
  await page.click(page.byTestId("provision-check"));
  await page.click(page.byTestId("fix-type-orchestrator"));
  assert.equal(page.byTestId("fix-type-orchestrator").disabled, true);
  assert.deepEqual(agents.calls.map((c) => c[0]), ["snapshot", "retype"]);
  await act(async () => release());
  await page.flush();
  const cell = page.byTestId("fix-type-orchestrator").parentElement;
  assert.equal(page.byTestId("fix-type-orchestrator").disabled, false);
  assert.equal(cell.querySelector('span[role="alert"]').textContent, "Refused mid-turn");
  await page.unmount();
});

test("live page: a repair typed as the key \"undefined\" shows its error on every row without a public key", async () => {
  const page = await mountPage({ agents: fakeAgents({ agents: [agent({ name: "Tools Orchestrator" })] }) });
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

// ---------------------------------------------------------------------------------------------------------------
// Buzz's public API only

test("the built plugin never names Buzz's native bridge or its agent commands", () => {
  for (const name of ["__TAURI_INTERNALS__", "__TAURI__", "app_agent_", "communityReader", "invoke("]) {
    assert.equal(PLUGIN_SOURCE.includes(name), false, name);
  }
});

test("a full check, create and repair never reads window.__TAURI_INTERNALS__", async () => {
  const reads = [];
  Object.defineProperty(window, "__TAURI_INTERNALS__", {
    configurable: true,
    get() {
      reads.push("__TAURI_INTERNALS__");
      return { invoke: async () => { throw new Error("native bridge used"); } };
    },
  });
  try {
    const agents = fakeAgents({ agents: [agent({ name: "Tools Orchestrator", type: "claude-code" })] });
    const page = await mountPage({ agents });
    await page.click(page.byTestId("provision-check"));
    await page.click(page.byTestId("provision-run"));
    await page.click(page.byTestId("fix-type-orchestrator"));
    await page.type(page.byTestId("repair-pubkey-input"), key(1));
    await page.click(page.byTestId("repair-pubkey-run"));
    assert.deepEqual(agents.calls.map((c) => c[0]), ["snapshot", "snapshot", "create", "create", "create", "retype", "retype"]);
    assert.doesNotMatch(page.markup(), /native bridge used/);
    await page.unmount();
  } finally {
    delete window.__TAURI_INTERNALS__;
  }
  assert.deepEqual(reads, []);
});
