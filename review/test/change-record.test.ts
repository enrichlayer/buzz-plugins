// The recorded review of a jj change (DEV-18844): Tools' verdict rule, the links that lead to a record, and what the
// Reviews page draws for each answer of the review helper.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act, type ComponentType } from "react";
import { host, present } from "./fakes.ts";
import { apply, changeRoute, currentChangeVerdict, isChangeRecord, isChangeSummary, pastedChange } from "./plugin.ts";

// react-dom looks for a document when it loads, to decide how it hears typing.
const boot = new JSDOM("<!doctype html><html><body></body></html>");
Object.assign(globalThis, { window: boot.window, document: boot.window.document });
const { createRoot } = await import("react-dom/client");

const VIEWER = "a".repeat(64);
const WORKSPACE = "b".repeat(64);
const CHANGE = "klmnopqrstuv".repeat(2);
const DIFF = "1".repeat(64);
const OLD_DIFF = "2".repeat(64);

type RecordParts = Parameters<typeof currentChangeVerdict>[0];
const base = {
  schemaVersion: 1, workspaceId: WORKSPACE, repo: { host: "gitlab", fullpath: "vertical-int/tools" },
  change: { changeId: CHANGE, commitId: "c".repeat(40), parentCommitId: "d".repeat(40), issueId: "DEV-1", bookmark: "feature/x", title: "DEV-1: Fix the parser" },
  commits: ["c".repeat(40)], updatedAt: "2026-12-24T10:00:00.000Z", verdictSource: "reviewed", authorDecision: null,
  diffIdentity: { diffHash: DIFF, hunks: [{ path: "src/a.ts", hunkEpoch: "e".repeat(64) }, { path: "src/b.ts", hunkEpoch: "f".repeat(64) }] },
  checks: { status: "failed", tests: "none", diffHash: DIFF, commitId: "c".repeat(40), at: "2026-12-24T09:00:00.000Z", reason: "One package failed.", packages: [
    { name: "@el/empty", checks: [] },
    { name: "@el/good", checks: [{ kind: "lint", ok: true, cached: true, durationMs: 1.6 }] },
    { name: "@el/bad", checks: [{ kind: "typecheck", ok: false, cached: false, durationMs: 1200, failure: "TS2322 in a.ts" }] }] },
  review: { at: "2026-12-24T09:30:00.000Z", body: "## Review\nVerbatim *text*", scope: "delta", deltaHunks: [`src/b.ts:${"f".repeat(64)}`], diffHash: DIFF, verdict: "changes-requested", reviewer: { provider: "claude", model: "opus" } },
  findings: [
    { severity: "nit", disposition: "fixed", text: "Was `wrong`", fingerprint: "0011223344556677" },
    { severity: "blocker", disposition: "open", text: "Breaks on empty input", fingerprint: "8899aabbccddeeff" }],
};
// Each test's variant of the record has the fields the rule reads; the cast is this fixture's only one.
const record = (parts: object = {}): RecordParts => ({ ...base, ...parts }) as RecordParts;
const decision = { at: "2026-12-24T11:00:00.000Z", by: "yury", reason: "Known", diffHash: DIFF };
const nits = base.findings.map((finding) => ({ ...finding, severity: "nit" }));

test("a verdict covers only the diff it reviewed, and an author's decision only the diff it names", () => {
  assert.equal(currentChangeVerdict(record()), "changes-requested");
  assert.equal(currentChangeVerdict(record({ review: { ...base.review, verdict: "approve" } })), "approve");
  assert.equal(currentChangeVerdict(record({ review: null })), null);
  assert.equal(currentChangeVerdict(record({ review: { ...base.review, verdict: "approve", diffHash: OLD_DIFF } })), null);
  assert.equal(currentChangeVerdict(record({ authorDecision: decision, findings: nits })), "approve");
  assert.equal(currentChangeVerdict(record({ authorDecision: decision })), "changes-requested", "an open blocker stays");
  assert.equal(currentChangeVerdict(record({ authorDecision: { ...decision, diffHash: OLD_DIFF }, findings: nits })), "changes-requested");
  assert.equal(currentChangeVerdict(record({ authorDecision: decision, findings: nits, review: { ...base.review, diffHash: OLD_DIFF } })), null, "no decision without a current review");
});

test("a record in another form is refused whole", () => {
  assert.equal(isChangeRecord(base), true);
  for (const wrong of [null, [], { ...base, schemaVersion: 2 }, { ...base, workspaceId: "x" }, { ...base, change: { ...base.change, changeId: "abc" } },
    { ...base, review: { ...base.review, verdict: "maybe" } }, { ...base, findings: [{ severity: "nit", disposition: "open" }] },
    { ...base, checks: { ...base.checks, packages: [{ name: "x", checks: [{ kind: "lint" }] }] } }, { ...base, authorDecision: { by: "yury" } }])
    assert.equal(isChangeRecord(wrong), false, JSON.stringify(wrong)?.slice(0, 80));
  assert.equal(isChangeSummary({ ...base, checks: null, review: null, findings: [] }), true);
});

