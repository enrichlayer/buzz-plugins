import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { provider } from "../bridge.mjs";
import { changeRecords, serviceAccess } from "../change-records.mjs";

const viewer = "a".repeat(64);
const workspace = "b".repeat(64);
const change = "k".repeat(32);
const token = "secret-token-value";
const record = { schemaVersion: 1, workspaceId: workspace, change: { changeId: change, title: "Fix" }, repo: { fullpath: "o/r" }, updatedAt: "2026-12-24T00:00:00Z",
  verdictSource: "reviewed", diffIdentity: { diffHash: "d1", hunks: [{ path: "a", hunkEpoch: "e" }] }, commits: [],
  checks: { status: "passed", diffHash: "d1", at: "x", packages: [{ name: "p", checks: [] }] },
  review: { diffHash: "d1", verdict: "approve", body: "long text" }, findings: [{ severity: "nit", disposition: "open", text: "t" }] };
const access = async () => ({ base: "https://service.example", token });
const answers = (status, body, seen = []) => ({ access, fetchImpl: async (url, init) => {
  seen.push([url, init]);
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
} });
const code = expected => error => { assert.equal(error.code, expected); assert.ok(!error.message.includes(token)); return true; };

test("one record is read with one GET that follows no redirect", async () => {
  const seen = [];
  assert.deepEqual(await changeRecords({ action: "change", workspace, change }, answers(200, record, seen)), { workspace, change, record });
  const [[url, init]] = seen;
  assert.equal(seen.length, 1);
  assert.equal(url, `https://service.example/control-panel/api/workbench/changes/${workspace}/${change}`);
  assert.deepEqual([init.method, init.redirect, init.body, init.headers.authorization], ["GET", "manual", undefined, "Bearer " + token]);
});

test("a workspace's records come without the parts its list does not show", async () => {
  const { changes } = await changeRecords({ action: "changes", workspace }, answers(200, { workspaceId: workspace, changes: [record] }));
  assert.equal(changes.length, 1);
  assert.deepEqual(changes[0].review, { diffHash: "d1", verdict: "approve" });
  assert.deepEqual(changes[0].findings, [{ severity: "nit", disposition: "open" }]);
  assert.deepEqual([changes[0].checks, changes[0].diffIdentity], [{ status: "passed", diffHash: "d1" }, { diffHash: "d1" }]);
});

test("ids that are not a workspace and a change are refused before any access is resolved", async () => {
  const options = { access: () => assert.fail("access"), fetchImpl: () => assert.fail("fetch") };
  for (const request of [{ workspace: "../x", change }, { workspace, change: "../../dashboards" }, { workspace, change: change + "?a=1" }, { workspace }, { change }, { workspace: [workspace], change }]) {
    await assert.rejects(changeRecords({ action: "change", ...request }, options), code("request"));
  }
  await assert.rejects(changeRecords({ action: "changes", workspace: workspace.toUpperCase() }, options), code("request"));
});

test("only the service's own not-found answer means that nothing is recorded", async () => {
  const one = { action: "change", workspace, change };
  assert.deepEqual(await changeRecords(one, answers(404, { error: "not-found" })), { workspace, change, record: null });
  await assert.rejects(changeRecords(one, answers(404, "Not found")), code("unreachable"));
  await assert.rejects(changeRecords(one, answers(503, "down " + token)), code("unreachable"));
  await assert.rejects(changeRecords(one, answers(302, "")), code("forbidden"));
  await assert.rejects(changeRecords(one, answers(401, "")), code("forbidden"));
  await assert.rejects(changeRecords(one, answers(200, "<html>")), code("unexpected"));
  await assert.rejects(changeRecords(one, answers(200, { ...record, workspaceId: "c".repeat(64) })), code("unexpected"));
  await assert.rejects(changeRecords(one, { access, fetchImpl: async () => { throw new Error("connect " + token); } }), code("unreachable"));
});

test("access comes whole from the environment or whole from Vault, over HTTPS", async () => {
  const env = { EL_VE_SANDBOX_BRIDGE_URL: "https://service.example//", EL_VE_SANDBOX_BRIDGE_TOKEN: token };
  assert.deepEqual(await serviceAccess(env, () => assert.fail("vault")), { base: "https://service.example", token });
  await assert.rejects(serviceAccess({ EL_VE_SANDBOX_BRIDGE_URL: "https://service.example" }, () => assert.fail("vault")), code("credentials"));
  assert.deepEqual(await serviceAccess({}, async name => name.endsWith("URL") ? "https://service.example" : token), { base: "https://service.example", token });
  await assert.rejects(serviceAccess({ ...env, EL_VE_SANDBOX_BRIDGE_URL: "http://service.example" }), code("credentials"));
});

test("records are read only for the Buzz identity linked on this computer", async () => {
  await assert.rejects(provider({ action: "change", workspace, change, viewer: "c".repeat(64) }, { viewer }, { access: () => assert.fail("access") }), code("identity"));
  assert.equal((await provider({ action: "change", workspace, change, viewer }, { viewer }, answers(200, record))).record.change.title, "Fix");
});

test("the program answers over stdin, leaves no lock, and gives every record failure a code", async t => {
  const home = await mkdtemp(join(tmpdir(), "change-records-"));
  const requests = [];
  const server = createServer((request, response) => {
    requests.push([request.method, request.url, request.headers.authorization]);
    response.end(JSON.stringify(record));
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => { server.close(); await rm(home, { recursive: true, force: true }); });
  const run = request => new Promise(resolve => {
    const child = execFile(process.execPath, [fileURLToPath(new URL("../bridge.mjs", import.meta.url))],
      { env: { PATH: process.env.PATH, HOME: home, EL_VE_SANDBOX_BRIDGE_URL: "http://127.0.0.1:" + server.address().port, EL_VE_SANDBOX_BRIDGE_TOKEN: token } },
      (error, stdout, stderr) => resolve({ failed: !!error, output: stdout + stderr, answer: JSON.parse(stdout) }));
    child.stdin.end(JSON.stringify(request));
  });
  const request = { action: "change", workspace, change, viewer };
  const before = await run(request);
  assert.deepEqual([before.failed, before.answer.code], [true, "setup"]);
  const config = join(home, ".config", "enrichlayer");
  await mkdir(config, { recursive: true });
  await writeFile(join(config, "review-provider.json"), JSON.stringify({ viewer }));
  const { failed, answer, output } = await run(request);
  assert.deepEqual([failed, answer], [false, { workspace, change, record }]);
  assert.ok(!output.includes(token));
  assert.deepEqual(requests, [["GET", `/control-panel/api/workbench/changes/${workspace}/${change}`, "Bearer " + token]]);
  assert.deepEqual(await readdir(config), ["review-provider.json"]);
});
