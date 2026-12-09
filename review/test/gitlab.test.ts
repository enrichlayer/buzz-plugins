// A GitLab merge request read with the person's own access: the GitLab CLI (`glab api`, a declared process) or a
// token saved on this device (ctx.host.request to gitlab.com), against recorded GitLab answers. Covers the choice
// between them, each refusal, the card's states, the panel, the Reviews page's GitLab section, and that a link failing
// the message check asks GitLab nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import type { ComponentType } from "react";
import { host, hostPart, matches, present, type FakeEvent, type Filter } from "./fakes.ts";
import {
  GITLAB_TOKEN_STORAGE, apply, cardAction, forgeLink, gitlabReasonText, glabTransport, readGitLabReview, readerKind, tokenTransport,
} from "./plugin.ts";
import type { Plugin } from "./plugin.ts";

// React DOM decides at load whether the DOM has an `input` event; load it once a window exists, so typing reaches onChange.
const boot = new JSDOM("<!doctype html><html><body></body></html>");
Object.assign(globalThis, { window: boot.window, document: boot.window.document });
const { createRoot } = await import("react-dom/client");

type Fixture = Readonly<{ url: string; answers: Readonly<Record<string, unknown>> }>;
// Untyped boundary: the recorded answers, as written in the fixture file.
const fixture = JSON.parse(readFileSync(new URL("./fixtures/gitlab-mr.json", import.meta.url), "utf8")) as Fixture;
const URL_ = fixture.url;
const LINK = present(forgeLink(URL_));
const TOKEN = "glpat-SECRET-token-value";
type ReviewHost = Parameters<Plugin["glabTransport"]>[0];

/** What the plugin passes to host.spawn, as these fakes read it. */
type SpawnOptions = Readonly<{ args?: readonly string[]; onStdout?(text: string): void; onStderr?(text: string): void }>;
type Call = Readonly<{ id: string; args: readonly string[] }>;
/** A host whose `glab` answers from `answers` (a path missing there is GitLab's 404) and whose other processes are absent. */
function fakeHost(options: Readonly<{ answers?: Readonly<Record<string, unknown>>; glab?: "ok" | "missing" | "signed-out" | "desktop"; stderr?: string;
  helper?: boolean; request?: (input: Readonly<{ url: string; method?: string; headers?: Readonly<Record<string, string>> }>) => Promise<Readonly<{ status: number; body: string }>> }> = {}) {
  const calls: Call[] = [];
  const requests: { url: string; method?: string; headers?: Readonly<Record<string, string>> }[] = [];
  const answers = options.answers ?? fixture.answers;
  const value = {
    async spawn(id: string, opts: SpawnOptions = {}) {
      calls.push({ id, args: opts.args ?? [] });
      if (options.glab === "desktop") throw new Error("Processes require an installed desktop plugin");
      if (id === "review-provider" && !options.helper) throw new Error("Could not start enrichlayer-review-provider");
      if (id === "glab" && options.glab === "missing") throw new Error("Could not start glab");
      let exit: (code: number) => void = () => {};
      const exited = new Promise<number>(resolve => { exit = resolve; });
      return { exited, kill: async () => exit(1), write: async () => {}, end: async () => {
        if (id !== "glab") { exit(1); return; }
        const path = opts.args?.[0] ?? "";
        if (options.stderr !== undefined) { opts.onStderr?.(options.stderr); exit(1); return; }
        if (options.glab === "signed-out") { opts.onStdout?.('{"message":"401 Unauthorized"}'); opts.onStderr?.("glab: 401 Unauthorized (HTTP 401)\n"); exit(1); return; }
        if (!(path in answers)) { opts.onStdout?.('{"message":"404 Not Found"}'); opts.onStderr?.("glab: 404 Not Found (HTTP 404)\n"); exit(1); return; }
        opts.onStdout?.(JSON.stringify(answers[path]));
        exit(0);
      } };
    },
    async request(input: Readonly<{ url: string; method?: string; headers?: Readonly<Record<string, string>> }>) {
      requests.push(input);
      if (options.request) return { headers: {}, ...await options.request(input) };
      const path = input.url.replace("https://gitlab.com/api/v4/", "");
      return path in answers ? { status: 200, headers: {}, body: JSON.stringify(answers[path]) } : { status: 404, headers: {}, body: '{"message":"404 Not Found"}' };
    },
  };
  return { host: hostPart<ReviewHost>(value), value, calls, requests };
}

