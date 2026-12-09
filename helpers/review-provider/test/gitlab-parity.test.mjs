// Reviews reads a GitLab merge request without this helper (review/src/gitlab.ts). Over the same recorded GitLab
// answers, its snapshot must be the helper's `read`, field for field, apart from how it was read.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { provider } from "../bridge.mjs";
import { forgeLink, glabTransport, readGitLabReview } from "../../../review/plugin.js";

const fixture = JSON.parse(readFileSync(new URL("../../../review/test/fixtures/gitlab-mr.json", import.meta.url), "utf8"));
const viewer = "a".repeat(64);
const repo = "example-group/sub/project";

test("the plugin's GitLab reader returns the helper's read snapshot", async () => {
  const answer = path => {
    if (!(path in fixture.answers)) throw new Error("unexpected path " + path);
    return structuredClone(fixture.answers[path]);
  };
  const config = { viewer, gitlab: { cwd: "/tmp", repos: [repo], actor: fixture.answers.user.id } };
  const helper = await provider({ action: "read", viewer, url: fixture.url }, config, async (path, method = "GET") => {
    assert.equal(method, "GET");
    return answer(path);
  });
  const host = { spawn: async (id, { args, onStdout }) => {
    let exit;
    const exited = new Promise(resolve => { exit = resolve; });
    return { exited, kill: async () => exit(1), end: async () => { onStdout(JSON.stringify(answer(args[0]))); exit(0); } };
  } };
  const { via, ...plugin } = await readGitLabReview(glabTransport(host), forgeLink(fixture.url));
  assert.equal(via, "glab");
  assert.deepEqual(JSON.parse(JSON.stringify(plugin)), JSON.parse(JSON.stringify(helper)));
});
