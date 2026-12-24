#!/usr/bin/env node
// Operator's helper for Factory workspaces and agent sessions (DEV-18839, DEV-18840). It reads one JSON request on
// stdin and runs one of the operations in OPERATIONS below, each a fixed command of el-git, el-claude or Rex with its
// arguments passed as an array: nothing goes through a shell, and Buzz can neither name a program nor add an option.
//
// It writes JSON lines on stdout: {"progress": "..."} while a command works, then one {"result": {...}}. A refusal is
// the command's own reason on stderr (without tokens or credential paths) and exit code 1; a malformed request exits 2.
import { execFile, spawn } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";

/** The Enrich Layer checkouts this helper works in, by folder name under the repositories root; the first three are the
 * ones with Factory workspaces. */
export const FACTORY_CHECKOUTS = ["tools", "el-lander", "customer-support"];
export const REPOSITORIES = [...FACTORY_CHECKOUTS, "buzz-plugins", "el-buzz-plugins", "buzz", "infrastructure", "proxycurl-web", "endpoint-middleware", "el-linear", "mcp"];
/** Rows of a workspace list handed to Buzz: every live one, then the most recently changed. */
export const MAX_ROWS = 300;
/** Of one holder's workspaces when everyone's are listed, so that no one's crowd out the others'. */
export const MAX_PER_HOLDER = 60;
const MAX_REQUEST = 65_536;
const MAX_FOLDERS = 200;
const MAX_BRIEF = 8_000;
/** How often, and how far apart, a new session is looked for before its tab is shown to the person: about a minute. */
const START_READS = 30;
const START_READ_MS = 2_000;
const MAX_OUTPUT = 64 * 1024 * 1024;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const BLOCK_ID = new RegExp(`^block:${UUID}$`);
const WORKSPACE_ID = /^[0-9a-f]{64}$/;
const ISSUE = /^[A-Z][A-Z0-9]{0,9}-[1-9]\d{0,6}$/;
const LABEL = /^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/;
const PROFILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
/** The Enrich Layer origin check of Tools (isElOriginUrl, cli/deck-sources/src/inventory.ts), the same expression: a
 * session belongs to Enrich Layer when its folder's origin is one of these (DEV-16638). */
const EL_ORIGIN = /(?:gitlab|github)\.com[:/](?:vertical-int|enrichlayer)\//i;

/** Why an operation did not happen, for the person who asked. */
export class Refusal extends Error {}
/** A request this helper does not accept. */
export class BadRequest extends Error {}

