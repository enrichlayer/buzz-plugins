// silentRetry / silentUnchanged: a run that left a team plugin behind for a reason that can heal is not settled.
import assert from "node:assert/strict";
import { test } from "node:test";

import { SILENT_POLL_MS, SILENT_RETRY_FAST_MS, SILENT_RETRY_PLAIN, SILENT_RETRY_SLOW_MS, silentRetry, silentUnchanged, silentUpdater } from "../plugin.js";

const LINEAR = "enrichlayer.linear";
const DECK = "enrichlayer.deck";
const IDS = [LINEAR, DECK];
const OLD = "1".repeat(64);
const NEW = "2".repeat(64);
const START = 1_800_000_000_000;

const header = "Policy: /x/managed-plugins.json\nManaged by: Enrich Layer\nSigned by the build's policy signer: automatic entries apply\n\n";
const line = (id, state) => `${id.padEnd(24)} installed, ${state}, updates automatically\n  https://github.com/enrichlayer/buzz-plugins.git main ${NEW} (x)\n`;
const BEHIND = header + line(LINEAR, "update available") + line(DECK, "current");
const COULD_NOT = `${BEHIND}Could not apply managed plugin ${LINEAR}: Commit ${NEW} is not on main\n`;
const UPDATED = `${header}Updated Linear (${LINEAR}) at ${NEW}\n${line(LINEAR, "current")}${line(DECK, "current")}`;

/**
 * EL Hub's 5-minute loop as the runtime wires it: each poll asks silentUnchanged (policy unchanged), runs the
 * updater through silentUpdater (one at a time) when it says no, and records silentRetry's answer.
 * updater(n) gives the n-th run's output and the installed Linear revision after it.
 */
async function loop({ polls, updater, policySha = "p1" }) {
  let applied = null;
  const runs = [];
  let installed = OLD;
  const revisions = () => ({ [LINEAR]: installed, [DECK]: NEW });
  let at = START;
  const run = silentUpdater(async () => {
    const started = at;
    const out = updater(runs.length, installed);
    runs.push(started);
    installed = out.revision ?? installed;
    const result = { outcome: "applied", output: out.output, policySha };
    applied = { policySha, revisions: revisions(), retry: silentRetry({ prev: applied?.retry, result, ids: IDS, revisions: revisions(), at: started }) };
    return result;
  });
  await run(); // EL Hub started
  for (let i = 1; i <= polls; i++) {
    at = START + i * SILENT_POLL_MS;
    if (!silentUnchanged({ last: applied, policySha, revisions: revisions(), now: at })) await run();
  }
  return { runs: runs.map((t) => (t - START) / 60000), applied, installed };
}

test("silentRetry: a plain update available is retried on the next 5-minute check, and that run succeeds", async () => {
  const { runs, applied, installed } = await loop({ polls: 6, updater: (n) => (n === 0 ? { output: BEHIND } : { output: UPDATED, revision: NEW }) });
  assert.deepEqual(runs, [0, 5], "the 10:13 run left Linear behind; the next poll ran the updater again");
  assert.equal(installed, NEW);
  assert.deepEqual(applied.retry, { policySha: "p1", behind: {}, due: null }, "settled once nothing is left behind");
});

test("silentRetry: a plain update available that stays behind is held after 3 retries (next, 5 min, 30 min), then never retried", async () => {
  const { runs, applied } = await loop({ polls: 30, updater: () => ({ output: BEHIND }) });
  assert.equal(SILENT_RETRY_PLAIN, 3);
  assert.deepEqual(runs, [0, 5, 10, 40], "first run, then 3 retries; 150 minutes of polls run nothing more");
  assert.equal(applied.retry.behind[LINEAR].held, true);
  assert.equal(applied.retry.due, null);
  assert.equal(silentUnchanged({ last: applied, policySha: "p1", revisions: { [LINEAR]: OLD, [DECK]: NEW }, now: START + 10 * SILENT_RETRY_SLOW_MS }), true, "held: settled");
  // A new policy, or a new installed revision, starts afresh (as before this change).
  assert.equal(silentUnchanged({ last: applied, policySha: "p2", revisions: { [LINEAR]: OLD, [DECK]: NEW }, now: START }), false);
  const fresh = silentRetry({ prev: applied.retry, result: { output: BEHIND, policySha: "p2" }, ids: IDS, revisions: { [LINEAR]: OLD }, at: START });
  assert.deepEqual(fresh.behind[LINEAR], { revision: OLD, since: START, failed: false, plain: 1, held: false });
});

