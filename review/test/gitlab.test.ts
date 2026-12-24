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
  GITLAB_ACCESS_STORAGE, GITLAB_TOKEN_STORAGE, apply, cardAction, forgeLink, gitlabReasonText, glabTransport, readGitLabReview, readerKind, tokenTransport,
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
function fakeHost(options: Readonly<{ answers?: Readonly<Record<string, unknown>>; glab?: "ok" | "missing" | "signed-out" | "desktop" | "hang"; stderr?: string;
  helper?: boolean; request?: (input: Readonly<{ url: string; method?: string; headers?: Readonly<Record<string, string>> }>) => Promise<Readonly<{ status: number; body: string }>> }> = {}) {
  const calls: Call[] = [];
  const requests: { url: string; method?: string; headers?: Readonly<Record<string, string>> }[] = [];
  const answers = options.answers ?? fixture.answers;
  const value = {
    async spawn(id: string, opts: SpawnOptions = {}) {
      calls.push({ id, args: opts.args ?? [] });
      // The first check still running: glab never answers.
      if (id === "glab" && options.glab === "hang") return new Promise<never>(() => {});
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
  assert.deepEqual(manifest.host.networkOrigins, ["https://gitlab.com", "https://api.github.com"]);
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

test("the GitLab CLI is used when signed in, else a token GitLab has not rejected; the card offers Review changes only for a confirmed reader", () => {
  const none = { glab: { state: "missing" }, token: "none", helper: "absent" } as const;
  assert.equal(readerKind({ ...none, glab: { state: "ready", user: "u" }, token: "saved" }), "glab");
  assert.equal(readerKind({ ...none, token: "saved" }), "token");
  assert.equal(readerKind({ ...none, glab: { state: "signed-out" }, token: "saved" }), "token");
  assert.equal(readerKind({ ...none, token: "rejected" }), undefined);
  assert.equal(readerKind(none), undefined);
  // Confirmed: the GitLab CLI signed in, a token saved and not rejected, or the helper.
  assert.equal(cardAction({ ...none, glab: { state: "ready", user: "u" } }, "GitLab"), "review");
  assert.equal(cardAction({ ...none, token: "saved" }, "GitLab"), "review");
  assert.equal(cardAction({ ...none, helper: "present" }, "GitLab"), "review");
  // Anything else, including not known yet, is the plain link card.
  assert.equal(cardAction(none, "GitLab"), "link");
  assert.equal(cardAction({ ...none, glab: { state: "signed-out" } }, "GitLab"), "link");
  assert.equal(cardAction({ ...none, token: "rejected" }, "GitLab"), "link");
  assert.equal(cardAction({ ...none, glab: { state: "unknown" }, helper: "unknown" }, "GitLab"), "link");
  assert.equal(cardAction({ ...none, glab: { state: "checking" }, helper: "unknown" }, "GitLab"), "link");
  assert.equal(cardAction({ ...none, glab: { state: "unreachable" }, helper: "unknown" }, "GitLab"), "link");
  // Web: Buzz runs no processes or requests there.
  assert.equal(cardAction({ ...none, glab: { state: "desktop-only" } }, "GitLab"), "link");
  assert.equal(cardAction({ ...none, glab: { state: "desktop-only" }, token: "saved" }, "GitLab"), "link");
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
async function draw(hostValue: object, pick: (r: Readonly<{ panels: Registered[]; previews: Registered[]; pages: Registered[]; accessories: Registered[] }>) => Registered,
  props: Readonly<Record<string, unknown>>, setup: (storage: Storage) => void = () => {}, events: readonly FakeEvent[] = [MESSAGE],
  ui?: Readonly<Record<string, unknown>>, controls?: Readonly<Record<string, unknown>>) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: RELAY + "/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  setup(dom.window.localStorage);
  const registered = { panels: [] as Registered[], previews: [] as Registered[], pages: [] as Registered[], accessories: [] as Registered[] };
  const opened: Opened[] = [];
  const list = { status: "ready", channels: [] };
  const session = { viewer: AUTHOR, scope: SCOPE, readRemote: async (filters: readonly Filter[]) => events.filter(e => matches(filters, e)),
    channels: { list: () => list, subscribeList: () => () => {}, ensureList: () => {} } };
  const connection = { status: "ready", generation: 1, scope: SCOPE, session };
  apply(host({
    react: React,
    host: hostValue,
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    ...(controls ? { reflect: { get: (name: string) => name === "ui" ? controls : undefined } } : {}),
    pages: { register: (page: Registered) => registered.pages.push(page) },
    panels: { register: (panel: Registered) => registered.panels.push(panel), requestOpen: (target: Opened) => { opened.push(target); return true; } },
    navigation: { open: async (target: Opened) => { opened.push(target); return { status: "opened" }; } },
    conversation: { ...(ui ? { ui } : {}), registerMessage: () => {}, registerAccessory: (accessory: Registered) => registered.accessories.push(accessory), registerLinkPreview: (preview: Registered) => registered.previews.push(preview) },
  }));
  const root = createRoot(present(document.querySelector("main")));
  await act(() => root.render(React.createElement(pick(registered).component, { session, ...props })));
  for (let i = 0; i < 8; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
  return { dom, root, opened, text: () => document.body.textContent ?? "",
    buttons: () => [...document.querySelectorAll("button")].map(b => b.textContent || b.getAttribute("aria-label") || ""),
    async close() { await act(() => root.unmount()); dom.window.close(); } };
}
const opener = { canOpen: () => true, open: () => true };
const preview = (r: Readonly<{ previews: Registered[] }>) => present(r.previews.find(p => p.id === "code-review"));
const panel = (r: Readonly<{ panels: Registered[] }>) => present(r.panels.find(p => p.id === "provider-review"));
const page = (r: Readonly<{ pages: Registered[] }>) => present(r.pages.find(p => p.id === "reviews"));
const cardProps = { url: URL_, messageId: MESSAGE.id, opener };
const saveToken = (storage: Storage) => storage.setItem(GITLAB_TOKEN_STORAGE, TOKEN);

test("the composer counts eligible reviews, reads titles on expansion and opens the selected MR in this thread", async () => {
  const next = URL_.replace(/42$/, "43");
  const targetPath = "projects/" + encodeURIComponent(LINK.repo) + "/merge_requests/";
  const fake = fakeHost({ answers: { ...fixture.answers, [targetPath + "43"]: { web_url: next, title: "Second change" } } });
  const composer = (r: { accessories: Registered[] }) => present(r.accessories.find(item => item.id === "thread-review"));
  const props = { channelId: CHANNEL, threadRootId: MESSAGE.id, scope: SCOPE };
  const github = "https://github.com/example/web/pull/7";
  const view = await draw(fake.value, composer, props, undefined, [{ ...MESSAGE, content: [URL_, github, next, URL_].join(" ") }]);
  try {
    const summary = present(document.querySelector("summary"));
    assert.equal(summary.textContent, "Reviews (2)");
    assert.deepEqual(view.buttons(), []);
    assert.ok(!fake.calls.some(call => call.args[0]?.startsWith(targetPath)));
    await act(async () => { summary.click(); await new Promise(resolve => setTimeout(resolve, 20)); });
    const rows = [...document.querySelectorAll(".el-composer-review-row button")];
    assert.equal(rows.length, 2);
    assert.match(rows[1].textContent ?? "", /!43.*Second change/);
    await act(() => { present(rows[1]).dispatchEvent(new view.dom.window.MouseEvent("click", { bubbles: true })); });
    assert.deepEqual(view.opened, [{ target: "enrichlayer.review:provider:" + next, channelId: CHANNEL, rootId: MESSAGE.id }]);
  } finally { await view.close(); }

  const one = await draw(fake.value, composer, props, undefined, [{ ...MESSAGE, content: URL_ + " " + github }]);
  try {
    assert.equal(document.querySelector("summary"), null);
    await act(() => present(document.querySelector("button")).click());
    assert.equal(one.opened[0]?.target, "enrichlayer.review:provider:" + URL_);
  } finally { await one.close(); }
});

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

const panelProps = { target: "enrichlayer.review:provider:" + MESSAGE.id + ":" + URL_, context: { channelId: CHANNEL, rootId: MESSAGE.id }, close: () => {} };


test("the panel shows a GitLab merge request read through the GitLab CLI, read-only, with GitLab's text as text", async () => {
  const fake = fakeHost();
  const view = await draw(fake.value, panel, panelProps);
  assert.ok(present(document.querySelector("h1")).textContent === "Parse <b>dates</b> safely");
  assert.equal(document.querySelector("h1 b"), null);
  assert.equal(document.querySelector("script"), null);
  assert.match(view.text(), /<script>alert\(1\)<\/script>/);
  assert.match(view.text(), /Read-only on GitLab as @reviewerRead through the GitLab CLI on this computer/);
  assert.ok(!view.buttons().some(b => /Comment on|Resolve on|Reopen on|Reply on/.test(b)));
  assert.equal(fake.requests.length, 0);
  await view.close();
  const token = await draw(fakeHost({ glab: "signed-out" }).value, panel, panelProps, saveToken);
  assert.match(token.text(), /Read with your GitLab token/);
  await token.close();
});

test("without access, the panel says calmly where to connect and offers GitLab: no error, no button that fails", async () => {
  const none = await draw(fakeHost({ glab: "missing" }).value, panel, panelProps);
  const status = present(document.querySelector('.el-provider [role="status"]'));
  assert.equal(status.textContent, "You can read this merge request here after connecting GitLab on the Reviews page, or open it in GitLab.");
  assert.equal(document.querySelector('[role="alert"]'), null);
  assert.ok(!none.buttons().includes("Connect GitLab"));
  const open = present([...document.querySelectorAll<HTMLAnchorElement>(".el-provider a")].find(a => a.textContent === "Open in GitLab"));
  assert.equal(open.getAttribute("href"), URL_);
  await none.close();
});

test("the panel's refusals: token rejected, no access", async () => {
  const rejected = await draw(fakeHost({ glab: "missing", request: async () => ({ status: 401, body: "{}" }) }).value, panel, panelProps, saveToken);
  assert.match(rejected.text(), /did not accept the token saved for Reviews/);
  assert.ok(rejected.buttons().includes("Connect GitLab"));
  await rejected.close();
  const denied = await draw(fakeHost({ answers: { user: fixture.answers.user } }).value, panel, panelProps);
  assert.match(denied.text(), /cannot see this merge request/);
  assert.ok(!denied.buttons().includes("Connect GitLab"));
  await denied.close();
});

/** Whether the card shows Review changes now. */
const offersReview = () => [...document.querySelectorAll("button")].some(b => b.textContent === "Review changes");
/** The card's link: the plain card is this link alone. */
const cardLink = () => present(document.querySelector<HTMLAnchorElement>(".el-review-preview a"));
/** Records each time Review changes appears (true) or goes (false), in order, from before the first frame. */
function watchReview(seen: boolean[]) {
  return (storage: Storage, setup: (storage: Storage) => void = () => {}) => {
    setup(storage);
    const view = present(document.defaultView);
    const holds = (node: Node) => node instanceof view.Element &&
      [node, ...node.querySelectorAll("button")].some(b => b.tagName === "BUTTON" && b.textContent === "Review changes");
    new view.MutationObserver(records => {
      for (const record of records) {
        if ([...record.removedNodes].some(holds)) seen.push(false);
        if ([...record.addedNodes].some(holds)) seen.push(true);
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  };
}
const ACCESS_READY = (storage: Storage) => storage.setItem(GITLAB_ACCESS_STORAGE, JSON.stringify({ glab: "ready", user: "reviewer", helper: "absent" }));

test("without the GitLab CLI, a token or the helper, the card is a plain link card: label, reference, opens GitLab, no button", async () => {
  for (const glab of ["signed-out", "missing"] as const) {
    let opened = 0;
    const view = await draw(fakeHost({ glab }).value, preview, { ...cardProps, open: () => { opened++; return false; } });
    assert.deepEqual(view.buttons(), []);
    assert.ok(!/Connect GitLab|Review changes|error|failed/i.test(view.text()));
    assert.match(view.text(), /GitLab merge request/);
    assert.match(view.text(), /example-group\/sub\/project!42/);
    const link = cardLink();
    assert.equal(link.getAttribute("href"), URL_);
    assert.equal(link.getAttribute("target"), "_blank");
    assert.equal(link.getAttribute("rel"), "noopener noreferrer");
    // A click goes through Buzz's open() first, as Buzz's own link previews do.
    await act(async () => { link.click(); });
    assert.equal(opened, 1);
    assert.deepEqual(view.opened, []);
    await view.close();
  }
});

test("while the first check runs with nothing cached, the card is the plain link card", async () => {
  const view = await draw(fakeHost({ glab: "hang" }).value, preview, cardProps);
  assert.deepEqual(view.buttons(), []);
  assert.equal(cardLink().getAttribute("href"), URL_);
  await view.close();
});

test("the card never offers Review changes and then withdraws it unless access is lost", async () => {
  // Signed in: plain card first, then Review changes once confirmed, never back.
  const ready: boolean[] = [];
  const cli = await draw(fakeHost().value, preview, cardProps, watchReview(ready));
  assert.deepEqual(ready, [true]);
  assert.ok(offersReview());
  await cli.close();
  // Nothing: never offered.
  const none: boolean[] = [];
  const nothing = await draw(fakeHost({ glab: "missing" }).value, preview, cardProps, watchReview(none));
  assert.deepEqual(none, []);
  await nothing.close();
  // The CLI was signed in last time and still is: offered from the first frame, kept.
  const kept: boolean[] = [];
  const cached = await draw(fakeHost().value, preview, cardProps, s => watchReview(kept)(s, ACCESS_READY));
  assert.deepEqual(kept, [true]);
  await cached.close();
  // The CLI cannot reach gitlab.com this time: that is not lost access, so the button stays.
  const offline: boolean[] = [];
  const unreachable = await draw(fakeHost({ stderr: "dial tcp: lookup gitlab.com: no such host\n" }).value, preview, cardProps, s => watchReview(offline)(s, ACCESS_READY));
  assert.deepEqual(offline, [true]);
  assert.ok(offersReview());
  await unreachable.close();
  // Signed out since: access really lost, so the card goes back to the plain link card.
  const lost: boolean[] = [];
  const signedOut = await draw(fakeHost({ glab: "signed-out" }).value, preview, cardProps, s => watchReview(lost)(s, ACCESS_READY));
  assert.deepEqual(lost, [true, false]);
  assert.deepEqual(signedOut.buttons(), []);
  await signedOut.close();
});

test("a token GitLab rejects stops the card offering Review changes until it is replaced", async () => {
  const rejecting = { glab: "missing", request: async () => ({ status: 401, body: "{}" }) } as const;
  const view = await draw(fakeHost(rejecting).value, preview, cardProps, saveToken);
  assert.deepEqual(view.buttons(), []);
  assert.match(present(localStorage.getItem(GITLAB_ACCESS_STORAGE)), /"token":"rejected"/);
  await view.close();
  // Remembered: the next start draws the plain card from its first frame, while the check runs.
  const remembered = (storage: Storage) => { saveToken(storage); storage.setItem(GITLAB_ACCESS_STORAGE, JSON.stringify({ glab: "missing", helper: "absent", token: "rejected" })); };
  const next = await draw(fakeHost({ glab: "hang" }).value, preview, cardProps, remembered);
  assert.deepEqual(next.buttons(), []);
  await next.close();
  // The GitLab CLI signed in brings it back.
  const cli = await draw(fakeHost().value, preview, cardProps, remembered);
  assert.ok(cli.buttons().includes("Review changes"));
  await cli.close();
});

test("a token rejected while the panel reads the merge request: the panel says so, and the card goes back to the plain link card", async () => {
  // GitLab accepted the token when it was checked, and refuses it for the merge request.
  const fake = fakeHost({ glab: "missing", request: async input => input.url.endsWith("/user")
    ? { status: 200, body: JSON.stringify(fixture.answers.user) } : { status: 401, body: "{}" } });
  const both = (r: Readonly<{ panels: Registered[]; previews: Registered[] }>): Registered => ({ id: "both", component: () =>
    React.createElement(React.Fragment, null, React.createElement(preview(r).component, cardProps), React.createElement(panel(r).component, panelProps)) });
  const seen: boolean[] = [];
  const view = await draw(fake.value, both, {}, s => watchReview(seen)(s, saveToken));
  assert.match(view.text(), /did not accept the token saved for Reviews/);
  assert.deepEqual(seen, [true, false]);
  assert.ok(!view.buttons().includes("Review changes"));
  await view.close();
});

test("on the web the card is the plain link card, even with a token saved", async () => {
  const web = await draw(fakeHost({ glab: "desktop" }).value, preview, cardProps, saveToken);
  assert.deepEqual(web.buttons(), []);
  assert.equal(cardLink().getAttribute("href"), URL_);
  await web.close();
});

test("the desktop review helper alone offers Review changes, as before", async () => {
  const helper = await draw(fakeHost({ glab: "missing", helper: true }).value, preview, cardProps);
  assert.ok(helper.buttons().includes("Review changes"));
  await helper.close();
});

const GITHUB = "https://github.com/example/repo/pull/7";
const GITHUB_MESSAGE: FakeEvent = { ...MESSAGE, id: "f".repeat(64), content: "Please review " + GITHUB };
const githubCard = { url: GITHUB, messageId: GITHUB_MESSAGE.id, opener };

test("a GitHub pull request card offers Review changes only with the desktop review helper; otherwise it is the plain link card", async () => {
  const plain = await draw(fakeHost().value, preview, githubCard, () => {}, [GITHUB_MESSAGE]);
  assert.deepEqual(plain.buttons(), []);
  assert.match(plain.text(), /GitHub pull request/);
  assert.match(plain.text(), /example\/repo#7/);
  assert.equal(cardLink().getAttribute("href"), GITHUB);
  await plain.close();
  const checking = await draw(fakeHost({ glab: "hang" }).value, preview, githubCard, () => {}, [GITHUB_MESSAGE]);
  assert.deepEqual(checking.buttons(), []);
  await checking.close();
  const web = await draw(fakeHost({ glab: "desktop" }).value, preview, githubCard, () => {}, [GITHUB_MESSAGE]);
  assert.deepEqual(web.buttons(), []);
  await web.close();
  const helper = await draw(fakeHost({ helper: true }).value, preview, githubCard, () => {}, [GITHUB_MESSAGE]);
  assert.ok(helper.buttons().includes("Review changes"));
  await helper.close();
});

test("a GitHub pull request panel reached without the helper says so calmly, with no error", async () => {
  const props = { target: "enrichlayer.review:provider:" + GITHUB_MESSAGE.id + ":" + GITHUB, context: { channelId: CHANNEL, rootId: GITHUB_MESSAGE.id }, close: () => {} };
  const view = await draw(fakeHost().value, panel, props, () => {}, [GITHUB_MESSAGE]);
  assert.equal(present(document.querySelector('.el-provider [role="status"]')).textContent,
    "You can read this pull request here once the desktop review helper is installed on this computer, or open it in GitHub.");
  assert.equal(document.querySelector('[role="alert"]'), null);
  assert.deepEqual(view.buttons().filter(b => b !== "Back to thread" && b !== "Refresh"), []);
  await view.close();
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

test("the Reviews page says a rejected token was rejected, and replacing it brings Review changes back", async () => {
  const remembered = (storage: Storage) => { saveToken(storage); storage.setItem(GITLAB_ACCESS_STORAGE, JSON.stringify({ glab: "missing", helper: "absent", token: "rejected" })); };
  const both = (r: Readonly<{ pages: Registered[]; previews: Registered[] }>): Registered => ({ id: "both", component: () =>
    React.createElement(React.Fragment, null, React.createElement(preview(r).component, cardProps), React.createElement(page(r).component, { navigation: {} })) });
  const view = await draw(fakeHost({ glab: "missing" }).value, both, {}, remembered);
  assert.match(view.text(), /GitLab did not accept the token saved here\. Replace it below, or sign in to the GitLab CLI/);
  assert.ok(!view.buttons().includes("Review changes"));
  await act(async () => { present([...document.querySelectorAll("button")].find(b => b.textContent === "Replace token")).click(); });
  const input = present(document.querySelector<HTMLInputElement>("#enrichlayer-review-gitlab-token"));
  const setter = present(Object.getOwnPropertyDescriptor(view.dom.window.HTMLInputElement.prototype, "value")?.set);
  await act(async () => { setter.call(input, "glpat-new"); input.dispatchEvent(new view.dom.window.Event("input", { bubbles: true })); });
  await act(async () => { present(input.form).dispatchEvent(new view.dom.window.Event("submit", { bubbles: true, cancelable: true })); });
  for (let i = 0; i < 4; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
  assert.match(view.text(), /Reviews reads GitLab with the token saved on this device/);
  assert.ok(view.buttons().includes("Review changes"));
  await view.close();
});

test("reopening a merge request draws the last copy at once, then reads only what can change at the same revision", async () => {
  const base = "projects/example-group%2Fsub%2Fproject/merge_requests/42";
  const discussions = base + "/discussions?per_page=100&page=1";
  const answers: Record<string, unknown> = { ...fixture.answers };
  const fake = fakeHost({ answers });
  let Panel: ComponentType<Record<string, unknown>> = () => null;
  const view = await draw(fake.value, r => { Panel = panel(r).component; return { id: "first", component: Panel }; }, panelProps);
  assert.match(view.text(), /Parse <b>dates<\/b> safely/);
  await act(() => view.root.render(null));
  // A reply arrives on GitLab while the panel is closed.
  const rows = present(fixture.answers[discussions] as readonly object[]);
  answers[discussions] = [...rows, { id: "d9", individual_note: false, notes: [{ id: 99, body: "Fresh question", author: { id: 102, username: "author" } }] }];
  const asked = fake.calls.length;
  // The first frame of the reopened panel already shows the review.
  let firstFrame = "";
  const First = () => { React.useLayoutEffect(() => { firstFrame ||= document.querySelector("h1")?.textContent ?? "(none)"; }); return null; };
  await act(() => view.root.render(React.createElement(React.Fragment, null, React.createElement(Panel, panelProps), React.createElement(First))));
  assert.equal(firstFrame, "Parse <b>dates</b> safely");
  for (let i = 0; i < 8; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
  // The new discussion shows; the diff, fixed by the unchanged revision, was not read again.
  assert.match(view.text(), /Discussions · 4/);
  assert.match(view.text(), /Fresh question/);
  const again = fake.calls.slice(asked).map(c => c.args[0]);
  assert.ok(again.includes(discussions));
  assert.ok(!again.some(path => path.includes("/diffs")), again.join(", "));
  await view.close();
});

test("a reopened review stays readable when GitLab cannot be reached, and says so", async () => {
  let offline = false;
  const fake = fakeHost({ glab: "missing", request: async (input) => {
    if (offline) throw new Error("connection refused");
    const path = input.url.replace("https://gitlab.com/api/v4/", "");
    return path in fixture.answers ? { status: 200, body: JSON.stringify(fixture.answers[path]) } : { status: 404, body: "{}" };
  } });
  let Panel: ComponentType<Record<string, unknown>> = () => null;
  const view = await draw(fake.value, r => { Panel = panel(r).component; return { id: "first", component: Panel }; }, panelProps, saveToken);
  assert.match(view.text(), /Parse <b>dates<\/b> safely/);
  await act(() => view.root.render(null));
  offline = true;
  await act(() => view.root.render(React.createElement(Panel, panelProps)));
  for (let i = 0; i < 8; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5)));
  assert.match(view.text(), /Parse <b>dates<\/b> safely/);
  assert.match(view.text(), /Could not reach GitLab\. Check your connection, then refresh\. Showing what was loaded before\./);
  await view.close();
});

/** The panel's file rows, and the one that is chosen. */
const fileRows = () => [...document.querySelectorAll<HTMLElement>('[role="listbox"][aria-label="Changed files"] [role="option"]')];
const chosenFile = () => present(fileRows().find(row => row.getAttribute("aria-selected") === "true")).title;
const press = (key: string) => act(() => { present(document.activeElement).dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });

test("the changed files are a list with line counts, one tab stop and arrow keys, and no native select", async () => {
  const view = await draw(fakeHost().value, panel, panelProps);
  assert.equal(document.querySelector(".el-provider select"), null);
  const rows = fileRows();
  assert.equal(rows.length, 3);
  assert.equal(rows[0].getAttribute("aria-label"), "src/dates.ts, 2 lines added, 1 line removed");
  assert.match(present(rows[0].textContent), /^dates\.tssrc\+2−1$/);
  assert.deepEqual(rows.map(row => row.tabIndex), [0, -1, -1]);
  rows[0].focus();
  await press("ArrowDown");
  assert.equal(document.activeElement, rows[1]);
  assert.deepEqual(fileRows().map(row => row.tabIndex), [-1, 0, -1]);
  // Moving looks; Enter chooses, and focus stays in the list.
  assert.equal(chosenFile(), "src/dates.ts");
  await press("Enter");
  assert.equal(chosenFile(), rows[1].title);
  assert.equal(document.activeElement, rows[1]);
  await press("End");
  await press(" ");
  assert.equal(chosenFile(), rows[2].title);
  await press("Home");
  assert.equal(document.activeElement, rows[0]);
  await view.close();
});

test("the bar over the diff steps through the files and stops at each end", async () => {
  const view = await draw(fakeHost().value, panel, panelProps);
  const button = (name: string) => present(document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`));
  assert.ok(button("Previous file").disabled);
  await act(() => button("Next file").click());
  assert.equal(chosenFile(), fileRows()[1].title);
  await act(() => button("Next file").click());
  assert.ok(button("Next file").disabled);
  await act(() => button("Previous file").click());
  assert.equal(chosenFile(), fileRows()[1].title);
  await view.close();
});

/** A host whose GitLab answers with these changed files. */
function filesHost(change: (files: Record<string, unknown>[]) => unknown[]) {
  const answers = Object.fromEntries(Object.entries(fixture.answers).map(([path, answer]) => [path, /\/diffs\?/.test(path) ? change(answer as Record<string, unknown>[]) : answer]));
  return fakeHost({ glab: "missing", request: async (input) => {
    const path = input.url.replace("https://gitlab.com/api/v4/", "");
    return path in answers ? { status: 200, body: JSON.stringify(answers[path]) } : { status: 404, body: "{}" };
  } }).value;
}
const named = (file: Record<string, unknown>, path: string) => ({ ...file, new_path: path, old_path: path });

test("Next file passes a path Git lists twice, and focus moves on when the button used turns off", async () => {
  const view = await draw(filesHost(([file]) => ["a.ts", "link", "link", "z.ts"].map(path => named(file, path))), panel, panelProps, saveToken);
  const button = (name: string) => present(document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`));
  assert.equal(fileRows().length, 4);
  await act(() => button("Next file").click());
  assert.equal(document.querySelector(".el-provider-file-bar .el-file-name")?.getAttribute("title"), "link");
  button("Next file").focus();
  await act(() => button("Next file").click());
  assert.equal(chosenFile(), "z.ts");
  assert.ok(button("Next file").disabled);
  assert.equal(document.activeElement, button("Previous file"));
  await view.close();
});

test("a review whose files did not come back says that its diff is incomplete", async () => {
  const view = await draw(filesHost(() => []), panel, panelProps, saveToken);
  assert.equal(fileRows().length, 0);
  assert.match([...document.querySelectorAll('[role="alert"]')].map(e => e.textContent).join(), /Some changes have no complete text diff/);
  await view.close();
});

test("Enter in the filter takes the first match, but not on its Clear button or while composing", async () => {
  // Buzz's SearchField draws its own Clear button inside the field.
  const SearchField = ({ value, onValueChange, label }: Readonly<{ value: string; onValueChange(value: string): void; label: string }>) => React.createElement("div", null,
    React.createElement("input", { "aria-label": label, value, onChange: (e: { target: { value: string } }) => onValueChange(e.target.value) }),
    React.createElement("button", { type: "button", "aria-label": "Clear " + label, onClick: () => onValueChange("") }));
  const view = await draw(filesHost(([file]) => "abcdefghi".split("").map(name => named(file, name + ".ts"))), panel, panelProps, saveToken, [MESSAGE], undefined, { SearchField });
  const input = present(document.querySelector<HTMLInputElement>('input[aria-label="Filter changed files"]'));
  await act(() => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set?.call(input, "c.t");
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  assert.deepEqual(fileRows().map(row => row.title), ["c.ts"]);
  const shownFile = () => document.querySelector(".el-provider-file-bar .el-file-name")?.getAttribute("title");
  present(document.querySelector<HTMLElement>('button[aria-label="Clear Filter changed files"]')).focus();
  await press("Enter");
  assert.equal(shownFile(), "a.ts");
  input.focus();
  await act(() => { input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })); });
  await act(() => { input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true, cancelable: true })); });
  assert.equal(shownFile(), "a.ts");
  await press("Enter");
  assert.equal(shownFile(), "c.ts");
  await view.close();
});

test("a background check that does not reach GitLab keeps the review; one that is refused removes it", async (t) => {
  let answer: "ok" | "offline" | "refused" = "ok";
  const fake = fakeHost({ glab: "missing", request: async (input) => {
    if (answer === "offline") throw new Error("connection refused");
    if (answer === "refused") return { status: 401, body: "{}" };
    const path = input.url.replace("https://gitlab.com/api/v4/", "");
    return path in fixture.answers ? { status: 200, body: JSON.stringify(fixture.answers[path]) } : { status: 404, body: "{}" };
  } });
  let check = () => {};
  const every = globalThis.setInterval;
  t.after(() => { globalThis.setInterval = every; });
  globalThis.setInterval = ((run: () => void, ms: number) => { if (ms === 180000) { check = run; return 0; } return every(run, ms); }) as typeof setInterval;
  const view = await draw(fake.value, panel, panelProps, saveToken);
  const settle = async () => { for (let i = 0; i < 8; i++) await act(() => new Promise(resolve => setTimeout(resolve, 5))); };
  // jsdom calls every page hidden; the check runs only in a visible one.
  Object.defineProperty(document, "hidden", { value: false });
  answer = "offline";
  check(); await settle();
  assert.equal(fileRows().length, 3);
  assert.match(view.text(), /Showing what was loaded before\./);
  answer = "ok";
  check(); await settle();
  assert.equal(fileRows().length, 3);
  assert.doesNotMatch(view.text(), /Showing what was loaded before/);
  // The same when it was Refresh that did not reach GitLab.
  answer = "offline";
  await act(() => present(document.querySelector<HTMLElement>('button[aria-label="Refresh"]')).click()); await settle();
  assert.match(view.text(), /Showing what was loaded before\./);
  answer = "ok";
  check(); await settle();
  assert.doesNotMatch(view.text(), /Showing what was loaded before/);
  answer = "refused";
  check(); await settle();
  assert.equal(fileRows().length, 0);
  assert.match(view.text(), /Access or connection changed\. Refresh this review\./);
  await view.close();
});

test("dismissing a merge request preview card hides it on this device or calls Buzz's dismiss", async () => {
  const fake = fakeHost({ glab: "missing" });
  const view = await draw(fake.value, preview, cardProps);
  assert.ok(document.querySelector(".el-review-preview"));
  const hideBtn = present(document.querySelector<HTMLElement>('[aria-label="Hide preview"]'));
  await act(async () => { hideBtn.click(); });
  assert.equal(document.querySelector(".el-review-preview"), null);
  assert.match(localStorage.getItem("enrichlayer.review.hidden-previews.v1") ?? "", /example-group\/sub\/project/);
  await view.close();

  let dismissed = 0;
  const view2 = await draw(fake.value, preview, { ...cardProps, dismiss: async () => { dismissed++; } });
  const removeBtn = present(document.querySelector<HTMLElement>('[aria-label="Remove preview for everyone"]'));
  await act(async () => { removeBtn.click(); });
  assert.equal(dismissed, 1);
  await view2.close();
});

// Buzz's preview rail (1.0.16 and later; every card from the 1.0.20 previews): the small slot is a fixed box that clips
// what does not fit, so there the card is Buzz's own SmallCard (ctx.conversation.ui.SmallCard).
type SmallDrawn = Readonly<{ url: string; title: unknown; caption?: unknown; icon?: unknown; action?: React.ReactNode; dismiss?: () => Promise<void>; open(): boolean }>;
function smallCard() {
  const drawn: SmallDrawn[] = [];
  const SmallCard = (props: SmallDrawn) => { drawn.push(props); return React.createElement("div", { "data-small": "" }, props.action); };
  return { drawn, ui: { SmallCard } };
}

test("the merge request card asks for Buzz's small rail slot", async () => {
  const fake = fakeHost({ glab: "missing" });
  let rail: unknown;
  const view = await draw(fake.value, r => { rail = (preview(r) as Registered & { rail?: unknown }).rail; return preview(r); }, cardProps);
  assert.equal(rail, true);
  await view.close();
});

test("in Buzz's small slot the card is Buzz's SmallCard: the authenticated title with Review as its control", async () => {
  const fake = fakeHost({ glab: "missing" });
  const small = smallCard();
  let opens = 0;
  const view = await draw(fake.value, preview, { ...cardProps, size: "small", open: () => { opens++; return true; } }, saveToken, [MESSAGE], small.ui);
  const last = present(small.drawn.at(-1));
  const path = LINK.repo.split("/");
  assert.equal(last.url, URL_);
  assert.equal(small.drawn[0].title, path[0] + "/" + path.at(-1) + "!" + LINK.number);
  assert.equal(last.title, "Parse <b>dates</b> safely");
  assert.equal(last.caption, "Open · project!42 · author");
  assert.ok(last.icon, "GitLab's mark in the tile");
  assert.equal(last.open(), true);
  assert.equal(opens, 1);
  // The slot is narrow beside another card: the control reads Review, named Review changes in <reference> as before.
  assert.deepEqual(view.buttons(), ["Review"]);
  assert.equal(present(document.querySelector("button")).getAttribute("aria-label"), "Review changes in " + LINK.repo + "!" + LINK.number);
  assert.equal(document.querySelector(".el-review-preview"), null, "not Reviews' own card, which the slot would clip");
  await view.close();

  // Without a confirmed reader the card has no control, as the plain link card has none.
  const plain = smallCard();
  const view2 = await draw(fake.value, preview, { ...cardProps, size: "small" }, undefined, [MESSAGE], plain.ui);
  assert.ok(!present(plain.drawn.at(-1)).action);
  assert.deepEqual(view2.buttons(), []);
  await view2.close();

  // A GitHub pull request reads as owner/repo#n.
  const hub = smallCard();
  const view3 = await draw(fake.value, preview, { ...cardProps, url: "https://github.com/example/web/pull/7", size: "small" }, undefined, [MESSAGE], hub.ui);
  assert.equal(present(hub.drawn.at(-1)).title, "example/web#7");
  assert.equal(present(hub.drawn.at(-1)).caption, "GitHub pull request");
  await view3.close();
});

test("the small card's X is Buzz's: it calls Buzz's dismiss, or hides the card on this device where Buzz gives none", async () => {
  const fake = fakeHost({ glab: "missing" });
  const mine = smallCard();
  let dismissed = 0;
  const view = await draw(fake.value, preview, { ...cardProps, size: "small", dismiss: async () => { dismissed++; } }, undefined, [MESSAGE], mine.ui);
  await act(async () => { await present(present(mine.drawn.at(-1)).dismiss)(); });
  assert.equal(dismissed, 1);
  assert.ok(document.querySelector("[data-small]"), "Buzz rewrites the link; nothing is hidden here");
  await view.close();

  const theirs = smallCard();
  const view2 = await draw(fake.value, preview, { ...cardProps, size: "small" }, undefined, [MESSAGE], theirs.ui);
  await act(async () => { await present(present(theirs.drawn.at(-1)).dismiss)(); });
  assert.equal(document.querySelector("[data-small]"), null);
  assert.match(localStorage.getItem("enrichlayer.review.hidden-previews.v1") ?? "", /example-group\/sub\/project/);
  await view2.close();
});

test("a Buzz that gives a size but has no SmallCard keeps Reviews' own card", async () => {
  const fake = fakeHost({ glab: "missing" });
  const view = await draw(fake.value, preview, { ...cardProps, size: "small" });
  assert.ok(document.querySelector(".el-review-preview"));
  await view.close();
});

test("a sent GitLab pipeline shows the blocking stage and elapsed time without a review action", async () => {
  const url = "https://gitlab.com/example-group/sub/project/-/pipelines/3237760669";
  const base = "projects/example-group%2Fsub%2Fproject/pipelines/3237760669";
  const fake = fakeHost({ answers: { ...fixture.answers,
    [base]: { id: 3237760669, web_url: url, ref: "main", status: "failed", duration: 75 },
    [base + "/jobs?scope=failed&per_page=20"]: [
      { stage: "lint", status: "failed", allow_failure: true }, { stage: "build", status: "failed" },
    ],
  } });
  const small = smallCard();
  const view = await draw(fake.value, preview, { ...cardProps, url, size: "small" }, undefined, [MESSAGE], small.ui);
  const last = present(small.drawn.at(-1));
  assert.equal(last.title, "Failed · project #3237760669");
  assert.equal(last.caption, "Failed at build · 1m 15s · main");
  assert.equal(last.url, url);
  assert.ok(!last.action);
  await view.close();
});

test("a pipeline response for another destination never replaces the initial card", async () => {
  const url = "https://gitlab.com/example-group/sub/project/-/pipelines/123";
  const fake = fakeHost({ answers: { ...fixture.answers,
    "projects/example-group%2Fsub%2Fproject/pipelines/123": { id: 123, web_url: URL_, ref: "wrong", status: "success" },
  } });
  const small = smallCard();
  const view = await draw(fake.value, preview, { ...cardProps, url, size: "small" }, undefined, [MESSAGE], small.ui);
  assert.equal(present(small.drawn.at(-1)).title, "Pipeline #123");
  await view.close();
});