const SECRETS = [
  [/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, "$1***@"],
  [/\b(?:glpat|glptt|gldt|ghp|gho|ghs|github_pat|hvs|hvb|hvr|sk-ant|xox[a-z]|lin_api|npm)[-_.][A-Za-z0-9._-]{6,}/g, "[redacted]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?/g, "[redacted]"],
  [/\b(bearer\s+|(?:token|secret|password|passwd|api[-_]?key)["']?\s*[:=]\s*["']?)[A-Za-z0-9+/_.=-]{12,}/gi, "$1[redacted]"],
  // An absolute path, not a branch such as fix/ABC-1-token-refresh or an address.
  [/(?<![\w.:/-])~?\/[^\s"'`]*(?:credential|secret|token|\.ssh\/|\.vault|\.netrc|auth\.json)[^\s"'`]*/gi, "[credential path]"],
];
/** Text safe to show: no terminal codes, tokens or credential paths, at most `limit` characters. */
export function safeText(value, limit = 3_000) {
  let text = String(value ?? "").replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "");
  for (const [pattern, replacement] of SECRETS) text = text.replace(pattern, replacement);
  return text.trim().slice(0, limit);
}

function parsed(text) { try { return JSON.parse(text); } catch { return null; } }
/** The reason a command gave: its JSON error or detail, else its output. */
export function commandReason({ stdout = "", stderr = "" }, fallback) {
  for (const text of [stdout, stderr]) {
    const value = parsed(text);
    const reason = value?.data?.detail ?? value?.meta?.detail ?? (typeof value?.error === "string" ? value.error : value?.error?.message);
    if (typeof reason === "string" && reason.trim()) return safeText(reason);
  }
  return safeText(stderr) || safeText(stdout) || fallback;
}

/** Runs one program with an argument array; resolves to its exit code and output, whatever the code. */
function runProgram(program, args, { cwd, onLine } = {}) {
  return new Promise((resolve, reject) => {
    const child = execFile(program, args, { cwd, env: childEnv(), maxBuffer: MAX_OUTPUT, encoding: "utf8" }, (error, stdout, stderr) => {
      running.delete(child);
      if (error && typeof error.code !== "number") {
        reject(new Refusal(error.code === "ENOENT" ? `${program} is not installed, or not where this helper looks for programs.` : safeText(`${program} stopped: ${error.message}`, 500)));
      } else resolve({ code: error ? error.code : 0, stdout, stderr });
    });
    running.add(child);
    child.stdin?.end();
    if (onLine) lines(child.stderr, onLine);
  });
}
/** This process's environment without the Rex pane it may have been started from, which Rex would act in. */
function childEnv() {
  const { REX_BLOCK: _block, REX_SESSION: _session, REX_CLIENT: _client, ...env } = process.env;
  return { ...env, NO_COLOR: "1" };
}
function lines(stream, onLine) {
  let rest = "";
  stream?.on("data", (chunk) => {
    const parts = (rest + chunk).split(/\r?\n/);
    rest = parts.pop() ?? "";
    for (const line of parts) if (safeText(line, 200)) onLine(safeText(line, 200));
  });
}
/** Commands running now, stopped when Buzz stops this helper. */
const running = new Set();

/** What the operations use, replaced in tests. */
export function defaultPorts(emit = () => {}) {
  const root = process.env.ENRICHLAYER_REPOSITORIES || join(homedir(), "git", "enrichlayer");
  return {
    root, run: runProgram, attachDetached, progress: (text) => emit({ progress: text }), now: () => Date.now(), wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)), platform: process.platform, uid: process.getuid?.(),
    ledger: process.env.EL_CLAUDE_TAB_LEDGER_DIR || join(process.env.XDG_STATE_HOME || join(homedir(), ".local", "state"), "el-claude", "tabs"),
    profiles: join(homedir(), ".claude-profiles"),
  };
}

// ---------------------------------------------------------------- requests

/** An app of a repository, as el-git names it. */
const APP = /^[a-z][a-z0-9-]*$/;
const isString = (value, limit) => typeof value === "string" && value.length <= limit && !value.includes("\0");
const FIELDS = {
  checkout: (value) => FACTORY_CHECKOUTS.includes(value),
  repository: (value) => REPOSITORIES.includes(value),
  everyone: (value) => typeof value === "boolean",
  workspace: (value) => isString(value, 64) && WORKSPACE_ID.test(value),
  issue: (value) => isString(value, 20) && ISSUE.test(value),
  folders: (value) => Array.isArray(value) && value.length <= MAX_FOLDERS && value.every((folder) => isString(folder, 1_024) && isAbsolute(folder)),
  tab: (value) => isString(value, 64) && BLOCK_ID.test(value),
  label: (value) => isString(value, 60) && LABEL.test(value),
  app: (value) => isString(value, 40) && APP.test(value),
  agent: (value) => value === "claude" || value === "codex",
  profile: (value) => value === null || (isString(value, 64) && PROFILE.test(value)),
  brief: (value) => isString(value, MAX_BRIEF) && value.trim().length > 0,
};
/** Each operation, the fields it needs and those it may also take: no others. */
export const OPERATIONS = {
  workspaces: { fields: ["checkout", "everyone"], run: listWorkspaces },
  preview: { fields: ["checkout", "workspace"], optional: ["app"], run: checkPreview },
  serve: { fields: ["checkout", "workspace"], optional: ["app"], run: servePreview },
  attach: { fields: ["checkout", "workspace", "agent"], run: attachWorkspace },
  start: { fields: ["checkout", "issue"], run: startWorkspace },
  sessions: { fields: ["folders"], run: listSessions },
  focus: { fields: ["tab"], run: focusTab },
  open: { fields: ["repository", "label", "profile", "brief"], run: openSession },
};
/** The request, checked: a known operation with exactly its fields, each valid. */
export function parseRequest(text) {
  const request = parsed(text);
  if (typeof request !== "object" || request === null || Array.isArray(request)) throw new BadRequest("The request must be one JSON object.");
  const { op, ...fields } = request;
  if (typeof op !== "string" || !Object.hasOwn(OPERATIONS, op)) throw new BadRequest("Unknown operation.");
  const { fields: wanted, optional = [] } = OPERATIONS[op];
  const unknown = Object.keys(fields).find((name) => !wanted.includes(name) && !optional.includes(name));
  if (unknown !== undefined) throw new BadRequest(`Operation ${op} does not take that field.`);
  for (const name of [...wanted, ...optional.filter((name) => Object.hasOwn(fields, name))]) if (!Object.hasOwn(fields, name) || !FIELDS[name](fields[name])) throw new BadRequest(`Operation ${op} needs a valid ${name}.`);
  return { op, ...fields };
}
export async function handle(text, ports) {
  const { op, ...fields } = parseRequest(text);
  return OPERATIONS[op].run(fields, ports);
}

// ---------------------------------------------------------------- the Enrich Layer boundary

/** Whether a folder's repository has an Enrich Layer origin; a folder whose origin cannot be read does not. */
async function isEnrichLayerFolder(folder, { run }) {
  try {
    const { code, stdout } = await run("git", ["-C", folder, "remote", "get-url", "origin"]);
    return code === 0 && EL_ORIGIN.test(stdout.trim());
  } catch { return false; }
}
async function checkFolders(folders, ports) {
  const verdicts = new Map();
  const waiting = [...new Set(folders)];
  const work = async () => { for (let folder = waiting.pop(); folder !== undefined; folder = waiting.pop()) verdicts.set(folder, await isEnrichLayerFolder(folder, ports)); };
  await Promise.all(Array.from({ length: 6 }, work));
  return verdicts;
}
async function checkoutFolder(name, ports) {
  const folder = join(ports.root, name);
  if (!await isEnrichLayerFolder(folder, ports)) throw new Refusal(`There is no Enrich Layer checkout of ${name} on this machine.`);
  return folder;
}

// ---------------------------------------------------------------- Factory workspaces

async function elGit(args, folder, ports, onLine) {
  const answer = await ports.run("el-git", ["factory", "workspace", ...args], { cwd: folder, onLine });
  const value = parsed(answer.stdout);
  return { ...answer, data: value?.data ?? null, meta: value?.meta ?? null };
}
async function readSessions(args, folder, ports) {
  const answer = await elGit(["sessions", ...args, "--json"], folder, ports);
  if (answer.code !== 0 || !Array.isArray(answer.data?.sessions)) throw new Refusal(commandReason(answer, "el-git could not list the workspaces."));
  return answer.data.sessions.filter((row) => row?.kind === "workspace" && WORKSPACE_ID.test(row.workspaceId));
}
async function listWorkspaces({ checkout, everyone }, ports) {
  const folder = await checkoutFolder(checkout, ports);
  const found = await readSessions([...(everyone ? ["--all"] : []), "--liveness"], folder, ports);
  const file = (row) => join(folder, ".tmp", "factory-workspaces", `${row.workspaceId}.json`);
  const dated = await Promise.all(found.map(async (row) => ({ row, changed: await stat(file(row)).then((info) => info.mtimeMs, () => 0) })));
  const live = (row) => row.liveness === "live" ? 1 : 0;
  dated.sort((a, b) => live(b.row) - live(a.row) || b.changed - a.changed);
  const held = new Map();
  const listed = everyone ? dated.filter(({ row }) => { const count = (held.get(row.owner) ?? 0) + 1; held.set(row.owner, count); return count <= MAX_PER_HOLDER; }) : dated;
  const rows = await Promise.all(listed.slice(0, MAX_ROWS).map(async ({ row, changed }) => {
    const record = await readFile(file(row), "utf8").then(parsed, () => null);
    const field = (value, limit = 200) => typeof value === "string" ? safeText(value, limit) : null;
    return {
      id: row.workspaceId, alias: field(row.alias, 40), issue: ISSUE.test(row.issueId) ? row.issueId : null, branch: field(row.branch),
      owner: field(row.owner, 80), state: field(row.state, 40), live: row.liveness === "live",
      repository: field(record?.repo), updatedAt: field(record?.updatedAt, 40) ?? (changed ? new Date(changed).toISOString() : null),
    };
  }));
  return {
    checkout, everyone, observedAt: new Date(ports.now()).toISOString(), total: found.length, live: found.filter(live).length, rows,
    // el-git lists only this person's workspaces without --all, so their holder is this person.
    ...(everyone ? {} : { you: rows[0]?.owner ?? null }),
  };
}
/** Refuses a workspace el-git does not list as this person's, naming who holds it. Read again before every operation. */
async function requireMine(workspace, folder, ports) {
  ports.progress("Checking who holds the workspace");
  const [mine] = await readSessions(["--workspace", workspace], folder, ports);
  if (mine) return mine;
  const [other] = await readSessions(["--all", "--workspace", workspace], folder, ports);
  throw new Refusal(other ? `This workspace is held by ${safeText(other.owner, 80)}. It was left as it is.` : "el-git no longer lists this workspace. Read the list again.");
}
/** A preview address of Enrich Layer, or null. */
export function previewUrl(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && !url.port && url.hostname.endsWith(".enrichlayer.com") ? url.href : null;
}
const forApp = (app) => app === undefined ? [] : ["--app", app];
async function checkPreview({ checkout, workspace, app }, ports) {
  const folder = await checkoutFolder(checkout, ports);
  const answer = await elGit(["preview-check", "--workspace", workspace, ...forApp(app), "--json"], folder, ports);
  if (answer.data?.workspaceId !== workspace) throw new Refusal(commandReason(answer, "el-git could not check the preview."));
  const url = previewUrl(answer.data.url);
  if (answer.data.ok === true && url) return { ready: true, url };
  const layers = [answer.data.container, answer.data.relay, answer.data.access, answer.data.routes];
  const failed = layers.find((layer) => layer?.outcome === "fail") ?? layers.find((layer) => layer?.outcome !== "pass");
  return { ready: false, reason: safeText(failed?.detail, 1_000) || "The preview did not pass el-git's check." };
}
/** The apps el-git asks to choose from when a repository has several and it knows of none for the workspace. */
export function appChoices(detail) {
  const listed = typeof detail === "string" ? /--app <([a-z0-9|-]+)>/.exec(detail)?.[1] : undefined;
  return listed ? listed.split("|").filter(FIELDS.app) : [];
}
/** Starts the preview. el-git reports what came of it in `meta`: verified, served with a problem its check found, or refused. */
async function servePreview({ checkout, workspace, app }, ports) {
  const folder = await checkoutFolder(checkout, ports);
  await requireMine(workspace, folder, ports);
  ports.progress("Starting the preview");
  const answer = await elGit(["serve", "--workspace", workspace, ...forApp(app)], folder, ports, ports.progress);
  const { outcome, detail, preview } = answer.meta ?? {};
  const url = previewUrl(preview?.url);
  if (answer.code === 0 && outcome === "served" && url) return { ready: true, url };
  if (outcome === "unverified" && url) return { ready: false, url, reason: safeText(typeof detail === "string" ? detail.replace(/^preview NOT verified at \S+: /, "") : "", 1_000) || "el-git could not verify it." };
  const apps = app === undefined ? appChoices(detail) : [];
  if (apps.length) return { ready: false, reason: "This repository has several apps. Choose the one to preview.", apps };
  throw new Refusal(commandReason(answer, "el-git did not start the preview."));
}
async function startWorkspace({ checkout, issue }, ports) {
  const folder = await checkoutFolder(checkout, ports);
  ports.progress(`Starting a workspace for ${issue}`);
  // Without the MCP registration: that writes to the Claude Code settings of the shared checkout this runs in.
  const answer = await elGit(["start", issue, "--no-register"], folder, ports, ports.progress);
  if (answer.code !== 0 || answer.data?.outcome !== "started") throw new Refusal(commandReason(answer, "el-git did not start the workspace."));
  return { issue, workspace: WORKSPACE_ID.test(answer.data.workspaceId) ? answer.data.workspaceId : null, detail: safeText(answer.data.detail, 1_000) };
}
async function attachWorkspace({ checkout, workspace, agent }, ports) {
  const folder = await checkoutFolder(checkout, ports);
  const mine = await requireMine(workspace, folder, ports);
  const before = new Set((await rexSessions(ports)).map((session) => session.session_id));
  ports.progress("Connecting to the workspace");
  // attach names its Rex session factory-<issue>, or factory-<ssh alias> without an issue.
  const prefix = ISSUE.test(mine.issueId) ? `factory-${mine.issueId.toLowerCase()}` : "factory-";
  const opened = async () => (await rexSessions(ports)).find((session) => !before.has(session.session_id) && String(session.label).startsWith(prefix));
  const session = await ports.attachDetached(["factory", "workspace", "attach", "--workspace", workspace, "--agent", agent, "--ui", "tmux", "--client", "rex"], folder, opened, ports.progress);
  await showRex(ports);
  return { session: safeText(session.label, 80) };
}
/**
 * Runs `el-git … attach --client rex`, which stays until the person leaves the Rex tab it opened, so it must outlive
 * this helper: it gets a process group and output files of its own. Resolves once `opened` finds the tab; refuses with
 * the command's reason when it ends first.
 */
async function attachDetached(args, cwd, opened, onLine) {
  const folder = mkdtempSync(join(tmpdir(), "enrichlayer-attach-"));
  const files = { stdout: join(folder, "out"), stderr: join(folder, "err") };
  const [out, err] = [openSync(files.stdout, "w", 0o600), openSync(files.stderr, "w", 0o600)];
  let ended = null;
  const child = spawn("el-git", args, { cwd, env: childEnv(), detached: true, stdio: ["ignore", out, err] });
  child.on("error", () => { ended = -1; });
  child.on("exit", (code) => { ended = code ?? -1; });
  closeSync(out); closeSync(err);
  running.add(child);
  const output = (name) => { try { return readFileSync(files[name], "utf8"); } catch { return ""; } };
  try {
    for (let shown = 0; ;) {
      const progress = output("stderr").split(/\r?\n/).filter((line) => safeText(line));
      for (; shown < progress.length; shown += 1) onLine(safeText(progress[shown], 200));
      if (ended !== null) throw new Refusal(commandReason({ stdout: output("stdout"), stderr: output("stderr") }, "el-git ended without opening the session."));
      // The tab itself is the evidence: el-git does not always print that it opened one.
      const session = await opened();
      if (session) { child.unref(); return session; }
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
  } finally { running.delete(child); rmSync(folder, { recursive: true, force: true }); }
}

// ---------------------------------------------------------------- agent sessions in Rex

async function rex(args, ports) {
  const answer = await ports.run("rex", args);
  if (answer.code !== 0) throw new Refusal(commandReason(answer, "Rex did not answer."));
  return answer.stdout;
}
async function rexSessions(ports) {
  const sessions = parsed(await rex(["ls", "--json"], ports))?.sessions;
  return Array.isArray(sessions) ? sessions : [];
}
/** Where each tab is in Rex now, by block; a closed one is absent. */
async function resolveBlocks(blocks, ports) {
  if (!blocks.length) return new Map();
  const results = parsed(await rex(["api", "call", "target.resolve", JSON.stringify({ kinds: ["block"], queries: blocks })], ports))?.results;
  if (!Array.isArray(results)) throw new Refusal("Rex did not say which tabs are open.");
  return new Map(results.filter((row) => row?.status === "resolved" && row.target?.kind === "block").map((row) => [row.query, row.target]));
}
/** The tabs el-claude recorded an agent session for, without the ones marked personal or closed. */
async function recordedTabs({ ledger }) {
  const names = await readdir(ledger).catch(() => []);
  const records = await Promise.all(names.filter((name) => name.endsWith(".json")).map((name) => readFile(join(ledger, name), "utf8").then(parsed, () => null)));
  return records.filter((record) => record && !record.mark && BLOCK_ID.test(record.block) && typeof record.session?.sessionId === "string" && typeof record.session.cwd === "string" && isAbsolute(record.session.cwd));
}
async function listSessions({ folders }, ports) {
  const recorded = await recordedTabs(ports);
  let open = new Map(), unavailable = null;
  try { open = await resolveBlocks(recorded.map((record) => record.block), ports); } catch (error) { unavailable = safeText(error.message, 500); }
  const tabs = recorded.filter((record) => open.has(record.block));
  const checkouts = REPOSITORIES.map((name) => join(ports.root, name));
  const verdicts = await checkFolders([...folders, ...tabs.map((record) => record.session.cwd), ...checkouts], ports);
  const profiles = (await readdir(ports.profiles, { withFileTypes: true }).catch(() => [])).filter((entry) => entry.isDirectory() && PROFILE.test(entry.name)).map((entry) => entry.name).sort();
  return {
    observedAt: new Date(ports.now()).toISOString(),
    // Only Enrich Layer sessions leave this helper: not the others' folders, labels or number.
    tabs: tabs.filter((record) => verdicts.get(record.session.cwd)).map((record) => ({ sessionId: safeText(record.session.sessionId, 100), tab: record.block, harness: safeText(record.session.harness, 20) })),
    folders: Object.fromEntries(folders.map((folder) => [folder, verdicts.get(folder) === true])),
    repositories: REPOSITORIES.filter((name) => verdicts.get(join(ports.root, name))),
    profiles, ...(unavailable ? { unavailable } : {}),
  };
}
async function focusTab({ tab }, ports) {
  const record = (await recordedTabs(ports)).find((row) => row.block === tab);
  if (!record || !await isEnrichLayerFolder(record.session.cwd, ports)) throw new Refusal("No Enrich Layer session is recorded for this tab. A new session records itself once it has started.");
  await showTab(tab, ports);
  return { focused: true };
}
/** Selects an open tab in Rex and in the person's own Rex window. */
async function showTab(tab, ports) {
  const place = (await resolveBlocks([tab], ports)).get(tab);
  if (!place) throw new Refusal("This session has no open Rex tab.");
  await rex(["focus", "-s", place.session_id, tab], ports);
  // The focus above is Rex's shared state; the person's own Rex window is told to show that session and tab too.
  const clients = parsed(await rex(["client", "ls", "--json"], ports))?.clients;
  const apps = (Array.isArray(clients) ? clients : []).filter((client) => client?.info?.kind === "app" && client.connection_state === "connected" && client.principal?.transport === "unix" && client.principal.uid === ports.uid);
  if (!apps.length) throw new Refusal("The tab is selected, but the Rex app is not open to show it.");
  let failure = null;
  for (const app of apps) {
    try {
      await rex(["-C", app.client_id, "do", "session.select", `session_id=${place.session_id}`, `window_id=${place.window_id}`, "--json"], ports);
      await showRex(ports);
      return;
    } catch (error) { failure = error; }
  }
  throw failure;
}
/** Brings the Rex app forward (macOS; elsewhere its window stays where it is). */
async function showRex(ports) {
  if (ports.platform === "darwin") await ports.run("open", ["-b", "com.superlogical.rex"]).catch(() => {});
}
async function openSession({ repository, label, profile, brief }, ports) {
  const folder = await checkoutFolder(repository, ports);
  ports.progress(profile ? `Opening ${label} with profile ${profile}` : `Choosing a profile for ${label}`);
  // The brief follows "--", so el-claude cannot read it as an option.
  const answer = await ports.run("el-claude", ["tabs", "open", "--label", label, "--cwd", folder, ...(profile ? ["--profile", profile] : []), "--", brief], { cwd: folder, onLine: ports.progress });
  const data = parsed(answer.stdout)?.data;
  if (answer.code !== 0 || data?.launched !== true) throw new Refusal(commandReason(answer, "el-claude did not open the session."));
  const opened = { label: safeText(data.sessionLabel, 80), profile: safeText(data.profile, 80), tab: BLOCK_ID.test(data.target) ? data.target : null };
  return { ...opened, started: opened.tab !== null && await confirmStarted(opened, ports) };
}
/**
 * el-claude reports a tab as launched once Rex has it. Claude can still stop there, for example to ask whether to trust
 * the folder, and Rex closes the tab when Claude exits. A session has started once it has recorded itself. One that is
 * still waiting is shown, because only the person can answer it.
 */
async function confirmStarted({ tab, profile }, ports) {
  ports.progress("Waiting for the session to start");
  for (let read = 0; read < START_READS; read += 1) {
    if ((await recordedTabs(ports)).some((record) => record.block === tab)) return true;
    // Rex not answering says nothing about the tab, so only its own answer that the tab is gone counts.
    const open = await resolveBlocks([tab], ports).catch(() => null);
    if (open && !open.has(tab)) {
      throw new Refusal(`The tab opened, but Claude exited before the session started. Profile ${profile} may not trust this folder yet, or may need to sign in. Run Claude once in this folder with that profile, or choose another profile.`);
    }
    await ports.wait(START_READ_MS);
  }
  await showTab(tab, ports).catch((error) => ports.progress(safeText(error.message, 500)));
  return false;
}

// ---------------------------------------------------------------- the program

async function readInput() {
  let text = "";
  for await (const chunk of process.stdin.setEncoding("utf8")) {
    text += chunk;
    if (text.length > MAX_REQUEST) throw new BadRequest("The request is too long.");
  }
  return text;
}
async function main() {
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(signal, () => { for (const child of running) child.kill("SIGTERM"); process.exit(143); });
  const emit = (value) => process.stdout.write(`${JSON.stringify(value)}\n`);
  try {
    if (process.argv.length > 2) throw new BadRequest("This helper takes no arguments; it reads one JSON request on stdin.");
    emit({ result: await handle(await readInput(), defaultPorts(emit)) });
  } catch (error) {
    process.stderr.write(`${safeText(error instanceof Error ? error.message : error) || "The operation failed."}\n`);
    process.exitCode = error instanceof BadRequest ? 2 : 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) await main();
