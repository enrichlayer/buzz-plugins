// The agent-work helper: what it accepts, the exact commands it runs (through fake el-git, el-claude, Rex and git), what
// it refuses, and what it leaves out of its output. Nothing here starts a workspace, a session or a real tab.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BadRequest, appChoices, commandReason, defaultPorts, handle, MAX_PER_HOLDER, MAX_ROWS, OPERATIONS, parseRequest, previewUrl, Refusal, safeText } from "../agent-work.mjs";

const HELPER = fileURLToPath(new URL("../agent-work.mjs", import.meta.url));
const INSTALL = fileURLToPath(new URL("../install.sh", import.meta.url));
const id = (character) => character.repeat(64);
const block = (character) => `block:${character.repeat(8)}-aaaa-aaaa-aaaa-${character.repeat(12)}`;
const SESSION = "session:11111111-1111-1111-1111-111111111111";
const WINDOW = "window:22222222-2222-2222-2222-222222222222";
const workspace = (fields) => ({ kind: "workspace", workspaceId: id("a"), alias: "ws-aaaaaaaaaaaa", issueId: "DEV-1", branch: "feature/DEV-1", owner: "person:1", state: "active", liveness: "live", lease: "factory-session-private@r1", operatorEmail: "someone@example.test", ...fields });
const json = (value, code = 0) => ({ code, stdout: JSON.stringify(value), stderr: "" });