test("the GitLab CLI reads the merge request as the helper's read does, through `glab api <path>` only", async () => {
  const fake = fakeHost();
  const snapshot = await readGitLabReview(glabTransport(fake.host), LINK);
  assert.equal(snapshot.via, "glab");
  assert.equal(snapshot.writable, false);
  assert.equal(snapshot.actor, "reviewer");
  assert.equal(snapshot.title, "Parse <b>dates</b> safely");
  assert.equal(snapshot.state, "opened");
  assert.equal(snapshot.branch, "fix/dates");
  assert.equal(snapshot.head, "1".repeat(40));
  assert.deepEqual(snapshot.reviewers, ["reviewer", "second"]);
  assert.match(snapshot.version, /^[0-9a-f]{64}$/);
  assert.deepEqual(snapshot.files.map(f => [f.path, f.oldPath, f.newPath, f.partial]),
    [["src/dates.ts", "src/dates.ts", "src/dates.ts", false], ["src/new-name.ts", "src/old-name.ts", "src/new-name.ts", false], ["fixtures/huge.json", null, "fixtures/huge.json", true]]);
  assert.equal(snapshot.partial, true);
  // The system-only discussion is left out; resolution comes from resolvable notes.
  assert.deepEqual(snapshot.discussions.map(d => [d.id, d.replies.length, d.reply, d.resolvable, d.resolved]),
    [["d1", 1, true, true, false], ["d2", 0, false, false, null], ["d4", 0, true, true, true]]);
  assert.deepEqual(snapshot.discussions[0].root.anchor, { path: "src/dates.ts", side: "new", line: 3 });
  assert.equal(snapshot.discussions[0].root.anchorRevision, "1".repeat(40));
  assert.equal(snapshot.findings[0].severity, "blocking");
  // Only glab, with one path each; the manifest pins `api --hostname gitlab.com --method GET`.
  assert.ok(fake.calls.every(c => c.id === "glab" && c.args.length === 1 && !c.args[0].includes("://")));
  assert.deepEqual([...new Set(fake.calls.map(c => c.args[0]))].sort(), Object.keys(fixture.answers).sort());
  assert.equal(fake.requests.length, 0);
  // Untyped boundary: the manifest, as written.
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")) as
    Readonly<{ host: Readonly<{ networkOrigins: readonly string[]; processes: readonly Readonly<{ id: string }>[] }> }>;
  assert.deepEqual(manifest.host.processes.find(p => p.id === "glab"),
    { id: "glab", program: "glab", args: ["api", "--hostname", "gitlab.com", "--method", "GET"] });
  assert.deepEqual(manifest.host.networkOrigins, ["https://gitlab.com"]);
});

test("the token reads the same snapshot from https://gitlab.com with GET, the token only in a header", async () => {
  const fake = fakeHost();
  const viaToken = await readGitLabReview(tokenTransport(fake.host, TOKEN), LINK);
  const viaGlab = await readGitLabReview(glabTransport(fakeHost().host), LINK);
  assert.deepEqual({ ...viaToken, via: "glab" }, viaGlab);
  assert.equal(viaToken.via, "token");
  for (const r of fake.requests) {
    assert.ok(r.url.startsWith("https://gitlab.com/api/v4/"));
    assert.equal(r.method, "GET");
    assert.equal(r.headers?.["PRIVATE-TOKEN"], TOKEN);
    assert.ok(!r.url.includes(TOKEN));
  }
  assert.equal(fake.calls.length, 0);
});

