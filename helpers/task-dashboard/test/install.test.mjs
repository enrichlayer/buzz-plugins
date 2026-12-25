import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const INSTALL = fileURLToPath(new URL("../install.sh", import.meta.url));
const PAIR = { CF_ACCESS_CLIENT_ID: "test-id", CF_ACCESS_CLIENT_SECRET: "test-secret", VAULT_ADDR: "https://vault.invalid" };

function install(t) {
  const home = mkdtempSync(join(tmpdir(), "task-dashboard-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const bin = join(home, "programs");
  mkdirSync(bin);
  writeFileSync(join(bin, "el-vault"), "#!/bin/sh\nexit 0\n");
  chmodSync(join(bin, "el-vault"), 0o755);
  const env = { HOME: home, PATH: [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":"), ...PAIR };
  const installed = spawnSync("sh", [INSTALL], { env, encoding: "utf8" });
  assert.equal(installed.status, 0, installed.stderr);
  return { home, bin, wrapper: join(home, ".local/bin/enrichlayer-buzz-dashboard") };
}

function tools(home) {
  const scripts = join(home, ".el-cli-main/claude/skills/dashboard-builder/scripts");
  mkdirSync(scripts, { recursive: true });
  writeFileSync(join(scripts, "buzz-port.mjs"), "");
  writeFileSync(join(scripts, "dashboard.mjs"), `
    import { readFileSync } from "node:fs";
    const { CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, VAULT_ADDR, PATH } = process.env;
    console.log(JSON.stringify({ args: process.argv.slice(2), input: readFileSync(0, "utf8"), PATH,
      pair: { CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, VAULT_ADDR } }));`);
}

test("the helper runs the dashboard port with Buzz's sign-in settings and a search path that has el-vault", (t) => {
  const { home, bin, wrapper } = install(t);
  tools(home);
  const run = spawnSync(wrapper, [], { env: { HOME: home, PATH: "/usr/bin:/bin", ...PAIR }, input: "{}\n", encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const seen = JSON.parse(run.stdout);
  assert.deepEqual(seen.args, ["buzz-port"]);
  assert.equal(seen.input, "{}\n");
  assert.deepEqual(seen.pair, PAIR);
  assert.ok(seen.PATH.split(":").includes(bin));
});

test("the installed file holds no sign-in value, and the helper refuses arguments", (t) => {
  const { home, wrapper } = install(t);
  tools(home);
  const text = readFileSync(wrapper, "utf8");
  for (const value of Object.values(PAIR)) assert.ok(!text.includes(value));
  assert.equal(spawnSync(wrapper, ["list"], { env: { HOME: home, PATH: "/usr/bin:/bin" } }).status, 2);
});

test("without a Tools version that has task dashboards, the helper says to update", (t) => {
  const { home, wrapper } = install(t);
  const run = spawnSync(wrapper, [], { env: { HOME: home, PATH: "/usr/bin:/bin" }, input: "{}\n", encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Update managed Tools/);
});
