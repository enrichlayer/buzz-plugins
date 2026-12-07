// What people type or paste, typed many ways: one table per parser, for the page search, the links under messages and
// the agent tools (parseIdentifier, parseCompanyQuery, messageIdentifiers, messageWebsites), and a website's subdomain
// searched as its registrable domain. Synthetic people and companies only.
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {
  apply, COMPANY_RESOLVE_URL, KEY_STORAGE, messageIdentifiers, messageWebsites, parseCompanyQuery, parseIdentifier, registrableDomain, resolveCompanyPage, unwrapInput, websiteDomain,
} from "./plugin.ts";
import { host, parsed, present, valid } from "./support.ts";
import type { Tool } from "./support.ts";

test("unwrapInput: spaces, brackets, quotes and trailing punctuation around what was pasted", () => {
  for (const [input, expected] of [
    [" paradigm.xyz ", "paradigm.xyz"],
    ["paradigm.xyz.", "paradigm.xyz"],
    ["<https://paradigm.xyz>", "https://paradigm.xyz"],
    ["(paradigm.xyz)", "paradigm.xyz"],
    ["(paradigm.xyz).", "paradigm.xyz"],
    ["paradigm.xyz),", "paradigm.xyz"],
    ["(paradigm.xyz", "paradigm.xyz"],
    ["“paradigm.xyz”", "paradigm.xyz"],
    ["'jane@paradigm.xyz'", "jane@paradigm.xyz"],
    ["https://en.example.org/wiki/Acme_(company)", "https://en.example.org/wiki/Acme_(company)"],
    ["", ""], [null, ""], [42, ""],
  ]) assert.equal(unwrapInput(input), expected, JSON.stringify(input));
});