test("a route or a pasted link names a workspace, a change in it, or a change alone", () => {
  assert.deepEqual(changeRoute({ workspace: WORKSPACE, change: CHANGE }), { workspace: WORKSPACE, change: CHANGE });
  assert.deepEqual(changeRoute({ workspace: WORKSPACE }), { workspace: WORKSPACE });
  assert.deepEqual(changeRoute({ change: CHANGE }), { change: CHANGE });
  for (const wrong of [null, {}, { workspace: "../x" }, { workspace: WORKSPACE, change: "../x" }, { workspace: "x", change: CHANGE }, { change: "abc" }]) assert.equal(changeRoute(wrong), null);
  const page = "https://cp.enrichlayer.com/control-panel/workbench/changes/";
  assert.deepEqual(pastedChange(` ${page}${WORKSPACE}/${CHANGE}/ `), { workspace: WORKSPACE, change: CHANGE });
  assert.deepEqual(pastedChange(`${page}${CHANGE}`), { change: CHANGE }, "the change ledger's links name no workspace");
  assert.deepEqual(pastedChange(`${WORKSPACE}/${CHANGE}`), { workspace: WORKSPACE, change: CHANGE });
  assert.deepEqual(pastedChange(WORKSPACE), { workspace: WORKSPACE });
  for (const wrong of ["", "hello", "https://cp.enrichlayer.com/other/" + CHANGE, `${WORKSPACE}/${CHANGE}/x`]) assert.equal(pastedChange(wrong), null);
});

/** The page, as apply registers it. */
type Page = Readonly<{ id: string; route: Readonly<{ validate(params: unknown): boolean }>; component: ComponentType<{ navigation?: object }> }>;
type SpawnOptions = Readonly<{ onStdout(text: string): void }>;
/** What the fake helper answers a request with; a function so a test can change its mind. */
type Answer = (request: Readonly<Record<string, unknown>>) => object | "missing";

async function open(params: object, answer: Answer | null) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://example.invalid/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  const requests: Readonly<Record<string, unknown>>[] = [];
  const channels = { status: "ready", channels: [] };
  const connection = { status: "ready", generation: 1, session: { viewer: VIEWER, scope: "demo", channels: { list: () => channels, subscribeList: () => () => {}, ensureList() {} },
    outbox: { supports: () => true }, readRemote: async () => [] } };
  const spawn = async (id: string, options: SpawnOptions) => {
    if (answer?.({ probe: id }) === "missing") throw new Error("No such process");
    // Resolved by the request's end below.
    let end = (_code: number) => {};
    const exited = new Promise<number>((resolve) => { end = resolve; });
    return { exited, kill: async () => {}, write: async () => {}, end: async (input: string) => {
      // The plugin's request to the desktop helper, as JSON text.
      const request = JSON.parse(input || "{}") as Readonly<Record<string, unknown>>;
      requests.push(request);
      const result = present(answer)(request);
      options.onStdout(JSON.stringify(result));
      end("error" in Object(result) ? 1 : 0);
    } };
  };
  const pages: Page[] = [];
  const nothing = { register: () => () => {}, registerMessage: () => () => {}, registerAccessory: () => () => {} };
  apply(host({ react: React, relay: { subscribe: () => () => {}, snapshot: () => connection }, host: answer ? { resolveDirectory: async (path: string) => path, spawn } : {},
    pages: { register: (page: Page) => { pages.push(page); return () => {}; } }, panels: nothing, navigation: {}, conversation: nothing }));
  const page = present(pages[0]);
  const root = createRoot(present(document.querySelector("main")));
  const settle = async () => { for (let i = 0; i < 6; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 5))); };
  await act(() => root.render(React.createElement(page.component, { navigation: { target: { version: 1, route: { params } } } })));
  await settle();
  const main = present(document.querySelector("main"));
  return {
    page, requests, main,
    text: () => main.textContent ?? "",
    click: async (label: string) => {
      const found = present([...main.querySelectorAll<HTMLElement>("a, button, summary")].find((node) => node.textContent === label));
      await act(() => { found.click(); });
      await settle();
    },
    submit: async (value: string) => {
      const input = present(main.querySelector("input"));
      await act(() => {
        Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")?.set?.call(input, value);
        input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
      });
      await act(() => { present(input.form).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })); });
      await settle();
    },
    close: async () => { await act(() => root.unmount()); dom.window.close(); },
  };
}
const answers = (value: object | null): Answer => ({ workspace, change }) => ({ workspace, change, record: value });

