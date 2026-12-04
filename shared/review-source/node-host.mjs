// Test and probe support only: the part of stock Buzz's `ctx.host` that
// shared/review-source uses, backed by real processes. Never embedded in a plugin.
import { spawn } from "node:child_process";
import { mkdir, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const expand = (path) => (path === "~" || path.startsWith("~/") ? join(homedir(), path.slice(1)) : path);

/** `calls` records every spawn as `{ id, args, env }` so a test can prove where a token went. */
export function nodeHost({ programs = { git: "git" }, calls = [] } = {}) {
  return {
    calls,
    async resolveDirectory(path, { create = true } = {}) {
      const absolute = expand(path);
      if (create) await mkdir(absolute, { recursive: true });
      if (!(await stat(absolute)).isDirectory()) throw new Error("Not a directory");
      return realpath(absolute);
    },
    async spawn(id, options = {}) {
      const program = programs[id];
      if (!program) throw new Error(`Process ${id} is not declared`);
      const { args = [], cwd, env = {}, onStdout, onStderr } = options;
      calls.push({ id, args: [...args], env: { ...env } });
      const merged = { ...process.env };
      for (const [name, value] of Object.entries(env)) {
        if (value === null) delete merged[name];
        else merged[name] = value;
      }
      const directory = cwd ? expand(cwd) : undefined;
      if (directory) await mkdir(directory, { recursive: true });
      const child = spawn(program, args, { cwd: directory, env: merged, stdio: ["pipe", "pipe", "pipe"] });
      child.stdout.setEncoding("utf8").on("data", (chunk) => onStdout?.(chunk));
      child.stderr.setEncoding("utf8").on("data", (chunk) => onStderr?.(chunk));
      child.stdin.on("error", () => undefined);
      const exited = new Promise((resolve, reject) => {
        child.on("error", reject);
        child.on("close", (code) => resolve(code));
      });
      return {
        async end(data) {
          child.stdin.end(data ?? "");
        },
        async kill() {
          child.kill("SIGKILL");
        },
        exited,
      };
    },
  };
}