test("parseCompanyQuery: a website however it is typed is the same company; a name is an error; anything else a clear hint", () => {
  const paradigm = { domain: "paradigm.xyz", key: "company:paradigm.xyz", label: "paradigm.xyz" };
  for (const input of ["paradigm.xyz", "PARADIGM.XYZ", "www.paradigm.xyz", "http://paradigm.xyz", "https://www.paradigm.xyz/", "paradigm.xyz/team?x=1#a",
    " paradigm.xyz ", "paradigm.xyz.", "<https://paradigm.xyz>", "(paradigm.xyz)", "HTTPS://WWW.Paradigm.xyz/About"]) {
    assert.deepEqual(parseCompanyQuery(input), paradigm, JSON.stringify(input));
  }
  for (const [input, expected] of [
    ["app.paradigm.xyz", { domain: "app.paradigm.xyz", registrable: "paradigm.xyz", key: "company:app.paradigm.xyz", label: "app.paradigm.xyz" }],
    ["acme.co.uk", { domain: "acme.co.uk", key: "company:acme.co.uk", label: "acme.co.uk" }],
    ["shop.acme.co.uk", { domain: "shop.acme.co.uk", registrable: "acme.co.uk", key: "company:shop.acme.co.uk", label: "shop.acme.co.uk" }],
    ["https://www.acme.com.au/contact", { domain: "acme.com.au", key: "company:acme.com.au", label: "acme.com.au" }],
    ["app.abc.io", { domain: "app.abc.io", registrable: "abc.io", key: "company:app.abc.io", label: "app.abc.io" }],
  ]) assert.deepEqual(parseCompanyQuery(input), expected, JSON.stringify(input));
  // Internationalized domains: punycode, never a crash.
  assert.equal(parseCompanyQuery("bücher.de").domain, "xn--bcher-kva.de");
  assert.equal(parseCompanyQuery("https://例え.テスト/").domain, "xn--r8jz45g.xn--zckzah");
  for (const [input, error] of [
    ["", /^Enter a company's website, such as acme\.com\.$/],
    ["   ", /^Enter a company's website, such as acme\.com\.$/],
    ["Paradigm", /^A company is looked up by its website\. Enter a company's website, such as acme\.com\.$/],
    ["  Acme   Robotics  ", /^A company is looked up by its website/],
    ["?!.", /Enter a company's website/],
    ["https://", /^That link has no website address in it\. Enter a company's website, such as acme\.com\.$/],
    ["jane@paradigm.xyz", /That is a person/],
    ["mailto:jane@paradigm.xyz", /That is a person/],
    ["https://www.example.com/in/jane", /That is a person/],
    ["x".repeat(201), /^That is too long for a company's website\.$/],
  ] satisfies [string, RegExp][]) assert.match(parseCompanyQuery(input).error ?? "", error, JSON.stringify(input));
});

test("parseIdentifier: emails and profile URLs however they are typed; anything else a clear hint", () => {
  const jane = { kind: "email", value: "jane@paradigm.xyz", key: "email:jane@paradigm.xyz", label: "jane@paradigm.xyz" };
  for (const input of ["jane@paradigm.xyz", "JANE@Paradigm.XYZ", " jane@paradigm.xyz ", "mailto:jane@paradigm.xyz", "mailto:jane@paradigm.xyz?subject=Hi",
    "<jane@paradigm.xyz>", "(jane@paradigm.xyz).", "<mailto:jane@paradigm.xyz>"]) {
    assert.deepEqual(parseIdentifier(input), jane, JSON.stringify(input));
  }
  for (const [input, label] of [
    ["https://www.example.com/in/dana-whitfield", "dana-whitfield"],
    ["http://example.com/in/dana-whitfield", "dana-whitfield"],
    ["www.example.com/in/dana-whitfield/", "dana-whitfield"],
    ["example.com/in/dana-whitfield?trk=share#top", "dana-whitfield"],
    ["https://uk.example.com/in/dana-whitfield/", "dana-whitfield"],
    ["https://www.example.com/in/Dana-Whitfield", "Dana-Whitfield"],
    ["https://www.example.com/in/j%C3%B6rg-m%C3%BCller", "jörg-müller"],
    ["<https://www.example.com/in/dana-whitfield/>", "dana-whitfield"],
    [" https://www.example.com/in/dana-whitfield. ", "dana-whitfield"],
  ]) {
    const parsed = parseIdentifier(input);
    assert.equal(parsed.kind, "profile", JSON.stringify(input));
    assert.equal(parsed.label, label, JSON.stringify(input));
    assert.equal(parsed.key, `profile:${label.toLowerCase()}`, "one person however the handle is cased or encoded");
  }
  for (const [input, error] of [
    ["", /Enter a work email or a profile URL/],
    ["jane@", /does not look like an email/],
    ["https://www.example.com/company/acme", /profile URL \(one whose path is \/in\/<name>\)/],
    ["https://www.example.com/in/%E0%A4%A", /profile name is not valid/],
    ["Paradigm", /Enter a work email or a profile URL/],
  ] satisfies [string, RegExp][]) assert.match(parseIdentifier(input).error ?? "", error, JSON.stringify(input));
});

test("websiteDomain and registrableDomain: hosts as typed, subdomains to the company's own domain", () => {
  for (const [input, domain] of [["paradigm.xyz.", "paradigm.xyz"], ["WWW.PARADIGM.XYZ", "paradigm.xyz"], ["https://paradigm.xyz:443/x", "paradigm.xyz"], ["paradigm", null], ["a b.com", null]]) {
    assert.equal(websiteDomain(input), domain, JSON.stringify(input));
  }
  for (const [host, registrable] of [["app.paradigm.xyz", "paradigm.xyz"], ["paradigm.xyz", "paradigm.xyz"], ["a.b.acme.co.uk", "acme.co.uk"], ["acme.com.au", "acme.com.au"],
    ["app.abc.io", "abc.io"], ["x.ai", "x.ai"]]) assert.equal(registrableDomain(host), registrable, host);
});

test("messages: links however they are written, an email's company (not free mail, not the viewer's own), punctuation around them", () => {
  for (const [text, people, companies] of [
    ["Intro: (https://paradigm.xyz).", [], ["company:paradigm.xyz"]],
    ["See <https://www.paradigm.xyz/team?x=1#a>, thanks", [], ["company:paradigm.xyz"]],
    ["see www.paradigm.xyz!", [], ["company:paradigm.xyz"]],
    ["https://app.paradigm.xyz/login and https://PARADIGM.XYZ", [], ["company:app.paradigm.xyz", "company:paradigm.xyz"]],
    ["Mail jane@paradigm.xyz.", ["email:jane@paradigm.xyz"], ["company:paradigm.xyz"]],
    ["Mail <mailto:Jane@Paradigm.xyz>", ["email:jane@paradigm.xyz"], ["company:paradigm.xyz"]],
    ["jane@paradigm.xyz and https://paradigm.xyz", ["email:jane@paradigm.xyz"], ["company:paradigm.xyz"]],
    ["Her gmail: jane.doe@gmail.com", ["email:jane.doe@gmail.com"], []],
    ["(www.example.com/in/Dana-Whitfield/), uk.example.com/in/dana-whitfield", ["profile:dana-whitfield"], []],
    ["Colleague bob@acme.com", ["email:bob@acme.com"], []],
    ["acme.com, with no scheme or www, is prose", [], []],
  ] satisfies [string, string[], string[]][]) {
    const ownEmails = new Set(["me@acme.com"]);
    assert.deepEqual(messageIdentifiers(text, { ownEmails }).map((item) => item.key), people, text);
    assert.deepEqual(messageWebsites(text, { ownEmails }).map((item) => item.key), companies, text);
  }
});

test("a subdomain is looked up as its registrable domain, in one request", async () => {
  const asked: string[] = [];
  const host = { request: async (req: Readonly<{ url: string }>) => {
    asked.push(req.url);
    return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: "https://network.example/company/paradigm" }) };
  } };
  const query = valid(parseCompanyQuery("https://app.paradigm.xyz/login"));
  assert.equal(query.domain, "app.paradigm.xyz");
  assert.equal(query.registrable, "paradigm.xyz");
  assert.equal("name" in query, false, "no name is read from a URL");
  const found = await resolveCompanyPage(host, "sk_test", query.registrable ?? query.domain);
  assert.equal(found.pageUrl, "https://network.example/company/paradigm");
  assert.deepEqual(asked, [`${COMPANY_RESOLVE_URL}?company_domain=paradigm.xyz`]);
});

test("agent tool enrich_company: a website pasted with brackets, scheme and slash is the same search; nonsense gets a hint", async () => {
  const data = new Map([[KEY_STORAGE, "sk_test"]]);
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: unknown) => data.set(key, String(value)), removeItem: (key: string) => data.delete(key) };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  try {
    const asked: (string | null)[] = [];
    const fake = { request: async (req: Readonly<{ url: string }>) => { asked.push(new URL(req.url).searchParams.get("company_domain")); return { status: 200, headers: {}, body: JSON.stringify({ url: null }) }; } };
    const tools: Record<string, Tool> = {};
    apply(host({ react: React, effect: () => {}, host: fake, agents: { addTool: (tool: Tool) => { tools[tool.name] = tool; }, addInstructions: () => {} }, pages: { register: () => {} } }));
    const out = parsed<Readonly<{ query: string }>>(await present(tools.enrich_company).call({}, {}, { query: " <https://www.Paradigm.xyz/> " }));
    assert.equal(out.query, "paradigm.xyz");
    assert.deepEqual(asked, ["paradigm.xyz"], "one Company Lookup request");
    await assert.rejects(present(tools.enrich_company).call({}, {}, { query: "https://" }), /no website address/);
    await assert.rejects(present(tools.enrich_contact).call({}, {}, { identifier: "jane@" }), /does not look like an email/);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