/** A repositories root, tab ledger and profiles in a folder of their own, and a fake `run` that answers by program. */
function world(t, answers = {}) {
  const folder = mkdtempSync(join(tmpdir(), "agent-work-test-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const [root, ledger, profiles] = ["repositories", "ledger", "profiles"].map((name) => join(folder, name));
  for (const path of [root, ledger, join(profiles, "team")]) mkdirSync(path, { recursive: true });
  const calls = [], progress = [];
  const origins = { tools: "https://gitlab.com/vertical-int/tools.git", personal: "git@github.com:someone/diary.git", ...answers.origins };
  const ports = {
    root, ledger, profiles, platform: "darwin", uid: 501, now: () => Date.UTC(2026, 11, 25), progress: (text) => progress.push(text),
    async run(program, args, options = {}) {
      calls.push([program, ...args]);
      if (program === "git") { const url = origins[args[1].split("/").pop()]; return url ? { code: 0, stdout: `${url}\n`, stderr: "" } : { code: 128, stdout: "", stderr: "not a repository" }; }
      const answer = answers[program]?.(args, options);
      if (!answer) throw new Error(`unexpected ${program} ${args.join(" ")}`);
      return answer;
    },
    async attachDetached(args) { calls.push(["el-git (detached)", ...args]); return { session_id: SESSION, label: "factory-dev-1" }; },
  };
  const ran = (program) => calls.filter((call) => call[0] === program).map((call) => call.slice(1));
  const record = (name, value) => writeFileSync(join(ledger, `${name}.json`), JSON.stringify(value));
  return { ports, calls, ran, progress, record, root, folder, ask: (request) => handle(JSON.stringify(request), ports) };
}
const tabRecord = (tab, cwd, extra = {}) => ({ schemaVersion: 1, block: tab, sessionLabel: "private label", session: { harness: "claude", profile: "team", sessionId: `s-${tab.slice(6, 14)}`, cwd }, mark: null, sent: ["private text"], ...extra });

test("Requests: only the listed operations, each with exactly its fields", () => {
  assert.deepEqual(Object.keys(OPERATIONS), ["workspaces", "preview", "serve", "attach", "start", "sessions", "focus", "open"]);
  const refused = [
    "", "null", "[]", "not json", '{"op":"run","command":"ls"}', '{"op":"constructor"}', '{"op":"__proto__"}',
    '{"op":"workspaces","checkout":"tools"}', '{"op":"workspaces","checkout":"../tools","everyone":false}', '{"op":"workspaces","checkout":"tools","everyone":"yes"}',
    '{"op":"start","checkout":"tools","issue":"DEV-1; ls"}', '{"op":"start","checkout":"tools","issue":"--branch"}', '{"op":"start","checkout":"tools","issue":"DEV-1","branch":"x"}',
    '{"op":"attach","checkout":"tools","workspace":"ws-abc","agent":"claude"}', JSON.stringify({ op: "attach", checkout: "tools", workspace: `${id("a")}\n`, agent: "claude" }),
    JSON.stringify({ op: "attach", checkout: "tools", workspace: id("a"), agent: "--no-connect" }), JSON.stringify({ op: "attach", checkout: "tools", workspace: id("a") }),
    '{"op":"focus","tab":"left"}', '{"op":"sessions","folders":["relative"]}', '{"op":"sessions","folders":["/a\\u0000b"]}', JSON.stringify({ op: "sessions", folders: Array(201).fill("/a") }),
    '{"op":"open","repository":"personal","label":"a","profile":null,"brief":"x"}', '{"op":"open","repository":"tools","label":"--dry-run","profile":null,"brief":"x"}',
    '{"op":"open","repository":"tools","label":"a","profile":"--root","brief":"x"}', '{"op":"open","repository":"tools","label":"a","profile":null,"brief":"  "}',
  ];
  for (const text of refused) assert.throws(() => parseRequest(text), BadRequest, text);
  assert.deepEqual(parseRequest('{"op":"start","checkout":"tools","issue":"DEV-1"}'), { op: "start", checkout: "tools", issue: "DEV-1" });
});

test("Text for Buzz has no tokens, credential paths or terminal codes, and keeps branches and ordinary words", () => {
  assert.equal(safeText("\u001b[31mfailed\u001b[0m https://user:pw@gitlab.com/x glpat-abcdefghijkl hvs.CAESIabcdef"), "failed https://***@gitlab.com/x [redacted] [redacted]");
  assert.equal(safeText("read /Users/me/.claude-profiles/a/.credentials.json and ~/.vault-token"), "read [credential path] and [credential path]");
  assert.equal(safeText("Authorization: Bearer abcdefghijklmnop token=abcdefghijklmnop"), "Authorization: Bearer [redacted] token=[redacted]");
  for (const plain of ["fix/PYT-359-token-route-membership", "token authentication failed", "https://linear.app/verticalint/issue/DEV-1/token-refresh"]) assert.equal(safeText(plain), plain);
  assert.equal(commandReason({ stdout: '{"data":{"detail":"no open workspace"}}', stderr: "warning" }, "x"), "no open workspace");
  assert.equal(commandReason({ stdout: '{"error":"--label is taken"}' }, "x"), "--label is taken");
  assert.equal(commandReason({ stdout: "", stderr: "" }, "fallback"), "fallback");
});

test("workspaces: live first, then the latest change; bounded, with totals, and no lease or email", async (t) => {
  const many = Array.from({ length: MAX_ROWS + 5 }, (_, index) => workspace({ workspaceId: index.toString(16).padStart(64, "0"), liveness: "stale" }));
  const { ask, ran, root } = world(t, { "el-git": () => json({ data: { sessions: [...many, workspace(), { kind: "host" }] } }) });
  mkdirSync(join(root, "tools", ".tmp", "factory-workspaces"), { recursive: true });
  writeFileSync(join(root, "tools", ".tmp", "factory-workspaces", `${id("a")}.json`), JSON.stringify({ repo: "vertical-int/tools", updatedAt: "2026-12-24T00:00:00.000Z", writer: "private" }));
  const result = await ask({ op: "workspaces", checkout: "tools", everyone: false });
  assert.deepEqual(ran("el-git"), [["factory", "workspace", "sessions", "--liveness", "--json"]]);
  assert.deepEqual([result.total, result.live, result.rows.length, result.you], [MAX_ROWS + 6, 1, MAX_ROWS, "person:1"]);
  assert.deepEqual(result.rows[0], { id: id("a"), alias: "ws-aaaaaaaaaaaa", issue: "DEV-1", branch: "feature/DEV-1", owner: "person:1", state: "active", live: true, repository: "vertical-int/tools", updatedAt: "2026-12-24T00:00:00.000Z" });
  assert.doesNotMatch(JSON.stringify(result), /factory-session|example\.test|private/);
  const everyone = await ask({ op: "workspaces", checkout: "tools", everyone: true });
  assert.ok(!("you" in everyone));
  assert.deepEqual([everyone.total, everyone.rows.length], [MAX_ROWS + 6, MAX_PER_HOLDER], "one holder's workspaces are bounded");
  assert.deepEqual(ran("el-git")[1], ["factory", "workspace", "sessions", "--all", "--liveness", "--json"]);
});

test("workspaces: a failed list and a missing checkout give the reason", async (t) => {
  const { ask } = world(t, { "el-git": () => ({ code: 1, stdout: '{"error":"the lease service did not answer"}', stderr: "" }) });
  await assert.rejects(ask({ op: "workspaces", checkout: "tools", everyone: false }), { constructor: Refusal, message: "the lease service did not answer" });
  await assert.rejects(ask({ op: "workspaces", checkout: "el-lander", everyone: false }), /no Enrich Layer checkout of el-lander/);
});

test("attach and serve: a workspace someone else holds is named and never touched", async (t) => {
  const sessions = (args) => json({ data: { sessions: args.includes("--all") ? [workspace({ owner: "person:2" })] : [] } });
  const { ask, ran, calls } = world(t, { "el-git": sessions });
  for (const op of ["attach", "serve"]) await assert.rejects(ask({ op, checkout: "tools", workspace: id("a"), ...(op === "attach" ? { agent: "claude" } : {}) }), { message: "This workspace is held by person:2. It was left as it is." });
  assert.ok(ran("el-git").every((args) => args[2] === "sessions"));
  assert.ok(!calls.some((call) => call[0] === "el-git (detached)" || call[0] === "rex"));
});

test("attach: my workspace opens through el-git in a Rex tab, then Rex comes forward", async (t) => {
  const { ask, calls, ran } = world(t, { "el-git": () => json({ data: { sessions: [workspace()] } }), rex: () => json({ sessions: [] }), open: () => json({}) });
  assert.deepEqual(await ask({ op: "attach", checkout: "tools", workspace: id("a"), agent: "codex" }), { session: "factory-dev-1" });
  assert.deepEqual(ran("el-git (detached)"), [["factory", "workspace", "attach", "--workspace", id("a"), "--agent", "codex", "--ui", "tmux", "--client", "rex"]]);
  assert.deepEqual(calls.at(-1), ["open", "-b", "com.superlogical.rex"]);
});

test("attach, detached: resolves once its tab exists, and gives el-git's reason when it ends first", async (t) => {
  const { folder } = world(t);
  const bin = join(folder, "bin");
  mkdirSync(bin);
  const path = process.env.PATH;
  t.after(() => { process.env.PATH = path; });
  process.env.PATH = `${bin}:${path}`;
  const program = (body) => { writeFileSync(join(bin, "el-git"), `#!/bin/sh\n${body}\n`); chmodSync(join(bin, "el-git"), 0o755); };
  const progress = [];
  const { attachDetached } = defaultPorts();
  program('echo \'{"data":{"outcome":"refused","detail":"the running session uses herdr"}}\'; exit 1');
  await assert.rejects(attachDetached(["attach"], folder, async () => null, () => {}), { constructor: Refusal, message: "the running session uses herdr" });
  program(`echo $$ > ${join(folder, "pid")}; echo "staging the credential" >&2; exec sleep 60`);
  // Nothing says that the tab opened: it is there at the second look.
  let looks = 0;
  assert.deepEqual(await attachDetached(["attach"], folder, async () => (looks += 1) === 2 ? { label: "factory-dev-1" } : undefined, (line) => progress.push(line)), { label: "factory-dev-1" });
  assert.deepEqual(progress, ["staging the credential"]);
  const pid = Number(readFileSync(join(folder, "pid"), "utf8"));
  assert.ok(process.kill(pid, 0), "the attach keeps running after the tab opened");
  process.kill(pid);
});

test("preview: the verified address, or the layer that failed; serve needs el-git's served outcome", async (t) => {
  const url = "https://tools-a.wip.enrichlayer.com/";
  let answer = json({ data: { workspaceId: id("a"), ok: true, url } });
  const { ask, ran } = world(t, { "el-git": (args) => args[2] === "sessions" ? json({ data: { sessions: [workspace()] } }) : answer });
  assert.deepEqual(await ask({ op: "preview", checkout: "tools", workspace: id("a") }), { ready: true, url });
  answer = json({ data: { workspaceId: id("a"), ok: false, url, container: { outcome: "fail", detail: "the dev server did not answer" }, relay: { outcome: "not-run", detail: "x" } } }, 3);
  assert.deepEqual(await ask({ op: "preview", checkout: "tools", workspace: id("a") }), { ready: false, reason: "the dev server did not answer" });
  answer = json({ error: "no such workspace" }, 1);
  await assert.rejects(ask({ op: "preview", checkout: "tools", workspace: id("a") }), /no such workspace/);
  assert.deepEqual(ran("el-git").at(-1), ["factory", "workspace", "preview-check", "--workspace", id("a"), "--json"]);
  // The shapes el-git 2.27.49 answered with: the workspace's record in `data`, what came of the start in `meta`.
  const served = (meta, code = 0) => json({ data: { workspaceId: id("a"), state: "active" }, meta }, code);
  answer = served({ outcome: "served", detail: "preview verified", app: "marketing", preview: { url } });
  assert.deepEqual(await ask({ op: "serve", checkout: "tools", workspace: id("a") }), { ready: true, url });
  answer = served({ outcome: "unverified", detail: `preview NOT verified at ${url}: / shows 2 runtime error(s)`, preview: { url } }, 1);
  assert.deepEqual(await ask({ op: "serve", checkout: "tools", workspace: id("a") }), { ready: false, url, reason: "/ shows 2 runtime error(s)" });
  assert.deepEqual(ran("el-git").at(-1), ["factory", "workspace", "serve", "--workspace", id("a")]);
  answer = served({ outcome: "refused", detail: "serve will not guess among the repository's 2 apps; run it once with --app <marketing|control-panel>, and later serve", app: null }, 1);
  assert.deepEqual(await ask({ op: "serve", checkout: "tools", workspace: id("a") }), { ready: false, reason: "This repository has several apps. Choose the one to preview.", apps: ["marketing", "control-panel"] });
  await assert.rejects(ask({ op: "serve", checkout: "tools", workspace: id("a"), app: "marketing" }), /will not guess/);
  assert.deepEqual(ran("el-git").at(-1), ["factory", "workspace", "serve", "--workspace", id("a"), "--app", "marketing"]);
  answer = served({ outcome: "refused", detail: "the workspace is closed" }, 1);
  await assert.rejects(ask({ op: "serve", checkout: "tools", workspace: id("a") }), /the workspace is closed/);
  answer = json({ data: { workspaceId: id("a"), ok: true, url } });
  await ask({ op: "preview", checkout: "tools", workspace: id("a"), app: "marketing" });
  assert.deepEqual(ran("el-git").at(-1), ["factory", "workspace", "preview-check", "--workspace", id("a"), "--app", "marketing", "--json"]);
  for (const app of ["--output", "a b", "", null, 3]) await assert.rejects(ask({ op: "serve", checkout: "tools", workspace: id("a"), app }), BadRequest);
  assert.deepEqual(appChoices(null), []);
  for (const bad of ["http://a.enrichlayer.com", "https://enrichlayer.com.evil.test", "https://u:p@a.enrichlayer.com", "javascript:alert(1)", null]) assert.equal(previewUrl(bad), null);
});

test("start: the issue is el-git's one argument, its progress is passed on and its refusal is exact", async (t) => {
  let answer = json({ data: { outcome: "started", workspaceId: id("b"), detail: "workspace created" } });
  const { ask, ran, progress } = world(t, { "el-git": (_args, { onLine }) => { onLine("running setup"); return answer; } });
  assert.deepEqual(await ask({ op: "start", checkout: "tools", issue: "DEV-1" }), { issue: "DEV-1", workspace: id("b"), detail: "workspace created" });
  assert.deepEqual(ran("el-git"), [["factory", "workspace", "start", "DEV-1", "--no-register"]]);
  assert.deepEqual(progress, ["Starting a workspace for DEV-1", "running setup"]);
  answer = json({ data: { outcome: "refused", detail: "DEV-1 is claimed by person:2" } }, 1);
  await assert.rejects(ask({ op: "start", checkout: "tools", issue: "DEV-1" }), { message: "DEV-1 is claimed by person:2" });
});

test("sessions: open tabs of Enrich Layer folders only; personal, closed and unreadable ones do not appear", async (t) => {
  const open = [block("a"), block("b"), block("c"), block("d")];
  const { ask, record, root } = world(t, { rex: (args) => json({ results: JSON.parse(args[3]).queries.map((query) => open.includes(query) ? { query, status: "resolved", target: { kind: "block", session_id: SESSION, window_id: WINDOW } } : { query, status: "not_found" }) }) });
  record("a", tabRecord(block("a"), join(root, "tools")));
  record("b", tabRecord(block("b"), "/home/me/personal"));
  record("c", tabRecord(block("c"), "/home/me/gone"));
  record("d", tabRecord(block("d"), join(root, "tools"), { mark: { mark: "personal" } }));
  record("e", tabRecord(block("e"), join(root, "tools")));
  writeFileSync(join(root, "..", "ledger", "broken.json"), "{");
  const result = await ask({ op: "sessions", folders: [join(root, "tools"), "/home/me/personal", "/home/me/gone"] });
  assert.deepEqual(result.tabs, [{ sessionId: "s-aaaaaaaa", tab: block("a"), harness: "claude" }]);
  assert.deepEqual(Object.values(result.folders), [true, false, false]);
  assert.deepEqual([result.repositories, result.profiles, result.unavailable], [["tools"], ["team"], undefined]);
  assert.doesNotMatch(JSON.stringify(result), /private/);
});

test("sessions: Rex not answering is said, and the folders are still checked", async (t) => {
  const { ask, record, root } = world(t, { rex: () => ({ code: 1, stdout: "", stderr: "Error: server is not running" }) });
  record("a", tabRecord(block("a"), join(root, "tools")));
  const result = await ask({ op: "sessions", folders: [join(root, "tools")] });
  assert.deepEqual([result.tabs, result.unavailable, Object.values(result.folders)], [[], "Error: server is not running", [true]]);
});

test("focus: the tab, then the person's own Rex window; a closed or personal tab says so", async (t) => {
  let open = true;
  const clients = [{ client_id: "client:cli", info: { kind: "cli" }, connection_state: "connected", principal: { transport: "unix", uid: 501 } }, { client_id: "client:app", info: { kind: "app" }, connection_state: "connected", principal: { transport: "unix", uid: 501 } }, { client_id: "client:other", info: { kind: "app" }, connection_state: "connected", principal: { transport: "unix", uid: 502 } }];
  const { ask, record, ran, root } = world(t, { open: () => json({}), rex: (args) => args[0] === "api" ? json({ results: [open ? { query: block("a"), status: "resolved", target: { kind: "block", session_id: SESSION, window_id: WINDOW } } : { query: block("a"), status: "not_found" }] }) : args[0] === "client" ? json({ clients }) : json({}) });
  record("a", tabRecord(block("a"), join(root, "tools")));
  record("b", tabRecord(block("b"), "/home/me/personal"));
  assert.deepEqual(await ask({ op: "focus", tab: block("a") }), { focused: true });
  assert.deepEqual(ran("rex").slice(1), [["focus", "-s", SESSION, block("a")], ["client", "ls", "--json"], ["-C", "client:app", "do", "session.select", `session_id=${SESSION}`, `window_id=${WINDOW}`, "--json"]]);
  open = false;
  await assert.rejects(ask({ op: "focus", tab: block("a") }), /no open Rex tab/);
  for (const tab of [block("b"), block("f")]) await assert.rejects(ask({ op: "focus", tab }), /No Enrich Layer session is recorded/);
});

test("open: the brief follows -- so it cannot be an option; an exact refusal comes back", async (t) => {
  let answer = json({ data: { launched: true, sessionLabel: "dev-1", profile: "team", target: block("a") } });
  const { ask, ran, record, root } = world(t, { "el-claude": () => answer });
  record("a", tabRecord(block("a"), join(root, "tools")));
  const request = { op: "open", repository: "tools", label: "dev-1", profile: null, brief: "--dry-run $(touch x); `id`" };
  assert.deepEqual(await ask(request), { label: "dev-1", profile: "team", tab: block("a"), started: true });
  assert.deepEqual(ran("el-claude"), [["tabs", "open", "--label", "dev-1", "--cwd", join(root, "tools"), "--", request.brief]]);
  await ask({ ...request, profile: "team" });
  assert.deepEqual(ran("el-claude")[1].slice(6, 9), ["--profile", "team", "--"]);
  answer = json({ error: "A Rex session labelled 'dev-1' already exists. Route the work to it, or pass another --label." }, 1);
  await assert.rejects(ask(request), { message: "A Rex session labelled 'dev-1' already exists. Route the work to it, or pass another --label." });
});

test("open: a session counts as started once it records itself; a tab that closed first is a failure", async (t) => {
  let tabState = "open", reads = 0, waits = 0;
  const { ports, ask, record, ran, progress, root } = world(t, {
    "el-claude": () => json({ data: { launched: true, sessionLabel: "dev-1", profile: "team", target: block("a") } }),
    open: () => json({}),
    rex: (args) => {
      if (args[0] === "client") return json({ clients: [{ client_id: "client:app", info: { kind: "app" }, connection_state: "connected", principal: { transport: "unix", uid: 501 } }] });
      if (args[0] !== "api") return json({});
      reads += 1;
      if (tabState === "silent") return { code: 1, stdout: "", stderr: "Error: server is busy" };
      return json({ results: [tabState === "open" ? { query: block("a"), status: "resolved", target: { kind: "block", session_id: SESSION, window_id: WINDOW } } : { query: block("a"), status: "not_found" }] });
    },
  });
  const request = { op: "open", repository: "tools", label: "dev-1", profile: null, brief: "x" };
  ports.wait = async () => { waits += 1; };
  tabState = "closed";
  await assert.rejects(ask(request), /Claude exited before the session started\. Profile team may not trust this folder yet/);
  assert.equal(waits, 0);
  // Still at a question after every read: the tab is shown, and the answer says it has not started.
  tabState = "open";
  assert.equal((await ask(request)).started, false);
  assert.deepEqual(ran("rex").filter((args) => args[0] === "focus"), [["focus", "-s", SESSION, block("a")]]);
  // Rex not answering is not a closed tab, and not being able to show it is not a failed start.
  tabState = "silent";
  assert.equal((await ask(request)).started, false);
  assert.equal(progress.at(-1), "Error: server is busy");
  // It records itself during the second wait.
  tabState = "open"; reads = 0; waits = 0;
  ports.wait = async () => { waits += 1; if (waits === 2) record("a", tabRecord(block("a"), join(root, "tools"))); };
  assert.equal((await ask(request)).started, true);
  assert.deepEqual([waits, reads], [2, 2]);
});

test("The program: arguments and malformed requests exit 2 with nothing on stdout", () => {
  for (const [args, input] of [[["--help"], ""], [[], "{}"], [[], "x".repeat(70_000)]]) {
    const run = spawnSync(process.execPath, [HELPER, ...args], { input, encoding: "utf8" });
    assert.deepEqual([run.status, run.stdout], [2, ""]);
    assert.ok(run.stderr.trim());
  }
});

test("install.sh: a wrapper that takes no arguments, pins its programs and runs the copied script", (t) => {
  const { folder } = world(t);
  const bin = join(folder, "it's bin");
  mkdirSync(bin);
  for (const name of ["el-git", "el-claude", "rex"]) { writeFileSync(join(bin, name), "#!/bin/sh\n"); chmodSync(join(bin, name), 0o755); }
  const env = { ...process.env, HOME: folder, PATH: `${bin}:${process.env.PATH}`, ENRICHLAYER_REPOSITORIES: join(folder, "repositories") };
  delete env.XDG_DATA_HOME;
  const installed = spawnSync("sh", [INSTALL], { env, encoding: "utf8" });
  assert.equal(installed.status, 0, installed.stderr);
  const wrapper = join(folder, ".local", "bin", "enrichlayer-agent-work");
  assert.equal(spawnSync(wrapper, ["x"], { encoding: "utf8" }).status, 2);
  const run = spawnSync(wrapper, [], { input: '{"op":"nope"}', env: { HOME: folder }, encoding: "utf8" });
  assert.deepEqual([run.status, run.stderr], [2, "Unknown operation.\n"]);
  const missing = spawnSync("sh", [INSTALL], { env: { ...env, PATH: "/usr/bin:/bin" }, encoding: "utf8" });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /is required/);
});