test("silentRetry: Could not apply is retried at every check for 30 minutes, then every 30 minutes, never in a tight loop", async () => {
  const { runs, applied } = await loop({ polls: 36, updater: () => ({ output: COULD_NOT }) });
  assert.equal(SILENT_RETRY_FAST_MS, 30 * 60 * 1000);
  assert.deepEqual(runs, [0, 5, 10, 15, 20, 25, 30, 60, 90, 120, 150, 180], "every check for the first half hour, then every 30 minutes");
  assert.deepEqual(applied.retry.behind[LINEAR], { revision: OLD, since: START, failed: true, plain: 0, held: false }, "a failure is never taken for a held update");
  for (let i = 1; i < runs.length; i++) assert.ok(runs[i] - runs[i - 1] >= SILENT_POLL_MS / 60000, "at most one run per 5-minute check");
});

test("silentRetry: Could not apply then success settles", async () => {
  const { runs, installed, applied } = await loop({ polls: 12, updater: (n) => (n < 3 ? { output: COULD_NOT } : { output: UPDATED, revision: NEW }) });
  assert.deepEqual(runs, [0, 5, 10, 15]);
  assert.equal(installed, NEW);
  assert.equal(applied.retry.due, null);
});

test("silentRetry: an installed team plugin missing from the printed list is retried; nothing printed, or not installed, is not", () => {
  const onlyDeck = header + line(DECK, "current");
  const r = silentRetry({ prev: null, result: { output: onlyDeck, policySha: "p" }, ids: IDS, revisions: { [LINEAR]: OLD, [DECK]: NEW }, at: START });
  assert.deepEqual(Object.keys(r.behind), [LINEAR]);
  assert.equal(r.behind[LINEAR].failed, true);
  assert.equal(r.due, START);
  assert.equal(silentRetry({ prev: null, result: { output: onlyDeck, policySha: "p" }, ids: IDS, revisions: { [LINEAR]: null, [DECK]: NEW }, at: START }).due, null, "not installed");
  assert.equal(silentRetry({ prev: null, result: { output: "", policySha: "p" }, ids: IDS, revisions: { [LINEAR]: OLD, [DECK]: NEW }, at: START }).due, null, "no list printed");
  const other = `${header}${LINEAR.padEnd(24)} installed from another source, updates automatically\n${line(DECK, "current")}`;
  assert.equal(silentRetry({ prev: null, result: { output: other, policySha: "p" }, ids: IDS, revisions: { [LINEAR]: OLD, [DECK]: NEW }, at: START }).due, null, "another source never moves");
});

test("silentUnchanged: a retry that is due runs the updater; one not yet due does not", () => {
  const last = { policySha: "a", revisions: { x: "r1" } };
  const now = START + SILENT_POLL_MS;
  assert.equal(silentUnchanged({ last: { ...last, retry: { due: null } }, policySha: "a", revisions: { x: "r1" }, now }), true);
  assert.equal(silentUnchanged({ last: { ...last, retry: { due: START } }, policySha: "a", revisions: { x: "r1" }, now }), false);
  assert.equal(silentUnchanged({ last: { ...last, retry: { due: START + SILENT_RETRY_SLOW_MS } }, policySha: "a", revisions: { x: "r1" }, now }), true);
  assert.equal(silentUnchanged({ last: { ...last, retry: { due: START + SILENT_RETRY_SLOW_MS } }, policySha: "a", revisions: { x: "r1" }, now: START + SILENT_RETRY_SLOW_MS - 1000 }), false, "the check that falls on the due time, a little early");
});
