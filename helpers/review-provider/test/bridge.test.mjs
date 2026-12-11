import test from "node:test";
import assert from "node:assert/strict";
import { provider } from "../bridge.mjs";
import { forgeLink, reviewFindings, loadReviewDiff } from "../../../review/plugin.js";

const viewer = "a".repeat(64);
const grant = { cwd: "/tmp", repos: ["org/project"], actor: 1, writeUrls: ["https://gitlab.com/org/project/-/merge_requests/7","https://github.com/org/project/pull/9"] };
const config = { viewer, gitlab: grant, github: grant };
const url = "https://gitlab.com/org/project/-/merge_requests/7";
const head = "a".repeat(40);
const refs = { base_sha: "b".repeat(40), start_sha: "c".repeat(40), head_sha: head };
const file = { new_path: "new", old_path: "old", diff: "@@ -1 +1,2 @@\n text\n+added\n" };
test("GitLab comment survives a lost acknowledgement, keeps both rename paths, and resolves only explicitly", async () => {
  const user = { username: "reviewer", id: 1 };
  const mr = { web_url: url, sha: head, diff_refs: refs, state: "opened", changes_count: "1" };
  const rows = [];
  let writes = 0;
  async function api(path, method, fields) {
    if (method === "POST") {
      writes++;
      if (path.endsWith("/notes")) rows[0].notes.push({id: 2, author: user, ...fields});
      else {
        assert.deepEqual(fields.position, {...refs, position_type:"text",old_path:"old",new_path:"new",new_line:2});
        rows.push({id:"abc",notes:[{id:1,author:user,resolvable:true,resolved:false,...fields}]});
        throw new Error("lost");
      }
    }
    if (method === "PUT") rows[0].notes[0].resolved = fields.resolved;
    if (path === "user") return user;
    if (path.includes("/diffs?")) return [file];
    if (path.includes("/discussions?")) return rows;
    return mr;
  }
  const call = fields => provider({viewer,url,action:"read",...fields},config,api);
  const { version } = await call();
  const comment = {version,action:"comment",content:"[Blocking] Check the null case",anchor:{path:"new",side:"new",line:2}};
  await assert.rejects(call(comment), /lost/);
  assert.equal((await call(comment)).findings[0].severity,"blocking");
  assert.equal(writes,1);
  const reply = await call({version,action:"comment",thread:"abc",content:"Fixed in " + head + "\nTests passed"});
  assert.equal(reply.findings[0].verificationRequested,true);
  assert.equal(reply.findings[0].resolution,"open");
  assert.equal(reviewFindings(reply.discussions,"f".repeat(40))[0].verificationRequested,false);
  assert.equal((await call({version,discussionVersion:reply.discussions[0].version,action:"resolve",thread:"abc"})).findings.length,0);
  assert.equal((await call({version,discussionVersion:(await call()).discussions[0].version,action:"reopen",thread:"abc"})).findings.length,1);
  await assert.rejects(call({...comment,content:"note\n/merge"}), /command/);
  await assert.rejects(call({...comment,version:"stale"}), /revision changed/);
  await assert.rejects(call({viewer:"wrong"}),/identity/);
  const original = rows[0].notes[0];
  original.position.head_sha = "e".repeat(40);
  const remapped = (await call()).findings[0];
  assert.equal(remapped.revision,head);
  assert.equal(remapped.anchorRevision,original.position.head_sha);
  original.body = original.body.replace(":" + head + " -->", " -->");
  assert.equal((await call()).findings[0].revision,null);
  await assert.rejects(call(comment), /earlier post changed/);
  user.id++;
  await assert.rejects(call(comment),/identity/);
  assert.equal(writes,2);
});
test("GitHub uses native review comments pinned to a commit; unknown resolution stays unknown", async () => {
  const url = "https://github.com/org/project/pull/9";
  const user = { login:"name",id:1 };
  const comments = [];
  async function api(path, method, fields) {
    if (method === "POST") {
      assert.equal(fields.side,"RIGHT");
      assert.equal(fields.commit_id,head);
      comments.push({...fields,user,id:42,original_line:2});
    }
    if (path === "user") return user;
    if (path.includes("/files?")) return [file];
    if (path.includes("/pulls/9/comments?")) return comments;
    if (path.includes("?")) return [];
    return { html_url:url,head:{sha:head},base:{sha:refs.base_sha},changed_files:1,state:"open" };
  }
  const req = {viewer,url,action:"read"};
  const {version} = await provider(req,config,api);
  const result = await provider({...req,version,action:"comment",content:"Question",anchor:{path:"new",side:"new",line:2}},config,api);
  assert.equal(result.findings[0].resolution,"unknown");
});
test("no implicit host, path traversal, arbitrary mirror, or unconfirmed hosted revision",async () => {
  for (const link of [url+"?next=1",url.replace("org",".."),url.replace(".com",".com.invalid")]) assert.equal(forgeLink(link),null);
  await assert.rejects(provider({viewer,action:"artifacts",cloneUrls:["file:///tmp/repo"]},config),/Configure/);
  const host = {spawn:async (_,opts)=>({end:async()=>opts.onStdout('{"commit":"wrong","diff":""}'),exited:0})};
  await assert.rejects(loadReviewDiff(host,{commit:head},{hosted:true}),/confirmed/);
});

test("composer titles read only the linked review metadata and respect the viewer and canonical URL", async () => {
  const request = { action: "read", titleOnly: true, viewer, url };
  const routes = [];
  const api = path => {
    routes.push(path);
    return path === "user" ? { id: 1, username: "reviewer" } : { web_url: url, title: "Fix the parser" };
  };
  assert.deepEqual(await provider(request, config, api), { url, title: "Fix the parser" });
  assert.deepEqual(routes, ["user", "projects/org%2Fproject/merge_requests/7"]);
  await assert.rejects(provider({ ...request, viewer: "other" }, config, api), /identity/);
  await assert.rejects(provider({ ...request, url: url.replace("/7", "/8") }, config, api), /title/);
});