test("each refusal says what to do, never GitLab's body or the token", async () => {
  const cases: [number, string, RegExp][] = [
    [401, '{"message":"401 Unauthorized ' + TOKEN + '"}', /did not accept the token saved for Reviews/],
    [403, '{"error":"insufficient_scope","error_description":"' + TOKEN + '"}', /needs the read_api scope/],
    [403, '{"message":"403 Forbidden"}', /cannot see this merge request/],
    [404, '{"message":"404 Project Not Found"}', /cannot see this merge request/],
    [429, "Retry later", /rate limiting/],
    [502, "<html>bad gateway</html>", /could not answer right now/],
  ];
  for (const [status, body, expected] of cases) {
    const fake = fakeHost({ request: async () => ({ status, body }) });
    const error: unknown = await readGitLabReview(tokenTransport(fake.host, TOKEN), LINK).then(() => undefined, (e: unknown) => e);
    assert.ok(error instanceof Error);
    assert.match(error.message, expected);
    assert.ok(!error.message.includes(TOKEN) && !error.message.includes("Forbidden") && !error.message.includes("html"), error.message);
  }
  const offline = fakeHost({ request: async () => { throw new Error("connect ECONNREFUSED " + TOKEN); } });
  await assert.rejects(readGitLabReview(tokenTransport(offline.host, TOKEN), LINK), (e: Error) => /Could not reach GitLab/.test(e.message) && !e.message.includes(TOKEN));
  const web = fakeHost({ request: async () => { throw new Error("Host requests require an installed desktop plugin"); } });
  await assert.rejects(readGitLabReview(tokenTransport(web.host, TOKEN), LINK), { message: gitlabReasonText("desktop-only") });
  // The GitLab CLI: signed out, not installed, unreachable, and not in Buzz desktop.
  await assert.rejects(readGitLabReview(glabTransport(fakeHost({ glab: "signed-out" }).host), LINK), /not signed in to gitlab\.com. Run `glab auth login`/);
  await assert.rejects(readGitLabReview(glabTransport(fakeHost({ glab: "missing" }).host), LINK), /is not installed/);
  await assert.rejects(readGitLabReview(glabTransport(fakeHost({ stderr: "dial tcp: lookup gitlab.com: no such host" }).host), LINK), /Could not reach GitLab/);
  await assert.rejects(readGitLabReview(glabTransport(fakeHost({ glab: "desktop" }).host), LINK), /only in Buzz desktop/);
  await assert.rejects(readGitLabReview(glabTransport(hostPart<ReviewHost>({})), LINK), /only in Buzz desktop/);
  await assert.rejects(readGitLabReview(glabTransport(fakeHost({ answers: { user: fixture.answers.user } }).host), LINK), /cannot see this merge request/);
});

test("the size limits stay: more than 12 pages, or an answer over the desktop limit, is too large", async () => {
  const diffs = "projects/example-group%2Fsub%2Fproject/merge_requests/42/diffs?per_page=100&page=";
  const page = Array.from({ length: 100 }, () => ({ old_path: "a", new_path: "a", diff: "@@ -1 +1 @@\n-a\n+b\n" }));
  const answers: Record<string, unknown> = { ...fixture.answers };
  for (let n = 1; n <= 13; n++) answers[diffs + n] = page;
  await assert.rejects(readGitLabReview(glabTransport(fakeHost({ answers }).host), LINK), /too large to show here/);
  const huge = { ...fixture.answers, [diffs + 1]: [{ old_path: "a", new_path: "a", diff: "x".repeat(16 * 1024 * 1024) }] };
  await assert.rejects(readGitLabReview(glabTransport(fakeHost({ answers: huge }).host), LINK), /too large to show here/);
});

test("a revision that changes while reading is refused", async () => {
  let reads = 0;
  const base = "projects/example-group%2Fsub%2Fproject/merge_requests/42";
  const fake = fakeHost({ request: async (input) => {
    const path = input.url.replace("https://gitlab.com/api/v4/", "");
    const mr = { ...present(fixture.answers[base] as object), state: path === base && ++reads > 1 ? "merged" : "opened" };
    const answer = path === base ? mr : fixture.answers[path];
    return { status: 200, body: JSON.stringify(answer) };
  } });
  await assert.rejects(readGitLabReview(tokenTransport(fake.host, TOKEN), LINK), /changed while it was loading/);
});

