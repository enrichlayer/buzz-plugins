import test from "node:test";
import assert from "node:assert/strict";
import { matchFilters } from "nostr-tools";
import { reviewModel, reviewEventInput, loadReviewDiff, parseDiff } from "../plugin.js";
function reviewThreadSession(events) {
  return { readRemote: async filters => events.filter(e => matchFilters(filters,e)) };
}
const AUTHOR = "a".repeat(64);
const OWNER = "b".repeat(64);
const REVIEWER = "c".repeat(64);
const OTHER = "d".repeat(64);
const REVIEW_ID = "1".repeat(64);
const COMMIT = "a".repeat(40);
const PARENT = "b".repeat(40);
const NEW_COMMIT = "c".repeat(40);
const REPO = `30617:${OWNER}:repository`;
let sequence = 10;
const event = (kind, tags, extra = {}) => ({
  id: (sequence++).toString(16).padStart(64, "0"),
  pubkey: AUTHOR,
  kind,
  content: "note",
  created_at: sequence,
  tags,
  ...extra,
});
const root = () => event(1618, [
  ["a", REPO],
  ["c", COMMIT],
  ["merge-base", PARENT],
  ["subject", "Fix the parser"],
  ["branch-name", "feature/parser"],
  ["p", REVIEWER],
  ["h", "channel"],
], { id: REVIEW_ID, content: "Fix the parser", created_at: 1 });
const review = (related = []) => reviewModel(root(), related);

test("coding sessions see a finding on its original revision after a change", async () => {
  const { handoff } = await import("../../scripts/review-handoff.mjs");
  const input = reviewEventInput(review(), REVIEWER, {content:"[Blocking] Check the null case"});
  const finding = event(9,input.tags,{pubkey:REVIEWER,content:input.content});
  const events = [root(), finding];
  const session = reviewThreadSession(events, OWNER);
  const first = await handoff(session,"channel",REVIEW_ID,COMMIT);
  assert.equal(first.findings[0].id,finding.id);
  assert.equal(first.findings[0].severity,"blocking");
  const next = "5".repeat(40);
  events.push(event(1619,[["E",REVIEW_ID],["c",next]],{pubkey:AUTHOR}));
  await assert.rejects(handoff(session,"channel",REVIEW_ID,COMMIT),/revision changed/);
  assert.equal((await handoff(session,"channel",REVIEW_ID,next)).findings[0].revision,COMMIT);
});

test("the Artifacts desktop grant returns a diff and never a token to the plugin",async () => {
  const clone = "https://" + "a".repeat(32) + ".artifacts.cloudflare.net/git/source-mirror/tools.git";
  const r = root();
  r.tags.push(["clone",clone],["clone","file:///private"],["clone","https://other.example/repo"]);
  const model = {...reviewModel(r),viewer:OWNER};
  assert.deepEqual(model.cloneUrls,[clone]);
  const result = await loadReviewDiff({spawn:async (id,opts) => {
    assert.equal(id,"review-provider");
    assert.deepEqual(opts.args,[]);
    return {exited:0,end:async data => {
      assert.equal(JSON.parse(data).mergeBase,PARENT);
      opts.onStdout(JSON.stringify({commit:COMMIT,diff:"example"}));
    }};
  }},model,{hosted:true});
  assert.equal(result.diff,"example");
});

test("hunk content resembling headers preserves paths and subsequent anchors", () => {
  const [file] = parseDiff("diff --git a/sql b/sql\n--- a/sql\n+++ b/sql\n@@ -1,2 +1,2 @@\n--- heading\n-old\n+++ heading\n+new\n");
  assert.equal(file.path, "sql");
  assert.deepEqual(file.rows.slice(1).map(r => [r.text, r.oldLine ?? r.newLine]),
    [["-- heading",1],["old",2],["++ heading",1],["new",2]]);
});

test("hosted reference reads recover comments and exclude foreign or ambiguous channels", async () => {
  const { readConfirmedReviews } = await import("../plugin.js");
  const ref = ["e", REVIEW_ID, "", "review"];
  const own = event(9,[ref, ["h","channel"]]);
  const rows = [own,event(9,[ref,["h","other"]]),event(9,[...own.tags,["h","other"]])];
  const session = {readRemote: async ([f]) => f["#h"] ? [] : rows.slice(0,f.limit)};
  const filter = {kinds:[9],"#h":["channel"],"#e":[REVIEW_ID],limit:10};
  assert.deepEqual(await readConfirmedReviews(session,[filter]),[own]);
  await assert.rejects(readConfirmedReviews(session,[{...filter,limit:2}]),/truncated/);
});
