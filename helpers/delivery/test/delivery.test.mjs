// The enrichlayer-delivery helper: its own Python tests, and the whole program run with stand-ins for cloudflared and
// curl that record how they were called.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const python = execFileSync("python3", ["-c", "import sys; print(sys.executable)"], { encoding: "utf8" }).trim();
const TOKEN = "aaa.bbb.ccc";

function run(t, { cloudflared = `echo ${TOKEN}`, curl, request = { op: "summary" } }) {
  const dir = mkdtempSync(join(tmpdir(), "delivery-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const program = (name, body) => writeFileSync(join(dir, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  for (const name of ["cat", "sleep"]) symlinkSync(execFileSync("/bin/sh", ["-c", `command -v ${name}`], { encoding: "utf8" }).trim(), join(dir, name));
  if (cloudflared) program("cloudflared", cloudflared);
  program("curl", `echo "$@" > "${dir}/args"; cat > "${dir}/input"; ${curl}`);
  const started = Date.now();
  const { stdout } = spawnSync(python, ["-B", at("../enrichlayer-delivery")], { input: JSON.stringify(request), env: { PATH: dir }, encoding: "utf8" });
  return { reply: JSON.parse(stdout), stdout, ms: Date.now() - started, read: (name) => readFileSync(join(dir, name), "utf8") };
}

test("the request and reply rules", () => {
  execFileSync(python, ["-B", at("test_delivery.py")], { stdio: "pipe" });
});

test("the token reaches curl on its input only, and never the answer", (t) => {
  const { reply, stdout, read } = run(t, { curl: `printf '{"version":1,"title":"é"}\\n200'` });
  assert.deepEqual(reply, { ok: true, data: { version: 1, title: "é" } });
  assert.match(stdout, /é/, "not escaped, so no larger than what was sent");
  assert.equal(read("input"), `cf-access-token: ${TOKEN}`);
  assert.doesNotMatch(read("args") + stdout, new RegExp(TOKEN));
  assert.doesNotMatch(read("args"), /-L|--location|-X|--request|--data/);
});

test("half an emoji in a cut title doesn't lose the whole answer", (t) => {
  const { reply } = run(t, { curl: `printf '%s\\n200' '{"version":1,"title":"cut \\ud83d"}'` });
  assert.deepEqual(reply, { ok: true, data: { version: 1, title: "cut ?" } });
});

test("each failure has its own code", (t) => {
  const curl = "exit 6";
  assert.equal(run(t, { cloudflared: null, curl }).reply.error, "cloudflared");
  assert.equal(run(t, { cloudflared: "exit 1", curl }).reply.error, "signin");
  assert.equal(run(t, { curl }).reply.error, "unreachable");
  assert.equal(run(t, { curl: "exit 63" }).reply.error, "toolarge");
  assert.equal(run(t, { curl: "printf '\\n302'" }).reply.error, "signin");
});

// The 4 second budget itself is checked in test_delivery.py: a busy computer adds its own start-up time here.
test("a slow network is given up on, not waited for", (t) => {
  const { reply, ms } = run(t, { curl: "exec sleep 60" });
  assert.equal(reply.error, "unreachable");
  assert.ok(ms < 30_000, `answered after ${ms} ms`);
});