test("the GitLab CLI is used when signed in, else the token; the card agrees with what can load", () => {
  const none = { glab: { state: "missing" }, token: false, helper: "absent" } as const;
  assert.equal(readerKind({ ...none, glab: { state: "ready", user: "u" }, token: true }), "glab");
  assert.equal(readerKind({ ...none, token: true }), "token");
  assert.equal(readerKind({ ...none, glab: { state: "signed-out" }, token: true }), "token");
  assert.equal(readerKind(none), undefined);
  assert.equal(cardAction({ ...none, glab: { state: "ready", user: "u" } }), "review");
  assert.equal(cardAction({ ...none, token: true }), "review");
  assert.equal(cardAction({ ...none, helper: "present" }), "review");
  assert.equal(cardAction(none), "connect");
  assert.equal(cardAction({ ...none, glab: { state: "signed-out" } }), "connect");
  assert.equal(cardAction({ ...none, glab: { state: "desktop-only" } }), "link");
  assert.equal(cardAction({ ...none, glab: { state: "unknown" }, helper: "unknown" }), "review");
});

// Rendering: the plugin applied to a fake Buzz.

const AUTHOR = "a".repeat(64);
const CHANNEL = "general";
const RELAY = "https://example.invalid";
const SCOPE = RELAY + ":" + AUTHOR;
const MESSAGE: FakeEvent = { id: "e".repeat(64), pubkey: AUTHOR, kind: 9, content: "Please review " + URL_, created_at: 1, tags: [["h", CHANNEL]] };
type Registered = Readonly<{ id: string; component: ComponentType<Record<string, unknown>> }>;
type Opened = Readonly<Record<string, unknown>>;

/** Applies the plugin to a fake Buzz with `hostValue` as ctx.host, then draws `pick`'s component with `props`. */
async function draw(hostValue: object, pick: (r: Readonly<{ panels: Registered[]; previews: Registered[]; pages: Registered[] }>) => Registered,
  props: Readonly<Record<string, unknown>>, setup: (storage: Storage) => void = () => {}, events: readonly FakeEvent[] = [MESSAGE]) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: RELAY + "/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  setup(dom.window.localStorage);
  const registered = { panels: [] as Registered[], previews: [] as Registered[], pages: [] as Registered[] };
  const opened: Opened[] = [];
  const list = { status: "ready", channels: [] };
  const session = { viewer: AUTHOR, scope: SCOPE, readRemote: async (filters: readonly Filter[]) => events.filter(e => matches(filters, e)),
    channels: { list: () => list, subscribeList: () => () => {}, ensureList: () => {} } };
  const connection = { status: "ready", generation: 1, scope: SCOPE, session };
  apply(host({
    react: React,
    host: hostValue,
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    pages: { register: (page: Registered) => registered.pages.push(page) },
    panels: { register: (panel: Registered) => registered.panels.push(panel), requestOpen: () => false },
    navigation: { open: async (target: Opened) => { opened.push(target); return { status: "opened" }; } },
    conversation: { registerMessage: () => {}, registerAccessory: () => {}, registerLinkPreview: (preview: Registered) => registered.previews.push(preview) },
  }));
  const root = createRoot(present(document.querySelector("main")));
  await act(() => root.render(React.createElement(pick(registered).component, props)));
  for (let i = 0; i < 8; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
  return { dom, root, opened, text: () => document.body.textContent ?? "",
    buttons: () => [...document.querySelectorAll("button")].map(b => b.textContent ?? ""),
    async close() { await act(() => root.unmount()); dom.window.close(); } };
}
const opener = { canOpen: () => true, open: () => true };
const preview = (r: Readonly<{ previews: Registered[] }>) => present(r.previews.find(p => p.id === "code-review"));
const panel = (r: Readonly<{ panels: Registered[] }>) => present(r.panels.find(p => p.id === "provider-review"));
const page = (r: Readonly<{ pages: Registered[] }>) => present(r.pages.find(p => p.id === "reviews"));
const cardProps = { url: URL_, messageId: MESSAGE.id, opener };
const saveToken = (storage: Storage) => storage.setItem(GITLAB_TOKEN_STORAGE, TOKEN);