test("a record shows its verdict, findings with open ones first, checks and diff", async () => {
  const view = await open({ workspace: WORKSPACE, change: CHANGE }, answers(base));
  assert.equal(view.page.route.validate({ workspace: WORKSPACE, change: CHANGE }), true);
  assert.deepEqual(view.requests, [{ action: "change", workspace: WORKSPACE, change: CHANGE, viewer: VIEWER }]);
  assert.equal(document.activeElement?.textContent, base.change.title, "the title takes focus");
  const text = view.text();
  for (const part of ["Changes requested", "Covers the current diff", "Reviewed by claude · opus. Scope: amended hunks only.", "1 open of 2", "Open · blocker", "One package failed.",
    "Lint and typecheck only.", "typecheck: failed, ran, 1200 ms", "TS2322 in a.ts", "1 package passed, 1 without checks", "2 hunks in 2 files", "Hunks, 1 changed since the previous review", DIFF, "feature/x", "vertical-int/tools"]) assert.ok(text.includes(part), part);
  assert.ok(text.indexOf("Breaks on empty input") < text.indexOf("Was wrong"));
  assert.equal(view.main.querySelector<HTMLAnchorElement>("a[href$='/issue/DEV-1']")?.textContent, "DEV-1");
  await view.close();
});

test("a verdict on an older diff is marked as not covering the current one", async () => {
  const view = await open({ workspace: WORKSPACE, change: CHANGE }, answers({ ...base, review: { ...base.review, verdict: "approve", diffHash: OLD_DIFF }, checks: { ...base.checks, status: "passed", diffHash: OLD_DIFF } }));
  const text = view.text();
  assert.ok(text.includes("Stale: diff changed since review"));
  assert.ok(text.includes("The last review approved an older diff, 222222222222. It does not cover the current diff, 111111111111."));
  assert.ok(text.includes("Stale: diff changed"));
  assert.ok(!text.includes("Approved"));
  await view.close();
});

test("a change without a record says so, and one whose workspace is unknown asks for it", async () => {
  const none = await open({ workspace: WORKSPACE, change: CHANGE }, answers(null));
  assert.ok(none.text().includes("No review is recorded for this change"));
  await none.close();
  const unknown = await open({ change: CHANGE }, answers(base));
  assert.ok(unknown.text().includes("This link doesn't say which workspace the change is in"));
  assert.deepEqual(unknown.requests, [], "nothing is asked without a workspace");
  await unknown.submit("nonsense");
  assert.ok(present(unknown.main.querySelector("[role=alert]")).textContent?.includes("no workspace ID"));
  await unknown.submit(WORKSPACE);
  assert.ok(unknown.text().includes(base.change.title));
  await unknown.close();
});

test("each reason a record cannot be read has its own words", async () => {
  const cases: readonly (readonly [Answer | null, string])[] = [
    [null, "Open this in Buzz desktop"], [() => "missing", "The review helper isn't installed"], [() => ({ error: "Unsupported action." }), "The review helper needs an update"],
    [() => ({ error: "x", code: "credentials" }), "Sign in to Vault"], [() => ({ error: "x", code: "unreachable" }), "The review service can't be reached"],
    [() => ({ error: "x", code: "forbidden" }), "You don't have access"], [answers({ schemaVersion: 9 }), "The answer couldn't be read"],
  ];
  for (const [answer, words] of cases) {
    const view = await open({ workspace: WORKSPACE, change: CHANGE }, answer);
    assert.ok(view.text().includes(words), `${words}: ${view.text()}`);
    await view.close();
  }
});

test("a failed refresh keeps what was read, dated", async () => {
  let up = true;
  const view = await open({ workspace: WORKSPACE, change: CHANGE }, (request) => up ? answers(base)(request) : { error: "x", code: "unreachable" });
  up = false;
  await view.click("Refresh");
  assert.ok(view.text().includes("Not refreshed: the review service can't be reached"));
  assert.ok(view.text().includes("Breaks on empty input"));
  await view.close();
});

test("the workspace list opens a change and returns to its row", async () => {
  const other = { ...base, change: { ...base.change, changeId: "zyxwvutsrqpo", title: "Newer change" }, review: null, checks: null, findings: [], updatedAt: "2026-12-25T10:00:00.000Z" };
  const view = await open({ workspace: WORKSPACE }, (request) => request.action === "changes" ? { workspace: WORKSPACE, changes: [base, other, { odd: true }] } : answers(base)(request));
  const text = view.text();
  assert.ok(text.indexOf("Newer change") < text.indexOf(base.change.title), "newest first");
  for (const part of ["2 changes", "1 open of 2 findings", "Not reviewed", "Checks: not run", "1 record not shown"]) assert.ok(text.includes(part), part);
  await view.click(base.change.title);
  assert.ok(view.text().includes("Breaks on empty input"));
  await view.click("‹ Changes in this workspace");
  assert.equal(document.activeElement?.getAttribute("data-change"), CHANGE);
  await view.click("‹ Reviews");
  assert.ok(view.text().includes("Open a change record"));
  await view.close();
});

test("a workspace without records says so", async () => {
  const view = await open({ workspace: WORKSPACE }, () => ({ workspace: WORKSPACE, changes: [] }));
  assert.ok(view.text().includes("No change has been reviewed in this workspace yet"));
  await view.close();
});