test("the card offers Review changes when the GitLab CLI or a token can load it, and asks glab only once", async () => {
  const fake = fakeHost();
  const view = await draw(fake.value, preview, cardProps);
  assert.ok(view.buttons().includes("Review changes"));
  assert.match(view.text(), /example-group\/sub\/project!42/);
  await view.close();
  const token = await draw(fakeHost({ glab: "missing" }).value, preview, cardProps, saveToken);
  assert.ok(token.buttons().includes("Review changes"));
  await token.close();
});

test("three cards ask the GitLab CLI once", async () => {
  const counted = fakeHost();
  const view = await draw(counted.value, r => ({ id: "many", component: () =>
    React.createElement(React.Fragment, null, [1, 2, 3].map(n => React.createElement(preview(r).component, { key: n, ...cardProps }))) }), {});
  assert.equal(view.buttons().filter(b => b === "Review changes").length, 3);
  assert.equal(counted.calls.filter(c => c.id === "glab").length, 1);
  assert.deepEqual(counted.calls.find(c => c.id === "glab")?.args, ["user"]);
  await view.close();
});

test("without the GitLab CLI, a token or the helper, the card offers Connect GitLab, which opens the Reviews page's GitLab section", async () => {
  const view = await draw(fakeHost({ glab: "signed-out" }).value, preview, cardProps);
  assert.ok(!view.buttons().includes("Review changes"));
  const connect = present([...document.querySelectorAll("button")].find(b => b.textContent === "Connect GitLab"));
  await act(async () => { connect.click(); });
  assert.deepEqual(view.opened, [{ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews", params: { connect: "gitlab" } }]);
  // The link itself still opens GitLab.
  assert.equal(present(document.querySelector("a")).getAttribute("href"), URL_);
  await view.close();
  // Where Buzz runs no processes (web), the card is the link alone.
  const web = await draw(fakeHost({ glab: "desktop" }).value, preview, cardProps);
  assert.deepEqual(web.buttons(), []);
  await web.close();
  // The desktop review helper alone still offers Review changes, as before.
  const helper = await draw(fakeHost({ glab: "missing", helper: true }).value, preview, cardProps);
  assert.ok(helper.buttons().includes("Review changes"));
  await helper.close();
});

const panelProps = { target: "enrichlayer.review:provider:" + MESSAGE.id + ":" + URL_, context: { channelId: CHANNEL, rootId: MESSAGE.id }, close: () => {} };

test("the panel shows a GitLab merge request read through the GitLab CLI, read-only, with GitLab's text as text", async () => {
  const fake = fakeHost();
  const view = await draw(fake.value, panel, panelProps);
  assert.ok(present(document.querySelector("h1")).textContent === "Parse <b>dates</b> safely");
  assert.equal(document.querySelector("h1 b"), null);
  assert.equal(document.querySelector("script"), null);
  assert.match(view.text(), /<script>alert\(1\)<\/script>/);
  assert.match(view.text(), /Read-only on GitLab as @reviewer, read through the GitLab CLI on this computer/);
  assert.ok(!view.buttons().some(b => /Comment on|Resolve on|Reopen on|Reply on/.test(b)));
  assert.equal(fake.requests.length, 0);
  await view.close();
  const token = await draw(fakeHost({ glab: "signed-out" }).value, panel, panelProps, saveToken);
  assert.match(token.text(), /read with your GitLab token/);
  await token.close();
});

test("the panel's refusals: not connected, token rejected, no access", async () => {
  const none = await draw(fakeHost({ glab: "missing" }).value, panel, panelProps);
  assert.match(none.text(), /Connect GitLab to read this merge request here/);
  assert.ok(none.buttons().includes("Connect GitLab"));
  await none.close();
  const rejected = await draw(fakeHost({ glab: "missing", request: async () => ({ status: 401, body: "{}" }) }).value, panel, panelProps, saveToken);
  assert.match(rejected.text(), /did not accept the token saved for Reviews/);
  assert.ok(rejected.buttons().includes("Connect GitLab"));
  await rejected.close();
  const denied = await draw(fakeHost({ answers: { user: fixture.answers.user } }).value, panel, panelProps);
  assert.match(denied.text(), /cannot see this merge request/);
  assert.ok(!denied.buttons().includes("Connect GitLab"));
  await denied.close();
});

test("a link the message does not show asks GitLab nothing", async () => {
  const plain: FakeEvent = { ...MESSAGE, content: "No link here" };
  const fake = fakeHost();
  const view = await draw(fake.value, panel, panelProps, saveToken, [plain]);
  assert.match(view.text(), /does not link to example-group\/sub\/project!42/);
  assert.equal(fake.calls.length, 0);
  assert.equal(fake.requests.length, 0);
  await view.close();
});

test("the Reviews page's GitLab section says what is in use and adds, replaces and removes the token", async () => {
  const cli = await draw(fakeHost().value, page, { navigation: {} });
  assert.match(cli.text(), /GitLab connection/);
  assert.match(cli.text(), /through the GitLab CLI on this computer, signed in as @reviewer/);
  await cli.close();

  const fake = fakeHost({ glab: "missing" });
  const view = await draw(fake.value, page, { navigation: { target: { version: 1, route: { params: { connect: "gitlab" } } } } });
  assert.match(view.text(), /Not connected\. Install the GitLab CLI/);
  assert.match(view.text(), /read_api scope/);
  assert.match(view.text(), /sends it only to gitlab\.com/);
  const input = present(document.querySelector<HTMLInputElement>("#enrichlayer-review-gitlab-token"));
  assert.equal(document.activeElement, input);
  assert.equal(input.type, "password");
  const type = async (value: string) => {
    const setter = present(Object.getOwnPropertyDescriptor(view.dom.window.HTMLInputElement.prototype, "value")?.set);
    await act(async () => { setter.call(input, value); input.dispatchEvent(new view.dom.window.Event("input", { bubbles: true })); });
  };
  const submit = async () => {
    await act(async () => { present(input.form).dispatchEvent(new view.dom.window.Event("submit", { bubbles: true, cancelable: true })); });
    for (let i = 0; i < 4; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
  };
  await type("  " + TOKEN + "  ");
  await submit();
  assert.equal(localStorage.getItem(GITLAB_TOKEN_STORAGE), TOKEN);
  assert.equal(fake.requests.at(-1)?.url, "https://gitlab.com/api/v4/user");
  assert.match(view.text(), /Saved\. GitLab knows this token as @reviewer/);
  assert.match(view.text(), /Reviews reads GitLab with the token saved on this device/);
  assert.ok(!view.text().includes(TOKEN));
  await act(async () => { present([...document.querySelectorAll("button")].find(b => b.textContent === "Remove token")).click(); });
  assert.equal(localStorage.getItem(GITLAB_TOKEN_STORAGE), null);
  assert.match(view.text(), /Not connected/);
  await view.close();

  const refused = fakeHost({ glab: "missing", request: async () => ({ status: 401, body: "{}" }) });
  const again = await draw(refused.value, page, { navigation: {} });
  const field = present(document.querySelector<HTMLInputElement>("#enrichlayer-review-gitlab-token"));
  const setter = present(Object.getOwnPropertyDescriptor(again.dom.window.HTMLInputElement.prototype, "value")?.set);
  await act(async () => { setter.call(field, "glpat-wrong"); field.dispatchEvent(new again.dom.window.Event("input", { bubbles: true })); });
  await act(async () => { present(field.form).dispatchEvent(new again.dom.window.Event("submit", { bubbles: true, cancelable: true })); });
  for (let i = 0; i < 4; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
  assert.match(again.text(), /GitLab did not accept this token\. Check it and try again\. The token was not saved\./);
  assert.equal(localStorage.getItem(GITLAB_TOKEN_STORAGE), null);
  await again.close();
});
